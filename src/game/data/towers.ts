// 塔的資料。數值沿用 2D 城堡塔防（像素距離 ÷ 25 換成 3D 世界單位），名稱全部原創。
// 第一階段：箭塔、法師塔、砲塔，每種 1–3 級；第二階段會加上兵營、冰霜狐靈、七爺八爺神將、八卦錢陣與第 4 級分支。

export type DamageType = "physical" | "magic" | "true";
export type TowerKind = "archer" | "mage" | "cannon";

export interface TowerLevel {
  name: string;
  /** 蓋這一級（或升到這一級）要花的金幣 */
  cost: number;
  range: number;
  /** 每幾秒攻擊一次 */
  fireRate: number;
  dmgMin: number;
  dmgMax: number;
  /** 範圍傷害半徑（世界單位），0 = 單體 */
  splash: number;
  desc: string;
}

export interface TowerDef {
  kind: TowerKind;
  name: string;
  short: string;
  hotkey: string;
  damageType: DamageType;
  /** 能不能打飛行敵人 */
  hitsAir: boolean;
  /** 卡片與光圈的主色 */
  color: string;
  colorHex: number;
  role: string;
  levels: TowerLevel[];
}

export const TOWERS: Record<TowerKind, TowerDef> = {
  archer: {
    kind: "archer",
    name: "箭塔",
    short: "箭塔",
    hotkey: "1",
    damageType: "physical",
    hitsAir: true,
    color: "#7bd389",
    colorHex: 0x7bd389,
    role: "快速物理單體，能打飛行",
    levels: [
      { name: "巡哨箭樓", cost: 70, range: 5.8, fireRate: 0.65, dmgMin: 10, dmgMax: 14, splash: 0, desc: "射得快，專門清掉輕甲小兵，也能射下天上的敵人。" },
      { name: "鷹眼弩樓", cost: 110, range: 6.6, fireRate: 0.55, dmgMin: 18, dmgMax: 24, splash: 0, desc: "射程更遠、射速更快。" },
      { name: "連弩堡樓", cost: 160, range: 7.4, fireRate: 0.45, dmgMin: 28, dmgMax: 36, splash: 0, desc: "三座連弩輪流齊射，火力大增。" },
    ],
  },
  mage: {
    kind: "mage",
    name: "法師塔",
    short: "法師",
    hotkey: "2",
    damageType: "magic",
    hitsAir: true,
    color: "#c39bff",
    colorHex: 0xc39bff,
    role: "魔法傷害，無視護甲",
    levels: [
      { name: "星輝法塔", cost: 100, range: 5.4, fireRate: 1.2, dmgMin: 32, dmgMax: 42, splash: 0, desc: "發射星光法彈，不吃物理護甲，專打重甲。" },
      { name: "秘紋法塔", cost: 150, range: 6.0, fireRate: 1.1, dmgMin: 55, dmgMax: 75, splash: 0, desc: "法紋加持，重甲騎士也擋不住。" },
      { name: "天穹法塔", cost: 210, range: 6.6, fireRate: 0.95, dmgMin: 95, dmgMax: 130, splash: 0, desc: "引下天穹星力，瞬間蒸發前排重甲。" },
    ],
  },
  cannon: {
    kind: "cannon",
    name: "砲塔",
    short: "砲塔",
    hotkey: "3",
    damageType: "physical",
    hitsAir: false,
    color: "#ff9a5c",
    colorHex: 0xff9a5c,
    role: "範圍爆炸，打不到飛行",
    levels: [
      { name: "石火砲台", cost: 125, range: 6.0, fireRate: 2.2, dmgMin: 40, dmgMax: 65, splash: 2.6, desc: "拋物線砲彈落地爆炸，炸一整群（打不到飛行敵人）。" },
      { name: "雷火砲台", cost: 180, range: 6.6, fireRate: 2.0, dmgMin: 70, dmgMax: 110, splash: 3.0, desc: "爆炸更大、更痛。" },
      { name: "轟天砲台", cost: 240, range: 7.2, fireRate: 1.8, dmgMin: 120, dmgMax: 180, splash: 3.4, desc: "重型榴彈，整條路的敵人一起掀翻。" },
    ],
  },
};

export const TOWER_ORDER: TowerKind[] = ["archer", "mage", "cannon"];

export const MAX_TOWER_LEVEL = 3;

/** 賣掉時退回已花金幣的六成 */
export const SELL_RATIO = 0.6;
