import { Lock, Play, Star, Volume2, VolumeX } from "lucide-react";
import { CHAPTER_NAMES, type LevelDef } from "../game/data/levels";
import type { Progress, Settings } from "../game/save";

interface Props {
  levels: LevelDef[];
  progress: Progress;
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
  onStart: (level: LevelDef) => void;
}

export function TitleScreen({ levels, progress, settings, onSettings, onStart }: Props) {
  const chapters = [1, 2, 3] as const;
  return (
    <main className="title-bg relative min-h-full w-full overflow-y-auto">
      <div className="mx-auto flex max-w-5xl flex-col gap-5 px-4 py-6 sm:py-10">
        <header className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs tracking-[0.35em] text-[#e9d9a8]/80">SOULWARD BASTION 3D</p>
            <h1 className="title-logo text-4xl font-black sm:text-6xl">鎮魂堡壘 3D</h1>
            <p className="mt-2 max-w-xl text-sm text-[#f3ead2]/85 sm:text-base">
              王國邊城、妖怪山道、幽冥古鎮，三道防線一起守。蓋塔、升級、擋住每一波入侵者。
            </p>
          </div>
          <button
            type="button"
            className="hud-btn shrink-0"
            onClick={() => onSettings({ muted: !settings.muted })}
            aria-label={settings.muted ? "打開聲音" : "關掉聲音"}
            title={settings.muted ? "打開聲音" : "關掉聲音"}
          >
            {settings.muted ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
          </button>
        </header>

        {chapters.map((ch) => (
          <section key={ch} className="panel p-3 sm:p-4">
            <h2 className="mb-3 text-lg font-bold text-[#ffe9a8]">{CHAPTER_NAMES[ch]}</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              {levels
                .filter((l) => l.chapter === ch)
                .map((lv) => {
                  const stars = progress.stars[lv.id] ?? 0;
                  return (
                    <button
                      key={lv.id}
                      type="button"
                      disabled={!lv.ready}
                      onClick={() => onStart(lv)}
                      className={`level-card text-left ${lv.ready ? "" : "level-locked"}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-base font-bold">{lv.name}</span>
                        {lv.ready ? <Play className="h-4 w-4 shrink-0 text-[#ffd66b]" /> : <Lock className="h-4 w-4 shrink-0 opacity-70" />}
                      </div>
                      <p className="mt-1 text-xs opacity-75">{lv.subtitle}</p>
                      <p className="mt-2 text-xs leading-relaxed opacity-90">{lv.ready ? lv.description : "之後的階段開放"}</p>
                      {lv.ready && (
                        <div className="mt-2 flex gap-0.5" aria-label={`最佳 ${stars} 星`}>
                          {[1, 2, 3].map((i) => (
                            <Star key={i} className={`h-4 w-4 ${i <= stars ? "fill-[#ffd66b] text-[#ffd66b]" : "text-[#ffd66b]/35"}`} />
                          ))}
                        </div>
                      )}
                    </button>
                  );
                })}
            </div>
          </section>
        ))}
        <p className="pb-4 text-center text-xs text-[#f3ead2]/60">開發中版本 · 第二階段：七種塔、分支、合體、英雄與法術</p>
      </div>
    </main>
  );
}
