// 關卡資料。格子座標 (c, r)：c 往右、r 往下。路線是轉角點的清單，相鄰兩點必須同一列或同一行。
import type { Chapter, EliteKind, EnemyKind } from "./enemies";
import type { Weather } from "./meta";

export type Theme = "forest" | "mountain" | "volcano" | "yokai" | "bamboo" | "ghost" | "demon";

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
  /** 這一組全是精英 */
  elite?: EliteKind;
}

export interface WaveDef {
  groups: WaveGroup[];
  /** 打完這波的獎金 */
  reward: number;
  tip: string;
  /** 這一波的天氣（沒寫就是晴朗） */
  weather?: Weather;
}

export type PropKind = "tree" | "rock" | "camp" | "pine" | "lava" | "torii" | "lantern" | "maple" | "tomb" | "deadtree" | "shrine" | "bamboo" | "crystal";

export interface LevelDef {
  id: string;
  chapter: Chapter;
  index: number;
  name: string;
  subtitle: string;
  description: string;
  theme: Theme;
  cols: number;
  rows: number;
  paths: Array<Array<[number, number]>>;
  /** 不能蓋塔的裝飾格（樹、石頭） */
  props: Array<[number, number, PropKind]>;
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
    hpScale: 1.6,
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
  {
    id: "c1-rockpass",
    chapter: 1,
    index: 2,
    name: "落石山口",
    subtitle: "第一章 王國邊城 · 第 2 關",
    description: "兩條山路在隘口會合。西邊大路走步兵，北邊山徑會衝下戰狼和骸骨咒術師。",
    theme: "mountain",
    cols: 18,
    rows: 11,
    paths: [
      [[0, 2], [5, 2], [5, 8], [11, 8], [11, 4], [17, 4]],
      [[8, 0], [8, 8], [11, 8], [11, 4], [17, 4]],
    ],
    props: [
      [0, 0, "pine"], [2, 0, "rock"], [4, 0, "pine"], [11, 0, "pine"], [13, 1, "rock"], [16, 0, "pine"], [17, 1, "pine"],
      [0, 5, "rock"], [1, 7, "pine"], [0, 9, "pine"], [3, 10, "rock"], [7, 10, "pine"], [10, 10, "rock"], [14, 9, "pine"],
      [16, 7, "rock"], [17, 10, "pine"], [7, 4, "rock"], [14, 6, "pine"],
    ],
    startGold: 420,
    lives: 20,
    hpScale: 2.1,
    ready: true,
    waves: [
      { reward: 60, tip: "哥布林沿著西邊大路來了，先在大路轉角蓋塔。", groups: [{ kind: "goblin", count: 10, interval: 0.9, delay: 0 }] },
      {
        reward: 70,
        tip: "戰狼從北邊山徑衝下來！兩條路在下方會合，會合點是好位置。",
        groups: [
          { kind: "worg", count: 6, interval: 0.9, delay: 0, path: 1 },
          { kind: "goblin", count: 8, interval: 0.8, delay: 2 },
        ],
      },
      {
        reward: 80,
        tip: "骸骨咒術師會朝士兵丟黑火，魔法減傷一半，用箭塔和砲塔收拾牠。",
        groups: [
          { kind: "orc", count: 4, interval: 1.6, delay: 0 },
          { kind: "necro", count: 2, interval: 3, delay: 3, path: 1 },
        ],
      },
      {
        reward: 90,
        tip: "出現精英了！名字前面有「鐵甲」的物理減傷更高。",
        groups: [
          { kind: "orc", count: 6, interval: 1.4, delay: 0 },
          { kind: "orc", count: 2, interval: 2, delay: 6, elite: "armored" },
          { kind: "worg", count: 8, interval: 0.6, delay: 2, path: 1 },
        ],
      },
      {
        reward: 100,
        tip: "黑鐵騎士和咒術師一起來，物理、魔法兩種塔都要有。",
        groups: [
          { kind: "knight", count: 4, interval: 2, delay: 0 },
          { kind: "necro", count: 3, interval: 2.4, delay: 2, path: 1 },
          { kind: "goblin", count: 12, interval: 0.6, delay: 4 },
        ],
      },
      {
        reward: 110,
        tip: "石翼魔從北邊飛過來，砲塔和士兵碰不到牠們。",
        groups: [
          { kind: "gargoyle", count: 10, interval: 0.9, delay: 0, path: 1 },
          { kind: "orc", count: 6, interval: 1.3, delay: 3 },
          { kind: "worg", count: 4, interval: 0.6, delay: 6, path: 1, elite: "swift" },
        ],
      },
      {
        reward: 130,
        tip: "山岩巨魔帶著狂暴的獸人來了，兵營撐不住就用援軍頂一下。",
        groups: [
          { kind: "troll", count: 2, interval: 3, delay: 0 },
          { kind: "orc", count: 4, interval: 1.4, delay: 2, elite: "berserk" },
          { kind: "necro", count: 3, interval: 2, delay: 4, path: 1 },
        ],
      },
      {
        reward: 140,
        tip: "騎士和巨魔一起壓過來，火雨留到這時候用。",
        groups: [
          { kind: "knight", count: 6, interval: 1.6, delay: 0 },
          { kind: "troll", count: 2, interval: 4, delay: 3, path: 1 },
          { kind: "gargoyle", count: 8, interval: 0.9, delay: 5 },
        ],
      },
      {
        reward: 150,
        tip: "一隻巨大精英巨魔！血量兩倍多，集中火力。",
        groups: [
          { kind: "troll", count: 1, interval: 1, delay: 0, elite: "giant" },
          { kind: "necro", count: 4, interval: 1.8, delay: 2, path: 1 },
          { kind: "knight", count: 5, interval: 1.6, delay: 4 },
        ],
      },
      {
        reward: 220,
        tip: "最後一波，兩條路一起進攻！",
        groups: [
          { kind: "troll", count: 3, interval: 2.6, delay: 0 },
          { kind: "knight", count: 6, interval: 1.4, delay: 2, path: 1 },
          { kind: "necro", count: 4, interval: 1.6, delay: 4 },
          { kind: "gargoyle", count: 10, interval: 0.7, delay: 6, path: 1 },
          { kind: "worg", count: 8, interval: 0.5, delay: 8, path: 1, elite: "swift" },
        ],
      },
    ],
  },
  {
    id: "c1-ember",
    chapter: 1,
    index: 3,
    name: "熔岩要塞",
    subtitle: "第一章 王國邊城 · 第 3 關",
    description: "火山腳下的最後防線。路邊的熔岩池不能蓋塔，最後一波鋼鐵巨像會親自出戰。",
    theme: "volcano",
    cols: 18,
    rows: 11,
    paths: [
      [[0, 8], [3, 8], [3, 2], [8, 2], [8, 6], [13, 6], [13, 2], [17, 2]],
      [[10, 10], [10, 6], [13, 6], [13, 2], [17, 2]],
    ],
    props: [
      [1, 1, "lava"], [5, 4, "lava"], [6, 4, "lava"], [5, 5, "lava"], [11, 3, "lava"], [15, 5, "lava"], [16, 5, "lava"], [15, 6, "lava"],
      [0, 10, "rock"], [2, 5, "rock"], [7, 9, "rock"], [13, 9, "rock"], [16, 9, "rock"], [10, 0, "rock"], [15, 0, "rock"], [6, 0, "rock"],
    ],
    startGold: 460,
    lives: 20,
    hpScale: 1.6,
    ready: true,
    waves: [
      { reward: 70, tip: "獸人帶著哥布林先來探路。", groups: [{ kind: "orc", count: 4, interval: 1.5, delay: 0 }, { kind: "goblin", count: 10, interval: 0.7, delay: 2 }] },
      {
        reward: 80,
        tip: "南邊岔路衝出戰狼，岔路在中段會合。",
        groups: [
          { kind: "worg", count: 10, interval: 0.6, delay: 0, path: 1 },
          { kind: "orc", count: 4, interval: 1.4, delay: 3 },
        ],
      },
      {
        reward: 90,
        tip: "黑鐵騎士來了，法師塔要先升級。",
        groups: [
          { kind: "knight", count: 4, interval: 2, delay: 0 },
          { kind: "necro", count: 2, interval: 3, delay: 4, path: 1 },
        ],
      },
      {
        reward: 100,
        tip: "石翼魔成群飛來！",
        groups: [
          { kind: "gargoyle", count: 12, interval: 0.8, delay: 0 },
          { kind: "goblin", count: 12, interval: 0.5, delay: 3, path: 1, elite: "swift" },
        ],
      },
      {
        reward: 110,
        tip: "巨魔和鐵甲騎士，火力要夠集中。",
        groups: [
          { kind: "troll", count: 2, interval: 3, delay: 0 },
          { kind: "knight", count: 3, interval: 2, delay: 3, elite: "armored" },
        ],
      },
      {
        reward: 120,
        tip: "咒術師混在獸人裡，小心士兵被黑火燒光。",
        groups: [
          { kind: "necro", count: 4, interval: 1.6, delay: 0 },
          { kind: "orc", count: 8, interval: 1, delay: 1, path: 1, elite: "berserk" },
        ],
      },
      {
        reward: 130,
        tip: "兩條路一起來，這一波很長。",
        groups: [
          { kind: "knight", count: 6, interval: 1.6, delay: 0 },
          { kind: "worg", count: 12, interval: 0.5, delay: 2, path: 1 },
          { kind: "gargoyle", count: 8, interval: 0.9, delay: 6 },
        ],
      },
      {
        reward: 140,
        tip: "三隻巨魔排隊來了。",
        groups: [
          { kind: "troll", count: 3, interval: 3, delay: 0 },
          { kind: "necro", count: 4, interval: 1.6, delay: 3, path: 1 },
        ],
      },
      {
        reward: 160,
        tip: "巨大精英騎士，砲塔打不太動牠，靠法師塔。",
        groups: [
          { kind: "knight", count: 2, interval: 4, delay: 0, elite: "giant" },
          { kind: "gargoyle", count: 10, interval: 0.8, delay: 2, path: 1 },
          { kind: "orc", count: 8, interval: 1, delay: 4 },
        ],
      },
      {
        reward: 180,
        tip: "首領來之前的最後一波，把塔都升上去。",
        groups: [
          { kind: "troll", count: 3, interval: 2.6, delay: 0, path: 1 },
          { kind: "knight", count: 6, interval: 1.4, delay: 2 },
          { kind: "necro", count: 4, interval: 1.6, delay: 4 },
        ],
      },
      {
        reward: 300,
        tip: "鋼鐵巨像出戰！牠會踏暈士兵和英雄，靠塔的火力打倒牠！",
        groups: [
          { kind: "colossus", count: 1, interval: 1, delay: 0 },
          { kind: "knight", count: 6, interval: 1.6, delay: 4 },
          { kind: "gargoyle", count: 10, interval: 0.8, delay: 6, path: 1 },
          { kind: "orc", count: 8, interval: 0.9, delay: 10, elite: "berserk" },
        ],
      },
    ],
  },
  {
    id: "c2-yokai",
    chapter: 2,
    index: 1,
    name: "妖怪山道",
    subtitle: "第二章 妖怪山道 · 第 1 關",
    description: "黃昏的山道上鳥居一座接一座，百鬼夜行就要開始。濃霧時塔的射程會變短。",
    theme: "yokai",
    cols: 18,
    rows: 11,
    paths: [
      [[0, 5], [3, 5], [3, 1], [7, 1], [7, 9], [11, 9], [11, 2], [15, 2], [15, 7], [17, 7]],
      [[9, 0], [9, 4], [11, 4], [11, 2], [15, 2], [15, 7], [17, 7]],
    ],
    props: [
      [0, 1, "maple"], [1, 3, "lantern"], [0, 8, "maple"], [2, 10, "maple"], [5, 0, "torii"], [5, 4, "shrine"], [5, 7, "lantern"],
      [9, 7, "torii"], [13, 0, "maple"], [13, 5, "lantern"], [13, 8, "maple"], [17, 0, "maple"], [17, 4, "lantern"], [16, 10, "maple"], [9, 10, "rock"],
    ],
    startGold: 440,
    lives: 20,
    hpScale: 1.3,
    ready: true,
    waves: [
      { reward: 60, tip: "綠皮小鬼一蹦一跳地來了。", groups: [{ kind: "imp", count: 10, interval: 0.8, delay: 0 }] },
      {
        reward: 70,
        tip: "疾風狐妖從北邊小路衝下來，會閃開箭和砲彈，冰霜狐靈和法術躲不掉。",
        groups: [
          { kind: "fox", count: 6, interval: 0.8, delay: 0, path: 1 },
          { kind: "imp", count: 8, interval: 0.8, delay: 2 },
        ],
      },
      {
        reward: 80,
        tip: "符咒獨眼靈會飛，魔法減傷高，用箭塔打。",
        groups: [
          { kind: "eye", count: 6, interval: 1.2, delay: 0 },
          { kind: "imp", count: 10, interval: 0.6, delay: 3 },
        ],
      },
      {
        reward: 90,
        tip: "濃霧起來了，所有塔的射程變短。",
        weather: "fog",
        groups: [
          { kind: "fox", count: 10, interval: 0.6, delay: 0, path: 1 },
          { kind: "orc", count: 4, interval: 1.6, delay: 2 },
        ],
      },
      {
        reward: 100,
        tip: "大群小鬼裡混著鐵甲精英。",
        groups: [
          { kind: "imp", count: 16, interval: 0.5, delay: 0 },
          { kind: "imp", count: 4, interval: 1.2, delay: 4, elite: "armored" },
          { kind: "eye", count: 4, interval: 1.2, delay: 6, path: 1 },
        ],
      },
      {
        reward: 110,
        tip: "霧又起來了，狐妖和獨眼靈一起來。",
        weather: "fog",
        groups: [
          { kind: "eye", count: 6, interval: 1.2, delay: 0 },
          { kind: "fox", count: 6, interval: 0.7, delay: 4, path: 1, elite: "swift" },
        ],
      },
      {
        reward: 120,
        tip: "山上的獸人也被妖氣引來了。",
        groups: [
          { kind: "orc", count: 6, interval: 1.2, delay: 0, elite: "berserk" },
          { kind: "imp", count: 14, interval: 0.5, delay: 2, path: 1 },
          { kind: "gargoyle", count: 6, interval: 1, delay: 5 },
        ],
      },
      {
        reward: 130,
        tip: "巨大精英獨眼靈，飛在天上很耐打。",
        groups: [
          { kind: "eye", count: 2, interval: 3, delay: 0, elite: "giant" },
          { kind: "fox", count: 12, interval: 0.5, delay: 2, path: 1 },
          { kind: "imp", count: 10, interval: 0.6, delay: 5 },
        ],
      },
      {
        reward: 150,
        tip: "濃霧又起來了，把塔都升上去。",
        weather: "fog",
        groups: [
          { kind: "eye", count: 10, interval: 0.8, delay: 0, path: 1 },
          { kind: "orc", count: 6, interval: 1.2, delay: 2, elite: "armored" },
          { kind: "fox", count: 10, interval: 0.5, delay: 5 },
        ],
      },
      {
        reward: 220,
        tip: "最後一波，百鬼夜行！兩條路一起來。",
        groups: [
          { kind: "imp", count: 18, interval: 0.45, delay: 0 },
          { kind: "eye", count: 8, interval: 0.9, delay: 3, path: 1 },
          { kind: "orc", count: 4, interval: 1.4, delay: 6, elite: "giant" },
          { kind: "fox", count: 10, interval: 0.5, delay: 9, path: 1, elite: "swift" },
        ],
      },
    ],
  },
  {
    id: "c2-bamboo",
    chapter: 2,
    index: 2,
    name: "狐火竹林",
    subtitle: "第二章 妖怪山道 · 第 2 關",
    description: "竹林深處飄著狐火。西邊竹徑和南邊溪谷兩條路在東邊會合，狐妖成群出沒，濃霧常常起來。",
    theme: "bamboo",
    cols: 18,
    rows: 11,
    paths: [
      [[0, 8], [6, 8], [6, 2], [12, 2], [12, 8], [17, 8]],
      [[9, 10], [9, 5], [12, 5], [12, 8], [17, 8]],
    ],
    props: [
      [0, 0, "bamboo"], [1, 1, "bamboo"], [0, 3, "bamboo"], [2, 5, "lantern"], [0, 10, "bamboo"], [3, 10, "bamboo"], [4, 0, "bamboo"],
      [9, 0, "bamboo"], [8, 4, "shrine"], [15, 0, "bamboo"], [17, 2, "bamboo"], [15, 4, "lantern"], [16, 10, "bamboo"], [13, 10, "bamboo"], [6, 10, "rock"], [10, 7, "lantern"],
    ],
    startGold: 460,
    lives: 20,
    hpScale: 1.45,
    ready: true,
    waves: [
      { reward: 60, tip: "小鬼從西邊竹徑跳進來。", groups: [{ kind: "imp", count: 12, interval: 0.7, delay: 0 }] },
      {
        reward: 70,
        tip: "狐妖從南邊溪谷竄出來，會閃箭和砲彈。",
        groups: [
          { kind: "fox", count: 8, interval: 0.7, delay: 0, path: 1 },
          { kind: "imp", count: 8, interval: 0.7, delay: 3 },
        ],
      },
      {
        reward: 80,
        tip: "濃霧裡飄來獨眼靈。",
        weather: "fog",
        groups: [
          { kind: "eye", count: 8, interval: 1, delay: 0 },
          { kind: "fox", count: 6, interval: 0.7, delay: 3, path: 1 },
        ],
      },
      {
        reward: 90,
        tip: "鐵甲獸人闖進竹林。",
        groups: [
          { kind: "orc", count: 5, interval: 1.4, delay: 0, elite: "armored" },
          { kind: "imp", count: 14, interval: 0.5, delay: 2, path: 1 },
        ],
      },
      {
        reward: 100,
        tip: "一大群迅捷狐妖！冰霜狐靈和兵營擋住牠們。",
        groups: [
          { kind: "fox", count: 12, interval: 0.5, delay: 0, path: 1, elite: "swift" },
          { kind: "eye", count: 6, interval: 1, delay: 4 },
        ],
      },
      {
        reward: 110,
        tip: "霧又起來了，石翼魔也飛來了。",
        weather: "fog",
        groups: [
          { kind: "gargoyle", count: 8, interval: 0.9, delay: 0 },
          { kind: "imp", count: 16, interval: 0.45, delay: 2, path: 1 },
          { kind: "orc", count: 4, interval: 1.4, delay: 6, elite: "berserk" },
        ],
      },
      {
        reward: 130,
        tip: "巨大獨眼靈帶著狐群。",
        groups: [
          { kind: "eye", count: 2, interval: 3, delay: 0, elite: "giant" },
          { kind: "fox", count: 14, interval: 0.45, delay: 2, path: 1 },
          { kind: "imp", count: 10, interval: 0.6, delay: 5 },
        ],
      },
      {
        reward: 150,
        tip: "竹林裡的妖怪全出來了！",
        weather: "fog",
        groups: [
          { kind: "eye", count: 10, interval: 0.8, delay: 0, path: 1 },
          { kind: "orc", count: 6, interval: 1.2, delay: 2, elite: "armored" },
          { kind: "fox", count: 12, interval: 0.45, delay: 5, elite: "swift" },
          { kind: "imp", count: 16, interval: 0.4, delay: 8, path: 1 },
        ],
      },
    ],
  },
  {
    id: "c2-tenshu",
    chapter: 2,
    index: 3,
    name: "鬼王天守閣",
    subtitle: "第二章 妖怪山道 · 第 3 關",
    description: "鬼王盤據的山頂城下町。長長的之字路繞三圈才到城門，西南角還有一條山路，最後赤角鬼王會親自下山。",
    theme: "yokai",
    cols: 18,
    rows: 11,
    paths: [
      [[0, 1], [16, 1], [16, 4], [1, 4], [1, 7], [16, 7], [16, 9], [17, 9]],
      [[1, 10], [1, 7], [16, 7], [16, 9], [17, 9]],
    ],
    props: [
      [0, 3, "torii"], [5, 2, "lantern"], [11, 3, "lantern"], [17, 0, "maple"], [0, 6, "maple"], [6, 5, "shrine"], [12, 5, "lantern"],
      [17, 5, "maple"], [3, 9, "maple"], [5, 10, "lantern"], [12, 9, "torii"], [14, 10, "maple"], [0, 10, "maple"],
    ],
    startGold: 480,
    lives: 20,
    hpScale: 1.2,
    ready: true,
    waves: [
      { reward: 70, tip: "城下町的小鬼守衛先出來。", groups: [{ kind: "imp", count: 14, interval: 0.6, delay: 0 }] },
      {
        reward: 80,
        tip: "狐妖從南邊小路抄近路。",
        groups: [
          { kind: "fox", count: 10, interval: 0.6, delay: 0, path: 1 },
          { kind: "eye", count: 4, interval: 1.2, delay: 3 },
        ],
      },
      {
        reward: 90,
        tip: "獸人傭兵混在妖怪裡。",
        groups: [
          { kind: "orc", count: 6, interval: 1.3, delay: 0 },
          { kind: "imp", count: 12, interval: 0.5, delay: 3, elite: "swift" },
        ],
      },
      {
        reward: 100,
        tip: "濃霧裡的獨眼靈大隊。",
        weather: "fog",
        groups: [
          { kind: "eye", count: 12, interval: 0.8, delay: 0 },
          { kind: "fox", count: 8, interval: 0.6, delay: 4, path: 1 },
        ],
      },
      {
        reward: 110,
        tip: "鐵甲獸人和狂暴小鬼。",
        groups: [
          { kind: "orc", count: 6, interval: 1.2, delay: 0, elite: "armored" },
          { kind: "imp", count: 10, interval: 0.5, delay: 3, path: 1, elite: "berserk" },
        ],
      },
      {
        reward: 120,
        tip: "天上的、地上的一起來。",
        groups: [
          { kind: "gargoyle", count: 10, interval: 0.8, delay: 0 },
          { kind: "fox", count: 14, interval: 0.45, delay: 3, path: 1 },
          { kind: "eye", count: 6, interval: 1, delay: 6 },
        ],
      },
      {
        reward: 140,
        tip: "巨大精英獸人！",
        weather: "fog",
        groups: [
          { kind: "orc", count: 2, interval: 4, delay: 0, elite: "giant" },
          { kind: "imp", count: 18, interval: 0.4, delay: 2 },
          { kind: "eye", count: 8, interval: 0.9, delay: 5, path: 1 },
        ],
      },
      {
        reward: 150,
        tip: "鬼王下山前的最後一波。",
        groups: [
          { kind: "fox", count: 14, interval: 0.45, delay: 0, path: 1, elite: "swift" },
          { kind: "eye", count: 2, interval: 3, delay: 3, elite: "giant" },
          { kind: "orc", count: 8, interval: 1, delay: 5, elite: "armored" },
        ],
      },
      {
        reward: 300,
        tip: "赤角鬼王現身！血量剩一半會暴怒加速，留一手法術給牠。",
        groups: [
          { kind: "oniking", count: 1, interval: 1, delay: 0 },
          { kind: "imp", count: 16, interval: 0.5, delay: 3 },
          { kind: "eye", count: 8, interval: 0.9, delay: 6, path: 1 },
          { kind: "fox", count: 10, interval: 0.5, delay: 9, path: 1, elite: "swift" },
        ],
      },
    ],
  },
  {
    id: "c3-ghost",
    chapter: 3,
    index: 1,
    name: "幽冥古鎮",
    subtitle: "第三章 幽冥古鎮 · 第 1 關",
    description: "鬼門大開的古鎮，遊魂從西邊老街和東邊巷子兩頭湧進來。血月升起時鬼怪跑得更快。",
    theme: "ghost",
    cols: 18,
    rows: 11,
    paths: [
      [[0, 1], [14, 1], [14, 5], [3, 5], [3, 9], [17, 9]],
      [[17, 3], [14, 3], [14, 5], [3, 5], [3, 9], [17, 9]],
    ],
    props: [
      [0, 3, "tomb"], [1, 7, "deadtree"], [0, 10, "tomb"], [6, 3, "tomb"], [9, 3, "lantern"], [12, 3, "deadtree"], [16, 0, "deadtree"],
      [17, 6, "tomb"], [8, 7, "shrine"], [11, 7, "tomb"], [14, 7, "lantern"], [6, 10, "deadtree"], [12, 10, "tomb"], [16, 1, "tomb"],
    ],
    startGold: 460,
    lives: 20,
    hpScale: 2.8,
    ready: true,
    waves: [
      { reward: 60, tip: "遊魂飄進古鎮，物理傷害打牠會打折。", groups: [{ kind: "soul", count: 12, interval: 0.8, delay: 0 }] },
      {
        reward: 70,
        tip: "東邊巷子也有遊魂進來了。",
        groups: [
          { kind: "soul", count: 8, interval: 0.8, delay: 0 },
          { kind: "soul", count: 8, interval: 0.8, delay: 2, path: 1 },
        ],
      },
      {
        reward: 80,
        tip: "紅衣鬼新娘會讓身邊的鬼怪跑得更快，先打掉她。",
        groups: [
          { kind: "bride", count: 1, interval: 1, delay: 0 },
          { kind: "soul", count: 12, interval: 0.6, delay: 1 },
        ],
      },
      {
        reward: 90,
        tip: "血月升起！敵人全部快三成。",
        weather: "bloodmoon",
        groups: [
          { kind: "soul", count: 14, interval: 0.6, delay: 0, path: 1 },
          { kind: "imp", count: 8, interval: 0.7, delay: 3 },
        ],
      },
      {
        reward: 100,
        tip: "獨眼靈也飄到古鎮來了。",
        groups: [
          { kind: "eye", count: 8, interval: 1, delay: 0 },
          { kind: "bride", count: 2, interval: 4, delay: 2, path: 1 },
          { kind: "soul", count: 10, interval: 0.6, delay: 3, path: 1 },
        ],
      },
      {
        reward: 110,
        tip: "濃霧裡有鐵甲騎士的亡魂。",
        weather: "fog",
        groups: [
          { kind: "knight", count: 5, interval: 1.8, delay: 0 },
          { kind: "soul", count: 12, interval: 0.5, delay: 2, path: 1, elite: "swift" },
        ],
      },
      {
        reward: 120,
        tip: "兩位鬼新娘一起出嫁，血月又來了。",
        weather: "bloodmoon",
        groups: [
          { kind: "bride", count: 2, interval: 3, delay: 0 },
          { kind: "soul", count: 16, interval: 0.4, delay: 1 },
          { kind: "eye", count: 6, interval: 1, delay: 4, path: 1 },
        ],
      },
      {
        reward: 130,
        tip: "巨大的鬼新娘！",
        groups: [
          { kind: "bride", count: 1, interval: 1, delay: 0, elite: "giant" },
          { kind: "knight", count: 4, interval: 1.8, delay: 2, path: 1, elite: "armored" },
          { kind: "soul", count: 14, interval: 0.5, delay: 3 },
        ],
      },
      {
        reward: 150,
        tip: "濃霧裡三位鬼新娘。",
        weather: "fog",
        groups: [
          { kind: "bride", count: 3, interval: 2.6, delay: 0, path: 1 },
          { kind: "eye", count: 10, interval: 0.8, delay: 2 },
          { kind: "soul", count: 16, interval: 0.4, delay: 4, elite: "berserk" },
        ],
      },
      {
        reward: 220,
        tip: "最後一波，血月下鬼門大開！",
        weather: "bloodmoon",
        groups: [
          { kind: "bride", count: 2, interval: 4, delay: 0, path: 1 },
          { kind: "soul", count: 22, interval: 0.4, delay: 2 },
          { kind: "knight", count: 4, interval: 1.6, delay: 6, path: 1, elite: "armored" },
        ],
      },
    ],
  },
  {
    id: "c3-paper",
    chapter: 3,
    index: 2,
    name: "紙紮長街",
    subtitle: "第三章 幽冥古鎮 · 第 2 關",
    description: "掛滿白燈籠的紙紮店長街。西邊大街繞一大圈，東邊巷子抄近路，鬼新娘常常混在遊魂裡。",
    theme: "ghost",
    cols: 18,
    rows: 11,
    paths: [
      [[0, 5], [4, 5], [4, 1], [13, 1], [13, 5], [9, 5], [9, 9], [17, 9]],
      [[17, 3], [13, 3], [13, 5], [9, 5], [9, 9], [17, 9]],
    ],
    props: [
      [0, 1, "deadtree"], [2, 3, "lantern"], [0, 8, "tomb"], [2, 10, "deadtree"], [7, 3, "shrine"], [11, 3, "lantern"], [16, 1, "tomb"],
      [6, 7, "lantern"], [7, 10, "tomb"], [12, 7, "deadtree"], [15, 6, "lantern"], [17, 6, "tomb"], [15, 10, "deadtree"],
    ],
    startGold: 470,
    lives: 20,
    hpScale: 2.1,
    ready: true,
    waves: [
      { reward: 60, tip: "遊魂沿著大街飄過來。", groups: [{ kind: "soul", count: 14, interval: 0.7, delay: 0 }] },
      {
        reward: 70,
        tip: "東邊巷子也有，這條路比較短！",
        groups: [
          { kind: "soul", count: 10, interval: 0.6, delay: 0, path: 1 },
          { kind: "imp", count: 8, interval: 0.7, delay: 3 },
        ],
      },
      {
        reward: 80,
        tip: "鬼新娘從巷子出嫁。",
        groups: [
          { kind: "bride", count: 1, interval: 1, delay: 0, path: 1 },
          { kind: "soul", count: 14, interval: 0.5, delay: 1, path: 1 },
        ],
      },
      {
        reward: 90,
        tip: "血月升起，敵人全部快三成。",
        weather: "bloodmoon",
        groups: [
          { kind: "soul", count: 16, interval: 0.5, delay: 0 },
          { kind: "eye", count: 6, interval: 1, delay: 3, path: 1 },
        ],
      },
      {
        reward: 100,
        tip: "鐵甲騎士的亡魂走大街。",
        groups: [
          { kind: "knight", count: 5, interval: 1.6, delay: 0, elite: "armored" },
          { kind: "bride", count: 2, interval: 4, delay: 3, path: 1 },
        ],
      },
      {
        reward: 110,
        tip: "濃霧裡的鬼新娘隊伍。",
        weather: "fog",
        groups: [
          { kind: "bride", count: 3, interval: 3, delay: 0 },
          { kind: "soul", count: 18, interval: 0.4, delay: 1, elite: "swift" },
        ],
      },
      {
        reward: 130,
        tip: "巨大遊魂！",
        weather: "bloodmoon",
        groups: [
          { kind: "soul", count: 3, interval: 2.5, delay: 0, path: 1, elite: "giant" },
          { kind: "eye", count: 8, interval: 0.9, delay: 3 },
          { kind: "imp", count: 14, interval: 0.4, delay: 5, path: 1 },
        ],
      },
      {
        reward: 150,
        tip: "最後一波，整條街的鬼都出來了！",
        weather: "fog",
        groups: [
          { kind: "bride", count: 3, interval: 2.6, delay: 0, path: 1 },
          { kind: "knight", count: 5, interval: 1.6, delay: 2, elite: "armored" },
          { kind: "soul", count: 22, interval: 0.35, delay: 4 },
          { kind: "eye", count: 8, interval: 0.9, delay: 8, path: 1 },
        ],
      },
    ],
  },
  {
    id: "c3-gate",
    chapter: 3,
    index: 3,
    name: "城隍鬼門",
    subtitle: "第三章 幽冥古鎮 · 第 3 關",
    description: "城隍廟前的鬼門口，三道防線的最後一戰。東北角的鬼門會冒出援兵，最後牛頭魔王親自出關。",
    theme: "ghost",
    cols: 18,
    rows: 11,
    paths: [
      [[0, 2], [3, 2], [3, 8], [8, 8], [8, 3], [14, 3], [14, 7], [17, 7]],
      [[17, 0], [10, 0], [10, 3], [14, 3], [14, 7], [17, 7]],
    ],
    props: [
      [0, 0, "tomb"], [1, 5, "deadtree"], [0, 9, "tomb"], [5, 5, "shrine"], [5, 10, "lantern"], [6, 1, "tomb"], [9, 0, "lantern"],
      [13, 1, "lantern"], [11, 6, "tomb"], [16, 1, "deadtree"], [16, 5, "lantern"], [11, 10, "deadtree"], [17, 10, "tomb"], [14, 9, "tomb"],
    ],
    startGold: 500,
    lives: 20,
    hpScale: 2.0,
    ready: true,
    waves: [
      { reward: 60, tip: "鬼門口的遊魂先湧出來。", groups: [{ kind: "soul", count: 16, interval: 0.6, delay: 0 }] },
      {
        reward: 70,
        tip: "東北角的鬼門冒出狐妖！",
        groups: [
          { kind: "fox", count: 8, interval: 0.6, delay: 0, path: 1 },
          { kind: "soul", count: 10, interval: 0.6, delay: 2 },
        ],
      },
      {
        reward: 80,
        tip: "鬼新娘帶隊。",
        groups: [
          { kind: "bride", count: 2, interval: 3, delay: 0 },
          { kind: "soul", count: 14, interval: 0.45, delay: 1 },
        ],
      },
      {
        reward: 90,
        tip: "血月下的獨眼靈。",
        weather: "bloodmoon",
        groups: [
          { kind: "eye", count: 10, interval: 0.8, delay: 0, path: 1 },
          { kind: "imp", count: 12, interval: 0.5, delay: 3 },
        ],
      },
      {
        reward: 100,
        tip: "鐵甲騎士亡魂和狂暴遊魂。",
        groups: [
          { kind: "knight", count: 6, interval: 1.5, delay: 0, elite: "armored" },
          { kind: "soul", count: 14, interval: 0.45, delay: 3, path: 1, elite: "berserk" },
        ],
      },
      {
        reward: 110,
        tip: "濃霧中三位鬼新娘。",
        weather: "fog",
        groups: [
          { kind: "bride", count: 3, interval: 2.6, delay: 0 },
          { kind: "fox", count: 12, interval: 0.45, delay: 3, path: 1, elite: "swift" },
        ],
      },
      {
        reward: 130,
        tip: "巨大鬼新娘和獨眼靈。",
        weather: "bloodmoon",
        groups: [
          { kind: "bride", count: 1, interval: 1, delay: 0, elite: "giant" },
          { kind: "eye", count: 10, interval: 0.8, delay: 2, path: 1 },
          { kind: "soul", count: 18, interval: 0.4, delay: 4 },
        ],
      },
      {
        reward: 140,
        tip: "騎士亡魂大隊。",
        weather: "fog",
        groups: [
          { kind: "knight", count: 8, interval: 1.3, delay: 0 },
          { kind: "bride", count: 2, interval: 3, delay: 3, path: 1 },
          { kind: "soul", count: 18, interval: 0.4, delay: 5, elite: "swift" },
        ],
      },
      {
        reward: 150,
        tip: "魔王出關前的最後一波。",
        groups: [
          { kind: "eye", count: 2, interval: 3, delay: 0, path: 1, elite: "giant" },
          { kind: "bride", count: 3, interval: 2.4, delay: 2 },
          { kind: "knight", count: 6, interval: 1.4, delay: 5, elite: "armored" },
        ],
      },
      {
        reward: 300,
        tip: "牛頭魔王現身！牠的震波會讓附近的塔停火，塔不要全擠在同一段路。",
        weather: "bloodmoon",
        groups: [
          { kind: "oxhead", count: 1, interval: 1, delay: 0 },
          { kind: "bride", count: 2, interval: 4, delay: 3, path: 1 },
          { kind: "soul", count: 20, interval: 0.4, delay: 5 },
          { kind: "knight", count: 4, interval: 1.6, delay: 9, path: 1 },
        ],
      },
    ],
  },
  {
    id: "c4-wastes",
    chapter: 4,
    index: 1,
    name: "血焰荒原",
    subtitle: "第四章 天魔領域 · 第 1 關",
    description: "天魔領域的入口，紅色岩地上到處是熔岩裂縫。前三章的敵人都被天魔召來，魔焰小卒倒下時會爆炸。",
    theme: "demon",
    cols: 18,
    rows: 11,
    paths: [
      [[0, 4], [5, 4], [5, 9], [12, 9], [12, 4], [17, 4]],
      [[8, 0], [8, 6], [12, 6], [12, 4], [17, 4]],
    ],
    props: [
      [1, 1, "crystal"], [3, 2, "lava"], [0, 7, "rock"], [2, 10, "crystal"], [7, 7, "lava"], [9, 8, "crystal"], [10, 3, "lava"],
      [5, 0, "rock"], [14, 1, "crystal"], [16, 7, "lava"], [14, 10, "rock"], [17, 9, "crystal"], [10, 1, "rock"],
    ],
    startGold: 540,
    lives: 20,
    hpScale: 1.3,
    ready: true,
    waves: [
      { reward: 70, tip: "魔焰小卒倒下時會爆炸，兵營別擺太前面。", groups: [{ kind: "fiend", count: 7, interval: 1, delay: 0 }] },
      {
        reward: 80,
        tip: "北邊裂谷衝出戰狼和狐妖。",
        groups: [
          { kind: "worg", count: 5, interval: 0.8, delay: 0, path: 1 },
          { kind: "fox", count: 3, interval: 0.9, delay: 4, path: 1 },
          { kind: "fiend", count: 4, interval: 1, delay: 2 },
        ],
      },
      {
        reward: 90,
        tip: "影翼魔會飛又會閃箭，法師塔和冰霜狐靈最可靠。",
        groups: [
          { kind: "shade", count: 5, interval: 1.2, delay: 0 },
          { kind: "soul", count: 8, interval: 0.6, delay: 3, path: 1 },
        ],
      },
      {
        reward: 100,
        tip: "鐵甲騎士和咒術師。",
        groups: [
          { kind: "knight", count: 4, interval: 1.8, delay: 0, elite: "armored" },
          { kind: "necro", count: 2, interval: 2.4, delay: 3, path: 1 },
          { kind: "fiend", count: 6, interval: 0.7, delay: 5 },
        ],
      },
      {
        reward: 110,
        tip: "血月升起，鬼新娘也來了。",
        weather: "bloodmoon",
        groups: [
          { kind: "bride", count: 2, interval: 3, delay: 0 },
          { kind: "soul", count: 14, interval: 0.45, delay: 1 },
          { kind: "shade", count: 6, interval: 1, delay: 4, path: 1 },
        ],
      },
      {
        reward: 120,
        tip: "巨魔帶著狂暴小卒。",
        groups: [
          { kind: "troll", count: 3, interval: 2.6, delay: 0 },
          { kind: "fiend", count: 10, interval: 0.6, delay: 2, path: 1, elite: "berserk" },
          { kind: "eye", count: 8, interval: 0.9, delay: 5 },
        ],
      },
      {
        reward: 140,
        tip: "巨大影翼魔！",
        groups: [
          { kind: "shade", count: 2, interval: 3, delay: 0, elite: "giant" },
          { kind: "knight", count: 6, interval: 1.4, delay: 2, path: 1 },
          { kind: "fox", count: 12, interval: 0.45, delay: 5, elite: "swift" },
        ],
      },
      {
        reward: 220,
        tip: "最後一波，三章的敵人一起進攻！",
        groups: [
          { kind: "troll", count: 3, interval: 2.4, delay: 0, path: 1 },
          { kind: "bride", count: 2, interval: 3, delay: 2 },
          { kind: "fiend", count: 16, interval: 0.4, delay: 4 },
          { kind: "shade", count: 8, interval: 0.8, delay: 7, path: 1 },
        ],
      },
    ],
  },
  {
    id: "c4-crystal",
    chapter: 4,
    index: 2,
    name: "魔晶迴廊",
    subtitle: "第四章 天魔領域 · 第 2 關",
    description: "紫色魔晶長滿的迴廊，主路上下來回繞四趟。東南角有一條近路，濃霧和血月輪流出現。",
    theme: "demon",
    cols: 18,
    rows: 11,
    paths: [
      [[2, 0], [2, 8], [6, 8], [6, 2], [10, 2], [10, 8], [14, 8], [14, 2], [17, 2]],
      [[12, 10], [12, 8], [14, 8], [14, 2], [17, 2]],
    ],
    props: [
      [0, 2, "crystal"], [0, 6, "crystal"], [4, 0, "crystal"], [4, 5, "lava"], [4, 10, "crystal"], [8, 0, "crystal"], [8, 5, "crystal"],
      [8, 10, "rock"], [12, 4, "lava"], [16, 0, "crystal"], [16, 5, "crystal"], [16, 9, "rock"], [0, 10, "rock"],
    ],
    startGold: 560,
    lives: 20,
    hpScale: 1.55,
    ready: true,
    waves: [
      { reward: 70, tip: "魔焰小卒沿著迴廊走進來。", groups: [{ kind: "fiend", count: 8, interval: 0.9, delay: 0 }] },
      {
        reward: 80,
        tip: "東南角近路衝出狐妖。",
        groups: [
          { kind: "fox", count: 5, interval: 0.8, delay: 0, path: 1 },
          { kind: "imp", count: 10, interval: 0.6, delay: 2 },
        ],
      },
      {
        reward: 90,
        tip: "濃霧裡的影翼魔。",
        weather: "fog",
        groups: [
          { kind: "shade", count: 6, interval: 1.1, delay: 0 },
          { kind: "fiend", count: 6, interval: 0.8, delay: 3, path: 1 },
        ],
      },
      {
        reward: 100,
        tip: "鐵甲獸人和咒術師。",
        groups: [
          { kind: "orc", count: 8, interval: 1, delay: 0, elite: "armored" },
          { kind: "necro", count: 4, interval: 2, delay: 3 },
        ],
      },
      {
        reward: 110,
        tip: "血月下的鬼新娘隊伍。",
        weather: "bloodmoon",
        groups: [
          { kind: "bride", count: 3, interval: 2.6, delay: 0 },
          { kind: "soul", count: 16, interval: 0.4, delay: 1 },
          { kind: "fox", count: 8, interval: 0.5, delay: 4, path: 1 },
        ],
      },
      {
        reward: 120,
        tip: "天上地上一起來。",
        groups: [
          { kind: "shade", count: 10, interval: 0.8, delay: 0, path: 1 },
          { kind: "gargoyle", count: 8, interval: 0.9, delay: 2 },
          { kind: "troll", count: 2, interval: 3, delay: 5 },
        ],
      },
      {
        reward: 130,
        tip: "濃霧中巨大的騎士亡魂。",
        weather: "fog",
        groups: [
          { kind: "knight", count: 2, interval: 4, delay: 0, elite: "giant" },
          { kind: "fiend", count: 14, interval: 0.45, delay: 2, path: 1, elite: "berserk" },
        ],
      },
      {
        reward: 140,
        tip: "迅捷影翼魔！",
        weather: "bloodmoon",
        groups: [
          { kind: "shade", count: 8, interval: 0.8, delay: 0, elite: "swift" },
          { kind: "bride", count: 2, interval: 3, delay: 2, path: 1 },
          { kind: "soul", count: 16, interval: 0.4, delay: 4 },
        ],
      },
      {
        reward: 220,
        tip: "最後一波，迴廊擠滿了天魔大軍！",
        groups: [
          { kind: "troll", count: 3, interval: 2.4, delay: 0 },
          { kind: "shade", count: 10, interval: 0.7, delay: 2, path: 1 },
          { kind: "necro", count: 4, interval: 1.8, delay: 4 },
          { kind: "fiend", count: 16, interval: 0.4, delay: 6, path: 1, elite: "armored" },
        ],
      },
    ],
  },
  {
    id: "c4-throne",
    chapter: 4,
    index: 3,
    name: "天魔王座",
    subtitle: "第四章 天魔領域 · 第 3 關",
    description: "最終決戰。三道魔門同時打開，敵人從西北、西南和東北三路殺來，最後天魔王親自出戰。",
    theme: "demon",
    cols: 18,
    rows: 11,
    paths: [
      [[0, 2], [6, 2], [6, 5], [10, 5], [10, 9], [15, 9], [15, 5], [17, 5]],
      [[0, 8], [6, 8], [6, 5], [10, 5], [10, 9], [15, 9], [15, 5], [17, 5]],
      [[17, 1], [12, 1], [12, 9], [15, 9], [15, 5], [17, 5]],
    ],
    props: [
      [0, 0, "crystal"], [3, 4, "lava"], [0, 5, "crystal"], [3, 10, "crystal"], [8, 0, "crystal"], [8, 3, "lava"], [8, 7, "crystal"],
      [14, 3, "crystal"], [17, 3, "lava"], [17, 8, "crystal"], [13, 7, "lava"], [7, 10, "rock"], [17, 10, "rock"],
    ],
    startGold: 540,
    lives: 20,
    hpScale: 2.2,
    ready: true,
    waves: [
      { reward: 70, tip: "三道魔門同時打開！", groups: [{ kind: "fiend", count: 6, interval: 0.8, delay: 0 }, { kind: "fiend", count: 6, interval: 0.8, delay: 1, path: 1 }, { kind: "imp", count: 8, interval: 0.6, delay: 3, path: 2 }] },
      {
        reward: 80,
        tip: "東北魔門衝出狐妖和戰狼。",
        groups: [
          { kind: "fox", count: 8, interval: 0.6, delay: 0, path: 2 },
          { kind: "worg", count: 8, interval: 0.6, delay: 2, path: 2 },
          { kind: "soul", count: 10, interval: 0.6, delay: 3 },
        ],
      },
      {
        reward: 90,
        tip: "影翼魔從西南飛過來。",
        groups: [
          { kind: "shade", count: 8, interval: 1, delay: 0, path: 1 },
          { kind: "knight", count: 4, interval: 1.6, delay: 3 },
        ],
      },
      {
        reward: 100,
        tip: "血月下的鬼新娘和咒術師。",
        weather: "bloodmoon",
        groups: [
          { kind: "bride", count: 2, interval: 3, delay: 0, path: 2 },
          { kind: "necro", count: 3, interval: 2, delay: 2 },
          { kind: "soul", count: 14, interval: 0.45, delay: 3, path: 1 },
        ],
      },
      {
        reward: 110,
        tip: "巨魔和鐵甲小卒。",
        groups: [
          { kind: "troll", count: 3, interval: 2.6, delay: 0, path: 1 },
          { kind: "fiend", count: 12, interval: 0.5, delay: 2, path: 2, elite: "armored" },
        ],
      },
      {
        reward: 120,
        tip: "濃霧裡的獨眼靈和影翼魔。",
        weather: "fog",
        groups: [
          { kind: "eye", count: 8, interval: 0.9, delay: 0 },
          { kind: "shade", count: 8, interval: 0.9, delay: 2, path: 2 },
          { kind: "fox", count: 10, interval: 0.5, delay: 4, path: 1, elite: "swift" },
        ],
      },
      {
        reward: 130,
        tip: "巨大鬼新娘帶隊。",
        weather: "bloodmoon",
        groups: [
          { kind: "bride", count: 1, interval: 1, delay: 0, elite: "giant" },
          { kind: "knight", count: 6, interval: 1.4, delay: 2, path: 2, elite: "armored" },
          { kind: "soul", count: 16, interval: 0.4, delay: 4, path: 1 },
        ],
      },
      {
        reward: 140,
        tip: "三路一起壓上來。",
        groups: [
          { kind: "troll", count: 2, interval: 3, delay: 0 },
          { kind: "shade", count: 8, interval: 0.8, delay: 2, path: 1 },
          { kind: "fiend", count: 14, interval: 0.4, delay: 4, path: 2, elite: "berserk" },
        ],
      },
      {
        reward: 150,
        tip: "首領現身前的最後一波，先把能升的塔都升上去。",
        weather: "fog",
        groups: [
          { kind: "necro", count: 4, interval: 1.8, delay: 0, path: 2 },
          { kind: "shade", count: 2, interval: 3, delay: 2, elite: "giant" },
          { kind: "knight", count: 6, interval: 1.3, delay: 4, path: 1 },
          { kind: "fox", count: 12, interval: 0.4, delay: 6, elite: "swift" },
        ],
      },
      {
        reward: 400,
        tip: "天魔王現身！牠會輪流踏暈士兵、讓塔停火，血量剩一半還會暴怒。火雨和天雷留給牠！",
        weather: "bloodmoon",
        groups: [
          { kind: "demonlord", count: 1, interval: 1, delay: 0 },
          { kind: "fiend", count: 14, interval: 0.5, delay: 4, path: 1 },
          { kind: "shade", count: 8, interval: 0.9, delay: 7, path: 2 },
          { kind: "bride", count: 2, interval: 4, delay: 10 },
        ],
      },
    ],
  },
];

export const CHAPTER_NAMES: Record<Chapter, string> = {
  1: "第一章 王國邊城",
  2: "第二章 妖怪山道",
  3: "第三章 幽冥古鎮",
  4: "第四章 天魔領域",
};

/** 這一關要先打過哪一關才能玩（第一關不用） */
export function previousLevel(id: string): LevelDef | null {
  const i = LEVELS.findIndex((l) => l.id === id);
  return i > 0 ? LEVELS[i - 1] : null;
}

/** 依剩餘城門耐久給星：18 以上三星、10 以上兩星，其餘一星 */
export function starsFor(lives: number, maxLives: number): number {
  const ratio = lives / maxLives;
  if (ratio >= 0.9) return 3;
  if (ratio >= 0.5) return 2;
  return 1;
}
