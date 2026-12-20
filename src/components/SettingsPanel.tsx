import { Gauge, Maximize, Minimize, MonitorSmartphone, Settings as SettingsIcon, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { Settings } from "../game/save";
import type { Quality, QualityLevel } from "../game/render/BattleView";

const QUALITY_OPTIONS: { id: Quality; name: string; desc: string }[] = [
  { id: "auto", name: "自動", desc: "依裝置決定，畫面太卡會自動調低" },
  { id: "high", name: "高", desc: "陰影清楚、特效最多，適合電腦" },
  { id: "medium", name: "中", desc: "陰影簡化，手機也順" },
  { id: "low", name: "低", desc: "關掉陰影、特效減少，最省電" },
];
const LEVEL_NAME: Record<QualityLevel, string> = { high: "高", medium: "中", low: "低" };

interface Props {
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
  onClose: () => void;
  /** 戰鬥中才有：目前實際畫質和每秒格數 */
  live?: { quality: QualityLevel; fps: number } | null;
}

function isStandalone(): boolean {
  return matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function SettingsPanel({ settings, onSettings, onClose, live }: Props) {
  const canFull = typeof document !== "undefined" && !!document.documentElement.requestFullscreen && document.fullscreenEnabled;
  const [full, setFull] = useState(() => !!document.fullscreenElement);
  useEffect(() => {
    const on = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", on);
    return () => document.removeEventListener("fullscreenchange", on);
  }, []);
  const toggleFull = () => {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
  };
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="panel modal-card music-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="設定">
        <div className="flex items-start justify-between gap-2">
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#ffe9a8]"><SettingsIcon className="h-5 w-5" />設定</h2>
          <button type="button" className="icon-x" onClick={onClose} aria-label="關閉"><X className="h-4 w-4" /></button>
        </div>

        <h3 className="report-h">畫質</h3>
        <div className="flex flex-col gap-1.5" role="radiogroup" aria-label="畫質">
          {QUALITY_OPTIONS.map((o) => (
            <button key={o.id} type="button" role="radio" aria-checked={settings.quality === o.id} className={`music-row ${settings.quality === o.id ? "music-row-on" : ""}`} onClick={() => onSettings({ quality: o.id })}>
              <span className="min-w-0 flex-1 text-left">
                <b className="block text-sm">{o.name}</b>
                <span className="block text-xs opacity-75">{o.desc}</span>
              </span>
              {o.id === "auto" && settings.quality === "auto" && live && <span className="report-chip">目前：{LEVEL_NAME[live.quality]}</span>}
            </button>
          ))}
        </div>
        {live && <p className="mt-1 text-[11px] opacity-70">現在每秒約 {live.fps} 格。30 格以上就算順。</p>}

        <h3 className="report-h">顯示</h3>
        <div className="flex flex-col gap-1.5">
          <button type="button" role="switch" aria-checked={settings.showFps} className={`music-row ${settings.showFps ? "music-row-on" : ""}`} onClick={() => onSettings({ showFps: !settings.showFps })}>
            <Gauge className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left text-sm font-bold">戰鬥中顯示每秒格數</span>
            <span className={`switch ${settings.showFps ? "switch-on" : ""}`} aria-hidden="true"><i /></span>
          </button>
          {canFull && (
            <button type="button" className="music-row" onClick={toggleFull}>
              {full ? <Minimize className="h-4 w-4 shrink-0" /> : <Maximize className="h-4 w-4 shrink-0" />}
              <span className="flex-1 text-left text-sm font-bold">{full ? "離開全螢幕" : "全螢幕"}</span>
            </button>
          )}
        </div>

        {!isStandalone() && (
          <p className="mt-3 flex gap-2 text-xs leading-relaxed opacity-80">
            <MonitorSmartphone className="h-4 w-4 shrink-0" />
            {ios
              ? "iPhone／iPad：用 Safari 打開，按下方的「分享」，選「加入主畫面」，之後從主畫面開就像 App 一樣全螢幕。"
              : "手機：在瀏覽器選單選「加到主畫面」或「安裝應用程式」，之後從主畫面開就像 App 一樣全螢幕。"}
          </p>
        )}
      </div>
    </div>
  );
}
