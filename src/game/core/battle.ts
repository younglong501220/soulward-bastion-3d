// 戰鬥邏輯（不碰 3D 畫面）：塔、敵人、士兵與英雄、子彈、法術、波次、金幣與城門耐久。
// 3D 畫面每一格讀這裡的狀態來擺模型，並用 events 播特效與音效。
// 這樣拆開也能在電腦上直接跑整關模擬來調整數值（scripts/sim.ts）。
import { CHAPTER_BOSS, CHAPTER_ENEMIES, ELITES, ELITE_ORDER, ENEMIES, type EliteKind, type EnemyDef, type EnemyKind } from "../data/enemies";
import type { LevelDef, WaveDef, WaveGroup } from "../data/levels";
import { WEATHER_TEXT, makeMods, type BattleMods, type BattleOptions, type Weather } from "../data/meta";
import { HERO, MILITIA, SPELLS, type SpellId } from "../data/spells";
import { levelStats, MAX_MERGE_LEVEL, MAX_TOWER_LEVEL, SELL_RATIO, TOWERS, type DamageType, type SoldierStats, type TowerKind, type TowerLevel } from "../data/towers";

export const TILE = 2.2;

/** 傷害來源（戰報用）：七種塔、英雄、法術（含民兵）、持續傷害（中毒、燃燒） */
export type DmgSource = TowerKind | "hero" | "spell" | "dot";

/** 一場戰鬥的戰報 */
export interface BattleReport {
  damage: Partial<Record<DmgSource, number>>;
  killsByKind: Partial<Record<EnemyKind, number>>;
  elitesKilled: number;
  bossesKilled: EnemyKind[];
  seen: EnemyKind[];
  goldEarned: number;
  goldSpent: number;
  built: number;
  upgrades: number;
  merges: number;
  branches: number;
  sold: number;
  spells: Partial<Record<SpellId, number>>;
  heroSkills: number;
  /** 每一波開始時的城門耐久（最後一格是結束時） */
  livesByWave: number[];
  /** 每一波漏掉的城門耐久 */
  leaksByWave: number[];
  /** 塔種類集合（蓋過的） */
  towerKinds: TowerKind[];
}

export function emptyReport(): BattleReport {
  return { damage: {}, killsByKind: {}, elitesKilled: 0, bossesKilled: [], seen: [], goldEarned: 0, goldSpent: 0, built: 0, upgrades: 0, merges: 0, branches: 0, sold: 0, spells: {}, heroSkills: 0, livesByWave: [], leaksByWave: [], towerKinds: [] };
}

export interface Vec2 {
  x: number;
  z: number;
}

export interface Tower {
  id: number;
  kind: TowerKind;
  level: number; // 1–4
  branch: 0 | 1 | null;
  c: number;
  r: number;
  x: number;
  z: number;
  cd: number;
  spent: number;
  /** 塔面向的角度（給畫面轉砲口用） */
  aim: number;
  kills: number;
  /** 兵營的集合點 */
  rally: Vec2 | null;
  /** 被震波打到，停火剩幾秒 */
  silenced: number;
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
  stunTimer: number;
  poisonTimer: number;
  poisonDps: number;
  poisonTick: number;
  /** 擋住牠的士兵或英雄 id，0 = 沒被擋 */
  blockedBy: number;
  atkCd: number;
  dead: boolean;
  leaked: boolean;
  hitFlash: number;
  /** 精英詞綴 */
  elite: EliteKind | null;
  /** 這一隻實際的數值（套上難度、精英之後） */
  speed: number;
  armor: number;
  magicResist: number;
  atk: number;
  reward: number;
  livesCost: number;
  /** 模型放大倍率（巨大精英） */
  scale: number;
  /** 特殊能力倒數 */
  abilityCd: number;
  enraged: boolean;
  /** 被鬼新娘加速（每格重算） */
  hasted: boolean;
  /** 剛被暈過，這段時間內不會再被暈（避免一直被暈住） */
  stunImmune: number;
  /** 天魔王輪到第幾招 */
  abilityStep: number;
}

export type DefenderKind = "soldier" | "hero" | "militia";

export interface Defender {
  id: number;
  kind: DefenderKind;
  towerId: number;
  slot: number;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  hp: number;
  maxHp: number;
  armor: number;
  dmgMin: number;
  dmgMax: number;
  atkRate: number;
  atkCd: number;
  regen: number;
  targetId: number;
  dead: boolean;
  respawnIn: number;
  /** 援軍剩幾秒 */
  life: number;
  facing: number;
  /** 剛揮完刀（畫面播攻擊動作用） */
  swing: number;
  moving: boolean;
  /** 英雄正在走去玩家指定的位置 */
  ordered: boolean;
  /** 塔的等級變化時用來換外觀 */
  look: string;
  /** 被巨像踏暈剩幾秒 */
  stunned: number;
}

export type ProjectileKind = "arrow" | "orb" | "shell";

export interface Projectile {
  id: number;
  kind: ProjectileKind;
  towerId: number;
  level: number;
  branch: 0 | 1 | null;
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
  stats: TowerLevel;
  done: boolean;
}

export interface BurnZone {
  id: number;
  x: number;
  z: number;
  r: number;
  dps: number;
  t: number;
  tick: number;
}

export type BattleEvent =
  | { t: "build"; tower: Tower }
  | { t: "upgrade"; tower: Tower }
  | { t: "merge"; tower: Tower; removed: Tower }
  | { t: "sell"; tower: Tower; refund: number }
  | { t: "spawn"; enemy: Enemy }
  | { t: "die"; enemy: Enemy; reward: number }
  | { t: "leak"; enemy: Enemy }
  | { t: "fire"; tower: Tower; proj: Projectile }
  | { t: "hit"; proj: Projectile; x: number; z: number }
  | { t: "chain"; points: Vec2[] }
  | { t: "pulse"; tower: Tower }
  | { t: "income"; tower: Tower; gold: number }
  | { t: "damage"; enemy: Enemy; amount: number; dmgType: DamageType }
  | { t: "defSpawn"; def: Defender }
  | { t: "defDie"; def: Defender }
  | { t: "defHurt"; def: Defender; amount: number }
  | { t: "defRemove"; def: Defender }
  | { t: "heroSkill"; x: number; z: number }
  | { t: "spell"; spell: SpellId; x: number; z: number }
  | { t: "meteor"; x: number; z: number }
  | { t: "thunder"; points: Vec2[] }
  | { t: "burn"; zone: BurnZone }
  | { t: "waveStart"; wave: number; tip: string; early: number }
  | { t: "waveReward"; wave: number; gold: number }
  | { t: "victory" }
  | { t: "defeat" }
  | { t: "toast"; text: string; alert?: boolean }
  | { t: "curse"; enemy: Enemy; def: Defender }
  | { t: "stomp"; enemy: Enemy; r: number }
  | { t: "shock"; enemy: Enemy; r: number }
  | { t: "dodge"; enemy: Enemy }
  | { t: "enrage"; enemy: Enemy }
  | { t: "weather"; weather: Weather }
  | { t: "boss"; enemy: Enemy };

