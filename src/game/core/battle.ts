// 戰鬥邏輯（不碰 3D 畫面）：塔、敵人、子彈、波次、金幣與城門耐久。
// 3D 畫面每一格讀這裡的狀態來擺模型，並用 events 播特效與音效。
// 這樣拆開也能在電腦上直接跑整關模擬來調整數值。
import { ENEMIES, type EnemyDef, type EnemyKind } from "../data/enemies";
import type { LevelDef, WaveDef } from "../data/levels";
import { MAX_TOWER_LEVEL, SELL_RATIO, TOWERS, type DamageType, type TowerKind } from "../data/towers";

export const TILE = 2.2;

export interface Vec2 {
  x: number;
  z: number;
}

export interface Tower {
  id: number;
  kind: TowerKind;
  level: number; // 1-based
  c: number;
  r: number;
  x: number;
  z: number;
  cd: number;
  spent: number;
  /** 塔面向的角度（給畫面轉砲口用） */
  aim: number;
  kills: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  def: EnemyDef;
  hp: number;
  maxHp: number;
  path: number;
  seg: number;
  /** 沿路已經走了多遠（世界單位），用來決定「最前面的敵人」 */
  dist: number;
  x: number;
  z: number;
  heading: number;
  slowTimer: number;
  slowFactor: number;
  dead: boolean;
  leaked: boolean;
  hitFlash: number;
}

export type ProjectileKind = "arrow" | "orb" | "shell";

export interface Projectile {
  id: number;
  kind: ProjectileKind;
  towerId: number;
  level: number;
  x: number;
  y: number;
  z: number;
  /** 追蹤型（箭、法彈）的目標 */
  targetId: number;
  /** 砲彈落點與飛行時間 */
  sx: number;
  sy: number;
  sz: number;
  tx: number;
  tz: number;
  t: number;
  flight: number;
  speed: number;
  damage: number;
  dmgType: DamageType;
  splash: number;
  done: boolean;
}

export type BattleEvent =
  | { t: "build"; tower: Tower }
  | { t: "upgrade"; tower: Tower }
  | { t: "sell"; tower: Tower; refund: number }
  | { t: "spawn"; enemy: Enemy }
  | { t: "die"; enemy: Enemy; reward: number }
  | { t: "leak"; enemy: Enemy }
  | { t: "fire"; tower: Tower; proj: Projectile }
  | { t: "hit"; proj: Projectile; x: number; z: number }
  | { t: "damage"; enemy: Enemy; amount: number; dmgType: DamageType }
  | { t: "waveStart"; wave: number; tip: string; early: number }
  | { t: "waveReward"; wave: number; gold: number }
  | { t: "victory" }
  | { t: "defeat" }
  | { t: "toast"; text: string; alert?: boolean };

export type Phase = "ready" | "running" | "won" | "lost";

interface SpawnTicket {
  at: number;
  kind: EnemyKind;
  path: number;
  hpMult: number;
}

/** 下一波倒數秒數 */
export const NEXT_WAVE_COUNTDOWN = 14;

export class Battle {
  readonly level: LevelDef;
  readonly cols: number;
  readonly rows: number;
  /** 每條路的世界座標轉角點 */
  readonly paths: Vec2[][];
  readonly pathLengths: number[];
  /** 格子：0 空地、1 路、2 裝飾 */
  readonly grid: Uint8Array;

  gold: number;
  lives: number;
  readonly maxLives: number;
  phase: Phase = "ready";
  /** 已開始的波數（0 = 還沒開戰） */
  wave = 0;
  readonly totalWaves: number;
  /** 下一波倒數；null = 不倒數（開戰前、最後一波已出完） */
  nextWaveIn: number | null = null;
  time = 0;
  kills = 0;
  leaks = 0;

  towers: Tower[] = [];
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  events: BattleEvent[] = [];

  private spawnQueue: SpawnTicket[] = [];
  private waveClock = 0;
  private waveSpawningDone = true;
  private pendingRewards: Array<{ wave: number; gold: number; lastSpawnId: number }> = [];
  private nextId = 1;
  private rng: () => number;

