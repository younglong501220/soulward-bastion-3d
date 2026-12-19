// 英雄與法術。援軍、火雨、英雄來自 2D 城堡塔防；全場冰凍、緊急治療來自妖怪塔防；判官天雷來自還魂之地。名稱全部原創。

export type SpellId = "reinforce" | "meteor" | "freeze" | "heal" | "judge";

export interface SpellDef {
  id: SpellId;
  name: string;
  hotkey: string;
  cooldown: number;
  /** 要先點地圖選位置 */
  targeted: boolean;
  desc: string;
  color: string;
}

export const SPELLS: Record<SpellId, SpellDef> = {
  reinforce: { id: "reinforce", name: "召喚援軍", hotkey: "Z", cooldown: 18, targeted: true, desc: "在路上放 2 名民兵，擋 14 秒。", color: "#7fb4ff" },
  meteor: { id: "meteor", name: "火雨", hotkey: "C", cooldown: 40, targeted: true, desc: "點一個位置，降下 5 顆火球，每顆範圍傷害 110。", color: "#ff7a3d" },
  freeze: { id: "freeze", name: "全場冰凍", hotkey: "V", cooldown: 30, targeted: false, desc: "全場敵人慢八成，持續 4.5 秒。", color: "#7fe6ff" },
  heal: { id: "heal", name: "城門修補", hotkey: "B", cooldown: 45, targeted: false, desc: "城門耐久 +3（最多回到滿）。", color: "#6dffb0" },
  judge: { id: "judge", name: "判官天雷", hotkey: "N", cooldown: 55, targeted: false, desc: "城隍判官翻開生死簿，天雷劈向最多 12 個敵人，每道 160 真實傷害。", color: "#ffe066" },
};

export const SPELL_ORDER: SpellId[] = ["reinforce", "meteor", "freeze", "heal", "judge"];

export const MILITIA = { count: 2, hp: 90, dmgMin: 8, dmgMax: 12, armor: 0.1, life: 14 };

export const HERO = {
  name: "守城騎士 蘭恩",
  title: "王國邊城的守護者",
  maxHp: 420,
  dmgMin: 28,
  dmgMax: 40,
  armor: 0.4,
  atkRate: 1,
  speed: 4.2,
  regen: 12,
  respawn: 15,
  /** 主動技能：聖光橫斬 */
  skillName: "聖光橫斬",
  skillDesc: "揮出聖光劍氣，周圍敵人各受 150 真實傷害。",
  skillCooldown: 16,
  skillRadius: 3.2,
  skillDamage: 150,
};
