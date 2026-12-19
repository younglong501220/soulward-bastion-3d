// 背景音樂：使用者提供的 5 首曲子。自動模式依畫面（標題／章節）換曲，也可固定一首或停止。
import type { Chapter } from "../game/data/enemies";

export type TrackId = "theme" | "ch1" | "ch2" | "ch3" | "ch4";
export type MusicMode = "auto" | "off" | TrackId;
export type MusicScene = "title" | Chapter;

export interface TrackInfo {
  id: TrackId;
  name: string;
  title: string;
  file: string;
}

export const TRACKS: TrackInfo[] = [
  { id: "theme", name: "主題曲", title: "The Cold Stone Gate", file: "theme.mp3" },
  { id: "ch1", name: "王國邊城", title: "Cold Stone Sentinel", file: "ch1-kingdom.mp3" },
  { id: "ch2", name: "妖怪山道", title: "The Nameless Pass", file: "ch2-yokai.mp3" },
  { id: "ch3", name: "幽冥古鎮", title: "Lament of the Forgotten Street", file: "ch3-ghost.mp3" },
  { id: "ch4", name: "天魔領域", title: "Crown of the Sunless", file: "ch4-demon.mp3" },
];

const SCENE_TRACK: Record<string, TrackId> = { title: "theme", 1: "ch1", 2: "ch2", 3: "ch3", 4: "ch4" };

class MusicPlayer {
  private el: HTMLAudioElement | null = null;
  private current: TrackId | null = null;
  private mode: MusicMode = "auto";
  private scene: MusicScene = "title";
  private muted = false;
  private volume = 0.6;
  private unlocked = false;
  private fadeTimer = 0;

  private audio(): HTMLAudioElement | null {
    if (typeof document === "undefined") return null;
    if (!this.el) {
      const el = document.createElement("audio");
      el.loop = true;
      el.preload = "auto";
      el.setAttribute("playsinline", "");
      el.style.display = "none";
      document.body.appendChild(el);
      this.el = el;
    }
    return this.el;
  }

  /** 現在應該播哪一首（null 表示不播） */
  wanted(): TrackId | null {
    if (this.mode === "off") return null;
    if (this.mode === "auto") return SCENE_TRACK[String(this.scene)] ?? "theme";
    return this.mode;
  }

  playing(): TrackId | null {
    return this.el && !this.el.paused ? this.current : null;
  }

  configure(opts: { mode?: MusicMode; volume?: number; muted?: boolean }) {
    if (opts.mode !== undefined) this.mode = opts.mode;
    if (opts.volume !== undefined) this.volume = Math.max(0, Math.min(1, opts.volume));
    if (opts.muted !== undefined) this.muted = opts.muted;
    this.apply();
  }

  setScene(scene: MusicScene) {
    this.scene = scene;
    this.apply();
  }

  /** 瀏覽器要等使用者點過畫面才能放音樂 */
  unlock() {
    if (this.unlocked) return;
    this.unlocked = true;
    this.apply();
  }

  private apply() {
    const el = this.audio();
    if (!el) return;
    el.volume = this.volume;
    el.muted = this.muted;
    const want = this.wanted();
    if (!want || this.volume <= 0) {
      el.pause();
      if (!want) this.current = null;
      return;
    }
    if (want !== this.current) {
      const info = TRACKS.find((t) => t.id === want)!;
      this.current = want;
      el.src = `${import.meta.env.BASE_URL}music/${info.file}`;
      el.currentTime = 0;
    }
    if (!this.unlocked || this.muted) {
      if (this.muted) el.pause();
      return;
    }
    // 遊戲暫停中不要自己播起來
    if (document.querySelector(".gp-ov:not(.gp-hidden)")) return;
    if (el.paused) {
      el.volume = 0;
      el.play().then(() => this.fadeIn()).catch(() => {
        // 還不能播（沒點過畫面），下次點擊再試
        this.unlocked = false;
      });
    }
  }

  private fadeIn() {
    const el = this.el;
    if (!el) return;
    window.clearInterval(this.fadeTimer);
    const target = this.volume;
    let v = 0;
    this.fadeTimer = window.setInterval(() => {
      v = Math.min(target, v + target / 12);
      el.volume = v;
      if (v >= target) window.clearInterval(this.fadeTimer);
    }, 50);
  }
}

export const music = new MusicPlayer();
