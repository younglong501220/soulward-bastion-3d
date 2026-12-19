import { Lock, Trophy, X } from "lucide-react";
import { ACHIEVEMENTS, ACH_GROUPS } from "../game/data/achievements";
import type { Progress } from "../game/save";

export function AchievementsModal({ progress, onClose }: { progress: Progress; onClose: () => void }) {
  const done = ACHIEVEMENTS.filter((a) => progress.achievements[a.id]).length;
  const l = progress.life;
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="panel modal-card codex-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="成就">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#ffe9a8]"><Trophy className="h-5 w-5" />成就</h2>
            <p className="text-xs opacity-80">已達成 {done}／{ACHIEVEMENTS.length}。打完一場會自動檢查。</p>
          </div>
          <button type="button" className="icon-x" onClick={onClose} aria-label="關閉"><X className="h-4 w-4" /></button>
        </div>
        <div className="report-tiles mt-3">
          <Tile label="出戰" value={l.battles} />
          <Tile label="勝利" value={l.wins} />
          <Tile label="擊倒敵人" value={l.kills} />
          <Tile label="擊倒精英" value={l.elites} />
          <Tile label="蓋過的塔" value={l.built} />
          <Tile label="施放法術" value={l.spells} />
        </div>
        <div className="codex-body mt-3 flex flex-col gap-3">
          {ACH_GROUPS.map((g) => (
            <section key={g}>
              <h3 className="mb-1.5 text-sm font-bold text-[#ffe9a8]">{g}</h3>
              <div className="grid gap-1.5 sm:grid-cols-2">
                {ACHIEVEMENTS.filter((a) => a.group === g).map((a) => {
                  const at = progress.achievements[a.id];
                  const prog = !at && a.progress ? a.progress(progress) : null;
                  return (
                    <div key={a.id} className={`ach-row ${at ? "ach-row-done" : "ach-row-locked"}`}>
                      {at ? <Trophy className="h-5 w-5 shrink-0 text-[#ffd66b]" /> : <Lock className="h-5 w-5 shrink-0 opacity-60" />}
                      <span className="min-w-0 flex-1">
                        <b className="block text-sm">{a.name}</b>
                        <span className="block text-xs opacity-80">{a.desc}</span>
                        {at ? (
                          <span className="block text-[11px] opacity-65">{new Date(at).toLocaleDateString("zh-TW")} 達成</span>
                        ) : prog ? (
                          <>
                            <span className="ach-prog"><span style={{ width: `${Math.min(100, (prog[0] / prog[1]) * 100)}%` }} /></span>
                            <span className="block text-[11px] opacity-65 tabular-nums">{prog[0]}／{prog[1]}</span>
                          </>
                        ) : null}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="report-tile">
      <span className="text-[11px] opacity-75">{label}</span>
      <b className="text-base tabular-nums">{value.toLocaleString("zh-TW")}</b>
    </div>
  );
}