export type Phase = "ready" | "running" | "won" | "lost";

interface SpawnTicket {
  at: number;
  kind: EnemyKind;
  path: number;
  hpMult: number;
  elite: EliteKind | null;
}

/** 下一波倒數秒數 */
export const NEXT_WAVE_COUNTDOWN = 14;

const SOLDIER_OFFSETS: Array<[number, number]> = [
  [0, -0.75],
  [-0.7, 0.45],
  [0.7, 0.45],
];

export class Battle {
  readonly level: LevelDef;
  readonly cols: number;
  readonly rows: number;
  /** 每條路的世界座標轉角點（頭尾各延伸到地圖外） */
  readonly paths: Vec2[][];
  readonly pathLengths: number[];
  /** 路上每 0.4 單位取一點，給兵營找集合點、援軍找落點 */
  private pathSamples: Vec2[] = [];
  /** 格子：0 空地、1 路、2 裝飾 */
  readonly grid: Uint8Array;

  gold: number;
  lives: number;
  readonly maxLives: number;
  phase: Phase = "ready";
  /** 已開始的波數（0 = 還沒開戰） */
  wave = 0;
  /** 無盡模式是 Infinity */
  readonly totalWaves: number;
  readonly endless: boolean;
  readonly mods: BattleMods;
  weather: Weather = "clear";
  /** 這一關最高打到第幾波（無盡模式記錄用） */
  bestWave = 0;
  /** 下一波倒數；null = 不倒數（開戰前、最後一波已出完） */
  nextWaveIn: number | null = null;
  time = 0;
  kills = 0;
  leaks = 0;
  report: BattleReport = emptyReport();

  towers: Tower[] = [];
  enemies: Enemy[] = [];
  defenders: Defender[] = [];
  projectiles: Projectile[] = [];
  burns: BurnZone[] = [];
  events: BattleEvent[] = [];
  spellCd: Record<SpellId, number> = { reinforce: 0, meteor: 0, freeze: 0, heal: 0, judge: 0 };
  heroSkillCd = 0;
  readonly hero: Defender;
  readonly heroHome: Vec2;

  private spawnQueue: SpawnTicket[] = [];
  /** 還沒落地的火球（畫面畫掉下來的樣子用） */
  meteors: Array<{ x: number; z: number; at: number }> = [];
  private waveClock = 0;
  private waveSpawningDone = true;
  private pendingRewards: Array<{ wave: number; gold: number; lastSpawnId: number }> = [];
  private nextId = 1;
  private rng: () => number;

