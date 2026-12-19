import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { sound } from "./audio/kingdomSound";
import { TitleScreen } from "./components/TitleScreen";
import { LEVELS, type LevelDef } from "./game/data/levels";
// 3D 戰場程式比較大，等到要進關卡才載入（選關畫面出現後會先在背景預載）
const loadBattle = () => import("./components/BattleScreen");
const BattleScreen = lazy(() => loadBattle().then((m) => ({ default: m.BattleScreen })));

import { loadProgress, loadSettings, saveSettings, type Progress, type Settings } from "./game/save";

export default function App() {
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [progress, setProgress] = useState<Progress>(() => loadProgress());
  const [level, setLevel] = useState<LevelDef | null>(null);
  const [battleKey, setBattleKey] = useState(0);

  useEffect(() => {
    sound.setMuted(settings.muted);
    saveSettings(settings);
  }, [settings]);

  // 手機要在第一次點擊時才能出聲
  useEffect(() => {
    const unlock = () => sound.unlock();
    const evs = ["pointerup", "touchend", "click", "keydown"];
    evs.forEach((e) => window.addEventListener(e, unlock, { passive: true }));
    return () => evs.forEach((e) => window.removeEventListener(e, unlock));
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => void loadBattle(), 1200);
    return () => window.clearTimeout(t);
  }, []);

  const updateSettings = useCallback((patch: Partial<Settings>) => setSettings((s) => ({ ...s, ...patch })), []);

  if (level) {
    return (
      <Suspense fallback={<div className="title-bg flex items-center justify-center text-lg">載入戰場中…</div>}>
      <BattleScreen
        key={battleKey}
        level={level}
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
      onStart={(lv) => {
        sound.unlock();
        setBattleKey((k) => k + 1);
        setLevel(lv);
      }}
    />
  );
}