  constructor(level: LevelDef, rng: () => number = Math.random) {
    this.level = level;
    this.cols = level.cols;
    this.rows = level.rows;
    this.rng = rng;
    this.gold = level.startGold;
    this.lives = level.lives;
    this.maxLives = level.lives;
    this.totalWaves = level.waves.length;

    this.grid = new Uint8Array(this.cols * this.rows);
    this.paths = level.paths.map((pts) => pts.map(([c, r]) => this.cellCenter(c, r)));
    for (const pts of level.paths) {
      for (let i = 1; i < pts.length; i++) {
        const [c0, r0] = pts[i - 1];
        const [c1, r1] = pts[i];
        const dc = Math.sign(c1 - c0);
        const dr = Math.sign(r1 - r0);
        let c = c0;
        let r = r0;
        for (;;) {
          this.grid[r * this.cols + c] = 1;
          if (c === c1 && r === r1) break;
          c += dc;
          r += dr;
        }
      }
    }
    for (const [c, r] of level.props) {
      if (this.grid[r * this.cols + c] === 0) this.grid[r * this.cols + c] = 2;
    }
    // 路線起點在地圖外一格開始走，看起來像從林子裡走出來
    this.paths = this.paths.map((pts) => {
      const a = pts[0];
      const b = pts[1];
      const dx = Math.sign(a.x - b.x);
      const dz = Math.sign(a.z - b.z);
      const end = pts[pts.length - 1];
      const prev = pts[pts.length - 2];
      const ex = Math.sign(end.x - prev.x);
      const ez = Math.sign(end.z - prev.z);
      return [{ x: a.x + dx * TILE * 1.5, z: a.z + dz * TILE * 1.5 }, ...pts, { x: end.x + ex * TILE * 1.2, z: end.z + ez * TILE * 1.2 }];
    });
    this.pathLengths = this.paths.map((pts) => {
      let len = 0;
      for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
      return len;
    });
  }

  cellCenter(c: number, r: number): Vec2 {
    return { x: (c - (this.cols - 1) / 2) * TILE, z: (r - (this.rows - 1) / 2) * TILE };
  }

  cellAt(x: number, z: number): { c: number; r: number } | null {
    const c = Math.round(x / TILE + (this.cols - 1) / 2);
    const r = Math.round(z / TILE + (this.rows - 1) / 2);
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return null;
    return { c, r };
  }

  cellType(c: number, r: number): number {
    return this.grid[r * this.cols + c];
  }

  towerAt(c: number, r: number): Tower | undefined {
    return this.towers.find((t) => t.c === c && t.r === r);
  }

  canBuildAt(c: number, r: number): boolean {
    if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return false;
    return this.cellType(c, r) === 0 && !this.towerAt(c, r);
  }

  /* ------------------------------ 玩家操作 ------------------------------ */

  build(kind: TowerKind, c: number, r: number): Tower | null {
    if (this.phase === "won" || this.phase === "lost") return null;
    if (!this.canBuildAt(c, r)) return null;
    const cost = TOWERS[kind].levels[0].cost;
    if (this.gold < cost) {
      this.events.push({ t: "toast", text: "金幣不夠，蓋不了這座塔。", alert: true });
      return null;
    }
    this.gold -= cost;
    const p = this.cellCenter(c, r);
    const tower: Tower = { id: this.nextId++, kind, level: 1, c, r, x: p.x, z: p.z, cd: 0.3, spent: cost, aim: 0, kills: 0 };
    this.towers.push(tower);
    this.events.push({ t: "build", tower });
    return tower;
  }

  upgradeCost(tower: Tower): number | null {
    if (tower.level >= MAX_TOWER_LEVEL) return null;
    return TOWERS[tower.kind].levels[tower.level].cost;
  }