  constructor(level: LevelDef, opts: BattleOptions = {}, rng: () => number = Math.random) {
    this.level = level;
    this.cols = level.cols;
    this.rows = level.rows;
    this.rng = rng;
    this.mods = makeMods(opts);
    this.endless = !!opts.endless;
    this.gold = Math.max(100, level.startGold + this.mods.startGold);
    this.lives = level.lives + this.mods.lives;
    this.maxLives = this.lives;
    this.totalWaves = this.endless ? Infinity : level.waves.length;

    this.grid = new Uint8Array(this.cols * this.rows);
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
    // 路線起點在地圖外一格半開始走，看起來像從林子裡走出來
    this.paths = level.paths.map((cells) => {
      const pts = cells.map(([c, r]) => this.cellCenter(c, r));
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
    this.paths.forEach((_pts, i) => {
      for (let d = TILE * 1.5; d < this.pathLengths[i] - TILE * 1.2; d += 0.4) this.pathSamples.push(this.pointAlong(i, d));
    });

    // 英雄站在城門前
    const main = this.paths[0];
    this.heroHome = this.pointAlong(0, this.pathLengths[0] - TILE * 3.2);
    const last = main[main.length - 1];
    this.hero = this.makeDefender("hero", 0, 0, this.heroHome, {
      count: 1, hp: Math.round(HERO.maxHp * this.mods.hero), dmgMin: Math.round(HERO.dmgMin * this.mods.hero), dmgMax: Math.round(HERO.dmgMax * this.mods.hero), armor: HERO.armor, atkRate: HERO.atkRate, regen: HERO.regen, respawn: HERO.respawn,
    });
    this.hero.facing = Math.atan2(main[0].x - last.x, main[0].z - last.z);
    this.defenders.push(this.hero);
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

  /** 離 (x, z) 最近的路上一點 */
  nearestPathPoint(x: number, z: number): { p: Vec2; d: number } {
    let best = this.pathSamples[0];
    let bd = Infinity;
    for (const p of this.pathSamples) {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < bd) {
        bd = d;
        best = p;
      }
    }
    return { p: best, d: Math.sqrt(bd) };
  }

  stats(t: Tower): TowerLevel {
    return levelStats(t.kind, t.level, t.branch);
  }

  /* ------------------------------ 塔 ------------------------------ */

  build(kind: TowerKind, c: number, r: number): Tower | null {
    if (this.phase === "won" || this.phase === "lost") return null;
    if (!this.canBuildAt(c, r)) return null;
    const lv1 = TOWERS[kind].levels[0];
    const p = this.cellCenter(c, r);
    let rally: Vec2 | null = null;
    if (kind === "barracks") {
      const near = this.nearestPathPoint(p.x, p.z);
      if (near.d > lv1.range) {
        this.events.push({ t: "toast", text: "兵營要蓋在路旁，士兵才走得到。", alert: true });
        return null;
      }
      rally = near.p;
    }
    if (this.gold < lv1.cost) {
      this.events.push({ t: "toast", text: "金幣不夠，蓋不了這座塔。", alert: true });
      return null;
    }
    this.gold -= lv1.cost;
    this.report.goldSpent += lv1.cost;
    this.report.built += 1;
    if (!this.report.towerKinds.includes(kind)) this.report.towerKinds.push(kind);
    const tower: Tower = { id: this.nextId++, kind, level: 1, branch: null, c, r, x: p.x, z: p.z, cd: 0.3, spent: lv1.cost, aim: 0, kills: 0, rally, silenced: 0 };
    if (kind === "bagua") tower.cd = lv1.fireRate;
    this.towers.push(tower);
    this.events.push({ t: "build", tower });
    if (kind === "barracks") this.syncSoldiers(tower, true);
    return tower;
  }

  upgradeCost(tower: Tower, branch: 0 | 1 = 0): number | null {
    if (tower.level >= MAX_TOWER_LEVEL) return null;
    const def = TOWERS[tower.kind];
    return tower.level === 3 ? def.branches[branch].cost : def.levels[tower.level].cost;
  }

  /** 升一級；第 3 級升第 4 級要給分支 */
  upgrade(tower: Tower, branch: 0 | 1 = 0): boolean {
    const cost = this.upgradeCost(tower, branch);
    if (cost === null || this.phase === "won" || this.phase === "lost") return false;
    if (this.gold < cost) {
      this.events.push({ t: "toast", text: "金幣不夠，還不能升級。", alert: true });
      return false;
    }
    this.gold -= cost;
    this.report.goldSpent += cost;
    this.report.upgrades += 1;
    tower.spent += cost;
    tower.level += 1;
    if (tower.level === 4) {
      tower.branch = branch;
      this.report.branches += 1;
    }
    this.events.push({ t: "upgrade", tower });
    if (tower.kind === "barracks") this.syncSoldiers(tower, false);
    return true;
  }

  /** 可以跟這座塔合體的塔（同種、同級、合完不超過第 3 級） */
  mergeTargets(tower: Tower): Tower[] {
    if (tower.level >= MAX_MERGE_LEVEL) return [];
    return this.towers.filter((t) => t !== tower && t.kind === tower.kind && t.level === tower.level);
  }

  /** source 併進 target：target 升一級、不用花錢，source 消失 */
  merge(source: Tower, target: Tower): boolean {
    if (!this.mergeTargets(source).includes(target)) return false;
    const idx = this.towers.indexOf(source);
    this.towers.splice(idx, 1);
    this.removeSoldiersOf(source);
    target.level += 1;
    target.spent += source.spent;
    target.kills += source.kills;
    this.report.merges += 1;
    this.events.push({ t: "merge", tower: target, removed: source });
    if (target.kind === "barracks") this.syncSoldiers(target, false);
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
    this.removeSoldiersOf(tower);
    this.gold += refund;
    this.report.sold += 1;
    this.events.push({ t: "sell", tower, refund });
  }

  /** 改兵營集合點（要在路旁、範圍內） */
  setRally(tower: Tower, x: number, z: number): boolean {
    if (tower.kind !== "barracks") return false;
    const near = this.nearestPathPoint(x, z);
    if (Math.hypot(near.p.x - tower.x, near.p.z - tower.z) > this.stats(tower).range + 0.5) {
      this.events.push({ t: "toast", text: "集合點太遠了，要在兵營的範圍圈裡。", alert: true });
      return false;
    }
    tower.rally = near.p;
    for (const d of this.defenders) {
      if (d.towerId !== tower.id) continue;
      const off = SOLDIER_OFFSETS[d.slot % 3];
      d.homeX = near.p.x + off[0];
      d.homeZ = near.p.z + off[1];
      this.release(d);
    }
    return true;
  }

  /* ------------------------------ 士兵、英雄、援軍 ------------------------------ */

  private makeDefender(kind: DefenderKind, towerId: number, slot: number, at: Vec2, s: SoldierStats, look = ""): Defender {
    return {
      id: this.nextId++,
      kind,
      towerId,
      slot,
      x: at.x,
      z: at.z,
      homeX: at.x,
      homeZ: at.z,
      hp: s.hp,
      maxHp: s.hp,
      armor: s.armor,
      dmgMin: s.dmgMin,
      dmgMax: s.dmgMax,
      atkRate: s.atkRate,
      atkCd: 0,
      regen: s.regen,
      targetId: 0,
      dead: false,
      respawnIn: 0,
      life: Infinity,
      facing: 0,
      swing: 0,
      moving: false,
      ordered: false,
      look,
      stunned: 0,
    };
  }

  /** 兵營蓋好或升級：補齊士兵、換上新的數值 */
  private syncSoldiers(tower: Tower, fresh: boolean): void {
    const base = this.stats(tower).soldiers!;
    const st = { ...base, hp: Math.round(base.hp * this.mods.soldierHp) };
    const rally = tower.rally ?? { x: tower.x, z: tower.z };
    const look = `${tower.level}-${tower.branch ?? ""}`;
    const mine = this.defenders.filter((d) => d.towerId === tower.id);
    for (let i = 0; i < st.count; i++) {
      const off = SOLDIER_OFFSETS[i % 3];
      let d = mine.find((m) => m.slot === i);
      if (!d) {
        d = this.makeDefender("soldier", tower.id, i, { x: tower.x, z: tower.z }, st, look);
        d.homeX = rally.x + off[0];
        d.homeZ = rally.z + off[1];
        this.defenders.push(d);
      } else {
        const ratio = d.hp / d.maxHp;
        Object.assign(d, { maxHp: st.hp, armor: st.armor, dmgMin: st.dmgMin, dmgMax: st.dmgMax, atkRate: st.atkRate, regen: st.regen, look });
        if (!d.dead) d.hp = Math.max(1, st.hp * Math.max(ratio, fresh ? 1 : 0.6));
      }
      this.events.push({ t: "defSpawn", def: d });
    }
  }

  private removeSoldiersOf(tower: Tower): void {
    for (const d of this.defenders) {
      if (d.towerId === tower.id) {
        this.release(d);
        this.events.push({ t: "defRemove", def: d });
      }
    }
    this.defenders = this.defenders.filter((d) => d.towerId !== tower.id);
  }

  private release(d: Defender): void {
    if (d.targetId) {
      const e = this.enemies.find((x) => x.id === d.targetId);
      if (e && e.blockedBy === d.id) e.blockedBy = 0;
    }
    d.targetId = 0;
  }

  /** 英雄走到 (x, z)，到了就守在那裡 */
  commandHero(x: number, z: number): boolean {
    const h = this.hero;
    if (h.dead) {
      this.events.push({ t: "toast", text: `英雄倒下了，${Math.ceil(h.respawnIn)} 秒後回來。`, alert: true });
      return false;
    }
    const hw = (this.cols * TILE) / 2;
    const hd = (this.rows * TILE) / 2;
    h.homeX = Math.max(-hw, Math.min(hw, x));
    h.homeZ = Math.max(-hd, Math.min(hd, z));
    this.release(h);
    h.ordered = true;
    return true;
  }

  castHeroSkill(): boolean {
    const h = this.hero;
    if (this.phase !== "running" || h.dead || this.heroSkillCd > 0) return false;
    this.heroSkillCd = HERO.skillCooldown * this.mods.spellCd;
    h.swing = 0.6;
    this.events.push({ t: "heroSkill", x: h.x, z: h.z });
    this.report.heroSkills += 1;
    for (const e of this.enemies) {
      if (e.dead || e.leaked) continue;
      if ((e.x - h.x) ** 2 + (e.z - h.z) ** 2 <= HERO.skillRadius ** 2) this.damage(e, HERO.skillDamage * this.mods.hero, "true", 0, 0, "hero");
    }
    return true;
  }

  private walk(d: Defender, tx: number, tz: number, speed: number, dt: number, stopAt: number): boolean {
    const dx = tx - d.x;
    const dz = tz - d.z;
    const dist = Math.hypot(dx, dz);
    if (dist <= stopAt) {
      d.moving = false;
      return true;
    }
    const step = Math.min(dist - stopAt, speed * dt);
    d.x += (dx / dist) * step;
    d.z += (dz / dist) * step;
    d.facing = Math.atan2(dx, dz);
    d.moving = true;
    return false;
  }

  private updateDefenders(dt: number): void {
    for (const d of this.defenders) {
      if (d.swing > 0) d.swing = Math.max(0, d.swing - dt);
      const speed = d.kind === "hero" ? HERO.speed : 3.2;
      if (d.dead) {
        if (d.kind === "militia") continue;
        d.respawnIn -= dt;
        if (d.respawnIn <= 0) {
          d.dead = false;
          d.hp = d.maxHp;
          if (d.kind === "hero") {
            d.x = this.heroHome.x;
            d.z = this.heroHome.z;
            d.homeX = d.x;
            d.homeZ = d.z;
          } else {
            const t = this.towers.find((x) => x.id === d.towerId);
            if (t) {
              d.x = t.x;
              d.z = t.z;
            }
          }
          this.events.push({ t: "defSpawn", def: d });
        }
        continue;
      }
      if (d.kind === "militia") {
        d.life -= dt;
        if (d.life <= 0) {
          this.release(d);
          d.dead = true;
          this.events.push({ t: "defRemove", def: d });
          continue;
        }
      }

      // 被巨像踏暈：站著不動
      if (d.stunned > 0) {
        d.stunned -= dt;
        d.moving = false;
        continue;
      }

      // 英雄照玩家的指令走路時，不理敵人
      if (d.ordered) {
        if (this.walk(d, d.homeX, d.homeZ, speed, dt, 0.08)) d.ordered = false;
        continue;
      }

      // 目標還有效嗎？
      let target = d.targetId ? this.enemies.find((e) => e.id === d.targetId && !e.dead && !e.leaked) : undefined;
      const leash = d.kind === "hero" ? 4 : 2.8;
      if (target && Math.hypot(target.x - d.homeX, target.z - d.homeZ) > leash) {
        this.release(d);
        target = undefined;
      }
      if (!target) d.targetId = 0;

      if (!target) {
        // 找附近的地面敵人，優先挑還沒被別人擋住的
        const engage = d.kind === "hero" ? 3.0 : 2.3;
        let best: Enemy | undefined;
        let bestScore = Infinity;
        for (const e of this.enemies) {
          if (e.dead || e.leaked || e.def.flying) continue;
          const dh = Math.hypot(e.x - d.homeX, e.z - d.homeZ);
          if (dh > engage) continue;
          const score = dh + (e.blockedBy ? 3 : 0);
          if (score < bestScore) {
            bestScore = score;
            best = e;
          }
        }
        if (best) {
          target = best;
          d.targetId = best.id;
        }
      }

      if (target) {
        this.walk(d, target.x, target.z, speed, dt, 0.85);
        d.facing = Math.atan2(target.x - d.x, target.z - d.z);
        const dist = Math.hypot(target.x - d.x, target.z - d.z);
        if (dist < 1.4 && !target.blockedBy) target.blockedBy = d.id;
        if (dist < 1.25) {
          d.atkCd -= dt;
          if (d.atkCd <= 0) {
            d.atkCd = d.atkRate;
            d.swing = 0.35;
            this.damage(target, Math.round(d.dmgMin + this.rng() * (d.dmgMax - d.dmgMin)), "physical", 0, 0, d.kind === "hero" ? "hero" : d.kind === "militia" ? "spell" : "barracks");
          }
        }
      } else {
        this.walk(d, d.homeX, d.homeZ, speed, dt, 0.1);
        if (d.hp < d.maxHp) d.hp = Math.min(d.maxHp, d.hp + d.regen * dt);
      }
    }
    // 援軍時間到就拿掉
    if (this.defenders.some((d) => d.kind === "militia" && d.dead)) {
      this.defenders = this.defenders.filter((d) => !(d.kind === "militia" && d.dead));
    }
  }

  private hurtDefender(d: Defender, raw: number): void {
    const amount = Math.max(1, Math.round(raw * (1 - d.armor)));
    d.hp -= amount;
    this.events.push({ t: "defHurt", def: d, amount });
    if (d.hp > 0) return;
    d.hp = 0;
    d.dead = true;
    d.moving = false;
    this.release(d);
    if (d.kind === "hero") {
      d.respawnIn = HERO.respawn;
      d.ordered = false;
      this.events.push({ t: "toast", text: `${HERO.name}倒下了，${HERO.respawn} 秒後回到城門。`, alert: true });
    } else if (d.kind === "soldier") {
      const t = this.towers.find((x) => x.id === d.towerId);
      d.respawnIn = t ? this.stats(t).soldiers!.respawn : 9;
    }
    this.events.push({ t: "defDie", def: d });
  }

  /* ------------------------------ 法術 ------------------------------ */

  castSpell(id: SpellId, x = 0, z = 0): boolean {
    if (this.phase !== "running") {
      this.events.push({ t: "toast", text: "開戰後才能用法術。", alert: true });
      return false;
    }
    if (this.spellCd[id] > 0) return false;
    const def = SPELLS[id];
    if (id === "reinforce") {
      const near = this.nearestPathPoint(x, z);
      if (near.d > TILE * 1.2) {
        this.events.push({ t: "toast", text: "援軍要放在路上。", alert: true });
        return false;
      }
      for (let i = 0; i < MILITIA.count; i++) {
        const m = this.makeDefender("militia", 0, i, { x: near.p.x + (i ? 0.6 : -0.6), z: near.p.z }, {
          count: 1, hp: MILITIA.hp, dmgMin: MILITIA.dmgMin, dmgMax: MILITIA.dmgMax, armor: MILITIA.armor, atkRate: 1, regen: 0, respawn: 0,
        });
        m.life = MILITIA.life;
        this.defenders.push(m);
        this.events.push({ t: "defSpawn", def: m });
      }
      x = near.p.x;
      z = near.p.z;
    } else if (id === "meteor") {
      for (let i = 0; i < 5; i++) {
        const a = this.rng() * Math.PI * 2;
        const r = i === 0 ? 0 : 0.6 + this.rng() * 1.4;
        this.meteors.push({ x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, at: this.time + 0.7 + i * 0.22 });
      }
    } else if (id === "freeze") {
      for (const e of this.enemies) {
        if (e.dead || e.leaked) continue;
        e.slowTimer = Math.max(e.slowTimer, 4.5);
        e.slowFactor = Math.min(e.slowFactor, 0.2);
      }
    } else if (id === "heal") {
      if (this.lives >= this.maxLives) {
        this.events.push({ t: "toast", text: "城門是滿的，不用修。", alert: true });
        return false;
      }
      this.lives = Math.min(this.maxLives, this.lives + 3);
    } else if (id === "judge") {
      const targets = this.enemies.filter((e) => !e.dead && !e.leaked).sort((a, b) => this.remaining(a) - this.remaining(b)).slice(0, 12);
      if (!targets.length) {
        this.events.push({ t: "toast", text: "場上沒有敵人。", alert: true });
        return false;
      }
      this.events.push({ t: "thunder", points: targets.map((e) => ({ x: e.x, z: e.z })) });
      for (const e of targets) this.damage(e, 160, "true", 0, 0, "spell");
    }
    this.spellCd[id] = def.cooldown * this.mods.spellCd;
    this.report.spells[id] = (this.report.spells[id] ?? 0) + 1;
    this.events.push({ t: "spell", spell: id, x, z });
    return true;
  }

  /* ------------------------------ 波次 ------------------------------ */

  /** 開始下一波；倒數中提早叫波可拿獎金 */
  callNextWave(): void {
    if (this.phase === "won" || this.phase === "lost") return;
    if (this.wave >= this.totalWaves) return;
    if (this.phase === "running" && this.nextWaveIn === null) return;
    let early = 0;
    if (this.phase === "running" && this.nextWaveIn !== null) {
      early = Math.ceil(this.nextWaveIn) * 2;
      this.gold += early;
      this.report.goldEarned += early;
    }
    this.startWave(early);
  }

  /** 第 n 波（從 1 起）的內容；無盡模式打完關卡原本的波次後自動產生 */
  waveDef(n: number): WaveDef {
    if (n <= this.level.waves.length) return this.level.waves[n - 1];
    return this.endlessWave(n);
  }

  /** 無盡模式：照這一章的敵人隨機組一波，越後面越多、越硬，每 5 波一隻首領 */
  private endlessWave(n: number): WaveDef {
    const ch = this.level.chapter;
    const pool = CHAPTER_ENEMIES[ch];
    const extra = n - this.level.waves.length;
    const hpMult = 1.1 * Math.pow(1.13, extra);
    const groups: WaveGroup[] = [];
    const nGroups = 2 + Math.min(3, Math.floor(extra / 3));
    for (let i = 0; i < nGroups; i++) {
      const kind = pool[Math.floor(this.rng() * pool.length)];
      const def = ENEMIES[kind];
      const cheap = def.hp < 150;
      const count = Math.round((cheap ? 8 : 3) + extra * (cheap ? 0.8 : 0.35));
      const elite = this.rng() < 0.2 + extra * 0.02 ? ELITE_ORDER[Math.floor(this.rng() * ELITE_ORDER.length)] : undefined;
      groups.push({ kind, count, interval: cheap ? 0.6 : 1.6, delay: i * 3, path: Math.floor(this.rng() * this.paths.length), hpMult, elite });
    }
    if (extra % 5 === 0) groups.push({ kind: CHAPTER_BOSS[ch], count: 1 + Math.floor(extra / 15), interval: 6, delay: 2, hpMult: 1 + extra * 0.08 });
    const weathers: Weather[] = ["clear", "clear", "fog", "bloodmoon"];
    const weather = ch === 1 ? "clear" : weathers[Math.floor(this.rng() * weathers.length)];
    return { reward: 120 + extra * 12, tip: extra % 5 === 0 ? "無盡模式：首領帶隊進攻！" : `無盡模式第 ${n} 波。`, groups, weather };
  }

  private startWave(early: number): void {
    this.phase = "running";
    this.wave += 1;
    this.bestWave = Math.max(this.bestWave, this.wave);
    this.report.livesByWave.push(this.lives);
    this.report.leaksByWave.push(0);
    const def: WaveDef = this.waveDef(this.wave);
    const weather = def.weather ?? "clear";
    if (weather !== this.weather) {
      this.weather = weather;
      this.events.push({ t: "weather", weather });
    }
    // 獎金在這一波出完、場上屬於這一波的敵人清空後發
    for (const g of def.groups) {
      for (let i = 0; i < g.count; i++) {
        // 難度：普通和困難會隨機冒出精英
        let elite: EliteKind | null = g.elite ?? null;
        if (!elite && !ENEMIES[g.kind].boss && this.wave > 2 && this.rng() < this.mods.eliteChance) elite = ELITE_ORDER[Math.floor(this.rng() * ELITE_ORDER.length)];
        this.spawnQueue.push({ at: this.waveClock + g.delay + i * g.interval, kind: g.kind, path: g.path ?? 0, hpMult: g.hpMult ?? 1, elite });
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
    for (const k of Object.keys(this.spellCd) as SpellId[]) this.spellCd[k] = Math.max(0, this.spellCd[k] - dt);
    this.heroSkillCd = Math.max(0, this.heroSkillCd - dt);

    // 出怪
    while (this.spawnQueue.length > 0 && this.spawnQueue[0].at <= this.waveClock) {
      const s = this.spawnQueue.shift()!;
      this.spawnEnemy(s.kind, s.path, s.hpMult, s.elite);
    }
    if (!this.waveSpawningDone && this.spawnQueue.length === 0) {
      this.waveSpawningDone = true;
      const def = this.waveDef(this.wave);
      this.pendingRewards.push({ wave: this.wave, gold: def.reward, lastSpawnId: this.nextId - 1 });
      if (this.wave < this.totalWaves) this.nextWaveIn = NEXT_WAVE_COUNTDOWN;
    }
    if (this.nextWaveIn !== null) {
      this.nextWaveIn -= dt;
      if (this.nextWaveIn <= 0) this.startWave(0);
    }

    this.updateAbilities(dt);
    this.updateEnemies(dt);
    this.updateDefenders(dt);
    this.updateTowers(dt);
    this.updateProjectiles(dt);
    this.updateEffects(dt);

    // 清掉死掉或衝進城門的敵人
    if (this.enemies.some((e) => e.dead || e.leaked)) {
      for (const e of this.enemies) {
        if (!(e.dead || e.leaked) || !e.blockedBy) continue;
        const d = this.defenders.find((x) => x.id === e.blockedBy);
        if (d && d.targetId === e.id) d.targetId = 0;
      }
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
        this.report.goldEarned += r.gold;
        this.events.push({ t: "waveReward", wave: r.wave, gold: r.gold });
      }
    }

    if (this.lives <= 0) {
      this.lives = 0;
      this.phase = "lost";
      this.report.livesByWave.push(0);
      this.nextWaveIn = null;
      this.events.push({ t: "defeat" });
      return;
    }
    if (this.wave >= this.totalWaves && this.waveSpawningDone && this.enemies.length === 0) {
      this.phase = "won";
      this.report.livesByWave.push(this.lives);
      this.events.push({ t: "victory" });
    }
  }

  private spawnEnemy(kind: EnemyKind, path: number, hpMult: number, elite: EliteKind | null = null): void {
    const def = ENEMIES[kind];
    const el = elite ? ELITES[elite] : null;
    if (!this.report.seen.includes(kind)) this.report.seen.push(kind);
    const pi = Math.min(path, this.paths.length - 1);
    const pts = this.paths[pi];
    const hp = Math.round(def.hp * hpMult * this.level.hpScale * this.mods.enemyHp * (el ? el.hpMult : 1));
    const e: Enemy = {
      id: this.nextId++,
      kind,
      def,
      hp,
      maxHp: hp,
      path: pi,
      seg: 0,
      dist: 0,
      x: pts[0].x,
      z: pts[0].z,
      heading: Math.atan2(pts[1].x - pts[0].x, pts[1].z - pts[0].z),
      slowTimer: 0,
      slowFactor: 1,
      stunTimer: 0,
      poisonTimer: 0,
      poisonDps: 0,
      poisonTick: 0,
      blockedBy: 0,
      atkCd: 0.6,
      dead: false,
      leaked: false,
      hitFlash: 0,
      elite,
      speed: def.speed * this.mods.enemySpeed * (el ? el.speedMult : 1),
      armor: Math.min(0.85, def.armor + (el ? el.armorBonus : 0)),
      magicResist: def.magicResist,
      atk: def.atk * (el ? el.atkMult : 1) * Math.sqrt(Math.max(1, hpMult)),
      reward: Math.round(def.reward * this.mods.reward * (el ? el.rewardMult : 1)),
      livesCost: def.livesCost + (el ? el.livesBonus : 0),
      scale: el ? el.scale : 1,
      abilityCd: def.ability === "stomp" || def.ability === "overlord" ? 5 : def.ability === "shock" ? 4 : 2.5,
      abilityStep: 0,
      enraged: false,
      hasted: false,
      stunImmune: 0,
    };
    this.enemies.push(e);
    this.events.push({ t: "spawn", enemy: e });
    if (def.boss) this.events.push({ t: "boss", enemy: e });
  }

  /** 敵人的特殊能力：咒術師的黑火、巨像重踏、鬼王暴怒、鬼新娘加速、牛頭震波 */
  private updateAbilities(dt: number): void {
    for (const e of this.enemies) e.hasted = false;
    for (const e of this.enemies) {
      if (e.dead || e.leaked) continue;
      const ab = e.def.ability;
      if (!ab || ab === "dodge" || ab === "deathburst") continue;
      if (ab === "haste") {
        for (const o of this.enemies) {
          if (o !== e && !o.dead && (o.x - e.x) ** 2 + (o.z - e.z) ** 2 <= 3 * TILE * (3 * TILE)) o.hasted = true;
        }
        continue;
      }
      if (ab === "enrage" || ab === "overlord") {
        if (!e.enraged && e.hp < e.maxHp * 0.5) {
          e.enraged = true;
          e.speed *= 1.6;
          this.events.push({ t: "enrage", enemy: e });
        }
        if (ab === "enrage") continue;
      }
      if (e.stunTimer > 0) continue;
      e.abilityCd -= dt;
      if (e.abilityCd > 0) continue;
      if (ab === "curse") {
        let best: Defender | null = null;
        let bd = 4.5 * 4.5;
        for (const d of this.defenders) {
          if (d.dead) continue;
          const d2 = (d.x - e.x) ** 2 + (d.z - e.z) ** 2;
          if (d2 < bd) {
            bd = d2;
            best = d;
          }
        }
        e.abilityCd = best ? 2.5 : 0.5;
        if (best) {
          this.events.push({ t: "curse", enemy: e, def: best });
          this.hurtDefender(best, 22);
        }
      } else if (ab === "stomp" || (ab === "overlord" && e.abilityStep++ % 2 === 0)) {
        e.abilityCd = ab === "overlord" ? 4.5 : 7;
        const r = 3.5;
        this.events.push({ t: "stomp", enemy: e, r });
        for (const d of this.defenders) {
          if (d.dead || (d.x - e.x) ** 2 + (d.z - e.z) ** 2 > r * r) continue;
          d.stunned = 2;
          this.release(d);
          this.hurtDefender(d, 40);
        }
      } else if (ab === "shock" || ab === "overlord") {
        e.abilityCd = ab === "overlord" ? 4.5 : 5.5;
        const r = 4.5;
        this.events.push({ t: "shock", enemy: e, r });
        for (const t of this.towers) {
          if ((t.x - e.x) ** 2 + (t.z - e.z) ** 2 <= r * r) t.silenced = 1.2;
        }
        for (const p of this.projectiles) {
          if (!p.done && (p.x - e.x) ** 2 + (p.z - e.z) ** 2 <= r * r) p.done = true;
        }
      }
    }
  }

  /** 沿路走 d 距離後的位置 */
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

  /** 現在的移動速度：減速、鬼新娘加速、血月 */
  speedOf(e: Enemy): number {
    let v = e.speed;
    if (e.slowTimer > 0) v *= e.slowFactor;
    if (e.hasted) v *= 1.45;
    if (this.weather === "bloodmoon") v *= 1.3;
    return v;
  }

  /** 塔的實際射程（濃霧 -20%） */
  rangeOf(t: Tower): number {
    return this.stats(t).range * (this.weather === "fog" ? 0.8 : 1);
  }

  /** 離城門還有多遠（選「最前面的敵人」用） */
  remaining(e: Enemy): number {
    return this.pathLengths[e.path] - e.dist;
  }

  private updateEnemies(dt: number): void {
    for (const e of this.enemies) {
      if (e.dead || e.leaked) continue;
      if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
      if (e.stunImmune > 0) e.stunImmune -= dt;
      if (e.def.regen && e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + e.def.regen * dt);
      if (e.poisonTimer > 0) {
        e.poisonTimer -= dt;
        e.poisonTick += dt;
        if (e.poisonTick >= 0.5) {
          e.poisonTick = 0;
          this.damage(e, e.poisonDps * 0.5, "true", 0, 0, "dot");
          if (e.dead) continue;
        }
      }
      if (e.slowTimer > 0) {
        e.slowTimer -= dt;
        if (e.slowTimer <= 0) e.slowFactor = 1;
      }
      if (e.stunTimer > 0) {
        e.stunTimer -= dt;
        continue;
      }

      // 被擋住：停下來互砍
      if (e.blockedBy) {
        const d = this.defenders.find((x) => x.id === e.blockedBy);
        if (!d || d.dead || Math.hypot(d.x - e.x, d.z - e.z) > 1.5) {
          e.blockedBy = 0;
        } else {
          e.heading = Math.atan2(d.x - e.x, d.z - e.z);
          e.atkCd -= dt;
          if (e.atkCd <= 0) {
            e.atkCd = 1;
            this.hurtDefender(d, e.atk);
          }
          continue;
        }
      }

      let move = this.speedOf(e) * dt;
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
        this.lives -= e.livesCost;
        this.leaks += 1;
        const lw = this.report.leaksByWave;
        if (lw.length) lw[lw.length - 1] += e.livesCost;
        this.events.push({ t: "leak", enemy: e });
      }
    }
  }

  private inRange(tw: Tower, range: number, hitsAir: boolean): Enemy[] {
    const r2 = range * range;
    return this.enemies.filter((e) => !e.dead && !e.leaked && (hitsAir || !e.def.flying) && (e.x - tw.x) ** 2 + (e.z - tw.z) ** 2 <= r2);
  }

  private updateTowers(dt: number): void {
    for (const tw of this.towers) {
      const def = TOWERS[tw.kind];
      if (def.mode === "soldiers") continue;
      if (tw.silenced > 0) {
        tw.silenced -= dt;
        continue;
      }
      tw.cd -= dt;
      if (tw.cd > 0) continue;
      const lv = this.stats(tw);
      const range = this.rangeOf(tw);
      const dmgMult = this.mods.towerDmg[tw.kind];

      if (def.mode === "income") {
        tw.cd = lv.fireRate;
        const gold = Math.round((lv.income ?? 0) * this.mods.income);
        this.gold += gold;
        this.report.goldEarned += gold;
        this.events.push({ t: "income", tower: tw, gold });
        if (lv.dmgMax > 0) {
          const hits = this.inRange(tw, range, true);
          if (hits.length) this.events.push({ t: "pulse", tower: tw });
          for (const e of hits) this.damage(e, Math.round((lv.dmgMin + this.rng() * (lv.dmgMax - lv.dmgMin)) * dmgMult), "magic", tw.id);
        }
        continue;
      }

      if (def.mode === "pulse") {
        const hits = this.inRange(tw, range, def.hitsAir);
        if (!hits.length) {
          tw.cd = 0.1;
          continue;
        }
        tw.cd = lv.fireRate;
        this.events.push({ t: "pulse", tower: tw });
        for (const e of hits) {
          let dmg = (lv.dmgMin + this.rng() * (lv.dmgMax - lv.dmgMin)) * dmgMult;
          if (lv.bossBonus && e.def.big) dmg *= 1 + lv.bossBonus;
          this.applyEffects(e, lv);
          this.damage(e, Math.round(dmg), def.damageType, tw.id);
        }
        continue;
      }

      // 射子彈：打最接近城門的敵人
      let best: Enemy | null = null;
      let bestRemain = Infinity;
      for (const e of this.enemies) {
        if (e.dead || e.leaked) continue;
        if (e.def.flying && !def.hitsAir) continue;
        if ((e.x - tw.x) ** 2 + (e.z - tw.z) ** 2 > range * range) continue;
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
      const dmg = (lv.dmgMin + this.rng() * (lv.dmgMax - lv.dmgMin)) * dmgMult;
      const muzzleY = tw.kind === "cannon" ? 1.6 + tw.level * 0.15 : 2.4 + Math.min(tw.level, 3) * 0.35;
      const proj: Projectile = {
        id: this.nextId++,
        kind: tw.kind === "archer" ? "arrow" : tw.kind === "mage" ? "orb" : "shell",
        towerId: tw.id,
        level: tw.level,
        branch: tw.branch,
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
        speed: tw.kind === "archer" ? 24 : 15,
        damage: Math.round(dmg),
        dmgType: def.damageType,
        stats: lv,
        done: false,
      };
      if (proj.kind === "shell") {
        const d0 = Math.hypot(best.x - tw.x, best.z - tw.z);
        proj.flight = 0.55 + d0 * 0.06;
        const moving = best.blockedBy || best.stunTimer > 0 ? 0 : 1;
        const speed = this.speedOf(best) * moving;
        const ahead = this.pointAlong(best.path, Math.min(this.pathLengths[best.path], best.dist + speed * proj.flight));
        proj.tx = moving ? ahead.x : best.x;
        proj.tz = moving ? ahead.z : best.z;
      }
      this.projectiles.push(proj);
      this.events.push({ t: "fire", tower: tw, proj });
    }
  }

  /** 減速、暈眩、中毒 */
  private applyEffects(e: Enemy, lv: TowerLevel): void {
    if (lv.slow) {
      e.slowTimer = Math.max(e.slowTimer, lv.slow.dur);
      e.slowFactor = Math.min(e.slowFactor, lv.slow.factor);
    }
    if (lv.stun && e.stunImmune <= 0 && (lv.stunChance === undefined || this.rng() < lv.stunChance)) {
      // 首領只暈一半；暈完有 1.5 秒不會再被暈
      const dur = lv.stun * (e.def.boss ? 0.5 : 1);
      e.stunTimer = Math.max(e.stunTimer, dur);
      e.stunImmune = dur + 1.5;
    }
    if (lv.poison) {
      e.poisonTimer = Math.max(e.poisonTimer, lv.poison.dur);
      e.poisonDps = Math.max(e.poisonDps, lv.poison.dps);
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
          this.explode(p, p.tx, p.tz, false);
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
        const lv = p.stats;
        if (p.kind === "orb" && lv.splash > 0) {
          this.explode(p, p.tx, p.tz, true);
          continue;
        }
        if (target && target.def.ability === "dodge" && p.kind === "arrow" && this.rng() < 0.25) {
          this.events.push({ t: "dodge", enemy: target });
          continue;
        }
        if (target) {
          this.applyEffects(target, lv);
          this.damage(target, p.damage, p.dmgType, p.towerId, lv.armorPierce ?? 0);
          if (lv.chain) this.chain(target, p, lv.chain);
        }
        this.events.push({ t: "hit", proj: p, x: p.tx, z: p.tz });
      } else {
        p.x += (dx / d) * move;
        p.y += (dy / d) * move;
        p.z += (dz / d) * move;
      }
    }
  }

  /** 雷鏈：從第一個目標跳到附近的敵人，每跳一次傷害打七折 */
  private chain(from: Enemy, p: Projectile, count: number): void {
    const hit = new Set<number>([from.id]);
    const points: Vec2[] = [{ x: from.x, z: from.z }];
    let cur = from;
    let dmg = p.damage;
    for (let i = 0; i < count; i++) {
      let next: Enemy | undefined;
      let nd = 3.6 * 3.6;
      for (const e of this.enemies) {
        if (e.dead || e.leaked || hit.has(e.id)) continue;
        const d2 = (e.x - cur.x) ** 2 + (e.z - cur.z) ** 2;
        if (d2 < nd) {
          nd = d2;
          next = e;
        }
      }
      if (!next) break;
      dmg = Math.round(dmg * 0.7);
      hit.add(next.id);
      points.push({ x: next.x, z: next.z });
      this.damage(next, dmg, "magic", p.towerId);
      cur = next;
    }
    if (points.length > 1) this.events.push({ t: "chain", points });
  }

  private explode(p: Projectile, x: number, z: number, hitsAir: boolean): void {
    this.events.push({ t: "hit", proj: p, x, z });
    const lv = p.stats;
    const r2 = lv.splash * lv.splash;
    for (const e of this.enemies) {
      if (e.dead || e.leaked || (e.def.flying && !hitsAir)) continue;
      const d2 = (e.x - x) ** 2 + (e.z - z) ** 2;
      if (d2 > r2) continue;
      if (e.def.ability === "dodge" && p.kind === "shell" && this.rng() < 0.25) {
        this.events.push({ t: "dodge", enemy: e });
        continue;
      }
      // 爆心滿傷，邊緣剩六成
      const falloff = 1 - 0.4 * Math.sqrt(d2 / r2);
      this.applyEffects(e, lv);
      this.damage(e, Math.round(p.damage * falloff), p.dmgType, p.towerId);
    }
    if (lv.burn) {
      const zone: BurnZone = { id: this.nextId++, x, z, r: lv.splash * 0.7, dps: lv.burn.dps, t: lv.burn.dur, tick: 0 };
      this.burns.push(zone);
      this.events.push({ t: "burn", zone });
    }
  }

  private updateEffects(dt: number): void {
    // 地上的火
    for (const b of this.burns) {
      b.t -= dt;
      b.tick += dt;
      if (b.tick >= 0.5) {
        b.tick = 0;
        for (const e of this.enemies) {
          if (e.dead || e.leaked || e.def.flying) continue;
          if ((e.x - b.x) ** 2 + (e.z - b.z) ** 2 <= b.r * b.r) this.damage(e, b.dps * 0.5, "true", 0, 0, "dot");
        }
      }
    }
    if (this.burns.some((b) => b.t <= 0)) this.burns = this.burns.filter((b) => b.t > 0);
    // 火雨
    if (this.meteors.length) {
      const due = this.meteors.filter((m) => m.at <= this.time);
      if (due.length) {
        this.meteors = this.meteors.filter((m) => m.at > this.time);
        for (const m of due) {
          this.events.push({ t: "meteor", x: m.x, z: m.z });
          for (const e of this.enemies) {
            if (e.dead || e.leaked || e.def.flying) continue;
            if ((e.x - m.x) ** 2 + (e.z - m.z) ** 2 <= 2.2 * 2.2) this.damage(e, 110, "true", 0, 0, "spell");
          }
        }
      }
    }
  }

  damage(e: Enemy, raw: number, type: DamageType, towerId = 0, pierce = 0, src?: DmgSource): void {
    if (e.dead || e.leaked) return;
    let amount = raw;
    if (type === "physical") amount = raw * (1 - e.armor * (1 - pierce));
    else if (type === "magic") amount = raw * (1 - e.magicResist);
    amount = Math.max(1, Math.round(amount));
    const source: DmgSource = src ?? this.towers.find((t) => t.id === towerId)?.kind ?? "dot";
    this.report.damage[source] = (this.report.damage[source] ?? 0) + Math.min(amount, Math.max(0, e.hp));
    e.hp -= amount;
    e.hitFlash = 0.15;
    this.events.push({ t: "damage", enemy: e, amount, dmgType: type });
    if (e.hp <= 0) {
      e.dead = true;
      this.gold += e.reward;
      this.kills += 1;
      const rp = this.report;
      rp.goldEarned += e.reward;
      rp.killsByKind[e.kind] = (rp.killsByKind[e.kind] ?? 0) + 1;
      if (e.elite) rp.elitesKilled += 1;
      if (e.def.boss) rp.bossesKilled.push(e.kind);
      if (e.blockedBy) {
        const d = this.defenders.find((x) => x.id === e.blockedBy);
        if (d && d.targetId === e.id) d.targetId = 0;
      }
      const tw = this.towers.find((t) => t.id === towerId);
      if (tw) tw.kills += 1;
      if (e.def.ability === "deathburst") {
        this.events.push({ t: "stomp", enemy: e, r: 1.8 });
        for (const d of this.defenders) {
          if (!d.dead && (d.x - e.x) ** 2 + (d.z - e.z) ** 2 <= 1.8 * 1.8) this.hurtDefender(d, 30);
        }
      }
      this.events.push({ t: "die", enemy: e, reward: e.reward });
    }
  }

  drainEvents(): BattleEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }
}
