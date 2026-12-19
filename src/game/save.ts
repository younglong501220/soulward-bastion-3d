// 存檔：關卡星等與設定。key 格式「遊戲名-save-v1:欄位」，跟原本三款完全分開。
const PREFIX = "soulward-bastion-3d-save-v1:";

export interface Progress {
  /** 每關最好的星數 */
  stars: Record<string, number>;
  /** 每關最好成績：剩下的城門耐久 */
  bestLives: Record<string, number>;
}

export interface Settings {
  speed: 1 | 2 | 3;
  muted: boolean;
  /** 是否看過新手提示 */
  seenIntro: boolean;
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
  return read<Progress>("progress", { stars: {}, bestLives: {} });
}

export function saveProgress(p: Progress): void {
  write("progress", p);
}

export function recordResult(levelId: string, stars: number, lives: number): Progress {
  const p = loadProgress();
  p.stars = { ...p.stars, [levelId]: Math.max(p.stars[levelId] ?? 0, stars) };
  p.bestLives = { ...p.bestLives, [levelId]: Math.max(p.bestLives[levelId] ?? 0, lives) };
  saveProgress(p);
  return p;
}

export function loadSettings(): Settings {
  return read<Settings>("settings", { speed: 1, muted: false, seenIntro: false });
}

export function saveSettings(s: Settings): void {
  write("settings", s);
}
