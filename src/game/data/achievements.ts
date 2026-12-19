// 成就：一場打完（或離開）時檢查；累計數字存在存檔的 life 裡。
import type { BattleReport } from "../core/battle";
import type { EnemyKind } from "./enemies";
import { ENEMIES } from "./enemies";
import { LEVELS } from "./levels";
import { TALENTS, TALENT_ORDER, type Difficulty, type TalentRanks } from "./meta";

/** 累計紀錄 */
export interface LifeStats {
  battles: number;
  wins: number;
  kills: number;
  elites: number;
  goldEarned: number;
  built: number;
  upgrades: number;
  merges: number;
  branches: number;
  spells: number;
  heroSkills: number;
  /** 每種首領被擊倒幾次 */
  bossKills: Partial<Record<EnemyKind, number>>;
  /** 每種敵人累計擊倒數（圖鑑用） */
  killsByKind: Partial<Record<EnemyKind, number>>;
}

export function emptyLife(): LifeStats {
  return { battles: 0, wins: 0, kills: 0, elites: 0, goldEarned: 0, built: 0, upgrades: 0, merges: 0, branches: 0, spells: 0, heroSkills: 0, bossKills: {}, killsByKind: {} };
}

/** 檢查成就時看得到的資料 */
export interface AchState {
  stars: Record<string, number>;
  hardCleared: Record<string, boolean>;
  endlessBest: Record<string, number>;
  talents: TalentRanks;
  seen: Record<string, boolean>;
  life: LifeStats;
}

/** 剛打完的這一場（只在打完一場時有） */
export interface AchBattle {
  report: BattleReport;
  won: boolean;
  stars: number;
  difficulty: Difficulty;
  leaks: number;
  endless: boolean;
}

export type AchGroup = "戰役" | "首領" | "挑戰" | "收集";

export interface AchDef {
  id: string;
  name: string;
  desc: string;
  group: AchGroup;
  /** 達成條件 */
  check: (s: AchState, b?: AchBattle) => boolean;
  /** 進度（目前／目標），可省略 */
  progress?: (s: AchState) => [number, number];
}

const chapterIds = (ch: number) => LEVELS.filter((l) => l.chapter === ch).map((l) => l.id);
const clearedCount = (s: AchState, ids: string[]) => ids.filter((id) => (s.stars[id] ?? 0) > 0).length;
const ALL_IDS = LEVELS.map((l) => l.id);
const ENEMY_KINDS = Object.keys(ENEMIES) as EnemyKind[];
const talentMax = TALENT_ORDER.reduce((n, id) => n + TALENTS[id].maxRank, 0);
const talentNow = (t: TalentRanks) => TALENT_ORDER.reduce((n, id) => n + Math.min(TALENTS[id].maxRank, t[id] ?? 0), 0);
const bestEndless = (s: AchState) => Math.max(0, ...Object.values(s.endlessBest));

const chapterAch = (ch: number, id: string, name: string): AchDef => ({
  id,
  name,
  desc: `打過第${"一二三四"[ch - 1]}章全部 3 關`,
  group: "戰役",
  check: (s) => clearedCount(s, chapterIds(ch)) >= chapterIds(ch).length,
  progress: (s) => [clearedCount(s, chapterIds(ch)), chapterIds(ch).length],
});

const bossAch = (kind: EnemyKind, id: string, name: string): AchDef => ({
  id,
  name,
  desc: `擊倒首領「${ENEMIES[kind].name}」`,
  group: "首領",
  check: (s) => (s.life.bossKills[kind] ?? 0) > 0,
});

