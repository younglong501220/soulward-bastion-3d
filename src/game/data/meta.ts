// 關卡外的成長與設定：天賦樹（來自還魂之地，改成用星星點）、三種難度（來自妖怪塔防）、天氣。
import type { TowerKind } from "./towers";

/* ------------------------------ 難度 ------------------------------ */

export type Difficulty = "easy" | "normal" | "hard";

export interface DifficultyDef {
  id: Difficulty;
  name: string;
  desc: string;
  enemyHp: number;
  enemySpeed: number;
  startGold: number;
  lives: number;
  /** 每波額外出精英的機率 */
  eliteChance: number;
}

export const DIFFICULTIES: Record<Difficulty, DifficultyDef> = {
  easy: { id: "easy", name: "簡單", desc: "敵人血量 -25%，起始金幣 +60、城門 +5。", enemyHp: 0.75, enemySpeed: 1, startGold: 60, lives: 5, eliteChance: 0 },
  normal: { id: "normal", name: "普通", desc: "照關卡原本的設計。", enemyHp: 1, enemySpeed: 1, startGold: 0, lives: 0, eliteChance: 0.05 },
  hard: { id: "hard", name: "困難", desc: "敵人血量 +25%、走路快 10%，精英變多，起始金幣 -40。", enemyHp: 1.25, enemySpeed: 1.1, startGold: -40, lives: 0, eliteChance: 0.18 },
};

export const DIFFICULTY_ORDER: Difficulty[] = ["easy", "normal", "hard"];

/* ------------------------------ 天賦樹 ------------------------------ */

export type TalentId = "treasury" | "walls" | "marksman" | "arcane" | "garrison" | "hero" | "sorcery" | "fortune";

export interface TalentDef {
  id: TalentId;
  name: string;
  /** 每一級的效果 */
  perRank: string;
  maxRank: number;
}

export const TALENTS: Record<TalentId, TalentDef> = {
  treasury: { id: "treasury", name: "國庫", perRank: "起始金幣 +40", maxRank: 3 },
  walls: { id: "walls", name: "城牆", perRank: "城門耐久 +2", maxRank: 3 },
  marksman: { id: "marksman", name: "神射", perRank: "箭塔、砲塔傷害 +8%", maxRank: 3 },
  arcane: { id: "arcane", name: "秘法", perRank: "法師塔、冰霜狐靈、八卦錢陣傷害 +8%", maxRank: 3 },
  garrison: { id: "garrison", name: "軍團", perRank: "兵營士兵血量 +15%、七爺八爺神將傷害 +8%", maxRank: 3 },
  hero: { id: "hero", name: "英雄", perRank: "英雄血量與傷害 +12%", maxRank: 3 },
  sorcery: { id: "sorcery", name: "咒術", perRank: "五種法術冷卻 -10%", maxRank: 3 },
  fortune: { id: "fortune", name: "財運", perRank: "擊倒獎金 +6%、八卦錢陣產金 +10%", maxRank: 3 },
};

export const TALENT_ORDER: TalentId[] = ["treasury", "walls", "marksman", "arcane", "garrison", "hero", "sorcery", "fortune"];

export type TalentRanks = Partial<Record<TalentId, number>>;

/* ------------------------------ 天氣 ------------------------------ */

export type Weather = "clear" | "fog" | "bloodmoon";

export const WEATHER_TEXT: Record<Weather, { name: string; desc: string }> = {
  clear: { name: "晴朗", desc: "" },
  fog: { name: "濃霧", desc: "濃霧籠罩，所有塔的射程 -20%。" },
  bloodmoon: { name: "血月", desc: "血月升起，敵人走路快 30%。" },
};

/* ------------------------------ 戰鬥加成 ------------------------------ */

export interface BattleMods {
  towerDmg: Record<TowerKind, number>;
  soldierHp: number;
  hero: number;
  spellCd: number;
  income: number;
  reward: number;
  enemyHp: number;
  enemySpeed: number;
  startGold: number;
  lives: number;
  eliteChance: number;
}

export interface BattleOptions {
  difficulty?: Difficulty;
  talents?: TalentRanks;
  endless?: boolean;
}

export function makeMods(opts: BattleOptions = {}): BattleMods {
  const d = DIFFICULTIES[opts.difficulty ?? "normal"];
  const t = opts.talents ?? {};
  const r = (id: TalentId) => Math.max(0, Math.min(TALENTS[id].maxRank, t[id] ?? 0));
  const phys = 1 + r("marksman") * 0.08;
  const magic = 1 + r("arcane") * 0.08;
  return {
    towerDmg: {
      archer: phys,
      cannon: phys,
      mage: magic,
      frost: magic,
      bagua: magic,
      general: 1 + r("garrison") * 0.08,
      barracks: 1,
    },
    soldierHp: 1 + r("garrison") * 0.15,
    hero: 1 + r("hero") * 0.12,
    spellCd: 1 - r("sorcery") * 0.1,
    income: 1 + r("fortune") * 0.1,
    reward: 1 + r("fortune") * 0.06,
    enemyHp: d.enemyHp,
    enemySpeed: d.enemySpeed,
    startGold: d.startGold + r("treasury") * 40,
    lives: d.lives + r("walls") * 2,
    eliteChance: d.eliteChance,
  };
}

/** 天賦點數 = 所有關卡最佳星數的總和 */
export function talentPoints(stars: Record<string, number>): number {
  return Object.values(stars).reduce((a, b) => a + b, 0);
}

export function talentSpent(t: TalentRanks): number {
  return TALENT_ORDER.reduce((a, id) => a + (t[id] ?? 0), 0);
}
