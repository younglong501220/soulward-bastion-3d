import { ArrowUpCircle, RotateCw, Bomb, Coins, Crosshair, FastForward, Flag, Heart, HelpCircle, Home, RotateCcw, ScanEye, Sparkles, Star, Swords, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { gamePause } from "../pauseControl";
import { starsFor, type LevelDef } from "../game/data/levels";
import { TOWER_ORDER, TOWERS, type TowerKind } from "../game/data/towers";
import { BattleView, type HudSnapshot } from "../game/render/BattleView";
import { recordResult, saveSettings, type Progress, type Settings } from "../game/save";

interface Props {
  level: LevelDef;
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
  onExit: () => void;
  onRetry: () => void;
  onProgress: (p: Progress) => void;
}

interface Toast {
  id: number;
  text: string;
  alert: boolean;
}

const TOWER_ICON: Record<TowerKind, typeof Crosshair> = { archer: Crosshair, mage: Sparkles, cannon: Bomb };

export function BattleScreen({ level, settings, onSettings, onExit, onRetry, onProgress }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<BattleView | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [result, setResult] = useState<{ won: boolean; stars: number; lives: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(!settings.seenIntro);
  const toastId = useRef(0);

  const pushToast = useCallback((text: string, alert = false) => {
    const id = ++toastId.current;
    setToasts((prev) => [...prev.slice(-2), { id, text, alert }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), alert ? 4200 : 2600);
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    let view: BattleView | null = null;
    try {
      view = new BattleView(el, level, settings.speed, {
        onHud: setHud,
        onToast: pushToast,
        onResult: (won, lives, maxLives) => {
          const stars = won ? starsFor(lives, maxLives) : 0;
          if (won) onProgress(recordResult(level.id, stars, lives));
          window.setTimeout(() => setResult({ won, stars, lives }), 900);
        },
        onWebglError: setError,
      });
      viewRef.current = view;
      if (import.meta.env.VITE_TEST === "1") (window as unknown as { __view: BattleView }).__view = view;
    } catch (err) {
      setError(err instanceof Error ? err.message : "開不了 3D 畫面。");
    }
    pushToast(`${level.subtitle}「${level.name}」：先蓋塔，準備好再按「開始第 1 波」。`);

    const unmountPause = gamePause.mount({
      keys: ["p", "P"],
      top: 10,
      right: 10,
      canPause: () => !!viewRef.current && !viewRef.current.isFinished(),
    });

    const onKey = (e: KeyboardEvent) => {
      const v = viewRef.current;
      if (!v || e.repeat) return;
      const idx = ["1", "2", "3"].indexOf(e.key);
      if (idx >= 0) v.setBuildKind(TOWER_ORDER[idx]);
      else if (e.key === "Escape") v.deselect();
      else if (e.key === "u" || e.key === "U") v.upgradeSelected();
      else if (e.key === "x" || e.key === "X") v.sellSelected();
      else if (e.key === "q" || e.key === "Q") v.rotateView(Math.PI / 4);
      else if (e.key === "e" || e.key === "E") v.rotateView(-Math.PI / 4);
      else if (e.code === "Space") {
        e.preventDefault();
        v.callNextWave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      unmountPause();
      view?.dispose();
      viewRef.current = null;
    };
    // 只在進入關卡時建立一次
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cycleSpeed = () => {
    const next = (hud?.speed === 1 ? 2 : hud?.speed === 2 ? 3 : 1) as 1 | 2 | 3;
    viewRef.current?.setSpeed(next);
    onSettings({ speed: next });
  };

  const closeHelp = () => {
    setShowHelp(false);
    if (!settings.seenIntro) {
      onSettings({ seenIntro: true });
      saveSettings({ ...settings, seenIntro: true });
    }
  };

  const v = viewRef.current;
  const sel = hud?.selectedTower ?? null;

  return (
    <main className="relative h-full w-full overflow-hidden bg-[#9fd0ee]">
      <div ref={mountRef} className="absolute inset-0" />

      {error && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#10140f]/95 p-6">
          <div className="panel max-w-md p-6 text-center">
            <h1 className="mb-2 text-xl font-bold text-[#ffe9a8]">3D 畫面開不起來</h1>
            <p className="text-sm">{error}</p>
            <button type="button" className="btn-gold mt-4" onClick={onExit}>回到選關</button>
          </div>
        </div>
      )}

      {hud && (
        <>
          {/* 上方狀態 */}
          <div className="hud-top pointer-events-none">
            <div className="panel pointer-events-auto flex items-center gap-3 px-3 py-1.5 sm:gap-4 sm:px-4 sm:py-2">
              <Stat icon={<Heart className="h-4 w-4 fill-[#ff6b6b] text-[#ff6b6b]" />} label="城門" value={`${hud.lives}/${hud.maxLives}`} />
              <Stat icon={<Coins className="h-4 w-4 text-[#ffd66b]" />} label="金幣" value={String(hud.gold)} />
              <Stat icon={<Flag className="h-4 w-4 text-[#9fd7ff]" />} label="波次" value={`${hud.wave}/${hud.totalWaves}`} />
            </div>
            <div className="pointer-events-auto flex gap-1.5">
              <button type="button" className="hud-btn" onClick={cycleSpeed} title="遊戲速度" aria-label="切換遊戲速度">
                <FastForward className="h-4 w-4" />
                <span className="text-xs font-bold">{hud.speed}×</span>
              </button>
              <button type="button" className="hud-btn" onClick={() => onSettings({ muted: !settings.muted })} title={settings.muted ? "打開聲音" : "關掉聲音"} aria-label={settings.muted ? "打開聲音" : "關掉聲音"}>
                {settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button type="button" className="hud-btn" onClick={() => v?.rotateView(Math.PI / 4)} title="往左轉（Q）" aria-label="鏡頭往左轉">
                <RotateCcw className="h-4 w-4" />
              </button>
              <button type="button" className="hud-btn" onClick={() => v?.rotateView(-Math.PI / 4)} title="往右轉（E）" aria-label="鏡頭往右轉">
                <RotateCw className="h-4 w-4" />
              </button>
              <button type="button" className="hud-btn" onClick={() => v?.resetCamera()} title="鏡頭回到全景" aria-label="鏡頭回到全景">
                <ScanEye className="h-4 w-4" />
              </button>
              <button type="button" className="hud-btn" onClick={() => setShowHelp(true)} title="怎麼玩" aria-label="怎麼玩">
                <HelpCircle className="h-4 w-4" />
              </button>
              <button type="button" className="hud-btn" onClick={onExit} title="回到選關" aria-label="回到選關">
                <Home className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 訊息 */}
          <div className="toast-stack pointer-events-none">
            {toasts.map((t) => (
              <div key={t.id} className={`toast ${t.alert ? "toast-alert" : ""}`}>{t.text}</div>
            ))}
          </div>

          {/* 下方：叫波、蓋塔、塔資訊 */}
          <div className="hud-bottom pointer-events-none">
            <div className="pointer-events-auto">
              <WaveButton hud={hud} onCall={() => v?.callNextWave()} />
            </div>

            <div className="build-dock pointer-events-auto">
              {hud.selectedCell && <div className="dock-hint">選好空地了，點一種塔就蓋在那裡</div>}
              {hud.buildKind && !hud.selectedCell && <div className="dock-hint">點地圖上的空地蓋「{TOWERS[hud.buildKind].name}」，再點一次卡片取消</div>}
              {TOWER_ORDER.map((kind) => {
                const def = TOWERS[kind];
                const Icon = TOWER_ICON[kind];
                const cost = def.levels[0].cost;
                const poor = hud.gold < cost;
                return (
                  <button
                    key={kind}
                    type="button"
                    className={`tower-card ${hud.buildKind === kind ? "tower-card-on" : ""} ${poor ? "tower-card-poor" : ""}`}
                    style={{ ["--tc" as string]: def.color }}
                    onClick={() => v?.setBuildKind(kind)}
                    title={`${def.name}（${def.role}）快捷鍵 ${def.hotkey}`}
                  >
                    <Icon className="h-5 w-5" style={{ color: def.color }} />
                    <span className="text-sm font-bold">{def.name}</span>
                    <span className="flex items-center gap-0.5 text-xs text-[#ffd66b]"><Coins className="h-3 w-3" />{cost}</span>
                    <span className="hotkey">{def.hotkey}</span>
                  </button>
                );
              })}
            </div>

            {sel ? (
              <div className="tower-panel panel pointer-events-auto">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold" style={{ color: TOWERS[sel.kind].color }}>{sel.name}</div>
                    <div className="text-xs opacity-75">{TOWERS[sel.kind].name} · 第 {sel.level} 級 · 擊倒 {sel.kills}</div>
                  </div>
                  <button type="button" className="icon-x" onClick={() => v?.deselect()} aria-label="關閉"><X className="h-4 w-4" /></button>
                </div>
                <div className="mt-1 grid grid-cols-3 gap-1 text-center text-xs">
                  <div><div className="opacity-60">傷害</div><div className="font-bold">{sel.damage}</div></div>
                  <div><div className="opacity-60">射程</div><div className="font-bold">{sel.range}</div></div>
                  <div><div className="opacity-60">間隔</div><div className="font-bold">{sel.fireRate}s</div></div>
                </div>
                <div className="mt-2 flex gap-1.5">
                  <button type="button" className="btn-gold flex-1" disabled={sel.upgradeCost === null || hud.gold < (sel.upgradeCost ?? 0)} onClick={() => v?.upgradeSelected()} title="升級（U）">
                    <ArrowUpCircle className="h-4 w-4" />
                    {sel.upgradeCost === null ? "已是最高級" : `升級 ${sel.upgradeCost}`}
                  </button>
                  <button type="button" className="btn-dark" onClick={() => v?.sellSelected()} title="賣掉（X）">
                    賣 +{sel.sellValue}
                  </button>
                </div>
                {sel.nextName && <div className="mt-1 text-[11px] opacity-70">下一級：{sel.nextName}</div>}
              </div>
            ) : (
              <div className="tower-panel-spacer" />
            )}
          </div>
        </>
      )}

      {showHelp && !error && (
        <div className="modal-back" onClick={closeHelp}>
          <div className="panel modal-card" onClick={(e) => e.stopPropagation()}>
            <h2 className="mb-2 text-lg font-bold text-[#ffe9a8]">怎麼玩</h2>
            <ul className="help-list">
              <li><b>蓋塔：</b>點路旁的空地，再點下面的塔；或先點塔卡片，再點空地。</li>
              <li><b>升級、賣掉：</b>點已經蓋好的塔。</li>
              <li><b>三種塔：</b>箭塔快、能打飛行；法師塔不怕盔甲；砲塔炸一群，但打不到飛行。</li>
              <li><b>出兵：</b>準備好按「開始第 1 波」；倒數中提早出兵有獎金。</li>
              <li><b>鏡頭（電腦）：</b>左鍵拖曳旋轉、右鍵拖曳移動、滾輪縮放；右上角也有左轉、右轉、回到全景的按鈕，或按 Q／E 轉。</li>
              <li><b>鏡頭（手機）：</b>一指拖曳移動、兩指縮放和旋轉。</li>
              <li><b>快捷鍵：</b>1／2／3 選塔、U 升級、X 賣掉、Q／E 轉鏡頭、空白鍵出兵、P 暫停、Esc 取消。</li>
            </ul>
            <button type="button" className="btn-gold mt-3 w-full" onClick={closeHelp}>知道了</button>
          </div>
        </div>
      )}

      {result && (
        <div className="modal-back">
          <div className="panel modal-card text-center">
            <h2 className={`text-2xl font-black ${result.won ? "text-[#ffe066]" : "text-[#ff8a80]"}`}>{result.won ? "守住了！" : "城門被攻破了"}</h2>
            {result.won ? (
              <>
                <div className="my-3 flex justify-center gap-1">
                  {[1, 2, 3].map((i) => (
                    <Star key={i} className={`h-9 w-9 ${i <= result.stars ? "fill-[#ffd66b] text-[#ffd66b]" : "text-[#ffd66b]/30"}`} />
                  ))}
                </div>
                <p className="text-sm">城門還剩 {result.lives}／{level.lives}。剩 18 以上三星、10 以上兩星。</p>
              </>
            ) : (
              <p className="my-3 text-sm">撐到第 {hud?.wave ?? 0} 波。試試在轉角多蓋塔、早點升級法師塔對付黑鐵騎士。</p>
            )}
            <div className="mt-4 flex gap-2">
              <button type="button" className="btn-gold flex-1" onClick={onRetry}><RotateCcw className="h-4 w-4" />再玩一次</button>
              <button type="button" className="btn-dark flex-1" onClick={onExit}><Home className="h-4 w-4" />回到選關</button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

function Stat({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-1.5">
      {icon}
      <div className="leading-tight">
        <div className="hidden text-[10px] opacity-70 sm:block">{label}</div>
        <div className="font-num text-sm font-bold sm:text-base">{value}</div>
      </div>
    </div>
  );
}

function WaveButton({ hud, onCall }: { hud: HudSnapshot; onCall: () => void }) {
  if (hud.phase === "ready") {
    return (
      <button type="button" className="wave-btn wave-btn-start" onClick={onCall} title="空白鍵">
        <Swords className="h-5 w-5" />
        開始第 1 波
      </button>
    );
  }
  if (hud.phase === "running" && hud.nextWaveIn !== null) {
    return (
      <button type="button" className="wave-btn" onClick={onCall} title="空白鍵">
        <Swords className="h-4 w-4" />
        <span>
          第 {hud.wave + 1} 波 {hud.nextWaveIn} 秒後
          <span className="block text-[11px] text-[#ffd66b]">現在出兵 +{hud.earlyBonus} 金幣</span>
        </span>
      </button>
    );
  }
  return <div className="wave-btn-spacer" />;
}