  upgrade(tower: Tower): boolean {
    const cost = this.upgradeCost(tower);
    if (cost === null || this.phase === "won" || this.phase === "lost") return false;
    if (this.gold < cost) {
      this.events.push({ t: "toast", text: "金幣不夠，還不能升級。", alert: true });
      return false;
    }
    this.gold -= cost;
    tower.spent += cost;
    tower.level += 1;
    this.events.push({ t: "upgrade", tower });
    return true;
  }

  sellValue(tower: Tower): number {
    return Math.floor(tower.spent * SELL_RATIO);
  }

  sell(tower: Tower): void {
    const idx = this.towers.indexOf(tower);
    if (idx < 0) return;
    const refund = this.sellValue(tower);
    this.towers.splice(idx, 1);
    this.gold += refund;
    this.events.push({ t: "sell", tower, refund });
  }

  /** 開始下一波；倒數中提早叫波可拿獎金 */
  callNextWave(): void {
    if (this.phase === "won" || this.phase === "lost") return;
    if (this.wave >= this.totalWaves) return;
    if (this.phase === "running" && this.nextWaveIn === null) return;
    let early = 0;
    if (this.phase === "running" && this.nextWaveIn !== null) {
      early = Math.ceil(this.nextWaveIn) * 2;
      this.gold += early;
    }
    this.startWave(early);
  }

  private startWave(early: number): void {
    this.phase = "running";
    this.wave += 1;
    const def: WaveDef = this.level.waves[this.wave - 1];
    // 同一關可能同時有上一波的敵人還在場上，獎金在這一波出完、場上屬於這一波的敵人清空後發
    for (const g of def.groups) {
      for (let i = 0; i < g.count; i++) {
        this.spawnQueue.push({ at: this.waveClock + g.delay + i * g.interval, kind: g.kind, path: g.path ?? 0, hpMult: g.hpMult ?? 1 });
      }
    }
    this.spawnQueue.sort((a, b) => a.at - b.at);
    this.waveSpawningDone = false;
    this.nextWaveIn = null;
    this.events.push({ t: "waveStart", wave: this.wave, tip: def.tip, early });
  }

  /* ------------------------------ 每格更新 ------------------------------ */

  step(dt: number): void {
    if (this.phase !== "running") return;
    this.time += dt;
    this.waveClock += dt;

    // 出怪
    while (this.spawnQueue.length > 0 && this.spawnQueue[0].at <= this.waveClock) {
      const s = this.spawnQueue.shift()!;
      this.spawnEnemy(s.kind, s.path, s.hpMult);
    }
    if (!this.waveSpawningDone && this.spawnQueue.length === 0) {
      this.waveSpawningDone = true;
      const def = this.level.waves[this.wave - 1];
      this.pendingRewards.push({ wave: this.wave, gold: def.reward, lastSpawnId: this.nextId - 1 });
      if (this.wave < this.totalWaves) this.nextWaveIn = NEXT_WAVE_COUNTDOWN;
    }
    if (this.nextWaveIn !== null) {
      this.nextWaveIn -= dt;
      if (this.nextWaveIn <= 0) this.startWave(0);
    }

    this.updateEnemies(dt);
    this.updateTowers(dt);
    this.updateProjectiles(dt);

    // 清掉死掉或衝進城門的敵人
    if (this.enemies.some((e) => e.dead || e.leaked)) {
      this.enemies = this.enemies.filter((e) => !e.dead && !e.leaked);
    }
    if (this.projectiles.some((p) => p.done)) {
      this.projectiles = this.projectiles.filter((p) => !p.done);
    }

    // 某一波的敵人全清掉就發獎金
    if (this.pendingRewards.length > 0) {
      const minAlive = this.enemies.reduce((m, e) => Math.min(m, e.id), Infinity);
      while (this.pendingRewards.length > 0 && this.pendingRewards[0].lastSpawnId < minAlive) {
        const r = this.pendingRewards.shift()!;
        this.gold += r.gold;
        this.events.push({ t: "waveReward", wave: r.wave, gold: r.gold });
      }
    }

    if (this.lives <= 0) {
      this.lives = 0;
      this.phase = "lost";
      this.nextWaveIn = null;
      this.events.push({ t: "defeat" });
      return;
    }
    if (this.wave >= this.totalWaves && this.waveSpawningDone && this.enemies.length === 0) {
      this.phase = "won";
      this.events.push({ t: "victory" });
    }
  }

