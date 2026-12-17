// 纪年征服的开局界面：选年份（剧本）、势力、难度；有存档时可以接着打
import { useMemo, useState } from "react";
import { ArrowLeft, Crown, FolderOpen, Globe, Play, RotateCcw, Star } from "lucide-react";
import { CONQUEST_SCENARIOS } from "../data/conquest";
import type { ConquestNationDef, ConquestScenarioDef } from "../data/conquest/types";
import { GENERAL_DEFS, UNIT_DEFS } from "../data/roster";
import { DIFFICULTIES, DIFFICULTY_ORDER, type DifficultyId } from "../engine/difficulty";
import { ERA_CHAPTER_END } from "../engine/conquest/rules";
import { isRecruited } from "../engine/progression";
import type { BattleSaveSlot } from "../engine/saveSystem";
import type { FactionId, HqProgression } from "../engine/types";
import { FACTION_COLORS } from "../styles/palette";
import { PortraitImage } from "./PortraitImage";

/** 还没做完的年份：列出来但不能选（211~215 年都已做完，以后加年份时写在这里） */
const UPCOMING_ERAS: Array<{ era: string; title: string }> = [];

export const CONQUEST_DIFFICULTY_BLURB: Record<DifficultyId, string> = {
  rookie: "电脑势力收入少、更爱互相打，适合先熟悉征服模式。",
  veteran: "电脑势力收入正常、部队略耐打，会盯着你打。",
  hardcore: "电脑势力收入高、科技和血量都更强，四面受敌也不奇怪。",
};

interface ConquestSetupProps {
  hqProgression: HqProgression;
  /** 征服模式最近的存档（自动存档或手动存档里最新的一个） */
  latestSave: BattleSaveSlot | null;
  /** 通关记录：剧本 id:势力 → 最高难度 */
  clears: Record<string, DifficultyId>;
  onStart: (def: ConquestScenarioDef, nation: FactionId, difficulty: DifficultyId) => void;
  onContinue: (slot: BattleSaveSlot) => void;
  onOpenSaves: () => void;
  onBack: () => void;
}

function nationStats(def: ConquestScenarioDef, n: ConquestNationDef) {
  const cities = def.cities.filter((c) => c.owner === n.id).length;
  const units = Object.values(n.garrison).reduce((s, l) => s + l.length, 0);
  return { cities, units };
}

