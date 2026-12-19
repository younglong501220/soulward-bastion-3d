// 塔的資料。七種塔：箭塔、法師塔、砲塔、兵營（2D 城堡塔防），冰霜狐靈、七爺八爺神將、八卦錢陣（還魂之地），
// 冰凍緩速的想法也來自妖怪塔防。每種 1–3 級，第 4 級從兩條分支選一條。名稱全部原創。
// 數值：城堡塔防的像素距離 ÷ 25 換成 3D 世界單位。

export type DamageType = "physical" | "magic" | "true";
export type TowerKind = "archer" | "mage" | "cannon" | "barracks" | "frost" | "general" | "bagua";
/** projectile：射子彈；pulse：以塔為中心的範圍攻擊；income：產金幣；soldiers：派士兵擋路 */
export type AttackMode = "projectile" | "pulse" | "income" | "soldiers";

export interface SoldierStats {
  count: number;
  hp: number;
  dmgMin: number;
  dmgMax: number;
  armor: number;
  atkRate: number;
  /** 沒在打架時每秒回血 */
  regen: number;
  respawn: number;
}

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
  /** 第 4 級分支的特色，一句話 */
  special?: string;
  slow?: { factor: number; dur: number };
  stun?: number;
  /** 暈眩（冰封）的機率，沒有就是每次都暈 */
  stunChance?: number;
  poison?: { dps: number; dur: number };
  /** 連鎖跳到幾個敵人 */
  chain?: number;
  /** 無視多少比例的護甲 */
  armorPierce?: number;
  /** 地上燒起來 */
  burn?: { dps: number; dur: number };
  /** 對大型敵人多打幾成 */
  bossBonus?: number;
  income?: number;
  soldiers?: SoldierStats;
}

export interface TowerDef {
  kind: TowerKind;
  name: string;
  hotkey: string;
  mode: AttackMode;
  damageType: DamageType;
  hitsAir: boolean;
  color: string;
  colorHex: number;
  role: string;
  /** 1–3 級 */
  levels: TowerLevel[];
  /** 第 4 級兩條分支 */
  branches: [TowerLevel, TowerLevel];
}

const soldier = (count: number, hp: number, dmgMin: number, dmgMax: number, armor: number, extra: Partial<SoldierStats> = {}): SoldierStats => ({
  count,
  hp,
  dmgMin,
  dmgMax,
  armor,
  atkRate: 1,
  regen: 4,
  respawn: 9,
  ...extra,
});

