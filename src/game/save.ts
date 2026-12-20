// 存檔：關卡星等、天賦與設定。key 格式「遊戲名-save-v1:欄位」，跟原本三款完全分開。
import type { Difficulty, TalentRanks } from "./data/meta";
import type { MusicMode } from "../audio/music";
import type { Quality } from "./render/BattleView";
import type { BattleReport } from "./core/battle";
import { emptyLife, newAchievements, type AchDef, type LifeStats } from "./data/achievements";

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
  /** 見過的敵人（圖鑑用） */
  seen: Record<string, boolean>;
  /** 累計紀錄 */
  life: LifeStats;
  /** 達成的成就 → 達成時間 */
  achievements: Record<string, number>;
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
  /** 看完或略過第一關的引導教學 */
  tutorialDone: boolean;
  /** 畫質：auto 依裝置、太卡自動降 */
  quality: Quality;
  /** 戰鬥畫面左上角顯示每秒格數 */
  showFps: boolean;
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
  const p = read<Progress>("progress", { stars: {}, bestLives: {}, hardCleared: {}, endlessBest: {}, talents: {}, seen: {}, life: emptyLife(), achievements: {} });
  p.life = { ...emptyLife(), ...p.life };
  return p;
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
  unlockAchievements(p);
  saveProgress(p);
  return p;
}

function unlockAchievements(p: Progress, battle?: Parameters<typeof newAchievements>[2]): AchDef[] {
  const got = newAchievements(p, p.achievements, battle);
  if (got.length) {
    const now = Date.now();
    p.achievements = { ...p.achievements };
    for (const a of got) p.achievements[a.id] = now;
  }
  return got;
}

/** 讀存檔時順便補發已經達成、但還沒記下的成就（例如舊存檔） */
export function refreshAchievements(): Progress {
  const p = loadProgress();
  if (unlockAchievements(p).length) saveProgress(p);
  return p;
}

export interface BattleOutcome {
  report: BattleReport;
  /** won／lost：打完；quit：中途離開或重來 */
  outcome: "won" | "lost" | "quit";
  levelId: string;
  stars: number;
  lives: number;
  leaks: number;
  wave: number;
  difficulty: Difficulty;
  endless: boolean;
}

/** 一場結束（或離開）時：記星數、累計紀錄、圖鑑、成就；回傳新達成的成就 */
export function recordBattle(o: BattleOutcome): { progress: Progress; unlocked: AchDef[] } {
  const p = loadProgress();
  const r = o.report;
  if (o.outcome === "won") {
    p.stars = { ...p.stars, [o.levelId]: Math.max(p.stars[o.levelId] ?? 0, o.stars) };
    p.bestLives = { ...p.bestLives, [o.levelId]: Math.max(p.bestLives[o.levelId] ?? 0, o.lives) };
    if (o.difficulty === "hard") p.hardCleared = { ...p.hardCleared, [o.levelId]: true };
  }
  if (o.endless && o.wave > 0) p.endlessBest = { ...p.endlessBest, [o.levelId]: Math.max(p.endlessBest[o.levelId] ?? 0, o.wave) };
  p.seen = { ...p.seen };
  for (const k of r.seen) p.seen[k] = true;
  const l = { ...p.life, bossKills: { ...p.life.bossKills }, killsByKind: { ...p.life.killsByKind } };
  if (o.outcome !== "quit" || r.livesByWave.length > 0) l.battles += 1;
  if (o.outcome === "won") l.wins += 1;
  for (const [k, n] of Object.entries(r.killsByKind)) {
    l.killsByKind[k as keyof typeof l.killsByKind] = (l.killsByKind[k as keyof typeof l.killsByKind] ?? 0) + (n ?? 0);
    l.kills += n ?? 0;
  }
  for (const k of r.bossesKilled) l.bossKills[k] = (l.bossKills[k] ?? 0) + 1;
  l.elites += r.elitesKilled;
  l.goldEarned += r.goldEarned;
  l.built += r.built;
  l.upgrades += r.upgrades;
  l.merges += r.merges;
  l.branches += r.branches;
  l.spells += Object.values(r.spells).reduce((a, b) => a + (b ?? 0), 0);
  l.heroSkills += r.heroSkills;
  p.life = l;
  const unlocked = unlockAchievements(p, o.outcome === "quit" ? undefined : { report: r, won: o.outcome === "won", stars: o.stars, difficulty: o.difficulty, leaks: o.leaks, endless: o.endless });
  saveProgress(p);
  return { progress: p, unlocked };
}

export function loadSettings(): Settings {
  const saved = read<Partial<Settings>>("settings", {});
  // 舊存檔看過說明的人，就當教學看過了
  const defaults: Settings = { speed: 1, muted: false, seenIntro: false, difficulty: "normal", musicMode: "auto", musicVolume: 0.6, tutorialDone: !!saved.seenIntro, quality: "auto", showFps: false };
  return { ...defaults, ...saved };
}

export function saveSettings(s: Settings): void {
  write("settings", s);
}
