import { useState, type ReactNode } from "react";
import { Building2, ChevronsUp, Coins, Cpu, Crosshair, Hammer, Shield, Trash2, Users, Wrench } from "lucide-react";
import { siteVisual, TIER_NUMERAL, type CityTier } from "../data/settlements";
import {
  baseCityTier,
  buildBlockReason,
  CITY_UPGRADES,
  cityLevel,
  cityUpgradeBlockReason,
  cityUpgradeBonus,
  demolishBlockReason,
  STRUCTURE_DEFS,
  structureCost,
  TECH_ATTACK_PER_LEVEL,
  TECH_BUILD_DISCOUNT_PER_LEVEL,
  TECH_COSTS,
  TECH_DAMAGE_CUT_PER_LEVEL,
  TECH_LINES,
  TECH_MAX_LEVEL,
  techLevelsOf,
  techResearchBlockReason,
  tileIncome,
} from "../engine/development";
import type { GameState } from "../engine/gameState";
import type { HexTile, StructureKind, TechLine } from "../engine/types";
import { UNIT_DEFS } from "../data/roster";
import { TERRAIN_STYLES } from "../styles/palette";
import { factionDisplayName } from "../engine/sides";
import { StructureThumb } from "./StructureThumb";
import { techIncome } from "../engine/conquest/rules";

const pct = (k: number) => Math.round(k * 100);

function Wallet({ state, showTech }: { state: GameState; showTech?: boolean }) {
  const { coins, alloy, tech } = state.resources;
  return (
    <div className="bm-wallet">
      <span><Coins size={14} /> 银币 <b>{coins}</b></span>
      <span><Wrench size={14} /> 合金 <b>{alloy}</b></span>
      {showTech && (
        <span><Cpu size={14} /> 科技点 <b>{tech}</b><i className="bm-wallet-note">+{state.scenario.conquest ? techIncome(state.tiles, state.scenario.playerFaction) : 18}/回合</i></span>
      )}
    </div>
  );
}

/** 主操作按钮：条件不够时变灰，并在下方写明缺什么 */
function ActionButton({ label, icon, reason, onClick, tone }: { label: string; icon: ReactNode; reason: string | null; onClick: () => void; tone?: "danger" }) {
  return (
    <div className="bm-action-row">
      <button type="button" className={`bm-action${tone ? ` tone-${tone}` : ""}`} disabled={!!reason} onClick={onClick}>
        {icon}
        {label}
      </button>
      {reason && <span className="bm-action-why">{reason}</span>}
    </div>
  );
}

/** 拆除要点两下：第一下变成「确认拆除？」，免得只想看看效果时手滑白拆 */
function DemolishButton({ reason, onDemolish }: { reason: string | null; onDemolish: () => void }) {
  const [armed, setArmed] = useState(false);
  return (
    <ActionButton
      label={armed ? "确认拆除？" : "拆除（不返还）"}
      icon={<Trash2 size={16} />}
      tone="danger"
      reason={reason}
      onClick={() => (armed ? onDemolish() : setArmed(true))}
    />
  );
}

// ---------------- 城市升级 ----------------

