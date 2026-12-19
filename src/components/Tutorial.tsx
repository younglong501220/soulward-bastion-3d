import { ChevronRight, GraduationCap, SkipForward } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { HudSnapshot } from "../game/render/BattleView";
import type { BattleView } from "../game/render/BattleView";

interface Step {
  title: string;
  text: string;
  /** 要閃光提示的按鈕 */
  glow?: string;
  /** 做到就自動下一步；沒有就顯示「下一步」 */
  done?: (hud: HudSnapshot, v: BattleView) => boolean;
}

const STEPS: Step[] = [
  {
    title: "歡迎來到鎮魂堡壘",
    text: "敵人會從地圖另一頭沿著土路走向城門。左上角的愛心是城門耐久，被敵人衝進城門就會扣，扣光就輸了。",
  },
  {
    title: "第一步：蓋一座箭塔",
    text: "先點下方的「箭塔」卡片，再點路旁的一塊空地。也可以先點空地再選塔。",
    glow: ".build-dock .tower-card:first-child",
    done: (_h, v) => v.battle.towers.length >= 1,
  },
  {
    title: "再多蓋一兩座",
    text: "法師塔不怕盔甲，砲塔一次炸一群；兵營要蓋在路旁，士兵會擋住敵人。金幣花完前，挑轉角附近蓋效果最好。",
    glow: ".build-dock",
    done: (_h, v) => v.battle.towers.length >= 2,
  },
  {
    title: "準備好就出兵",
    text: "按「開始第 1 波」，敵人就會出發。之後每波之間有倒數，提早出兵還有獎金。",
    glow: ".wave-btn-start",
    done: (h) => h.wave >= 1,
  },
  {
    title: "升級你的塔",
    text: "擊倒敵人會拿到金幣。點一座蓋好的塔，就能升級、賣掉或跟同級的塔合體。第 3 級再升時，可以選兩種分支。",
    done: (_h, v) => v.battle.towers.some((t) => t.level >= 2),
  },
  {
    title: "英雄和法術",
    text: "左邊的盾牌是英雄：點他再點地圖，他就走過去擋。下面五個是法術，像火雨要再點地圖選位置。危急時用！",
    glow: ".side-rail",
  },
  {
    title: "教學完成",
    text: "之後的關卡會出現精英、首領和天氣變化。打不過時，回選關畫面用星星點天賦，或換簡單難度。右上角的問號隨時可以看說明。",
  },
];

/** 第一關的引導教學；任何時候都能略過 */
export function Tutorial({ hud, view, onFinish }: { hud: HudSnapshot | null; view: BattleView | null; onFinish: () => void }) {
  const [i, setI] = useState(0);
  const glowEl = useRef<Element | null>(null);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;

  // 做到這一步就自動跳下一步
  useEffect(() => {
    if (!hud || !view || !step.done) return;
    if (step.done(hud, view)) setI((n) => Math.min(STEPS.length - 1, n + 1));
  }, [hud, view, step]);

  // 閃光提示要按的地方
  useEffect(() => {
    glowEl.current?.classList.remove("tut-glow");
    glowEl.current = step.glow ? document.querySelector(step.glow) : null;
    glowEl.current?.classList.add("tut-glow");
    return () => glowEl.current?.classList.remove("tut-glow");
  }, [step, hud?.phase]);

  return (
    <div className="tut-bubble pointer-events-auto" role="dialog" aria-label="新手教學">
      <div className="flex items-center gap-2">
        <GraduationCap className="h-4 w-4 shrink-0 text-[#ffd66b]" />
        <b className="flex-1 text-sm text-[#ffe9a8]">{step.title}</b>
        <span className="text-[11px] opacity-70 tabular-nums">{i + 1}／{STEPS.length}</span>
      </div>
      <p className="mt-1 text-xs leading-relaxed">{step.text}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        <button type="button" className="tut-skip" onClick={onFinish}>
          <SkipForward className="h-3.5 w-3.5" />
          略過教學
        </button>
        {last ? (
          <button type="button" className="btn-gold tut-next" onClick={onFinish}>開始守城</button>
        ) : step.done ? (
          <span className="text-[11px] opacity-70">照著做就會自動下一步</span>
        ) : (
          <button type="button" className="btn-gold tut-next" onClick={() => setI(i + 1)}>
            下一步
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