  private spawnEnemy(kind: EnemyKind, path: number, hpMult: number): void {
    const def = ENEMIES[kind];
    const pts = this.paths[Math.min(path, this.paths.length - 1)];
    const hp = Math.round(def.hp * hpMult * this.level.hpScale);
    const e: Enemy = {
      id: this.nextId++,
      kind,
      def,
      hp,
      maxHp: hp,
      path: Math.min(path, this.paths.length - 1),
      seg: 0,
      dist: 0,
      x: pts[0].x,
      z: pts[0].z,
      heading: Math.atan2(pts[1].x - pts[0].x, pts[1].z - pts[0].z),
      slowTimer: 0,
      slowFactor: 1,
      dead: false,
      leaked: false,
      hitFlash: 0,
    };
    this.enemies.push(e);
    this.events.push({ t: "spawn", enemy: e });
  }

  /** 敵人沿路走 d 距離後的位置（砲彈預判落點用） */
  pointAlong(path: number, d: number): Vec2 {
    const pts = this.paths[path];
    let left = d;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      if (left <= len) {
        const k = len > 0 ? left / len : 0;
        return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
      }
      left -= len;
    }
    const last = pts[pts.length - 1];
    return { x: last.x, z: last.z };
  }

  /** 讓走不同路但走到同一段的敵人比較「誰比較接近城門」 */
  remaining(e: Enemy): number {
    return this.pathLengths[e.path] - e.dist;
  }

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.dead || e.leaked) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.def.regen && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.def.regen * dt);
      let speed = e.def.speed;
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        speed *= e.slowFactor;
      }
      let move = speed * dt;
      const pts = this.paths[e.path];
      while (move > 0 && e.seg < pts.length - 1) {
        const b = pts[e.seg + 1];
        const dx = b.x - e.x;
        const dz = b.z - e.z;
        const d = Math.hypot(dx, dz);
        if (d <= move) {
          e.x = b.x;
          e.z = b.z;
          e.dist += d;
          move -= d;
          e.seg += 1;
        } else {
          e.x += (dx / d) * move;
          e.z += (dz / d) * move;
          e.dist += move;
          e.heading = Math.atan2(dx, dz);
          move = 0;
        }
      }
      if (e.seg >= pts.length - 1) {
        e.leaked = true;
        this.lives -= e.def.livesCost;
        this.leaks += 1;
        this.events.push({ t: "leak", enemy: e });
      }
    }
  }

  private updateTowers(dt: number): void {
    for (const tw of this.towers) {
      tw.cd -= dt;
      if (tw.cd > 0) continue;
      const def = TOWERS[tw.kind];
      const lv = def.levels[tw.level - 1];
      let best: Enemy | null = null;
      let bestRemain = Infinity;
      for (const e of this.enemies) {
        if (e.dead || e.leaked) continue;
        if (e.def.flying && !def.hitsAir) continue;
        if ((e.x - tw.x) ** 2 + (e.z - tw.z) ** 2 > lv.range * lv.range) continue;
        const rem = this.remaining(e);
        if (rem < bestRemain) {
          bestRemain = rem;
          best = e;
        }
      }
      if (!best) {
        tw.cd = 0.1;
        continue;
      }
      tw.cd = lv.fireRate;
      tw.aim = Math.atan2(best.x - tw.x, best.z - tw.z);
      const dmg = lv.dmgMin + this.rng() * (lv.dmgMax - lv.dmgMin);
      const muzzleY = tw.kind === "cannon" ? 1.6 + tw.level * 0.15 : 2.4 + tw.level * 0.35;
      const proj: Projectile = {
        id: this.nextId++,
        kind: tw.kind === "archer" ? "arrow" : tw.kind === "mage" ? "orb" : "shell",
        towerId: tw.id,
        level: tw.level,
        x: tw.x,
        y: muzzleY,
        z: tw.z,
        targetId: best.id,
        sx: tw.x,
        sy: muzzleY,
        sz: tw.z,
        tx: best.x,
        tz: best.z,
        t: 0,
        flight: 0,
        speed: tw.kind === "archer" ? 24 : tw.kind === "mage" ? 15 : 0,
        damage: Math.round(dmg),
        dmgType: def.damageType,
        splash: lv.splash,
        done: false,
      };
      if (proj.kind === "shell") {
        const d0 = Math.hypot(best.x - tw.x, best.z - tw.z);
        proj.flight = 0.55 + d0 * 0.06;
        let speed = best.def.speed;
        if (best.slowTimer > 0) speed *= best.slowFactor;
        const ahead = this.pointAlong(best.path, Math.min(this.pathLengths[best.path], best.dist + speed * proj.flight));
        proj.tx = ahead.x;
        proj.tz = ahead.z;
      }
      this.projectiles.push(proj);
      this.events.push({ t: "fire", tower: tw, proj });
    }
  }

  private updateProjectiles(dt: number): void {
    for (const p of this.projectiles) {
      if (p.done) continue;
      if (p.kind === "shell") {
        p.t += dt;
        const k = Math.min(1, p.t / p.flight);
        p.x = p.sx + (p.tx - p.sx) * k;
        p.z = p.sz + (p.tz - p.sz) * k;
        p.y = p.sy * (1 - k) + 0.3 * k + Math.sin(k * Math.PI) * (3 + p.flight * 2.2);
        if (k >= 1) {
          p.done = true;
          this.explode(p, p.tx, p.tz);
        }
        continue;
      }
      const target = this.enemies.find((e) => e.id === p.targetId && !e.dead && !e.leaked);
      if (target) {
        p.tx = target.x;
        p.tz = target.z;
      }
      const ty = target ? (target.def.flying ? 2.4 : 0.8) : 0.6;
      const dx = p.tx - p.x;
      const dy = ty - p.y;
      const dz = p.tz - p.z;
      const d = Math.hypot(dx, dy, dz);
      const move = p.speed * dt;
      if (d <= move + 0.2) {
        p.done = true;
        if (target) this.damage(target, p.damage, p.dmgType, p.towerId);
        this.events.push({ t: "hit", proj: p, x: p.tx, z: p.tz });
      } else {
        p.x += (dx / d) * move;
        p.y += (dy / d) * move;
        p.z += (dz / d) * move;
      }
    }
  }

  private explode(p: Projectile, x: number, z: number): void {
    this.events.push({ t: "hit", proj: p, x, z });
    const r2 = p.splash * p.splash;
    for (const e of this.enemies) {
      if (e.dead || e.leaked || e.def.flying) continue;
      const d2 = (e.x - x) ** 2 + (e.z - z) ** 2;
      if (d2 > r2) continue;
      // 爆心滿傷，邊緣剩六成
      const falloff = 1 - 0.4 * Math.sqrt(d2 / r2);
      this.damage(e, Math.round(p.damage * falloff), p.dmgType, p.towerId);
    }
  }

  damage(e: Enemy, raw: number, type: DamageType, towerId = 0): void {
    if (e.dead || e.leaked) return;
    let amount = raw;
    if (type === "physical") amount = raw * (1 - e.def.armor);
    else if (type === "magic") amount = raw * (1 - e.def.magicResist);
    amount = Math.max(1, Math.round(amount));
    e.hp -= amount;
    e.hitFlash = 0.15;
    this.events.push({ t: "damage", enemy: e, amount, dmgType: type });
    if (e.hp <= 0) {
      e.dead = true;
      this.gold += e.def.reward;
      this.kills += 1;
      const tw = this.towers.find((t) => t.id === towerId);
      if (tw) tw.kills += 1;
      this.events.push({ t: "die", enemy: e, reward: e.def.reward });
    }
  }

  drainEvents(): BattleEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }
}
