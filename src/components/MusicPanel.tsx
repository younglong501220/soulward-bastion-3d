import { Music, Play, Shuffle, Square, Volume2, VolumeX, X } from "lucide-react";
import { useEffect, useState } from "react";
import { music, TRACKS, type MusicMode } from "../audio/music";
import type { Settings } from "../game/save";

interface Props {
  settings: Settings;
  onSettings: (patch: Partial<Settings>) => void;
  onClose: () => void;
}

/** 音樂設定：自動依章節、固定一首、停止、音量、靜音 */
export function MusicPanel({ settings, onSettings, onClose }: Props) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = window.setInterval(() => tick((n) => n + 1), 500);
    return () => window.clearInterval(t);
  }, []);
  const playing = music.playing();
  const pick = (mode: MusicMode) => {
    music.unlock();
    onSettings({ musicMode: mode, muted: mode === "off" ? settings.muted : false });
  };
  const nowName = playing ? TRACKS.find((t) => t.id === playing)?.name : null;

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="panel modal-card music-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="音樂">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold text-[#ffe9a8]">
              <Music className="h-5 w-5" /> 音樂
            </h2>
            <p className="text-xs opacity-80">
              {settings.muted ? "目前靜音中" : nowName ? `正在播：${nowName}` : settings.musicMode === "off" ? "音樂已停止" : "點一下畫面就會開始播"}
            </p>
          </div>
          <button type="button" className="icon-x" onClick={onClose} aria-label="關閉"><X className="h-4 w-4" /></button>
        </div>

        <div className="mt-3 flex flex-col gap-1.5" role="radiogroup" aria-label="選擇音樂">
          <button type="button" role="radio" aria-checked={settings.musicMode === "auto"} className={`music-row ${settings.musicMode === "auto" ? "music-row-on" : ""}`} onClick={() => pick("auto")}>
            <Shuffle className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1 text-left">
              <b className="block text-sm">自動（依章節換曲）</b>
              <span className="block text-xs opacity-75">選關畫面播主題曲，每一章播自己的曲子</span>
            </span>
          </button>
          {TRACKS.map((t) => {
            const on = settings.musicMode === t.id;
            const live = playing === t.id;
            return (
              <button key={t.id} type="button" role="radio" aria-checked={on} className={`music-row ${on ? "music-row-on" : ""}`} onClick={() => pick(t.id)}>
                <Play className="h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1 text-left">
                  <b className="block text-sm">固定播：{t.name}</b>
                  <span className="block truncate text-xs opacity-75">{t.title}</span>
                </span>
                {live && <span className="music-eq" aria-label="正在播"><i /><i /><i /></span>}
              </button>
            );
          })}
          <button type="button" role="radio" aria-checked={settings.musicMode === "off"} className={`music-row ${settings.musicMode === "off" ? "music-row-on" : ""}`} onClick={() => pick("off")}>
            <Square className="h-4 w-4 shrink-0" />
            <span className="flex-1 text-left text-sm font-bold">停止音樂</span>
          </button>
        </div>

        <div className="mt-3 flex items-center gap-3">
          <button
            type="button"
            className="hud-btn shrink-0"
            onClick={() => onSettings({ muted: !settings.muted })}
            aria-label={settings.muted ? "取消靜音" : "靜音"}
            title={settings.muted ? "取消靜音" : "靜音（音樂和音效）"}
          >
            {settings.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            <span className="text-xs font-bold">{settings.muted ? "取消靜音" : "靜音"}</span>
          </button>
          <label className="flex flex-1 items-center gap-2 text-xs">
            <span className="shrink-0">音樂音量</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(settings.musicVolume * 100)}
              onChange={(e) => onSettings({ musicVolume: Number(e.target.value) / 100 })}
              className="music-vol flex-1"
              aria-label="音樂音量"
            />
            <span className="w-8 text-right tabular-nums">{Math.round(settings.musicVolume * 100)}</span>
          </label>
        </div>
      </div>
    </div>
  );
}
