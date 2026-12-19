// 存檔：關卡星等、天賦與設定。key 格式「遊戲名-save-v1:欄位」，跟原本三款完全分開。
import type { Difficulty, TalentRanks } from "./data/meta";
import type { MusicMode } from "../audio/music";

const PREFIX = "soulward-bastion-3d-save-v1:";

export interface Progress {
  /** 每關最好的星數 */
  stars: Record<string, number>;
  /** 每關最好成績：剩下的城門耐久 */
  bestLives: Record<string, number>;
  /** 用困難打過的關 */
  hardCleared: Record<string, boolean>;
  /** 無盡模式最高撐到第幾波 */
  endlessBest: Record<string, number>;
  /** 天賦樹各節點的等級 */
  talents: TalentRanks;
}

export interface Settings {
  speed: 1 | 2 | 3;
  muted: boolean;
  /** 是否看過新手提示 */
  seenIntro: boolean;
  difficulty: Difficulty;
  /** 背景音樂：auto 依章節、off 停止，或固定某一首 */
  musicMode: MusicMode;
  /** 音樂音量 0–1 */
  musicVolume: number;
}

function read<T>(field: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(PREFIX + field);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as { v?: T };
    return parsed && parsed.v !== undefined ? { ...fallback, ...parsed.v } : fallback;
  } catch {
    return fallback;
  }
}

function write<T>(field: string, value: T): void {
  try {
    localStorage.setItem(PREFIX + field, JSON.stringify({ v: value }));
  } catch {
    // 瀏覽器不讓存（無痕模式等）就算了
  }
}

export function loadProgress(): Progress {
  return read<Progress>("progress", { stars: {}, bestLives: {}, hardCleared: {}, endlessBest: {}, talents: {} });
}

export function saveProgress(p: Progress): void {
  write("progress", p);
}

export function recordResult(levelId: string, stars: number, lives: number, difficulty: Difficulty = "normal"): Progress {
  const p = loadProgress();
  p.stars = { ...p.stars, [levelId]: Math.max(p.stars[levelId] ?? 0, stars) };
  p.bestLives = { ...p.bestLives, [levelId]: Math.max(p.bestLives[levelId] ?? 0, lives) };
  if (difficulty === "hard") p.hardCleared = { ...p.hardCleared, [levelId]: true };
  saveProgress(p);
  return p;
}

export function recordEndless(levelId: string, wave: number): Progress {
  const p = loadProgress();
  p.endlessBest = { ...p.endlessBest, [levelId]: Math.max(p.endlessBest[levelId] ?? 0, wave) };
  saveProgress(p);
  return p;
}

export function saveTalents(talents: TalentRanks): Progress {
  const p = loadProgress();
  p.talents = { ...talents };
  saveProgress(p);
  return p;
}

export function loadSettings(): Settings {
  const defaults: Settings = { speed: 1, muted: false, seenIntro: false, difficulty: "normal", musicMode: "auto", musicVolume: 0.6 };
  return { ...defaults, ...read<Partial<Settings>>("settings", {}) };
}

export function saveSettings(s: Settings): void {
  write("settings", s);
}
