// 敵人資料。王國邊城這一章的入侵者，數值沿用 2D 城堡塔防（速度 ÷ 25 換成世界單位／秒）。
// 被兵營士兵或英雄擋住時會停下來互砍（atk）。第三階段會加上妖怪山道、幽冥古鎮的敵人與精英詞綴。

export type EnemyKind = "goblin" | "worg" | "orc" | "knight" | "gargoyle" | "troll";

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  hp: number;
  speed: number;
  /** 物理減傷 0–0.8 */
  armor: number;
  /** 魔法減傷 0–0.8 */
  magicResist: number;
  reward: number;
  /** 衝進城門扣幾點城門耐久 */
  livesCost: number;
  flying?: boolean;
  /** 每秒回血 */
  regen?: number;
  /** 模型大小（血條高度用） */
  height: number;
  /** 被士兵或英雄擋住時，每秒砍一下的傷害 */
  atk: number;
  /** 大型敵人（伏魔神將多打五成） */
  big?: boolean;
  desc: string;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  goblin: {
    kind: "goblin", name: "哥布林斥候", hp: 65, speed: 2.9, armor: 0, magicResist: 0, reward: 12, livesCost: 1, atk: 6, height: 1.2,
    desc: "跑得快、身子薄，常常一大群一起衝。",
  },
  worg: {
    kind: "worg", name: "荒原戰狼", hp: 90, speed: 3.8, armor: 0, magicResist: 0.1, reward: 16, livesCost: 1, atk: 9, height: 1.1,
    desc: "全場最快的野獸，會從林間小徑殺出來。",
  },
  orc: {
    kind: "orc", name: "獸人蠻兵", hp: 200, speed: 1.85, armor: 0.25, magicResist: 0, reward: 28, livesCost: 1, atk: 15, height: 1.6,
    desc: "皮粗肉厚，物理傷害減 25%。",
  },
  knight: {
    kind: "knight", name: "黑鐵騎士", hp: 340, speed: 1.4, armor: 0.6, magicResist: 0.05, reward: 48, livesCost: 2, atk: 24, height: 1.8,
    desc: "全身黑鐵板甲，物理傷害減 60%，要靠法師塔破甲。",
  },
  gargoyle: {
    kind: "gargoyle", name: "石翼魔", hp: 150, speed: 2.2, armor: 0, magicResist: 0.25, reward: 32, livesCost: 1, atk: 14, height: 2.6, flying: true,
    desc: "會飛！砲塔打不到，只能靠箭塔和法師塔。",
  },
  troll: {
    kind: "troll", name: "山岩巨魔", hp: 650, speed: 1.12, armor: 0.15, magicResist: 0.2, reward: 75, livesCost: 3, atk: 35, height: 2.4, regen: 20, big: true,
    desc: "每秒回 20 點血，要集中火力一口氣打掉。",
  },
};
