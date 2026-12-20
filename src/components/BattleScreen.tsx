import { ArrowUpCircle, Bomb, CircleDollarSign, CloudLightning, Coins, Crosshair, FastForward, Flag, Flame, Hammer, Heart, HelpCircle, Home, Link, Merge, Music, RotateCcw, Settings as SettingsIcon, RotateCw, ScanEye, Shield, Snowflake, Sparkles, Star, Sword, Swords, Trophy, Users, Volume2, VolumeX, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { gamePause } from "../pauseControl";
import { starsFor, type LevelDef } from "../game/data/levels";
import { TOWER_ORDER, TOWERS, type TowerKind } from "../game/data/towers";
import { SPELL_ORDER, type SpellId } from "../game/data/spells";
import { BattleView, type HudSnapshot } from "../game/render/BattleView";
import { recordBattle, saveSettings, type Progress, type Settings } from "../game/save";
import type { BattleReport } from "../game/core/battle";
import type { AchDef } from "../game/data/achievements";
import { BattleReportView } from "./BattleReportView";
import { Tutorial } from "./Tutorial";
import type { TalentRanks } from "../game/data/meta";
import { WEATHER_TEXT } from "../game/data/meta";
import { MusicPanel } from "./MusicPanel";
import { SettingsPanel } from "./SettingsPanel";

interface Props {
  level: LevelDef;
  endless: boolean;
  talents: TalentRanks;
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

const TOWER_ICON: Record<TowerKind, typeof Crosshair> = {
  archer: Crosshair,
  mage: Sparkles,
  cannon: Bomb,
  barracks: Shield,
  frost: Snowflake,
  general: Link,
  bagua: CircleDollarSign,
};

const SPELL_ICON: Record<SpellId, typeof Crosshair> = {
  reinforce: Users,
  meteor: Flame,
  freeze: Snowflake,
  heal: Hammer,
  judge: CloudLightning,
};

const SPELL_KEYS: Record<string, SpellId> = { z: "reinforce", c: "meteor", v: "freeze", b: "heal", n: "judge" };

export function BattleScreen({ level, endless, talents, settings, onSettings, onExit, onRetry, onProgress }: Props) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<BattleView | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [result, setResult] = useState<{ won: boolean; stars: number; lives: number; wave: number; report: BattleReport; time: number; kills: number; unlocked: AchDef[] } | null>(null);
  const [resultTab, setResultTab] = useState<"result" | "report">("result");
  const recorded = useRef(false);
  const [error, setError] = useState<string | null>(null);
  // 第一關第一次玩：跑引導教學（取代說明視窗）
  const [tutorial, setTutorial] = useState(() => !settings.tutorialDone && !endless && level.id === "c1-greenwood");
  const [showHelp, setShowHelp] = useState(() => !settings.seenIntro && !(!settings.tutorialDone && !endless && level.id === "c1-greenwood"));
  const [showMusic, setShowMusic] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const toastId = useRef(0);

  // 設定裡換畫質時馬上套用
  useEffect(() => {
    viewRef.current?.setQuality(settings.quality);
  }, [settings.quality]);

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
      view = new BattleView(
        el,
        level,
        settings.speed,
        {
          onHud: setHud,
          onToast: pushToast,
          onResult: (won, lives, maxLives) => {
            const b = viewRef.current?.battle;
            if (!b) return;
            const wave = b.bestWave;
            const stars = won ? starsFor(lives, maxLives) : 0;
            recorded.current = true;
            const report = structuredClone(b.report);
            const { progress, unlocked } = recordBattle({ report, outcome: won ? "won" : "lost", levelId: level.id, stars, lives, leaks: b.leaks, wave, difficulty: settings.difficulty, endless });
            onProgress(progress);
            window.setTimeout(() => setResult({ won, stars, lives, wave, report, time: b.time, kills: b.kills, unlocked }), 900);
          },
          onWebglError: setError,
        },
        { difficulty: settings.difficulty, talents, endless },
        settings.quality,
      );
      viewRef.current = view;
      if (import.meta.env.VITE_TEST === "1") (window as unknown as { __view: BattleView }).__view = view;
    } catch (err) {
      setError(err instanceof Error ? err.message : "開不了 3D 畫面。");
    }
    pushToast(endless ? `「${level.name}」無盡模式：打完原本的波次後會一直出怪，看你能撐幾波。` : `${level.subtitle}「${level.name}」：先蓋塔，準備好再按「開始第 1 波」。`);

    const unmountPause = gamePause.mount({
      keys: ["p", "P"],
      top: 10,
      right: 10,
      canPause: () => !!viewRef.current && !viewRef.current.isFinished(),
    });

    const onKey = (e: KeyboardEvent) => {
      const v = viewRef.current;
      if (!v || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      const idx = ["1", "2", "3", "4", "5", "6", "7"].indexOf(e.key);
      if (idx >= 0) v.setBuildKind(TOWER_ORDER[idx]);
      else if (SPELL_KEYS[k]) v.spell(SPELL_KEYS[k]);
      else if (e.key === "Escape") v.cancel();
      else if (k === "u") v.upgradeSelected(0);
      else if (k === "i") v.upgradeSelected(1);
      else if (k === "x") v.sellSelected();
      else if (k === "m") v.startMerge();
      else if (k === "f") v.startRally();
      else if (k === "h") v.selectHero();
      else if (k === "r") v.heroSkill();
      else if (k === "q") v.rotateView(Math.PI / 4);
      else if (k === "e") v.rotateView(-Math.PI / 4);
      else if (e.code === "Space") {
        e.preventDefault();
        v.callNextWave();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      // 中途離開或重來：還是記下見過的敵人和擊倒數
      const b = viewRef.current?.battle;
      if (b && !recorded.current && b.wave > 0) {
        recorded.current = true;
        recordBattle({ report: b.report, outcome: "quit", levelId: level.id, stars: 0, lives: b.lives, leaks: b.leaks, wave: b.bestWave, difficulty: settings.difficulty, endless });
      }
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
              <Stat icon={<Flag className="h-4 w-4 text-[#9fd7ff]" />} label={hud.endless ? "無盡波次" : "波次"} value={hud.endless ? `${hud.wave}` : `${hud.wave}/${hud.totalWaves}`} />
              {settings.showFps && <span className={`fps-badge ${hud.fps < 30 ? "fps-badge-slow" : ""}`}>{hud.fps} FPS</span>}
              {hud.weather !== "clear" && (
                <span className={`weather-badge weather-${hud.weather}`} title={WEATHER_TEXT[hud.weather].desc}>
                  {WEATHER_TEXT[hud.weather].name}
                </span>
              )}
            </div>
            <div className="pointer-events-auto flex gap-1.5">
              <button type="button" className="hud-btn" onClick={cycleSpeed} title="遊戲速度" aria-label="切換遊戲速度">
                <FastForward className="h-4 w-4" />
                <span className="text-xs font-bold">{hud.speed}×</span>
              </button>
              <button type="button" className="hud-btn" onClick={() => setShowMusic(true)} title="音樂" aria-label="音樂設定">
                <Music className="h-4 w-4" />
              </button>
              <button type="button" className="hud-btn hud-mute" onClick={() => onSettings({ muted: !settings.muted })} title={settings.muted ? "打開聲音" : "關掉聲音"} aria-label={settings.muted ? "打開聲音" : "關掉聲音"}>
                {settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button type="button" className="hud-btn" onClick={() => setShowSettings(true)} title="設定" aria-label="設定">
                <SettingsIcon className="h-4 w-4" />
              </button>
              <button type="button" className="hud-btn hud-rot" onClick={() => v?.rotateView(Math.PI / 4)} title="往左轉（Q）" aria-label="鏡頭往左轉">
                <RotateCcw className="h-4 w-4" />
              </button>
              <button type="button" className="hud-btn hud-rot" onClick={() => v?.rotateView(-Math.PI / 4)} title="往右轉（E）" aria-label="鏡頭往右轉">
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

          {hud.boss && (
            <div className="boss-bar pointer-events-none" aria-label={`首領 ${hud.boss.name}`}>
              <div className="boss-name">{hud.boss.name}{hud.boss.enraged ? "（暴怒）" : ""}</div>
              <div className="boss-track">
                <div className="boss-fill" style={{ width: `${(hud.boss.hp / hud.boss.maxHp) * 100}%` }} />
              </div>
            </div>
          )}

          {/* 訊息 */}
          <div className={`toast-stack pointer-events-none ${tutorial ? "toast-stack-tut" : ""}`}>
            {toasts.map((t) => (
              <div key={t.id} className={`toast ${t.alert ? "toast-alert" : ""}`}>{t.text}</div>
            ))}
          </div>

          {/* 左側：英雄與法術 */}
          <div className="side-rail pointer-events-auto">
            <button
              type="button"
              className={`rail-btn rail-hero ${hud.hero.selected ? "rail-on" : ""} ${hud.hero.dead ? "rail-dead" : ""}`}
              onClick={() => v?.selectHero()}
              title={`${hud.hero.name}：點一下再點地圖，英雄就走過去（H）`}
              aria-label="選擇英雄"
            >
              <Shield className="h-5 w-5 text-[#ffe066]" />
              <span className="rail-hp"><span style={{ width: `${(hud.hero.hp / hud.hero.maxHp) * 100}%` }} /></span>
              {hud.hero.dead && <span className="rail-cd-num">{hud.hero.respawn}</span>}
              <span className="rail-key">H</span>
            </button>
            <button
              type="button"
              className="rail-btn"
              onClick={() => v?.heroSkill()}
              title={`${hud.hero.skillName}：英雄周圍敵人各受 150 真實傷害（R）`}
              aria-label={hud.hero.skillName}
              disabled={hud.hero.dead}
            >
              <Sword className="h-5 w-5 text-[#fff1a8]" />
              {hud.hero.skillCd > 0 && <span className="rail-cd" style={{ height: `${hud.hero.skillRatio * 100}%` }} />}
              {hud.hero.skillCd > 0 && <span className="rail-cd-num">{hud.hero.skillCd}</span>}
              <span className="rail-key">R</span>
            </button>
            {SPELL_ORDER.map((id) => {
              const sp = hud.spells.find((x) => x.id === id)!;
              const Icon = SPELL_ICON[id];
              return (
                <button
                  key={id}
                  type="button"
                  className={`rail-btn ${sp.armed ? "rail-on" : ""}`}
                  style={{ ["--tc" as string]: sp.color }}
                  onClick={() => v?.spell(id)}
                  title={`${sp.name}：${sp.desc}（${sp.key}）`}
                  aria-label={sp.name}
                >
                  <Icon className="h-5 w-5" style={{ color: sp.color }} />
                  {sp.cdLeft > 0 && <span className="rail-cd" style={{ height: `${sp.ratio * 100}%` }} />}
                  {sp.cdLeft > 0 && <span className="rail-cd-num">{sp.cdLeft}</span>}
                  <span className="rail-key">{sp.key}</span>
                </button>
              );
            })}
          </div>

          {/* 下方：叫波、蓋塔、塔資訊 */}
          <div className="hud-bottom pointer-events-none">
            <div className="pointer-events-auto">
              <WaveButton hud={hud} onCall={() => v?.callNextWave()} />
            </div>

            <div className="dock-wrap pointer-events-auto">
              <ModeHint hud={hud} onCancel={() => v?.cancel()} />
              <div className="build-dock">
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
                      title={`${def.name}：${def.role}（${def.hotkey}）`}
                    >
                      <Icon className="h-5 w-5" style={{ color: def.color }} />
                      <span className="tc-name">{def.name}</span>
                      <span className="flex items-center gap-0.5 text-xs text-[#ffd66b]"><Coins className="h-3 w-3" />{cost}</span>
                      <span className="hotkey">{def.hotkey}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {sel ? (
              <div className="tower-panel panel pointer-events-auto">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold" style={{ color: TOWERS[sel.kind].color }}>{sel.name}</div>
                    <div className="text-xs opacity-75">{sel.typeName} · 第 {sel.level} 級 · 擊倒 {sel.kills}</div>
                  </div>
                  <button type="button" className="icon-x" onClick={() => v?.deselect()} aria-label="關閉"><X className="h-4 w-4" /></button>
                </div>
                <div className="tp-lines">
                  {sel.lines.map((l) => <div key={l}>{l}</div>)}
                  {sel.special && <div className="text-[#ffe066]">★ {sel.special}</div>}
                </div>
                {sel.upgrades.length === 1 && (
                  <button type="button" className="btn-gold mt-1.5 w-full" disabled={!sel.upgrades[0].affordable} onClick={() => v?.upgradeSelected(0)} title="升級（U）">
                    <ArrowUpCircle className="h-4 w-4" />
                    升級成「{sel.upgrades[0].name}」 {sel.upgrades[0].cost}
                  </button>
                )}
                {sel.upgrades.length === 2 && (
                  <div className="mt-1.5 flex flex-col gap-1">
                    <div className="text-[11px] opacity-70">第 4 級二選一：</div>
                    {sel.upgrades.map((u, i) => (
                      <button key={u.name} type="button" className="branch-btn" disabled={!u.affordable} onClick={() => v?.upgradeSelected(i as 0 | 1)} title={i === 0 ? "快捷鍵 U" : "快捷鍵 I"}>
                        <span className="flex items-center justify-between gap-2">
                          <b>{u.name}</b>
                          <span className="flex items-center gap-0.5 text-[#ffd66b]"><Coins className="h-3 w-3" />{u.cost}</span>
                        </span>
                        <span className="block text-[11px] opacity-80">{u.desc}</span>
                      </button>
                    ))}
                  </div>
                )}
                {sel.maxed && <div className="mt-1 text-[11px] opacity-70">已經是最高級了</div>}
                <div className="mt-1.5 flex gap-1.5">
                  {sel.canMerge && (
                    <button type="button" className={`btn-dark flex-1 ${hud.mode === "merge" ? "btn-on" : ""}`} disabled={sel.mergeCount === 0} onClick={() => v?.startMerge()} title="跟另一座同種同級的塔合成高一級（M）">
                      <Merge className="h-4 w-4" />合體{sel.mergeCount > 0 ? `（${sel.mergeCount}）` : ""}
                    </button>
                  )}
                  {sel.isBarracks && (
                    <button type="button" className={`btn-dark flex-1 ${hud.mode === "rally" ? "btn-on" : ""}`} onClick={() => v?.startRally()} title="改士兵守的位置（F）">
                      <Flag className="h-4 w-4" />集合點
                    </button>
                  )}
                  <button type="button" className="btn-dark flex-1" onClick={() => v?.sellSelected()} title="賣掉（X）">
                    賣 +{sel.sellValue}
                  </button>
                </div>
              </div>
            ) : (
              <div className="tower-panel-spacer" />
            )}
          </div>
        </>
      )}

      {tutorial && hud && !result && !error && (
        <Tutorial
          hud={hud}
          view={viewRef.current}
          onFinish={() => {
            setTutorial(false);
            onSettings({ tutorialDone: true, seenIntro: true });
          }}
        />
      )}
      {showSettings && <SettingsPanel settings={settings} onSettings={onSettings} onClose={() => setShowSettings(false)} live={hud ? { quality: hud.quality, fps: hud.fps } : null} />}
      {showMusic && <MusicPanel settings={settings} onSettings={onSettings} onClose={() => setShowMusic(false)} />}
      {showHelp && !error && (
        <div className="modal-back" onClick={closeHelp}>
          <div className="panel modal-card" onClick={(e) => e.stopPropagation()}>
            <h2 className="mb-2 text-lg font-bold text-[#ffe9a8]">怎麼玩</h2>
            <ul className="help-list">
              <li><b>蓋塔：</b>點路旁的空地，再點下面的塔；或先點塔卡片，再點空地。兵營要蓋在路旁。</li>
              <li><b>七種塔：</b>箭塔快、能打飛行；法師塔不怕盔甲；砲塔炸一群；兵營派士兵擋路；冰霜狐靈讓周圍敵人變慢；七爺八爺神將近身重擊並暈眩；八卦錢陣每 6 秒產金幣。</li>
              <li><b>升級：</b>點蓋好的塔。第 3 級再升時，從兩條分支選一條。</li>
              <li><b>合體：</b>兩座同種、同等級的塔，按「合體」再點另一座，免費合成高一級（最高合到第 3 級）。</li>
              <li><b>英雄：</b>點英雄（或左邊的盾牌、H 鍵），再點地圖，他就走過去守那裡；劍的按鈕（R）放「聖光橫斬」。</li>
              <li><b>法術：</b>左邊五個按鈕。援軍和火雨要再點地圖選位置；冰凍、修城門、天雷按了就放。</li>
              <li><b>出兵：</b>準備好按「開始第 1 波」；倒數中提早出兵有獎金。</li>
              <li><b>精英和首領：</b>名字前面有「鐵甲、迅捷、狂暴、巨大」的是精英，腳下有一圈光；首領出現時上方會有血條。</li>
              <li><b>天氣：</b>濃霧時所有塔射程 -20%，血月時敵人快 30%，左上角會顯示。</li>
              <li><b>鏡頭（電腦）：</b>左鍵拖曳旋轉、右鍵拖曳移動、滾輪縮放；右上角有左轉、右轉、回到全景的按鈕，或按 Q／E。</li>
              <li><b>鏡頭（手機）：</b>一指拖曳移動、兩指縮放和旋轉。</li>
              <li><b>快捷鍵：</b>1～7 選塔、U／I 升級（分支）、M 合體、F 集合點、X 賣掉、H 英雄、R 技能、Z／C／V／B／N 法術、空白鍵出兵、P 暫停、Esc 取消。</li>
            </ul>
            <div className="mt-3 flex gap-2">
              {level.id === "c1-greenwood" && !endless && !tutorial && hud?.phase === "ready" && (
                <button type="button" className="btn-dark flex-1" onClick={() => { setShowHelp(false); setTutorial(true); }}>重看教學</button>
              )}
              <button type="button" className="btn-gold flex-1" onClick={closeHelp}>知道了</button>
            </div>
            <p className="mt-2 text-[11px] opacity-70">敵人、塔和法術的詳細數值都在選關畫面的「圖鑑」裡。</p>
          </div>
        </div>
      )}

      {result && (
        <div className="modal-back">
          <div className="panel modal-card result-card text-center">
            {endless ? (
              <h2 className="text-2xl font-black text-[#ffe066]">撐到第 {result.wave} 波！</h2>
            ) : (
              <h2 className={`text-2xl font-black ${result.won ? "text-[#ffe066]" : "text-[#ff8a80]"}`}>{result.won ? "守住了！" : "城門被攻破了"}</h2>
            )}
            <div className="tabs mt-3" role="tablist">
              <button type="button" role="tab" aria-selected={resultTab === "result"} className={`tab ${resultTab === "result" ? "tab-on" : ""}`} onClick={() => setResultTab("result")}>結果</button>
              <button type="button" role="tab" aria-selected={resultTab === "report"} className={`tab ${resultTab === "report" ? "tab-on" : ""}`} onClick={() => setResultTab("report")}>戰報</button>
            </div>
            <div className="mt-3">
              {resultTab === "report" ? (
                <BattleReportView report={result.report} time={result.time} kills={result.kills} maxLives={hud?.maxLives ?? level.lives} />
              ) : endless ? (
                <p className="text-sm">無盡模式結束。最高紀錄會記在選關畫面上。</p>
              ) : result.won ? (
                <>
                  <div className="mb-2 flex justify-center gap-1">
                    {[1, 2, 3].map((i) => (
                      <Star key={i} className={`h-9 w-9 ${i <= result.stars ? "fill-[#ffd66b] text-[#ffd66b]" : "text-[#ffd66b]/30"}`} />
                    ))}
                  </div>
                  <p className="text-sm">城門還剩 {result.lives}／{hud?.maxLives ?? level.lives}。剩九成以上三星、一半以上兩星。每顆星都是 1 點天賦。</p>
                </>
              ) : (
                <p className="text-sm">撐到第 {hud?.wave ?? 0} 波。試試在轉角蓋兵營擋路、早點升級法師塔對付重甲敵人，危急時用火雨和天雷；選關畫面的天賦樹也能幫忙。</p>
              )}
              {resultTab === "result" && result.unlocked.length > 0 && (
                <div className="mt-3 flex flex-col gap-1.5">
                  <span className="text-xs font-bold text-[#ffe9a8]">達成新成就</span>
                  {result.unlocked.map((a, i) => (
                    <div key={a.id} className="ach-new" style={{ animationDelay: `${0.15 * i}s` }}>
                      <Trophy className="h-5 w-5 shrink-0 text-[#ffd66b]" />
                      <span className="min-w-0">
                        <b className="block text-sm">{a.name}</b>
                        <span className="block text-xs opacity-80">{a.desc}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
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

function ModeHint({ hud, onCancel }: { hud: HudSnapshot; onCancel: () => void }) {
  let text = "";
  if (hud.mode === "spell") {
    const sp = hud.spells.find((x) => x.armed);
    if (sp) text = sp.id === "reinforce" ? "點路上的位置放下援軍" : `點地圖選「${sp.name}」的位置`;
  } else if (hud.mode === "hero") text = "點地圖，英雄會走過去守那裡";
  else if (hud.mode === "rally") text = "點兵營範圍內的路，改士兵守的位置";
  else if (hud.mode === "merge") text = "點發亮的那座塔，兩座合成一座";
  else if (hud.selectedCell) text = "選好空地了，點一種塔就蓋在那裡";
  else if (hud.buildKind) text = `點地圖上的空地蓋「${TOWERS[hud.buildKind].name}」，再點一次卡片取消`;
  if (!text) return null;
  const cancelable = hud.mode === "spell" || hud.mode === "hero" || hud.mode === "rally" || hud.mode === "merge";
  return (
    <div className="dock-hint">
      <span>{text}</span>
      {cancelable && (
        <button type="button" className="hint-x" onClick={onCancel} aria-label="取消">
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
