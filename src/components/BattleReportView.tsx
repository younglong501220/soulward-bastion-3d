import { Coins, Hammer, Skull, Sparkles, Timer } from "lucide-react";
import type { BattleReport, DmgSource } from "../game/core/battle";
import { ENEMIES, type EnemyKind } from "../game/data/enemies";
import { TOWERS, TOWER_ORDER } from "../game/data/towers";

const SOURCE_INFO: Record<DmgSource, { name: string; color: string }> = {
  ...(Object.fromEntries(TOWER_ORDER.map((k) => [k, { name: TOWERS[k].name, color: TOWERS[k].color }])) as Record<string, { name: string; color: string }>),
  hero: { name: "英雄", color: "#ffd66b" },
  spell: { name: "法術與援軍", color: "#7fb4ff" },
  dot: { name: "中毒與燃燒", color: "#9be36b" },
} as Record<DmgSource, { name: string; color: string }>;

function fmt(n: number): string {
  return n >= 10000 ? `${(n / 1000).toFixed(1)}k` : n.toLocaleString("zh-TW");
}

/** 一場的戰報：數字、各來源傷害長條圖、每波城門耐久折線 */
export function BattleReportView({ report, time, kills, maxLives }: { report: BattleReport; time: number; kills: number; maxLives: number }) {
  const dmg = (Object.entries(report.damage) as [DmgSource, number][]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const total = dmg.reduce((a, [, v]) => a + v, 0) || 1;
  const top = dmg[0]?.[1] ?? 1;
  const spells = Object.values(report.spells).reduce((a, b) => a + (b ?? 0), 0);
  const killed = (Object.entries(report.killsByKind) as [EnemyKind, number][]).sort((a, b) => b[1] - a[1]);
  const mm = Math.floor(time / 60);
  const ss = Math.floor(time % 60);

  // 城門耐久折線
  const lives = report.livesByWave;
  const W = 300;
  const H = 90;
  const n = Math.max(1, lives.length - 1);
  const pts = lives.map((v, i) => [8 + (i / n) * (W - 16), 8 + (1 - v / Math.max(1, maxLives)) * (H - 24)] as const);
  const leakMax = Math.max(1, ...report.leaksByWave);

  return (
    <div className="report text-left">
      <div className="report-tiles">
        <Tile icon={<Skull className="h-4 w-4" />} label="擊倒" value={fmt(kills)} sub={report.elitesKilled ? `精英 ${report.elitesKilled}` : undefined} />
        <Tile icon={<Coins className="h-4 w-4" />} label="賺到金幣" value={fmt(report.goldEarned)} sub={`花掉 ${fmt(report.goldSpent)}`} />
        <Tile icon={<Hammer className="h-4 w-4" />} label="蓋塔／升級" value={`${report.built}／${report.upgrades}`} sub={report.merges ? `合體 ${report.merges}` : undefined} />
        <Tile icon={<Sparkles className="h-4 w-4" />} label="法術" value={String(spells)} sub={report.heroSkills ? `英雄技能 ${report.heroSkills}` : undefined} />
        <Tile icon={<Timer className="h-4 w-4" />} label="用時" value={`${mm}:${String(ss).padStart(2, "0")}`} />
      </div>

      <h3 className="report-h">誰打出最多傷害</h3>
      {dmg.length === 0 ? (
        <p className="text-xs opacity-70">這場還沒打出傷害。</p>
      ) : (
        <div className="flex flex-col gap-1.5">
          {dmg.map(([src, v]) => (
            <div key={src} className="report-bar-row">
              <span className="w-20 shrink-0 truncate text-xs">{SOURCE_INFO[src].name}</span>
              <span className="report-bar-track">
                <span className="report-bar" style={{ width: `${Math.max(2, (v / top) * 100)}%`, background: SOURCE_INFO[src].color }} />
              </span>
              <span className="w-16 shrink-0 text-right text-xs tabular-nums">{Math.round((v / total) * 100)}%</span>
            </div>
          ))}
        </div>
      )}

      {lives.length > 1 && (
        <>
          <h3 className="report-h">每一波的城門耐久</h3>
          <svg viewBox={`0 0 ${W} ${H}`} className="report-chart" role="img" aria-label="每一波結束時的城門耐久">
            <line x1="8" x2={W - 8} y1={H - 16} y2={H - 16} stroke="rgba(255,233,168,0.25)" />
            {report.leaksByWave.map((l, i) =>
              l > 0 ? (
                <rect key={i} x={8 + (i / n) * (W - 16) + 1} width={Math.max(3, (W - 16) / n - 2)} y={H - 16 - (l / leakMax) * 22} height={(l / leakMax) * 22} fill="rgba(255,107,107,0.55)" />
              ) : null,
            )}
            <polyline points={pts.map(([x, y]) => `${x},${y}`).join(" ")} fill="none" stroke="#ffd66b" strokeWidth="2" strokeLinejoin="round" />
            {pts.map(([x, y], i) => (
              <circle key={i} cx={x} cy={y} r="2.4" fill="#ffd66b" />
            ))}
            <text x="8" y={H - 3} fontSize="9" fill="rgba(243,234,210,0.7)">第 1 波</text>
            <text x={W - 8} y={H - 3} fontSize="9" fill="rgba(243,234,210,0.7)" textAnchor="end">結束</text>
          </svg>
          <p className="text-[11px] opacity-70">黃線是城門耐久，紅柱是那一波漏掉的耐久。</p>
        </>
      )}

      {killed.length > 0 && (
        <>
          <h3 className="report-h">擊倒的敵人</h3>
          <div className="flex flex-wrap gap-1.5">
            {killed.map(([k, v]) => (
              <span key={k} className={`report-chip ${ENEMIES[k].boss ? "report-chip-boss" : ""}`}>
                {ENEMIES[k].name} × {v}
              </span>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function Tile({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="report-tile">
      <span className="flex items-center gap-1 text-[11px] opacity-80">{icon}{label}</span>
      <b className="text-lg leading-tight tabular-nums">{value}</b>
      {sub && <span className="text-[11px] opacity-70">{sub}</span>}
    </div>
  );
}