export function ConquestSetup({ hqProgression, latestSave, clears, onStart, onContinue, onOpenSaves, onBack }: ConquestSetupProps) {
  const [defId, setDefId] = useState(CONQUEST_SCENARIOS[0]?.id ?? "");
  const def = CONQUEST_SCENARIOS.find((d) => d.id === defId) ?? CONQUEST_SCENARIOS[0];
  const playable = def.nations.filter((n) => n.playable);
  const [nationId, setNationId] = useState<FactionId>(playable[0]?.id ?? "alliance");
  const [difficulty, setDifficulty] = useState<DifficultyId>("rookie");
  const nation = def.nations.find((n) => n.id === nationId) ?? playable[0];
  const chapterLimit = ERA_CHAPTER_END[Number(def.era)] ?? 9999;

  const generals = useMemo(
    () => nation.generals.filter((g) => GENERAL_DEFS[g] && GENERAL_DEFS[g].debutChapter <= chapterLimit),
    [nation, chapterLimit]
  );
  const recruited = generals.filter((g) => isRecruited(hqProgression, g));
  const startUnits = useMemo(() => {
    const counts = new Map<string, number>();
    for (const list of Object.values(nation.garrison)) for (const e of list) {
      const id = e.split("@")[0];
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return [...counts.entries()];
  }, [nation]);
  const enemies = def.wars
    .filter(([a, b]) => a === nation.id || b === nation.id)
    .map(([a, b]) => (a === nation.id ? b : a))
    .concat(def.nations.filter((n) => n.alwaysHostile && n.id !== nation.id).map((n) => n.id));
  const enemyNames = [...new Set(enemies)].map((f) => def.nations.find((n) => n.id === f)?.name ?? f);
  const cleared = clears[`${def.id}:${nation.id}`];

  return (
    <div className="campaign-hall conquest-setup">
      <header className="hall-header">
        <div className="hall-brand">
          <Globe size={22} className="icon-gold" />
          <div>
            <h1>纪年征服</h1>
            <p>选一个年份和势力，在整片行省上自由征战：和你打过仗的势力，灭掉或者拉成盟友就赢，首都丢了就输。</p>
          </div>
        </div>
        <div className="cq-header-actions">
          {latestSave && (
            <button type="button" className="hud-btn hud-btn-primary" onClick={() => onContinue(latestSave)}>
              <RotateCcw size={14} />
              <span>继续：{latestSave.scenarioTitle} · 第 {latestSave.turn} 回合（{latestSave.savedAt}）</span>
            </button>
          )}
          <button type="button" className="hud-btn" onClick={onOpenSaves}>
            <FolderOpen size={14} />
            <span>征服存档</span>
          </button>
          <button type="button" className="hud-btn" onClick={onBack}>
            <ArrowLeft size={14} />
            <span>返回主菜单</span>
          </button>
        </div>
      </header>

      <div className="cq-body">
        <section className="cq-col cq-eras">
          <div className="cq-col-title">年份</div>
          {CONQUEST_SCENARIOS.map((d) => (
            <button
              key={d.id}
              type="button"
              className={`cq-era-btn wc4-bevel ${d.id === def.id ? "active" : ""}`}
              onClick={() => {
                setDefId(d.id);
                setNationId(d.nations.find((n) => n.playable)?.id ?? "alliance");
              }}
            >
              <div className="cq-era-title">{d.title}</div>
              <div className="cq-era-sub">{d.subtitle}</div>
              <div className="cq-era-sub">{d.chapterRef}</div>
            </button>
          ))}
          {UPCOMING_ERAS.filter((u) => !CONQUEST_SCENARIOS.some((d) => d.era === u.era)).map((u) => (
            <div key={u.era} className="cq-era-btn locked">
              <div className="cq-era-title">{u.title}</div>
              <div className="cq-era-sub">制作中</div>
            </div>
          ))}
        </section>

        <section className="cq-col cq-nations">
          <div className="cq-col-title">选择势力</div>
          <div className="cq-nation-list">
            {playable.map((n) => {
              const st = nationStats(def, n);
              const color = FACTION_COLORS[n.id]?.primary ?? "#888";
              return (
                <button
                  key={n.id}
                  type="button"
                  className={`cq-nation-card wc4-bevel ${n.id === nation.id ? "active" : ""}`}
                  style={{ borderLeftColor: color }}
                  onClick={() => setNationId(n.id)}
                >
                  <div className="cq-nation-top">
                    <span className="cq-swatch" style={{ background: color }} />
                    <span className="cq-nation-name">{n.name}</span>
                    <span className="cq-stars" title={n.stars === 1 ? "开局好打" : n.stars === 2 ? "开局一般" : "开局难打"}>
                      {Array.from({ length: 3 }, (_, i) => (
                        <Star key={i} size={12} className={i < n.stars ? "on" : "off"} />
                      ))}
                    </span>
                  </div>
                  <div className="cq-nation-meta">
                    {st.cities} 座城 · {st.units} 支部队 · 首都 {n.capital}
                    {clears[`${def.id}:${n.id}`] && <span className="cq-cleared"><Crown size={11} /> 已通关（{DIFFICULTIES[clears[`${def.id}:${n.id}`]].name}）</span>}
                  </div>
                </button>
              );
            })}
          </div>
          <div className="cq-col-title cq-others-title">其他势力（电脑）</div>
          <div className="cq-others">
            {def.nations.filter((n) => !n.playable).map((n) => (
              <div key={n.id} className="cq-other" title={n.blurb}>
                <span className="cq-swatch" style={{ background: FACTION_COLORS[n.id]?.primary ?? "#888" }} />
                <span>{n.name}</span>
                <span className="cq-other-tag">{n.alwaysHostile ? "与所有势力敌对" : `${nationStats(def, n).cities} 座城`}</span>
              </div>
            ))}
            {def.cities.some((c) => c.owner === "neutral") && (
              <div className="cq-other">
                <span className="cq-swatch" style={{ background: FACTION_COLORS.neutral?.primary ?? "#777" }} />
                <span>无主据点</span>
                <span className="cq-other-tag">{def.cities.filter((c) => c.owner === "neutral").length} 座，谁先占归谁</span>
              </div>
            )}
          </div>
        </section>

        <section className="cq-col cq-detail wc4-bevel">
          <div className="brief-kicker">{def.title} · {def.chapterRef}</div>
          <h2 className="cq-detail-name" style={{ color: FACTION_COLORS[nation.id]?.border ?? "#fff" }}>{nation.name}</h2>
          <p className="brief-text">{nation.blurb}</p>
          <div className="cq-facts">
            <div><span className="cq-fact-label">开局交战</span>{enemyNames.length ? enemyNames.join("、") : "无（开局谁都不打你，但邻居会看形势宣战）"}</div>
            <div><span className="cq-fact-label">开局军费</span>{nation.startFunds.coins} 银币 · {nation.startFunds.alloy} 合金</div>
            <div>
              <span className="cq-fact-label">开局部队</span>
              {startUnits.map(([id, n]) => `${UNIT_DEFS[id]?.name ?? id}${n > 1 ? ` ×${n}` : ""}`).join("、")}
            </div>
          </div>
          <div className="cq-gen-title">
            本年份能用的将领 {recruited.length}/{generals.length}
            <span className="cq-gen-hint">（要在司令部入伍才能带兵；升级军备后，后面年份的将领也能用）</span>
          </div>
          <div className="cq-gen-row">
            {generals.length === 0 && <span className="bm-dim">这个势力在这一年还没有将领。</span>}
            {generals.map((g) => (
              <div key={g} className={`cq-gen ${isRecruited(hqProgression, g) ? "" : "locked"}`} title={`${GENERAL_DEFS[g].name} · ${GENERAL_DEFS[g].title}${isRecruited(hqProgression, g) ? "" : "（未入伍）"}`}>
                <PortraitImage portraitId={GENERAL_DEFS[g].portraitId ?? g} name={GENERAL_DEFS[g].name} className="cq-gen-portrait" />
                <span>{GENERAL_DEFS[g].name}</span>
              </div>
            ))}
          </div>

          <div className="cq-gen-title">难度</div>
          <div className="cq-diff-row">
            {DIFFICULTY_ORDER.map((d) => (
              <button key={d} type="button" className={`hud-btn ${d === difficulty ? "active" : ""}`} onClick={() => setDifficulty(d)}>
                {DIFFICULTIES[d].name}
              </button>
            ))}
          </div>
          <p className="cq-diff-blurb">{CONQUEST_DIFFICULTY_BLURB[difficulty]} 打赢后军功 ×{DIFFICULTIES[difficulty].meritMult}。</p>
          {cleared && <p className="cq-diff-blurb">你已经用{nation.name}在{DIFFICULTIES[cleared].name}难度打通过这一年。</p>}

          <button type="button" className="hud-btn hud-btn-primary cq-start" onClick={() => onStart(def, nation.id, difficulty)}>
            <Play size={16} />
            <span>以{nation.name}出征</span>
          </button>
        </section>
      </div>
    </div>
  );
}