export const ACHIEVEMENTS: AchDef[] = [
  { id: "first_win", name: "初次守城", desc: "打贏任何一關", group: "戰役", check: (s) => s.life.wins > 0 },
  chapterAch(1, "ch1", "邊城安定"),
  chapterAch(2, "ch2", "山道肅清"),
  chapterAch(3, "ch3", "古鎮超渡"),
  chapterAch(4, "ch4", "天魔伏誅"),
  {
    id: "all_stars", name: "滿天星斗", desc: "12 關全部拿到三星", group: "戰役",
    check: (s) => ALL_IDS.every((id) => (s.stars[id] ?? 0) >= 3),
    progress: (s) => [ALL_IDS.filter((id) => (s.stars[id] ?? 0) >= 3).length, ALL_IDS.length],
  },
  bossAch("colossus", "boss_colossus", "推倒巨像"),
  bossAch("oniking", "boss_oniking", "斬鬼王"),
  bossAch("oxhead", "boss_oxhead", "鎮魔牛頭"),
  bossAch("demonlord", "boss_demonlord", "弒天魔"),
  { id: "three_star", name: "完美防線", desc: "任一關拿到三星", group: "挑戰", check: (s) => Object.values(s.stars).some((n) => n >= 3) },
  { id: "flawless", name: "滴水不漏", desc: "一隻敵人都沒漏掉，打贏一關", group: "挑戰", check: (_s, b) => !!b && b.won && !b.endless && b.leaks === 0 },
  { id: "hard_win", name: "鐵壁", desc: "用困難難度打贏一關", group: "挑戰", check: (s) => Object.values(s.hardCleared).some(Boolean) },
  {
    id: "hard_all", name: "不破之城", desc: "用困難難度打過全部 12 關", group: "挑戰",
    check: (s) => ALL_IDS.every((id) => s.hardCleared[id]),
    progress: (s) => [ALL_IDS.filter((id) => s.hardCleared[id]).length, ALL_IDS.length],
  },
  { id: "endless20", name: "無盡長征", desc: "無盡模式撐到第 20 波", group: "挑戰", check: (s) => bestEndless(s) >= 20, progress: (s) => [Math.min(20, bestEndless(s)), 20] },
  { id: "endless40", name: "無盡傳說", desc: "無盡模式撐到第 40 波", group: "挑戰", check: (s) => bestEndless(s) >= 40, progress: (s) => [Math.min(40, bestEndless(s)), 40] },
  { id: "all_towers", name: "七塔齊鳴", desc: "一場裡 7 種塔都蓋過", group: "挑戰", check: (_s, b) => !!b && b.report.towerKinds.length >= 7 },
  { id: "spell_master", name: "五術皆通", desc: "一場裡 5 種法術都用過", group: "挑戰", check: (_s, b) => !!b && Object.keys(b.report.spells).length >= 5 },
  { id: "rich", name: "富甲一方", desc: "一場賺到 5000 金幣", group: "挑戰", check: (_s, b) => !!b && b.report.goldEarned >= 5000 },
  { id: "kills1000", name: "千人斬", desc: "累計擊倒 1000 個敵人", group: "收集", check: (s) => s.life.kills >= 1000, progress: (s) => [Math.min(1000, s.life.kills), 1000] },
  { id: "kills10000", name: "萬夫莫敵", desc: "累計擊倒 10000 個敵人", group: "收集", check: (s) => s.life.kills >= 10000, progress: (s) => [Math.min(10000, s.life.kills), 10000] },
  { id: "elite100", name: "精英剋星", desc: "累計擊倒 100 個精英", group: "收集", check: (s) => s.life.elites >= 100, progress: (s) => [Math.min(100, s.life.elites), 100] },
  { id: "branch", name: "匠心獨具", desc: "第一次把塔升到第 4 級", group: "收集", check: (s) => s.life.branches > 0 },
  { id: "merge", name: "合二為一", desc: "第一次讓兩座塔合體", group: "收集", check: (s) => s.life.merges > 0 },
  {
    id: "codex", name: "百鬼圖鑑", desc: "18 種敵人全部見過", group: "收集",
    check: (s) => ENEMY_KINDS.every((k) => s.seen[k]),
    progress: (s) => [ENEMY_KINDS.filter((k) => s.seen[k]).length, ENEMY_KINDS.length],
  },
  { id: "talent_full", name: "天賦全開", desc: "天賦樹全部升滿", group: "收集", check: (s) => talentNow(s.talents) >= talentMax, progress: (s) => [talentNow(s.talents), talentMax] },
];

export const ACH_GROUPS: AchGroup[] = ["戰役", "首領", "挑戰", "收集"];

/** 回傳這次新達成的成就 */
export function newAchievements(state: AchState, done: Record<string, number>, battle?: AchBattle): AchDef[] {
  return ACHIEVEMENTS.filter((a) => !done[a.id] && a.check(state, battle));
}
