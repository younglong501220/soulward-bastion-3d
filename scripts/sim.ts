// 模擬整關：簡單的電腦玩家照固定策略蓋塔、升級，看能不能守住。用法：npx tsx scripts/sim.ts [策略]
import { Battle } from "../src/game/core/battle";
import { LEVELS } from "../src/game/data/levels";
import { TOWERS, type TowerKind } from "../src/game/data/towers";

function seeded(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const level = { ...LEVELS[0], hpScale: Number(process.env.HP ?? LEVELS[0].hpScale) };
const randomSpots = process.env.RAND === '1';
const mix: TowerKind[] = (process.argv[2] ?? "archer,barracks,mage,cannon,frost,general,archer,mage").split(",") as TowerKind[];
const results: string[] = [];
for (let seed = 1; seed <= 5; seed++) {
  const b = new Battle(level, seeded(seed));
  // 每個空地格算它的射程內有多少路格，挑最好的位置
  const spots: Array<{ c: number; r: number; score: number }> = [];
  for (let r = 0; r < b.rows; r++)
    for (let c = 0; c < b.cols; c++) {
      if (b.cellType(c, r) !== 0) continue;
      let score = 0;
      for (let rr = 0; rr < b.rows; rr++)
        for (let cc = 0; cc < b.cols; cc++)
          if (b.cellType(cc, rr) === 1 && (cc - c) ** 2 + (rr - r) ** 2 <= 6.5) score++;
      spots.push({ c, r, score });
    }
  spots.sort((a, b2) => b2.score - a.score);
  if (randomSpots) { const rr = seeded(seed * 7); const good = spots.slice(0, Math.floor(spots.length * Number(process.env.TOP ?? 0.4))); spots.length = 0; spots.push(...good.sort(() => rr() - 0.5)); }
  let built = 0;
  b.callNextWave();
  const dt = 1 / 30;
  let guard = 0;
  while (b.phase === "running" && guard++ < 30 * 60 * 15) {
    // 策略：先蓋到 mix 用完，再升級最低級的塔
    if (built < mix.length) {
      const kind = mix[built];
      if (b.gold >= TOWERS[kind].levels[0].cost) {
        const spot = spots.find((s) => b.canBuildAt(s.c, s.r))!;
        if (b.build(kind, spot.c, spot.r)) built++;
        else built++;
      }
    } else {
      const maxLv = Number(process.env.MAXLV ?? 4);
      const low = [...b.towers].filter((t) => t.level < maxLv).sort((a, c) => a.level - c.level)[0];
      const br = ((low?.id ?? 0) % 2) as 0 | 1;
      const cost = low ? b.upgradeCost(low, br) : null;
      if (low && cost !== null && b.gold >= cost + 20) b.upgrade(low, br);
      else if (!low && b.gold >= 150) {
        const kind = mix[built % mix.length];
        const spot = spots.find((s) => b.canBuildAt(s.c, s.r));
        if (spot && b.build(kind, spot.c, spot.r)) built++;
      }
    }
    b.step(dt);
    b.drainEvents();
  }
  results.push(`seed ${seed}: ${b.phase} wave ${b.wave}/${b.totalWaves} lives ${b.lives}/${b.maxLives} towers ${b.towers.map((t) => t.kind.slice(0,2) + t.level).join(" ")} heroDead ${b.hero.dead} gold ${b.gold} t=${b.time.toFixed(0)}s`);
}
console.log(mix.join(","));
console.log(results.join("\n"));