export const TOWERS: Record<TowerKind, TowerDef> = {
  archer: {
    kind: "archer",
    name: "箭塔",
    hotkey: "1",
    mode: "projectile",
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
    branches: [
      { name: "破甲神射樓", cost: 230, range: 8.6, fireRate: 0.5, dmgMin: 55, dmgMax: 72, splash: 0, armorPierce: 0.6, desc: "神射手專挑盔甲縫隙射。", special: "射程最遠，無視六成護甲" },
      { name: "毒藤連弩樓", cost: 230, range: 7.4, fireRate: 0.35, dmgMin: 38, dmgMax: 50, splash: 0, poison: { dps: 16, dur: 3 }, slow: { factor: 0.7, dur: 3 }, desc: "箭頭塗了毒藤汁。", special: "中毒每秒掉血，並減速三成" },
    ],
  },
  mage: {
    kind: "mage",
    name: "法師塔",
    hotkey: "2",
    mode: "projectile",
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
    branches: [
      { name: "雷鏈法殿", cost: 300, range: 7.0, fireRate: 0.9, dmgMin: 140, dmgMax: 190, splash: 0, chain: 3, desc: "雷光在敵人之間跳躍。", special: "閃電再跳 3 個敵人" },
      { name: "星隕法殿", cost: 300, range: 7.2, fireRate: 1.15, dmgMin: 170, dmgMax: 230, splash: 2.4, desc: "召下小顆星隕砸地。", special: "法彈落地炸一圈" },
    ],
  },
  cannon: {
    kind: "cannon",
    name: "砲塔",
    hotkey: "3",
    mode: "projectile",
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
    branches: [
      { name: "烈焰砲台", cost: 320, range: 7.8, fireRate: 1.6, dmgMin: 190, dmgMax: 290, splash: 3.6, burn: { dps: 30, dur: 3 }, desc: "燃燒彈落地後火燒一片。", special: "落點燒 3 秒，踩上去持續掉血" },
      { name: "震地砲台", cost: 320, range: 7.6, fireRate: 1.9, dmgMin: 210, dmgMax: 310, splash: 3.8, stun: 0.7, desc: "重彈震得敵人站不穩。", special: "爆炸讓敵人暈 0.7 秒" },
    ],
  },
  barracks: {
    kind: "barracks",
    name: "兵營",
    hotkey: "4",
    mode: "soldiers",
    damageType: "physical",
    hitsAir: false,
    color: "#7fb4ff",
    colorHex: 0x7fb4ff,
    role: "派 3 名士兵擋在路上",
    levels: [
      { name: "民兵哨所", cost: 100, range: 4.8, fireRate: 1, dmgMin: 6, dmgMax: 10, splash: 0, desc: "派 3 名民兵站在路上擋敵人，倒下 9 秒後補人。", soldiers: soldier(3, 70, 6, 10, 0.15) },
      { name: "王國步兵營", cost: 140, range: 5.4, fireRate: 1, dmgMin: 12, dmgMax: 18, splash: 0, desc: "士兵換上鐵甲與盾牌。", soldiers: soldier(3, 130, 12, 18, 0.3) },
      { name: "鐵衛騎士營", cost: 200, range: 6.0, fireRate: 1, dmgMin: 22, dmgMax: 30, splash: 0, desc: "全身重甲的騎士，最耐打的肉牆。", soldiers: soldier(3, 210, 22, 30, 0.45) },
    ],
    branches: [
      { name: "聖盾騎士營", cost: 280, range: 6.6, fireRate: 1, dmgMin: 32, dmgMax: 42, splash: 0, desc: "舉著聖盾的騎士。", special: "血更厚、物理減傷 55%、回血快", soldiers: soldier(3, 320, 32, 42, 0.55, { regen: 14 }) },
      { name: "雙刃劍士營", cost: 280, range: 6.6, fireRate: 0.7, dmgMin: 42, dmgMax: 56, splash: 0, desc: "左右手各一把劍。", special: "攻擊又快又痛", soldiers: soldier(3, 240, 42, 56, 0.4, { atkRate: 0.7 }) },
    ],
  },
  frost: {
    kind: "frost",
    name: "冰霜狐靈",
    hotkey: "5",
    mode: "pulse",
    damageType: "magic",
    hitsAir: true,
    color: "#7fe6ff",
    colorHex: 0x7fe6ff,
    role: "冰霧圓環，範圍緩速",
    levels: [
      { name: "白狐靈偶", cost: 80, range: 4.6, fireRate: 1.55, dmgMin: 10, dmgMax: 12, splash: 0, slow: { factor: 0.5, dur: 2.6 }, desc: "吐出冰霧圓環，圈內敵人慢一半。" },
      { name: "雪尾狐靈", cost: 110, range: 5.2, fireRate: 1.45, dmgMin: 18, dmgMax: 22, splash: 0, slow: { factor: 0.5, dur: 2.8 }, desc: "冰霧範圍更大。" },
      { name: "九尾霜狐", cost: 160, range: 5.8, fireRate: 1.35, dmgMin: 28, dmgMax: 34, splash: 0, slow: { factor: 0.45, dur: 3 }, desc: "九條尾巴同時吐霜。" },
    ],
    branches: [
      { name: "冰封狐仙", cost: 230, range: 6.2, fireRate: 1.3, dmgMin: 38, dmgMax: 46, splash: 0, slow: { factor: 0.45, dur: 3 }, stun: 1.2, stunChance: 0.25, desc: "霜氣凍到骨子裡。", special: "每次有 25% 把敵人冰封 1.2 秒" },
      { name: "霜霧狐仙", cost: 230, range: 7.4, fireRate: 1.3, dmgMin: 32, dmgMax: 40, splash: 0, slow: { factor: 0.3, dur: 3.2 }, desc: "大片霜霧籠罩道路。", special: "範圍最大，敵人慢七成" },
    ],
  },
  general: {
    kind: "general",
    name: "七爺八爺神將",
    hotkey: "6",
    mode: "pulse",
    damageType: "physical",
    hitsAir: false,
    color: "#ffd166",
    colorHex: 0xffd166,
    role: "鎖鏈震地，範圍重擊暈眩",
    levels: [
      { name: "巡夜神將", cost: 110, range: 4.0, fireRate: 2.05, dmgMin: 44, dmgMax: 52, splash: 0, stun: 0.85, desc: "七爺八爺甩鎖鏈震地，附近敵人暈住。" },
      { name: "鎮煞神將", cost: 150, range: 4.4, fireRate: 1.95, dmgMin: 74, dmgMax: 86, splash: 0, stun: 0.95, desc: "鎖鏈更重，震得更遠。" },
      { name: "金甲神將", cost: 210, range: 4.8, fireRate: 1.85, dmgMin: 120, dmgMax: 140, splash: 0, stun: 1.1, desc: "披上金甲，一擊震退整群。" },
    ],
    branches: [
      { name: "鎖魂神將", cost: 290, range: 5.2, fireRate: 1.8, dmgMin: 165, dmgMax: 195, splash: 0, stun: 1.6, desc: "鎖鏈直接把魂魄鎖住。", special: "暈眩最長，1.6 秒" },
      { name: "伏魔神將", cost: 290, range: 5.2, fireRate: 1.75, dmgMin: 250, dmgMax: 290, splash: 0, stun: 0.9, bossBonus: 0.5, desc: "專門降伏大妖。", special: "傷害最高，打大型敵人再多五成" },
    ],
  },
  bagua: {
    kind: "bagua",
    name: "八卦錢陣",
    hotkey: "7",
    mode: "income",
    damageType: "magic",
    hitsAir: true,
    color: "#ffcf4d",
    colorHex: 0xffcf4d,
    role: "戰鬥中定時產金幣",
    levels: [
      { name: "銅錢陣盤", cost: 95, range: 3.6, fireRate: 6, dmgMin: 0, dmgMax: 0, splash: 0, income: 16, desc: "戰鬥中每 6 秒噴出銅錢，自動加金幣。" },
      { name: "銀錢陣盤", cost: 130, range: 3.8, fireRate: 6, dmgMin: 0, dmgMax: 0, splash: 0, income: 28, desc: "一次噴得更多。" },
      { name: "金錢陣盤", cost: 180, range: 4.0, fireRate: 6, dmgMin: 0, dmgMax: 0, splash: 0, income: 42, desc: "滿地金幣。" },
    ],
    branches: [
      { name: "聚寶錢陣", cost: 250, range: 4.0, fireRate: 6, dmgMin: 0, dmgMax: 0, splash: 0, income: 70, desc: "財源滾滾。", special: "產金最多" },
      { name: "八卦雷陣", cost: 250, range: 5.0, fireRate: 6, dmgMin: 110, dmgMax: 130, splash: 0, income: 42, desc: "噴錢時順便劈下雷光。", special: "產金之外，打附近敵人" },
    ],
  },
};

export const TOWER_ORDER: TowerKind[] = ["archer", "mage", "cannon", "barracks", "frost", "general", "bagua"];

export const MAX_TOWER_LEVEL = 4;

/** 合體最高只能合到第 3 級（第 4 級要自己選分支） */
export const MAX_MERGE_LEVEL = 3;

/** 賣掉時退回已花金幣的六成 */
export const SELL_RATIO = 0.6;

export function levelStats(kind: TowerKind, level: number, branch: 0 | 1 | null): TowerLevel {
  const def = TOWERS[kind];
  if (level >= 4) return def.branches[branch ?? 0];
  return def.levels[level - 1];
}
