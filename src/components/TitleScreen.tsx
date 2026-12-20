import { BookOpen, Settings as SettingsIcon, Infinity as InfinityIcon, Lock, Trophy, Minus, Music, Play, Plus, RotateCcw, Sparkles, Star, Swords, Volume2, VolumeX, X } from "lucide-react";
import { lazy, Suspense, useState } from "react";
import { CHAPTER_NAMES, previousLevel, type LevelDef } from "../game/data/levels";
import { DIFFICULTIES, DIFFICULTY_ORDER, TALENTS, TALENT_ORDER, talentPoints, talentSpent, type TalentId, type TalentRanks } from "../game/data/meta";
import type { Progress, Settings } from "../game/save";
import { MusicPanel } from "./MusicPanel";
import { SettingsPanel } from "./SettingsPanel";
import { AchievementsModal } from "./AchievementsModal";
import { ACHIEVEMENTS } from "../game/data/achievements";
// 圖鑑要用 3D 拍縮圖，等打開時才載入
const CodexModal = lazy(() => import("./CodexModal"));

interface Props {
  levels: LevelDef[];
  progress: Progress;
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
  onStart: (level: LevelDef, endless: boolean) => void;
  onTalents: (t: TalentRanks) => void;
}

export function TitleScreen({ levels, progress, settings, onSettings, onStart, onTalents }: Props) {
  const chapters = [1, 2, 3, 4] as const;
  const [showTalents, setShowTalents] = useState(false);
  const [showMusic, setShowMusic] = useState(false);
  const [showCodex, setShowCodex] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showAch, setShowAch] = useState(false);
  const achDone = ACHIEVEMENTS.filter((a) => progress.achievements[a.id]).length;
  const points = talentPoints(progress.stars);
  const left = points - talentSpent(progress.talents);
  const unlocked = (lv: LevelDef) => {
    if (!lv.ready) return false;
    const prev = previousLevel(lv.id);
    return !prev || (progress.stars[prev.id] ?? 0) > 0;
  };

  return (
    <main className="title-bg relative min-h-full w-full overflow-y-auto">
      <div className="mx-auto flex max-w-5xl flex-col gap-5 px-4 py-6 sm:py-10">
        <header>
          <div className="flex items-center justify-between gap-2">
            <p className="min-w-0 text-[11px] tracking-[0.25em] text-[#e9d9a8]/80 sm:text-xs sm:tracking-[0.35em]">SOULWARD BASTION 3D</p>
          <div className="flex shrink-0 gap-1.5">
          <button type="button" className="hud-btn" onClick={() => setShowSettings(true)} aria-label="設定" title="設定">
            <SettingsIcon className="h-5 w-5" />
          </button>
          <button type="button" className="hud-btn" onClick={() => setShowMusic(true)} aria-label="音樂設定" title="音樂">
            <Music className="h-5 w-5" />
          </button>
          <button
            type="button"
            className="hud-btn shrink-0"
            onClick={() => onSettings({ muted: !settings.muted })}
            aria-label={settings.muted ? "打開聲音" : "關掉聲音"}
            title={settings.muted ? "打開聲音" : "關掉聲音"}
          >
            {settings.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
          </div>
          </div>
          <h1 className="title-logo mt-1 text-4xl font-black sm:text-6xl">鎮魂堡壘 3D</h1>
          <p className="mt-2 max-w-xl text-sm text-[#f3ead2]/85 sm:text-base">
            王國邊城、妖怪山道、幽冥古鎮，最後殺進天魔領域。蓋塔、升級、擋住每一波入侵者。
          </p>
        </header>

        <section className="panel flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4">
          <div className="flex flex-col gap-1.5">
            <span className="text-sm font-bold text-[#ffe9a8]">難度</span>
            <div className="flex gap-1.5" role="radiogroup" aria-label="難度">
              {DIFFICULTY_ORDER.map((d) => (
                <button
                  key={d}
                  type="button"
                  role="radio"
                  aria-checked={settings.difficulty === d}
                  className={`chip ${settings.difficulty === d ? "chip-on" : ""}`}
                  onClick={() => onSettings({ difficulty: d })}
                >
                  {DIFFICULTIES[d].name}
                </button>
              ))}
            </div>
            <span className="text-xs opacity-75">{DIFFICULTIES[settings.difficulty].desc}</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <button type="button" className="btn-gold" onClick={() => setShowTalents(true)}>
              <Sparkles className="h-4 w-4" />
              天賦樹{left > 0 ? `（還有 ${left} 點）` : ""}
            </button>
            <button type="button" className="btn-dark" onClick={() => setShowCodex(true)}>
              <BookOpen className="h-4 w-4" />
              圖鑑
            </button>
            <button type="button" className="btn-dark" onClick={() => setShowAch(true)}>
              <Trophy className="h-4 w-4" />
              成就 {achDone}/{ACHIEVEMENTS.length}
            </button>
          </div>
        </section>

        {chapters.map((ch) => (
          <section key={ch} className="panel p-3 sm:p-4">
            <h2 className="mb-3 text-lg font-bold text-[#ffe9a8]">{CHAPTER_NAMES[ch]}</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {levels
                .filter((l) => l.chapter === ch)
                .map((lv) => {
                  const stars = progress.stars[lv.id] ?? 0;
                  const open = unlocked(lv);
                  const prev = previousLevel(lv.id);
                  const best = progress.endlessBest[lv.id] ?? 0;
                  return (
                    <div key={lv.id} className={`level-card flex flex-col ${open ? "" : "level-locked"}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-bold">{lv.name}</span>
                        {open ? (
                          progress.hardCleared[lv.id] ? <span className="badge-hard">困難通關</span> : null
                        ) : (
                          <Lock className="h-4 w-4 shrink-0 opacity-70" />
                        )}
                      </div>
                      <p className="mt-1 text-xs opacity-75">{lv.subtitle}</p>
                      <p className="mt-2 flex-1 text-xs leading-relaxed opacity-90">
                        {!lv.ready ? "之後的階段開放" : open ? lv.description : `先打過「${prev?.name}」才能玩。`}
                      </p>
                      {open && (
                        <>
                          <div className="mt-2 flex items-center gap-0.5" aria-label={`最佳 ${stars} 星`}>
                            {[1, 2, 3].map((i) => (
                              <Star key={i} className={`h-4 w-4 ${i <= stars ? "fill-[#ffd66b] text-[#ffd66b]" : "text-[#ffd66b]/35"}`} />
                            ))}
                            {best > 0 && <span className="ml-2 text-xs opacity-80">無盡最高第 {best} 波</span>}
                          </div>
                          <div className="mt-2 flex gap-1.5">
                            <button type="button" className="btn-gold flex-1" onClick={() => onStart(lv, false)}>
                              <Play className="h-4 w-4" />
                              出戰
                            </button>
                            {stars > 0 && (
                              <button type="button" className="btn-dark flex-1" onClick={() => onStart(lv, true)} title="打完原本的波次後一直出怪，看你能撐幾波">
                                <InfinityIcon className="h-4 w-4" />
                                無盡模式
                              </button>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
            </div>
          </section>
        ))}
        <p className="pb-4 text-center text-xs text-[#f3ead2]/60">試玩版 · 第五階段：畫質設定、手機版面、可加到主畫面</p>
      </div>

      {showTalents && <TalentModal points={points} talents={progress.talents} onChange={onTalents} onClose={() => setShowTalents(false)} />}
      {showAch && <AchievementsModal progress={progress} onClose={() => setShowAch(false)} />}
      {showCodex && (
        <Suspense fallback={<div className="modal-back"><div className="panel modal-card text-sm">打開圖鑑中…</div></div>}>
          <CodexModal progress={progress} onClose={() => setShowCodex(false)} />
        </Suspense>
      )}
      {showSettings && <SettingsPanel settings={settings} onSettings={onSettings} onClose={() => setShowSettings(false)} />}
      {showMusic && <MusicPanel settings={settings} onSettings={onSettings} onClose={() => setShowMusic(false)} />}
    </main>
  );
}

function TalentModal({ points, talents, onChange, onClose }: { points: number; talents: TalentRanks; onChange: (t: TalentRanks) => void; onClose: () => void }) {
  const left = points - talentSpent(talents);
  const set = (id: TalentId, d: number) => {
    const cur = talents[id] ?? 0;
    if (d > 0 && left <= 0) return;
    const next = Math.max(0, Math.min(TALENTS[id].maxRank, cur + d));
    onChange({ ...talents, [id]: next });
  };
  return (
    <div className="modal-back" onClick={onClose}>
      <div className="panel modal-card modal-wide" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#ffe9a8]">天賦樹</h2>
            <p className="text-xs opacity-80">每拿到 1 顆星就有 1 點，可以隨時重新分配。目前 {points} 點，還沒用 {left} 點。</p>
          </div>
          <button type="button" className="icon-x" onClick={onClose} aria-label="關閉"><X className="h-4 w-4" /></button>
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {TALENT_ORDER.map((id) => {
            const t = TALENTS[id];
            const r = talents[id] ?? 0;
            return (
              <div key={id} className="talent-row">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <b className="text-sm">{t.name}</b>
                    <span className="flex gap-0.5">
                      {Array.from({ length: t.maxRank }, (_, i) => (
                        <span key={i} className={`pip ${i < r ? "pip-on" : ""}`} />
                      ))}
                    </span>
                  </div>
                  <div className="text-xs opacity-80">每級：{t.perRank}</div>
                </div>
                <button type="button" className="talent-btn" disabled={r <= 0} onClick={() => set(id, -1)} aria-label={`${t.name}降一級`}><Minus className="h-4 w-4" /></button>
                <button type="button" className="talent-btn" disabled={r >= t.maxRank || left <= 0} onClick={() => set(id, 1)} aria-label={`${t.name}升一級`}><Plus className="h-4 w-4" /></button>
              </div>
            );
          })}
        </div>
        <div className="mt-3 flex gap-2">
          <button type="button" className="btn-dark flex-1" onClick={() => onChange({})}><RotateCcw className="h-4 w-4" />全部重新分配</button>
          <button type="button" className="btn-gold flex-1" onClick={onClose}><Swords className="h-4 w-4" />好了</button>
        </div>
      </div>
    </div>
  );
}
