// 敵人資料，四章共 18 種（名稱全部原創）。
// 第一章王國邊城：沿用 2D 城堡塔防的 8 種入侵者（速度 ÷ 25 換成世界單位／秒）。
// 第二章妖怪山道：妖怪塔防的 4 種妖怪。第三章幽冥古鎮：還魂之地的 3 種鬼怪。第四章天魔領域：新的 3 種天魔。
// 被兵營士兵或英雄擋住時會停下來互砍（atk）。

export type EnemyKind =
  | "goblin" | "worg" | "orc" | "knight" | "gargoyle" | "troll" | "necro" | "colossus"
  | "imp" | "fox" | "eye" | "oniking"
  | "soul" | "bride" | "oxhead"
  | "fiend" | "shade" | "demonlord";

export type Chapter = 1 | 2 | 3 | 4;

/** 特殊能力 */
export type EnemyAbility =
  /** 遠距離黑魔法打士兵和英雄 */
  | "curse"
  /** 重踏：震暈附近的士兵和英雄 */
  | "stomp"
  /** 對箭和砲彈有機率閃開 */
  | "dodge"
  /** 血量剩一半時暴怒加速 */
  | "enrage"
  /** 附近的敵人走得更快 */
  | "haste"
  /** 震波：附近的塔停火、打散空中的子彈 */
  | "shock"
  /** 倒下時爆炸，燒傷附近的士兵和英雄 */
  | "deathburst"
  /** 天魔王：輪流重踏和震波，血量剩一半時暴怒 */
  | "overlord";

export interface EnemyDef {
  kind: EnemyKind;
  name: string;
  chapter: Chapter;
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
  boss?: boolean;
  ability?: EnemyAbility;
  desc: string;
}

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  /* ---------- 第一章 王國邊城 ---------- */
  goblin: {
    kind: "goblin", name: "哥布林斥候", chapter: 1, hp: 65, speed: 2.9, armor: 0, magicResist: 0, reward: 12, livesCost: 1, atk: 6, height: 1.2,
    desc: "跑得快、身子薄，常常一大群一起衝。",
  },
  worg: {
    kind: "worg", name: "荒原戰狼", chapter: 1, hp: 90, speed: 3.8, armor: 0, magicResist: 0.1, reward: 16, livesCost: 1, atk: 9, height: 1.1,
    desc: "全場最快的野獸，會從林間小徑殺出來。",
  },
  orc: {
    kind: "orc", name: "獸人蠻兵", chapter: 1, hp: 200, speed: 1.85, armor: 0.25, magicResist: 0, reward: 28, livesCost: 1, atk: 15, height: 1.6,
    desc: "皮粗肉厚，物理傷害減 25%。",
  },
  knight: {
    kind: "knight", name: "黑鐵騎士", chapter: 1, hp: 340, speed: 1.4, armor: 0.6, magicResist: 0.05, reward: 48, livesCost: 2, atk: 24, height: 1.8,
    desc: "全身黑鐵板甲，物理傷害減 60%，要靠法師塔破甲。",
  },
  gargoyle: {
    kind: "gargoyle", name: "石翼魔", chapter: 1, hp: 150, speed: 2.2, armor: 0, magicResist: 0.25, reward: 32, livesCost: 1, atk: 14, height: 2.6, flying: true,
    desc: "會飛！砲塔和士兵碰不到，只能靠箭塔、法師塔和神將。",
  },
  troll: {
    kind: "troll", name: "山岩巨魔", chapter: 1, hp: 650, speed: 1.12, armor: 0.15, magicResist: 0.2, reward: 75, livesCost: 3, atk: 35, height: 2.4, regen: 20, big: true,
    desc: "每秒回 20 點血，要集中火力一口氣打掉。",
  },
  necro: {
    kind: "necro", name: "骸骨咒術師", chapter: 1, hp: 260, speed: 1.6, armor: 0.1, magicResist: 0.5, reward: 55, livesCost: 2, atk: 12, height: 1.8, ability: "curse",
    desc: "魔法減傷 50%。每 2.5 秒朝附近的士兵或英雄丟一團黑火，最好用箭塔和砲塔對付。",
  },
  colossus: {
    kind: "colossus", name: "鋼鐵巨像", chapter: 1, hp: 2600, speed: 0.88, armor: 0.35, magicResist: 0.3, reward: 350, livesCost: 10, atk: 65, height: 3.6, big: true, boss: true, ability: "stomp",
    desc: "熔岩要塞的首領。每 7 秒重踏地面，震暈附近的士兵和英雄 2 秒。",
  },

  /* ---------- 第二章 妖怪山道 ---------- */
  imp: {
    kind: "imp", name: "綠皮小鬼", chapter: 2, hp: 85, speed: 2.6, armor: 0.05, magicResist: 0.05, reward: 13, livesCost: 1, atk: 7, height: 1.3,
    desc: "圓滾滾的小妖，一蹦一跳成群結隊地衝。",
  },
  fox: {
    kind: "fox", name: "疾風狐妖", chapter: 2, hp: 120, speed: 4.1, armor: 0, magicResist: 0.2, reward: 20, livesCost: 1, atk: 10, height: 1.2, ability: "dodge",
    desc: "跑得比戰狼還快，還有 25% 機會閃開箭和砲彈；法術和光環躲不掉。",
  },
  eye: {
    kind: "eye", name: "符咒獨眼靈", chapter: 2, hp: 170, speed: 2.0, armor: 0, magicResist: 0.45, reward: 30, livesCost: 1, atk: 12, height: 2.4, flying: true,
    desc: "貼著黃符的飄浮幽靈，會飛、魔法減傷 45%，用箭塔打最有效。",
  },
  oniking: {
    kind: "oniking", name: "赤角鬼王", chapter: 2, hp: 2000, speed: 0.95, armor: 0.45, magicResist: 0.2, reward: 300, livesCost: 8, atk: 55, height: 3.2, big: true, boss: true, ability: "enrage",
    desc: "妖怪山道的首領，黑鐵重甲物理減傷 45%。血量剩一半時暴怒，走路快六成。",
  },

  /* ---------- 第三章 幽冥古鎮 ---------- */
  soul: {
    kind: "soul", name: "遊魂", chapter: 3, hp: 95, speed: 2.45, armor: 0.2, magicResist: 0, reward: 13, livesCost: 1, atk: 6, height: 1.5,
    desc: "半透明的遊魂，物理傷害減 20%，數量很多。",
  },
  bride: {
    kind: "bride", name: "紅衣鬼新娘", chapter: 3, hp: 480, speed: 1.55, armor: 0.1, magicResist: 0.3, reward: 55, livesCost: 2, atk: 18, height: 2.0, ability: "haste",
    desc: "身邊 3 格內的鬼怪走路快 45%，要先打掉她。",
  },
  oxhead: {
    kind: "oxhead", name: "牛頭魔王", chapter: 3, hp: 2400, speed: 0.95, armor: 0.3, magicResist: 0.25, reward: 380, livesCost: 10, atk: 70, height: 3.4, big: true, boss: true, ability: "shock",
    desc: "城隍鬼門的首領。每 5.5 秒放出震波，附近 4.5 格的塔停火 1.2 秒、空中的子彈被打散。",
  },

  /* ---------- 第四章 天魔領域 ---------- */
  fiend: {
    kind: "fiend", name: "魔焰小卒", chapter: 4, hp: 130, speed: 2.5, armor: 0.15, magicResist: 0.15, reward: 18, livesCost: 1, atk: 11, height: 1.4, ability: "deathburst",
    desc: "頭上燒著魔焰的小兵，倒下時會爆炸，燒傷旁邊的士兵和英雄。",
  },
  shade: {
    kind: "shade", name: "影翼魔", chapter: 4, hp: 190, speed: 2.6, armor: 0.2, magicResist: 0.2, reward: 34, livesCost: 1, atk: 16, height: 2.6, flying: true, ability: "dodge",
    desc: "會飛、飛得快，還有 25% 機會閃開箭；用法師塔、神將和冰霜狐靈對付。",
  },
  demonlord: {
    kind: "demonlord", name: "天魔王", chapter: 4, hp: 4400, speed: 0.85, armor: 0.4, magicResist: 0.35, reward: 600, livesCost: 20, atk: 90, height: 4.0, big: true, boss: true, ability: "overlord",
    desc: "最終首領。輪流重踏地面（踏暈士兵和英雄）和放出震波（附近的塔停火），血量剩一半時暴怒加速。",
  },
};

