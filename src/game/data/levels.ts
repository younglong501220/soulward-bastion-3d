// 關卡資料。格子座標 (c, r)：c 往右、r 往下。路線是轉角點的清單，相鄰兩點必須同一列或同一行。
import type { EnemyKind } from "./enemies";

export type Theme = "forest" | "mountain" | "volcano" | "yokai" | "ghost";

export interface WaveGroup {
  kind: EnemyKind;
  count: number;
  /** 每隻之間隔幾秒 */
  interval: number;
  /** 這一組在波次開始後幾秒才出發 */
  delay: number;
  /** 走第幾條路（預設 0） */
  path?: number;
  /** 血量倍率（預設 1） */
  hpMult?: number;
}

export interface WaveDef {
  groups: WaveGroup[];
  /** 打完這波的獎金 */
  reward: number;
  tip: string;
}

export interface LevelDef {
  id: string;
  chapter: 1 | 2 | 3;
  index: number;
  name: string;
  subtitle: string;
  description: string;
  theme: Theme;
  cols: number;
  rows: number;
  paths: Array<Array<[number, number]>>;
  /** 不能蓋塔的裝飾格（樹、石頭） */
  props: Array<[number, number, "tree" | "rock" | "camp"]>;
  startGold: number;
  lives: number;
  /** 整關敵人血量倍率（格子自由蓋塔比 2D 版固定塔位強，所以血量要調高） */
  hpScale: number;
  waves: WaveDef[];
  /** 這一關是否已經做好（還沒做好的只在選關畫面顯示「之後開放」） */
  ready: boolean;
}

export const LEVELS: LevelDef[] = [
  {
    id: "c1-greenwood",
    chapter: 1,
    index: 1,
    name: "青林哨站",
    subtitle: "第一章 王國邊城 · 第 1 關",
    description: "王國邊境的林道遭到哥布林和野獸入侵。主道從西邊進來，戰狼會從南邊的林間小徑殺出，守住城門！",
    theme: "forest",
    cols: 18,
    rows: 11,
    paths: [
      [[0, 3], [4, 3], [4, 7], [9, 7], [9, 3], [14, 3], [14, 8], [17, 8]],
      [[6, 10], [6, 7], [9, 7], [9, 3], [14, 3], [14, 8], [17, 8]],
    ],
    props: [
      [1, 0, "tree"], [2, 1, "tree"], [0, 6, "tree"], [1, 9, "tree"], [3, 10, "tree"],
      [7, 1, "rock"], [11, 0, "tree"], [12, 1, "tree"], [16, 1, "tree"], [17, 3, "tree"],
      [11, 9, "tree"], [12, 10, "rock"], [16, 10, "tree"], [7, 5, "camp"], [12, 6, "rock"],
    ],
    startGold: 380,
    lives: 20,
    hpScale: 1.4,
    ready: true,
    waves: [
      { reward: 60, tip: "哥布林斥候來了！先在第一個轉角旁蓋箭塔。", groups: [{ kind: "goblin", count: 6, interval: 1.2, delay: 0 }] },
      { reward: 70, tip: "一大群哥布林！多蓋一座箭塔，或試試砲塔炸一整群。", groups: [{ kind: "goblin", count: 10, interval: 0.9, delay: 0 }] },
      {
        reward: 80,
        tip: "荒原戰狼從南邊小徑衝出來，速度很快！小徑出口附近要有塔。",
        groups: [
          { kind: "worg", count: 5, interval: 1.0, delay: 0, path: 1 },
          { kind: "goblin", count: 8, interval: 0.8, delay: 3 },
        ],
      },
      {
        reward: 90,
        tip: "獸人蠻兵皮粗肉厚，砲塔和法師塔對付牠們最有效。",
        groups: [
          { kind: "orc", count: 4, interval: 1.8, delay: 0 },
          { kind: "goblin", count: 12, interval: 0.7, delay: 2 },
        ],
      },
      {
        reward: 100,
        tip: "黑鐵騎士物理減傷 60%，一定要有法師塔！",
        groups: [
          { kind: "knight", count: 3, interval: 2.2, delay: 0 },
          { kind: "orc", count: 5, interval: 1.5, delay: 3 },
          { kind: "worg", count: 6, interval: 0.8, delay: 5, path: 1 },
        ],
      },
      {
        reward: 110,
        tip: "石翼魔會飛，砲塔打不到！靠箭塔和法師塔把牠們射下來。",
        groups: [
          { kind: "gargoyle", count: 8, interval: 1.0, delay: 0 },
          { kind: "orc", count: 6, interval: 1.4, delay: 3 },
        ],
      },
      {
        reward: 120,
        tip: "山岩巨魔每秒回血，集中火力一口氣打掉！",
        groups: [
          { kind: "troll", count: 2, interval: 3.0, delay: 0 },
          { kind: "knight", count: 4, interval: 1.8, delay: 2 },
          { kind: "gargoyle", count: 6, interval: 1.1, delay: 4 },
        ],
      },
      {
        reward: 200,
        tip: "最後一波，全軍壓境！把塔升到最高級撐住！",
        groups: [
          { kind: "troll", count: 3, interval: 2.5, delay: 0 },
          { kind: "knight", count: 6, interval: 1.5, delay: 2 },
          { kind: "gargoyle", count: 10, interval: 0.8, delay: 4 },
          { kind: "worg", count: 8, interval: 0.6, delay: 6, path: 1 },
        ],
      },
    ],
  },
  { id: "c1-rockpass", chapter: 1, index: 2, name: "落石山口", subtitle: "第一章 王國邊城 · 第 2 關", description: "兩條山路夾擊的隘口。", theme: "mountain", cols: 18, rows: 11, paths: [], props: [], startGold: 0, lives: 20, hpScale: 1, waves: [], ready: false },
  { id: "c1-ember", chapter: 1, index: 3, name: "熔岩要塞", subtitle: "第一章 王國邊城 · 第 3 關", description: "火山腳下的最後防線，鋼鐵巨像在等著。", theme: "volcano", cols: 18, rows: 11, paths: [], props: [], startGold: 0, lives: 20, hpScale: 1, waves: [], ready: false },
  { id: "c2-yokai", chapter: 2, index: 1, name: "妖怪山道", subtitle: "第二章 妖怪山道", description: "百鬼夜行的山道，狐妖與鬼王出沒。", theme: "yokai", cols: 18, rows: 11, paths: [], props: [], startGold: 0, lives: 20, hpScale: 1, waves: [], ready: false },
  { id: "c3-ghost", chapter: 3, index: 1, name: "幽冥古鎮", subtitle: "第三章 幽冥古鎮", description: "鬼門大開的古鎮，紙紮傀儡守著城隍祭壇。", theme: "ghost", cols: 18, rows: 11, paths: [], props: [], startGold: 0, lives: 20, hpScale: 1, waves: [], ready: false },
];

export const CHAPTER_NAMES: Record<1 | 2 | 3, string> = {
  1: "第一章 王國邊城",
  2: "第二章 妖怪山道",
  3: "第三章 幽冥古鎮",
};

/** 依剩餘城門耐久給星：18 以上三星、10 以上兩星，其餘一星 */
export function starsFor(lives: number, maxLives: number): number {
  const ratio = lives / maxLives;
  if (ratio >= 0.9) return 3;
  if (ratio >= 0.5) return 2;
  return 1;
}