export function UpgradePanel({ state, tile, onUpgradeCity }: { state: GameState; tile: HexTile; onUpgradeCity: () => void }) {
  const level = cityLevel(tile);
  const base = baseCityTier(tile);
  const next = level < 4 ? ((level + 1) as 2 | 3 | 4) : null;
  const up = next ? CITY_UPGRADES[next] : null;
  const income = tileIncome(tile);
  const bonus = cityUpgradeBonus(tile);
  const civic = techLevelsOf(state).civic;
  const reason = cityUpgradeBlockReason(state, tile);
  const kindLabel = siteVisual(tile, state.scenario.era).kind === "town" ? "城镇" : "据点";

  const rows: Array<[string, string, string | null]> = [
    ["每回合银币", `+${income.coins}`, up ? `+${income.coins + up.incomeCoins}` : null],
    ["每回合合金", `+${income.alloy}`, up ? `+${income.alloy + up.incomeAlloy}` : null],
    ["驻军减伤", `${bonus.garrisonPct}%`, up ? `${bonus.garrisonPct + up.garrisonPct}%` : null],
  ];

  return (
    <div className="bm-dev">
      <div className="bm-dev-title">
        <span className="bm-tile-name">{tile.label || kindLabel}</span>
        <span className="bm-dim">繁荣 {TIER_NUMERAL[level]}{next ? ` → ${TIER_NUMERAL[next]}` : " · 已满级"}</span>
      </div>

      <ol className="bm-ladder" aria-label="繁荣等级">
        {([1, 2, 3, 4] as CityTier[]).map((t) => (
          <li
            key={t}
            className={[t <= level ? "is-done" : "", t === next ? "is-next" : "", t < base ? "is-below" : ""].join(" ").trim()}
          >
            <b>{TIER_NUMERAL[t]}</b>
            <span>{t === base ? "初始" : t === next ? "下一级" : t < base ? "—" : t <= level ? "已升级" : `需城建 ${CITY_UPGRADES[t as 2 | 3 | 4].civicLevel} 级`}</span>
          </li>
        ))}
      </ol>

      <table className="bm-compare">
        <thead>
          <tr>
            <th />
            <th>当前</th>
            <th>{next ? `升至 ${TIER_NUMERAL[next]}` : "—"}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([k, now, after]) => (
            <tr key={k}>
              <th>{k}</th>
              <td>{now}</td>
              <td className={after && after !== now ? "is-up" : ""}>{after ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {up && next && (
        <div className="bm-cost-line">
          <span>费用 <b>{up.coins}</b> 银币 + <b>{up.alloy}</b> 合金</span>
          <span className={civic >= up.civicLevel ? "" : "is-short"}>需城建 {up.civicLevel} 级（当前 {civic} 级）</span>
        </div>
      )}
      <Wallet state={state} />

      {next && (
        <ActionButton
          label={`升至繁荣 ${TIER_NUMERAL[next]}`}
          icon={<ChevronsUp size={16} />}
          reason={reason}
          onClick={onUpgradeCity}
        />
      )}
      <p className="bm-dim bm-notes">
        收益下回合生效 · 每城每回合限升 1 级 · 失守降 1 级（不低于初始繁荣 {TIER_NUMERAL[base]}）
      </p>
    </div>
  );
}

// ---------------- 科技 ----------------

const LINE_ICON: Record<TechLine, ReactNode> = {
  infantry: <Users size={18} />,
  armor: <Shield size={18} />,
  artillery: <Crosshair size={18} />,
  civic: <Building2 size={18} />,
};

function lineEffect(line: TechLine, lv: number): string {
  if (line === "civic") {
    if (lv <= 0) return "城市不可升级";
    return `城市可升至繁荣 ${TIER_NUMERAL[Math.min(4, lv + 1) as CityTier]} · 建造费 -${pct(lv * TECH_BUILD_DISCOUNT_PER_LEVEL)}%`;
  }
  if (lv <= 0) return "无加成";
  return `攻击 +${pct(lv * TECH_ATTACK_PER_LEVEL)}% · 减伤 ${pct(lv * TECH_DAMAGE_CUT_PER_LEVEL)}%`;
}

export function TechPanel({ state, onResearch }: { state: GameState; onResearch: (line: TechLine) => void }) {
  const levels = techLevelsOf(state);
  const eliteCosts = state.scenario.unlockedEliteIds
    .map((id) => UNIT_DEFS[id]?.eliteCostTech ?? 100)
    .sort((a, b) => a - b);

  return (
    <div className="bm-dev">
      <Wallet state={state} showTech />
      <div className="bm-note-amber">
        科技点与空降「特种精英」共用{eliteCosts.length > 0
          ? `（每次 ${eliteCosts[0] === eliteCosts[eliteCosts.length - 1] ? eliteCosts[0] : `${eliteCosts[0]}~${eliteCosts[eliteCosts.length - 1]}`} 点）`
          : ""}
        · 科技仅本关生效，不解锁兵种。
      </div>
      <div className="bm-tech-list">
        {TECH_LINES.map((line) => {
          const lv = levels[line.id] ?? 0;
          const maxed = lv >= TECH_MAX_LEVEL;
          const reason = techResearchBlockReason(state, line.id);
          return (
            <div key={line.id} className="bm-tech">
              <span className="bm-tech-icon">{LINE_ICON[line.id]}</span>
              <span className="bm-tech-info">
                <span className="bm-tech-name">
                  {line.name}
                  <span className="bm-pips" aria-label={`${lv} 级`}>
                    {Array.from({ length: TECH_MAX_LEVEL }).map((_, i) => (
                      <i key={i} className={i < lv ? "on" : ""} />
                    ))}
                  </span>
                </span>
                <span className="bm-dim">适用：{line.covers}</span>
                <span className="bm-tech-now">当前：{lineEffect(line.id, lv)}</span>
                {!maxed && <span className="bm-tech-next">下一级：{lineEffect(line.id, lv + 1)}</span>}
              </span>
              <button
                type="button"
                className="bm-tech-btn"
                disabled={!!reason}
                title={reason ?? undefined}
                onClick={() => onResearch(line.id)}
              >
                {maxed ? "已满级" : (
                  <>
                    研究
                    <i>{TECH_COSTS[lv]} 点</i>
                  </>
                )}
                {reason && !maxed && <em>{reason}</em>}
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------- 地块建造 ----------------

const BUILD_ORDER: StructureKind[] = ["trench", "bunker", "depot"];

export function BuildPanel({
  state,
  tile,
  onBuild,
  onDemolish,
}: {
  state: GameState;
  tile: HexTile;
  onBuild: (kind: StructureKind) => void;
  onDemolish: () => void;
}) {
  const terrain = TERRAIN_STYLES[tile.terrain];
  const player = state.scenario.playerFaction;
  const s = tile.structure;
  const civic = techLevelsOf(state).civic;

  return (
    <div className="bm-dev">
      <dl className="bm-kv">
        <div><dt>地形</dt><dd>{tile.label ? `${tile.label} · ` : ""}{terrain.label}</dd></div>
        <div><dt>地形掩体</dt><dd>{terrain.defenseBonus >= 0 ? "+" : ""}{terrain.defenseBonus}%</dd></div>
        <div>
          <dt>当前工事</dt>
          <dd>{s ? `${STRUCTURE_DEFS[s.kind].name}（${factionDisplayName(state.scenario, s.faction)}）` : "无"}</dd>
        </div>
        <div><dt>城建科技</dt><dd>{civic} 级{civic > 0 ? ` · 省 ${pct(civic * TECH_BUILD_DISCOUNT_PER_LEVEL)}%` : ""}</dd></div>
      </dl>

      {s ? (
        <section className="bm-section">
          <div className="bm-struct-row">
            <StructureThumb kind={s.kind} />
            <span className="bm-produce-info">
              <span className="bm-produce-name">{STRUCTURE_DEFS[s.kind].name}</span>
              <span className="bm-dim">{STRUCTURE_DEFS[s.kind].summary}</span>
            </span>
          </div>
          {s.faction === player ? (
            <DemolishButton reason={demolishBlockReason(state, tile)} onDemolish={onDemolish} />
          ) : (
            <p className="bm-dim">敌方工事：派地面部队进驻即可摧毁。</p>
          )}
        </section>
      ) : (
        <>
          <Wallet state={state} />
          <div className="bm-card-grid bm-build-grid">
            {BUILD_ORDER.map((kind) => {
              const def = STRUCTURE_DEFS[kind];
              const cost = structureCost(state, kind);
              const discounted = cost.coins !== def.coins || cost.alloy !== def.alloy;
              const reason = buildBlockReason(state, tile, kind);
              return (
                <button key={kind} type="button" className="bm-produce bm-build" disabled={!!reason} onClick={() => onBuild(kind)}>
                  <StructureThumb kind={kind} />
                  <span className="bm-produce-info">
                    <span className="bm-produce-name">{def.name}</span>
                    <span className="bm-produce-stats">{def.summary}</span>
                    <span className="bm-produce-cost">
                      {cost.coins} 银币{cost.alloy ? ` · ${cost.alloy} 合金` : ""}
                      {discounted && <s>{def.coins}{def.alloy ? `/${def.alloy}` : ""}</s>}
                    </span>
                    {reason && <span className="bm-produce-cost is-short">{reason}</span>}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}
      <p className="bm-dim bm-notes">
        <Hammer size={12} /> 每格限 1 座 · 须在我方领土，且本格或邻格有我方部队 · 敌方地面部队踏入即毁，主动拆除不返还
      </p>
    </div>
  );
}
