import { Crown, Feather, Lock, Shield, Sparkles, Swords, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { Progress } from "../game/save";
import { ELITES, ELITE_ORDER, ENEMIES, type EnemyAbility, type EnemyKind } from "../game/data/enemies";
import { CHAPTER_NAMES } from "../game/data/levels";
import { HERO, MILITIA, SPELLS, SPELL_ORDER } from "../game/data/spells";
import { TOWERS, TOWER_ORDER, type TowerKind, type TowerLevel } from "../game/data/towers";
import { enemyThumb, releaseThumbRenderer, towerThumb } from "../game/render/thumbs";

export const ABILITY_TEXT: Record<EnemyAbility, { name: string; desc: string }> = {
  curse: { name: "詛咒", desc: "從遠處放黑魔法，打附近的士兵和英雄。" },
  stomp: { name: "重踏", desc: "每隔幾秒震暈附近的士兵和英雄。" },
  dodge: { name: "閃避", desc: "有四分之一的機率閃過箭和砲彈。法師塔不會被閃。" },
  enrage: { name: "暴怒", desc: "血量剩一半時暴怒，走路快六成。" },
  haste: { name: "催行", desc: "讓身邊的敵人走得更快。" },
  shock: { name: "震波", desc: "附近的塔會停火一下，空中的子彈也會被打散。" },
  deathburst: { name: "死後爆炸", desc: "倒下時爆開，燒傷身邊的士兵和英雄。" },
  overlord: { name: "天魔威壓", desc: "輪流放重踏和震波，血量剩一半時暴怒。" },
};

const ENEMY_KINDS = Object.keys(ENEMIES) as EnemyKind[];
const DMG_TYPE = { physical: "物理", magic: "魔法", true: "真實" } as const;
type Tab = "enemy" | "tower" | "hero";

function pct(n: number) {
  return `${Math.round(n * 100)}%`;
}

function useThumbs<K extends string>(keys: K[], make: (k: K) => string | null): Record<string, string | null> {
  const [thumbs, setThumbs] = useState<Record<string, string | null>>({});
  useEffect(() => {
    let alive = true;
    let i = 0;
    // 一張一張慢慢拍，畫面不會卡住
    const next = () => {
      if (!alive || i >= keys.length) return;
      const k = keys[i++];
      const url = make(k);
      setThumbs((t) => ({ ...t, [k]: url }));
      window.setTimeout(next, 0);
    };
    next();
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [keys.join(",")]);
  return thumbs;
}

export default function CodexModal({ progress, onClose }: { progress: Progress; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>("enemy");
  const [pickEnemy, setPickEnemy] = useState<EnemyKind | null>(null);
  const [pickTower, setPickTower] = useState<TowerKind>("archer");
  useEffect(() => () => releaseThumbRenderer(), []);

  const enemyThumbs = useThumbs(tab === "enemy" ? ENEMY_KINDS : [], enemyThumb);
  const towerThumbs = useThumbs(tab === "tower" ? TOWER_ORDER : [], (k) => towerThumb(k, 3));
  const seenCount = ENEMY_KINDS.filter((k) => progress.seen[k]).length;

  return (
    <div className="modal-back" onClick={onClose}>
      <div className="panel modal-card codex-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="圖鑑">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-[#ffe9a8]">圖鑑</h2>
            <p className="text-xs opacity-80">敵人見過 {seenCount}／{ENEMY_KINDS.length} 種。打仗時遇到新敵人就會記下來。</p>
          </div>
          <button type="button" className="icon-x" onClick={onClose} aria-label="關閉"><X className="h-4 w-4" /></button>
        </div>
        <div className="tabs mt-3" role="tablist">
          {([["enemy", "敵人"], ["tower", "防禦塔"], ["hero", "英雄與法術"]] as [Tab, string][]).map(([t, name]) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} className={`tab ${tab === t ? "tab-on" : ""}`} onClick={() => setTab(t)}>{name}</button>
          ))}
        </div>

        <div className="codex-body mt-3">
          {tab === "enemy" && (
            <EnemyTab progress={progress} thumbs={enemyThumbs} pick={pickEnemy} onPick={setPickEnemy} />
          )}
          {tab === "tower" && <TowerTab thumbs={towerThumbs} pick={pickTower} onPick={setPickTower} />}
          {tab === "hero" && <HeroTab />}
        </div>
      </div>
    </div>
  );
}

function EnemyTab({ progress, thumbs, pick, onPick }: { progress: Progress; thumbs: Record<string, string | null>; pick: EnemyKind | null; onPick: (k: EnemyKind | null) => void }) {
  const chapters = [1, 2, 3, 4] as const;
  const sel = pick ? ENEMIES[pick] : null;
  const selSeen = pick ? !!progress.seen[pick] : false;
  return (
    <div className="flex flex-col gap-3">
      {sel && (
        <div className="codex-detail">
          <div className="flex gap-3">
            <Thumb url={thumbs[sel.kind]} hidden={!selSeen} big />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <b className="text-base">{selSeen ? sel.name : "？？？"}</b>
                {sel.boss && <span className="badge-boss"><Crown className="h-3 w-3" />首領</span>}
                {sel.flying && <span className="badge-fly"><Feather className="h-3 w-3" />飛行</span>}
              </div>
              <p className="text-xs opacity-75">{CHAPTER_NAMES[sel.chapter]}</p>
              {selSeen ? (
                <p className="mt-1 text-xs leading-relaxed">{sel.desc}</p>
              ) : (
                <p className="mt-1 text-xs opacity-80">還沒遇過。打到{CHAPTER_NAMES[sel.chapter].replace(/ .*/, "")}就會出現。</p>
              )}
            </div>
            <button type="button" className="icon-x self-start" onClick={() => onPick(null)} aria-label="收起"><X className="h-4 w-4" /></button>
          </div>
          {selSeen && (
            <>
              <div className="codex-stats mt-2">
                <Stat label="血量" value={String(sel.hp)} />
                <Stat label="速度" value={sel.speed.toFixed(1)} />
                <Stat label="護甲" value={pct(sel.armor)} />
                <Stat label="魔抗" value={pct(sel.magicResist)} />
                <Stat label="擊倒金幣" value={String(sel.reward)} />
                <Stat label="衝進城門" value={`-${sel.livesCost}`} />
                <Stat label="累計擊倒" value={String(progress.life.killsByKind[sel.kind] ?? 0)} />
              </div>
              {sel.ability && (
                <p className="mt-2 text-xs"><b className="text-[#ffd66b]">{ABILITY_TEXT[sel.ability].name}：</b>{ABILITY_TEXT[sel.ability].desc}</p>
              )}
              {sel.regen ? <p className="mt-1 text-xs"><b className="text-[#9be36b]">回血：</b>每秒回 {sel.regen} 點。</p> : null}
            </>
          )}
        </div>
      )}
      {chapters.map((ch) => (
        <section key={ch}>
          <h3 className="mb-1.5 text-sm font-bold text-[#ffe9a8]">{CHAPTER_NAMES[ch]}</h3>
          <div className="codex-grid">
            {ENEMY_KINDS.filter((k) => ENEMIES[k].chapter === ch).map((k) => {
              const seen = !!progress.seen[k];
              return (
                <button key={k} type="button" className={`codex-tile ${pick === k ? "codex-tile-on" : ""} ${ENEMIES[k].boss ? "codex-tile-boss" : ""}`} onClick={() => onPick(pick === k ? null : k)}>
                  <Thumb url={thumbs[k]} hidden={!seen} />
                  <span className="codex-name">{seen ? ENEMIES[k].name : "？？？"}</span>
                </button>
              );
            })}
          </div>
        </section>
      ))}
      <section>
        <h3 className="mb-1.5 text-sm font-bold text-[#ffe9a8]">精英詞綴</h3>
        <p className="mb-1.5 text-xs opacity-75">普通和困難難度會隨機冒出精英，腳下有彩色光圈，擊倒拿更多金幣。</p>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {ELITE_ORDER.map((k) => (
            <div key={k} className="talent-row">
              <span className="elite-dot" style={{ background: `#${ELITES[k].color.toString(16).padStart(6, "0")}` }} />
              <span className="text-xs"><b>{ELITES[k].name}</b>：{ELITES[k].desc}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function TowerTab({ thumbs, pick, onPick }: { thumbs: Record<string, string | null>; pick: TowerKind; onPick: (k: TowerKind) => void }) {
  const t = TOWERS[pick];
  const row = (lv: TowerLevel, tag: string) => (
    <tr key={lv.name}>
      <td className="whitespace-nowrap">{tag}</td>
      <td>
        <b>{lv.name}</b>
        {lv.special && <span className="block text-[11px] text-[#ffd66b]">{lv.special}</span>}
      </td>
      <td className="tabular-nums">{lv.cost}</td>
      <td className="tabular-nums">{t.mode === "income" ? `+${lv.income ?? 0}` : t.mode === "soldiers" ? `${lv.soldiers?.count ?? 0} 人` : `${lv.dmgMin}–${lv.dmgMax}`}</td>
      <td className="tabular-nums">{lv.range.toFixed(1)}</td>
    </tr>
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="codex-grid">
        {TOWER_ORDER.map((k) => (
          <button key={k} type="button" className={`codex-tile ${pick === k ? "codex-tile-on" : ""}`} onClick={() => onPick(k)}>
            <Thumb url={thumbs[k]} />
            <span className="codex-name">{TOWERS[k].name}</span>
          </button>
        ))}
      </div>
      <div className="codex-detail">
        <div className="flex flex-wrap items-center gap-1.5">
          <b className="text-base" style={{ color: t.color }}>{t.name}</b>
          <span className="report-chip">{DMG_TYPE[t.damageType]}傷害</span>
          <span className="report-chip">{t.hitsAir ? "打得到飛行" : "打不到飛行"}</span>
          <span className="report-chip">快捷鍵 {t.hotkey}</span>
        </div>
        <p className="mt-1 text-xs">{t.role}。{t.levels[0].desc}</p>
        <div className="codex-table-wrap mt-2">
          <table className="codex-table">
            <thead>
              <tr><th>等級</th><th>名稱</th><th>金幣</th><th>{t.mode === "income" ? "產金" : t.mode === "soldiers" ? "士兵" : "傷害"}</th><th>射程</th></tr>
            </thead>
            <tbody>
              {t.levels.map((lv, i) => row(lv, `${i + 1} 級`))}
              {t.branches.map((lv, i) => row(lv, `4 級${i ? "乙" : "甲"}`))}
            </tbody>
          </table>
        </div>
        <p className="mt-1 text-[11px] opacity-70">兩座同種同級的塔可以合體升一級（最多合到 3 級）。第 4 級要從兩條分支選一條。</p>
      </div>
    </div>
  );
}

function HeroTab() {
  return (
    <div className="flex flex-col gap-3">
      <div className="codex-detail">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-[#ffd66b]" />
          <b className="text-base">{HERO.name}</b>
        </div>
        <p className="text-xs opacity-75">{HERO.title}。點英雄再點地圖就會走過去，倒下 {HERO.respawn} 秒後復活。</p>
        <div className="codex-stats mt-2">
          <Stat label="血量" value={String(HERO.maxHp)} />
          <Stat label="攻擊" value={`${HERO.dmgMin}–${HERO.dmgMax}`} />
          <Stat label="護甲" value={pct(HERO.armor)} />
          <Stat label="每秒回血" value={String(HERO.regen)} />
        </div>
        <p className="mt-2 text-xs"><b className="text-[#ffd66b]">{HERO.skillName}（R）：</b>{HERO.skillDesc}冷卻 {HERO.skillCooldown} 秒。</p>
      </div>
      <div className="flex flex-col gap-1.5">
        {SPELL_ORDER.map((id) => {
          const sp = SPELLS[id];
          return (
            <div key={id} className="talent-row">
              <Sparkles className="h-4 w-4 shrink-0" style={{ color: sp.color }} />
              <span className="min-w-0 flex-1 text-xs">
                <b className="text-sm">{sp.name}</b>（{sp.hotkey}）：{sp.desc}
                {id === "reinforce" && ` 每名民兵 ${MILITIA.hp} 血。`}
              </span>
              <span className="shrink-0 text-[11px] opacity-75">冷卻 {sp.cooldown} 秒</span>
            </div>
          );
        })}
      </div>
      <p className="flex items-center gap-1 text-[11px] opacity-70"><Swords className="h-3 w-3" />天賦樹「法術精通」能縮短法術和英雄技能的冷卻。</p>
    </div>
  );
}

function Thumb({ url, hidden = false, big = false }: { url: string | null | undefined; hidden?: boolean; big?: boolean }) {
  const cls = `codex-thumb ${big ? "codex-thumb-big" : ""} ${hidden ? "codex-thumb-hidden" : ""}`;
  if (url) return <img src={url} alt="" className={cls} draggable={false} />;
  return <span className={cls}>{hidden ? <Lock className="h-5 w-5 opacity-60" /> : url === null ? <Swords className="h-5 w-5 opacity-60" /> : null}</span>;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="report-tile">
      <span className="text-[11px] opacity-75">{label}</span>
      <b className="text-sm tabular-nums">{value}</b>
    </div>
  );
}