/** 每一章用到的敵人（無盡模式出怪用） */
export const CHAPTER_ENEMIES: Record<Chapter, EnemyKind[]> = {
  1: ["goblin", "worg", "orc", "knight", "gargoyle", "troll", "necro"],
  2: ["imp", "fox", "eye", "goblin", "orc", "gargoyle"],
  3: ["soul", "bride", "imp", "eye", "knight"],
  4: ["fiend", "shade", "knight", "bride", "fox", "troll", "necro"],
};

export const CHAPTER_BOSS: Record<Chapter, EnemyKind> = { 1: "colossus", 2: "oniking", 3: "oxhead", 4: "demonlord" };

/* ------------------------------ 精英詞綴 ------------------------------ */

export type EliteKind = "armored" | "swift" | "berserk" | "giant";

export interface EliteDef {
  kind: EliteKind;
  name: string;
  hpMult: number;
  speedMult: number;
  armorBonus: number;
  atkMult: number;
  scale: number;
  rewardMult: number;
  livesBonus: number;
  color: number;
  desc: string;
}

export const ELITES: Record<EliteKind, EliteDef> = {
  armored: { kind: "armored", name: "鐵甲", hpMult: 1.3, speedMult: 1, armorBonus: 0.3, atkMult: 1, scale: 1.1, rewardMult: 1.6, livesBonus: 0, color: 0x9fb4c8, desc: "多一層鐵甲：血量 +30%、物理減傷再加 30%。" },
  swift: { kind: "swift", name: "迅捷", hpMult: 1.1, speedMult: 1.45, armorBonus: 0, atkMult: 1, scale: 1, rewardMult: 1.5, livesBonus: 0, color: 0x6fe6ff, desc: "走路快 45%。" },
  berserk: { kind: "berserk", name: "狂暴", hpMult: 1.2, speedMult: 1.15, armorBonus: 0, atkMult: 2, scale: 1.08, rewardMult: 1.6, livesBonus: 0, color: 0xff5a4a, desc: "砍士兵的力氣加倍，走路快 15%。" },
  giant: { kind: "giant", name: "巨大", hpMult: 2.2, speedMult: 0.9, armorBonus: 0.05, atkMult: 1.5, scale: 1.4, rewardMult: 2.2, livesBonus: 1, color: 0xffc94d, desc: "體型大一圈、血量兩倍多，衝進城門多扣 1 點。" },
};

export const ELITE_ORDER: EliteKind[] = ["armored", "swift", "berserk", "giant"];
