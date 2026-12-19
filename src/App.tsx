import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { sound } from "./audio/kingdomSound";
import { music } from "./audio/music";
import { TitleScreen } from "./components/TitleScreen";
import { LEVELS, type LevelDef } from "./game/data/levels";
// 3D 戰場程式比較大，等到要進關卡才載入（選關畫面出現後會先在背景預載）
const loadBattle = () => import("./components/BattleScreen");
const BattleScreen = lazy(() => loadBattle().then((m) => ({ default: m.BattleScreen })));

import { loadProgress, loadSettings, refreshAchievements, saveSettings, saveTalents, type Progress, type Settings } from "./game/save";

export default function App() {
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [progress, setProgress] = useState<Progress>(() => refreshAchievements());
  const [level, setLevel] = useState<LevelDef | null>(null);
  const [endless, setEndless] = useState(false);
  const [battleKey, setBattleKey] = useState(0);

  useEffect(() => {
    sound.setMuted(settings.muted);
    music.configure({ mode: settings.musicMode, volume: settings.musicVolume, muted: settings.muted });
    saveSettings(settings);
  }, [settings]);

  // 手機要在第一次點擊時才能出聲
  useEffect(() => {
    const unlock = () => {
      sound.unlock();
      music.unlock();
    };
    const evs = ["pointerup", "touchend", "click", "keydown"];
    evs.forEach((e) => window.addEventListener(e, unlock, { passive: true }));
    return () => evs.forEach((e) => window.removeEventListener(e, unlock));
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => void loadBattle(), 1200);
    return () => window.clearTimeout(t);
  }, []);

  // 自動模式：選關畫面播主題曲，進關卡播該章的曲子
  useEffect(() => {
    music.setScene(level ? level.chapter : "title");
  }, [level]);

  const updateSettings = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), []);

  if (level) {
    return (
      <Suspense fallback={<div className="title-bg flex items-center justify-center text-lg">載入戰場中…</div>}>
      <BattleScreen
        key={battleKey}
        level={level}
        endless={endless}
        talents={progress.talents}
        settings={settings}
        onSettings={updateSettings}
        onExit={() => {
          setProgress(loadProgress());
          setLevel(null);
        }}
        onRetry={() => setBattleKey((k) => k + 1)}
        onProgress={setProgress}
      />
      </Suspense>
    );
  }

  return (
    <TitleScreen
      levels={LEVELS}
      progress={progress}
      settings={settings}
      onSettings={updateSettings}
      onStart={(lv, isEndless) => {
        sound.unlock();
        setBattleKey((k) => k + 1);
        setEndless(isEndless);
        setLevel(lv);
      }}
      onTalents={(t) => setProgress(saveTalents(t))}
    />
  );
}
