import { conquestUnitCost, isFocusSpecial, isNativeUnit, specialBlockReason } from "../engine/conquest/focus";
import { objectiveMarkLabel, objectiveUnitMarks } from "../engine/objectiveMarks";
import { effectiveMove, effectiveRange } from "../engine/passives";
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import { Award, Coins, Cpu, Crosshair, Eye, Footprints, RotateCw, Shield, Star, Swords, Users, Wrench, X } from "lucide-react";
import { getUnitAssetPath } from "../assets/assetLoader";
import { unitArtId, unitName } from "../engine/unitDisplay";
import { GENERAL_DEFS, UNIT_DEFS } from "../data/roster";
import { siteVisual, TIER_NUMERAL } from "../data/settlements";
import { cityUpgradeBonus, STRUCTURE_DEFS, tileIncome } from "../engine/development";
import type { FallenRespawnEntry, GameState } from "../engine/gameState";
import { generalsInPlay, sitePlacement, siteTouchesWater } from "../engine/gameState";
import { getGeneralRankHpBonus, RANK_LABELS } from "../engine/progression";
import type { GeneralDef, GeneralRank, HexTile, HqProgression, StructureKind, TechLine, UnitCategory, UnitInstance } from "../engine/types";
import { FACTION_COLORS, TERRAIN_STYLES } from "../styles/palette";
import { allyOrderText, factionDisplayName, playerCanRespawn } from "../engine/sides";
import { BuildPanel, TechPanel, UpgradePanel } from "./DevelopmentPanels";
import { PortraitImage } from "./PortraitImage";
import type { BattleModalKind } from "./SelectionActionBar";
import { BRANCH_LABELS, isAntiAir, skillAppliesTo, unitBranch } from "../engine/branches";
import { getGeneralSkillLevel } from "../engine/progression";
import { SkillList, UnitBranchBadge } from "./GeneralTraits";

interface BattleActionModalProps {
  kind: BattleModalKind;
  state: GameState;
  unit: UnitInstance | null;
  tile: HexTile;
  hqProgression: HqProgression;
  unitReady: boolean;
  availableGeneralIds: string[];
  generalBlockReason: string | null;
  onAssignGeneral: (unitUid: string, generalId: string) => void;
  onRecruit: (defId: string) => void;
  onDeployElite: (defId: string) => void;
  onRespawn: (fallenUid: string) => void;
  onUpgradeCity: () => void;
  onResearch: (line: TechLine) => void;
  onBuild: (kind: StructureKind) => void;
  onDemolish: () => void;
  onClose: () => void;
}

/** 五大兵种名；防空单位加注“防空” */
const branchText = (def: { id: string; category: UnitCategory }) =>
  `${BRANCH_LABELS[unitBranch(def)]}${isAntiAir(def) ? "（防空）" : ""}`;

/** 将领带这支部队时吃的星级：防空取装甲、火炮较高者，与战斗计算一致 */
const starFor = (g: GeneralDef, def: { id: string; category: UnitCategory }) =>
  def.category === "aa_special" ? Math.max(g.stars.armor, g.stars.artillery) : g.stars[unitBranch(def)];
const starKeyFor = (def: { id: string; category: UnitCategory }): keyof GeneralDef["stars"] => unitBranch(def);

const STAR_LABEL: Array<[keyof GeneralDef["stars"], string]> = [
  ["infantry", "步兵"],
  ["armor", "装甲"],
  ["artillery", "炮兵"],
  ["air", "空军"],
  ["naval", "海军"],
  ["march", "行军"],
];

/** 点下方操作按钮后在屏幕正中弹出的窗口 */
export function BattleActionModal(props: BattleActionModalProps) {
  const { kind, unit, tile, onClose } = props;
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
  }, [kind]);
  // 关掉弹窗后把键盘焦点还给打开它的按钮
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    return () => {
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  /** Tab 只在弹窗里的按钮之间循环，不跳到背后的「结束回合」等按钮 */
  const trapTab = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || !dialogRef.current) return;
    const items = Array.from(
      dialogRef.current.querySelectorAll<HTMLElement>("button:not(:disabled), [href], [tabindex]:not([tabindex='-1'])")
    );
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    } else if (!dialogRef.current.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    }
  };

  let title = "";
  let kicker = "";
  let body: ReactNode = null;
  if (kind === "unit-info" && unit) {
    kicker = "UNIT DOSSIER";
    title = "部队信息";
    body = <UnitInfoPanel {...props} unit={unit} />;
  } else if (kind === "general" && unit) {
    kicker = "COMMAND";
    title = unit.generalId ? "换将军" : "委派将军";
    body = <GeneralPanel {...props} unit={unit} />;
  } else if (kind === "recruit") {
    kicker = "PRODUCTION";
    title = tile.terrain === "shelter" ? "造兵 · 复活" : "造兵";
    body = <RecruitPanel {...props} />;
  } else if (kind === "upgrade" && tile.terrain === "city") {
    kicker = "CITY DEVELOPMENT";
    title = "城市升级";
    body = <UpgradePanel state={props.state} tile={tile} onUpgradeCity={props.onUpgradeCity} />;
  } else if (kind === "tech") {
    kicker = "RESEARCH";
    title = "科技";
    body = <TechPanel state={props.state} onResearch={props.onResearch} />;
  } else if (kind === "build") {
    kicker = "FIELD WORKS";
    title = tile.structure ? "工事" : "建造工事";
    body = <BuildPanel state={props.state} tile={tile} onBuild={props.onBuild} onDemolish={props.onDemolish} />;
  } else if (kind === "tile-info") {
    kicker = "SECTOR";
    title = tile.terrain === "city" ? "城市信息" : tile.terrain === "shelter" ? "避难所信息" : "地块信息";
    body = <TileInfoPanel {...props} />;
  }
  if (!body) return null;

  return (
    <div className="battle-modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div
        ref={dialogRef}
        className="battle-modal steel-plate"
        role="dialog"
        aria-modal="true"
        aria-labelledby="battle-modal-title"
        onKeyDown={trapTab}
      >
        <header className="battle-modal-head">
          <div>
            <div className="battle-modal-kicker">{kicker}</div>
            <h2 id="battle-modal-title">{title}</h2>
          </div>
          <button ref={closeRef} type="button" className="battle-modal-close" onClick={onClose} aria-label="关闭" title="关闭（Esc）">
            <X size={18} />
          </button>
        </header>
        <div className="battle-modal-body">{body}</div>
      </div>
    </div>
  );
}

function hpColor(ratio: number): string {
  return ratio > 0.6 ? "#9ccf6a" : ratio > 0.3 ? "#f2b830" : "#e0573f";
}

function Stars({ n, max = 5 }: { n: number; max?: number }) {
  return (
    <span className="bm-stars" aria-label={`${n} 星`}>
      {Array.from({ length: max }).map((_, i) => (
        <Star key={i} size={11} fill={i < n ? "#F2B830" : "none"} stroke={i < n ? "#F2B830" : "#4a545b"} />
      ))}
    </span>
  );
}

function UnitInfoPanel({ state, unit, unitReady }: BattleActionModalProps & { unit: UnitInstance }) {
  const def = UNIT_DEFS[unit.defId];
  if (!def) return null;
  const gen = unit.generalId ? GENERAL_DEFS[unit.generalId] : null;
  const faction = FACTION_COLORS[unit.faction];
  const player = state.scenario.playerFaction;
  const ratio = unit.maxHp > 0 ? unit.hp / unit.maxHp : 0;
  const status = unit.dormant
    ? unit.dormantNote ?? "按兵不动 · 等待倒戈时机"
    : unit.faction === "allies"
    ? `友军 AI 指挥 · ${allyOrderText(unit)}${unit.acted ? " · 本回合已行动" : ""}`
    : unit.acted
    ? "本回合已行动"
    : unit.hasMoved
    ? unit.faction !== player || unitReady
      ? "已机动 · 可攻击"
      : "已机动 · 射程内无目标"
    : "待命中 · 可移动/攻击";
  const morale = unit.morale === "high" ? "士气高昂" : unit.morale === "low" ? "士气动摇" : "士气正常";
  const thumb = getUnitAssetPath(unitArtId(unit)) ?? getUnitAssetPath(unit.defId);
  const mark = objectiveUnitMarks(state).get(unit.uid);

  return (
    <div className="bm-unit">
      <div className="bm-unit-top">
        <div className="bm-avatar">
          {gen ? (
            <PortraitImage portraitId={gen.portraitId ?? gen.id} name={gen.name} className="portrait-img" />
          ) : thumb ? (
            <img src={thumb} alt={unitName(unit)} className="unit-thumb-img" />
          ) : (
            <div className="avatar-monogram">{unitName(unit).slice(0, 1)}</div>
          )}
          <span className="bm-tier">{def.isElite ? "特" : `T${def.tier}`}</span>
        </div>
        <div className="bm-unit-id">
          <div className="bm-unit-name">
            {unitName(unit)}
            <span className="bm-chip" style={{ background: faction?.badgeBg, borderColor: faction?.border }}>
              {factionDisplayName(state.scenario, unit.faction)}
            </span>
          </div>
          <div className="bm-dim">
            <UnitBranchBadge def={def} /> {def.loreTag}
          </div>
          <div className="bm-dim">
            {morale} · {status}
          </div>
          <div className="bm-hp">
            <span className="bm-hp-label">HP</span>
            <span className="bm-hp-track">
              <span className="bm-hp-fill" style={{ width: `${Math.round(ratio * 100)}%`, background: hpColor(ratio) }} />
            </span>
            <b>
              {unit.hp}/{unit.maxHp}
            </b>
          </div>
        </div>
      </div>

      <div className="bm-stat-grid">
        <Stat icon={<Swords size={14} />} label="火力" value={def.attack} />
        <Stat icon={<Shield size={14} />} label="护甲" value={def.defense} />
        <Stat icon={<Footprints size={14} />} label="机动" value={effectiveMove(unit)} />
        <Stat icon={<Crosshair size={14} />} label="射程" value={`${def.rangeMin}-${effectiveRange(unit)}`} />
        <Stat icon={<Eye size={14} />} label="视野" value={def.vision} />
        <Stat icon={<Coins size={14} />} label="造价" value={`${def.costCoins}${def.costAlloy ? `/${def.costAlloy}合` : ""}`} />
      </div>

      <div className="bm-tags">
        {mark?.texts.map((t) => (
          <span key={t} className={`bm-tag bm-tag-objective bm-tag-${mark.kind}`}>
            {objectiveMarkLabel(mark.kind)}目标 · {t}
          </span>
        ))}
        {unit.dormant && <span className="bm-tag">{unit.dormantNote ? "双方互不攻击" : "内应 · 按兵不动，双方互不攻击"}</span>}
        {unit.anchor && <span className="bm-tag">{unit.anchor.radius > 0 ? `坚守驻地，离开不超过 ${unit.anchor.radius} 格` : "死守驻地，不离开"}</span>}
        {unit.veterancy ? <span className="bm-tag">老兵 ×{unit.veterancy}</span> : null}
        {def.isElite && <span className="bm-tag bm-tag-gold"><Award size={12} /> 司令部特种 Lv.{unit.eliteLevel ?? 1}</span>}
        {/* 只有玩家部队阵亡进复活池；友军、敌军不显示 */}
        {def.respawnable && unit.faction === player && <span className="bm-tag bm-tag-green">第四天灾可再生</span>}
      </div>

      {gen ? (
        <section className="bm-section">
          <div className="bm-section-title">
            指挥将领 · [{RANK_LABELS[unit.generalRank ?? 1]}] {gen.name}
            <span className="bm-dim"> {gen.title}</span>
          </div>
          <div className="bm-star-row">
            {STAR_LABEL.map(([k, label]) => (
              <span key={k} className={k === starKeyFor(def) ? "is-match" : ""}>
                {label} <Stars n={gen.stars[k]} />
              </span>
            ))}
          </div>
          <SkillList gen={gen} level={unit.skillLevel ?? 1} unitDef={def} />
        </section>
      ) : (
        <section className="bm-section bm-dim">这支部队没有将领指挥。</section>
      )}
    </div>
  );
}

function Stat({ icon, label, value }: { icon: ReactNode; label: string; value: ReactNode }) {
  return (
    <div className="bm-stat">
      {icon}
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function GeneralPanel({
  unit,
  state,
  hqProgression,
  availableGeneralIds,
  generalBlockReason,
  onAssignGeneral,
}: BattleActionModalProps & { unit: UnitInstance }) {
  const def = UNIT_DEFS[unit.defId];
  const current = unit.generalId ? GENERAL_DEFS[unit.generalId] : null;
  const oldBonus = current ? getGeneralRankHpBonus(unit.generalRank) : 0;
  // 擅长这支部队兵种（≥4 星）的将领排前面并标绿
  const candidates = availableGeneralIds
    .map((id) => GENERAL_DEFS[id])
    .filter((g): g is GeneralDef => !!g)
    .sort((a, b) => (def ? starFor(b, def) - starFor(a, def) : 0));
  const cap = state.deployment?.cap;

  return (
    <div className="bm-general">
      <div className="bm-general-current">
        <span className="bm-dim">{unitName(unit)} 当前指挥：</span>
        {current ? (
          <b>
            [{RANK_LABELS[unit.generalRank ?? 1]}] {current.name}
          </b>
        ) : (
          <b>无</b>
        )}
        <span className="bm-dim"> · 按本兵种（{def ? branchText(def) : "—"}）专精排序</span>
        {cap != null && (
          <span className="bm-general-cap" title="本局同时带兵的将领上限，剧情主将不占名额；满了以后只能换将">
            本局将领 {generalsInPlay(state).length}/{cap}
          </span>
        )}
      </div>
      {generalBlockReason && <div className="bm-warn">{generalBlockReason}</div>}
      {candidates.length === 0 && <div className="bm-dim">没有空闲的将领。</div>}
      <div className="bm-general-list">
        {candidates.map((g) => {
          const rank = (hqProgression.generalRanks[g.id] ?? 1) as GeneralRank;
          const hpDelta = getGeneralRankHpBonus(rank) - oldBonus;
          const stars = def ? starFor(g, def) : 0;
          const offSkills = def ? g.skills.filter((sk) => !skillAppliesTo(sk, def)) : [];
          return (
            <button
              key={g.id}
              type="button"
              className={`bm-general-card${stars >= 4 ? " is-apt" : ""}`}
              disabled={!!generalBlockReason}
              onClick={() => onAssignGeneral(unit.uid, g.id)}
            >
              <PortraitImage portraitId={g.portraitId ?? g.id} name={g.name} className="bm-general-portrait" />
              <span className="bm-general-info">
                <span className="bm-general-name">
                  [{RANK_LABELS[rank]}] {g.name}
                  <span className="bm-dim"> 技能 Lv.{getGeneralSkillLevel(hqProgression, g.id)}</span>
                </span>
                <span className="bm-dim">{g.title}</span>
                <span className="bm-general-match">
                  本兵种 <Stars n={stars} />
                  {stars >= 4 && <span className="bm-apt">擅长</span>}
                </span>
                {offSkills.length > 0 && (
                  <span className="bm-general-off">
                    {offSkills.map((sk) => sk.name).join("、")}：带{def ? BRANCH_LABELS[unitBranch(def)] : "此部队"}不生效
                  </span>
                )}
                {g.skills[0] && (
                  <span className="bm-general-skill" title={g.skills[0].summary}>
                    {g.skills[0].name}：{g.skills[0].summary}
                  </span>
                )}
              </span>
              <span className="bm-general-cta">
                {current ? "换上" : "委派"}
                {hpDelta !== 0 && <i className={hpDelta > 0 ? "up" : "down"}>生命上限 {hpDelta > 0 ? `+${hpDelta}` : hpDelta}</i>}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function RecruitPanel({ state, hqProgression, onRecruit, onDeployElite, onRespawn, tile }: BattleActionModalProps) {
  const { coins, alloy, tech, respawnPoints } = state.resources;
  const scenario = state.scenario;
  const shelter = tile.terrain === "shelter";
  const canRespawn = playerCanRespawn(scenario);
  // 陆军、空军落在据点格（须空着）；舰船只能从靠水的据点下水
  const launchReason = (defId: string) =>
    sitePlacement(state, defId, tile)
      ? null
      : UNIT_DEFS[defId]?.category !== "naval"
      ? "城内有部队驻扎，先把部队移出去"
      : siteTouchesWater(state, tile)
      ? "码头外水面被占满"
      : "这里不靠水，造不了船";

  return (
    <div className="bm-recruit">
      <div className="bm-wallet">
        <span><Coins size={14} /> 银币 <b>{coins}</b></span>
        <span><Wrench size={14} /> 合金 <b>{alloy}</b></span>
        <span><Cpu size={14} /> 科技点 <b>{tech}</b></span>
        {canRespawn && <span><Users size={14} /> 复活点 <b>{respawnPoints}</b></span>}
      </div>

      {canRespawn && shelter && state.fallenRespawnPool.length > 0 && (
        <section className="bm-section">
          <div className="bm-section-title"><RotateCw size={13} /> 404 避难所培养槽重连（第四天灾复活）</div>
          <div className="bm-card-grid">
            {state.fallenRespawnPool.map((entry: FallenRespawnEntry) => {
              const def = UNIT_DEFS[entry.defId];
              const gen = entry.generalId ? GENERAL_DEFS[entry.generalId] : null;
              const reason =
                launchReason(entry.defId) ??
                (respawnPoints < entry.respawnCostPoints ? "复活点不足" : coins < entry.respawnCostCoins ? "银币不足" : null);
              return (
                <ProduceCard
                  key={entry.uid}
                  defId={entry.defId}
                  name={gen ? `${gen.name} · ${def?.name}` : def?.name ?? entry.defId}
                  cost={`${entry.respawnCostPoints} 复活点 · ${entry.respawnCostCoins} 银币`}
                  reason={reason}
                  tone="green"
                  onClick={() => onRespawn(entry.uid)}
                />
              );
            })}
          </div>
        </section>
      )}

      {scenario.unlockedEliteIds.length > 0 && (
        <section className="bm-section">
          <div className="bm-section-title"><Award size={13} /> 特种精英部队部署</div>
          <div className="bm-card-grid">
            {scenario.unlockedEliteIds.map((id) => {
              const def = UNIT_DEFS[id];
              if (!def) return null;
              const cd = state.eliteCooldowns[id] ?? 0;
              const techCost = def.eliteCostTech ?? 100;
              const reason =
                launchReason(id) ??
                (cd > 0
                  ? `冷却中，还需 ${cd} 回合`
                  : coins < def.costCoins
                  ? "银币不足"
                  : alloy < def.costAlloy
                  ? "合金不足"
                  : tech < techCost
                  ? "科技点不足"
                  : null);
              return (
                <ProduceCard
                  key={id}
                  defId={id}
                  name={`${def.name} Lv.${hqProgression.eliteLevels[id] ?? 1}`}
                  cost={`${def.costCoins} 银币 · ${def.costAlloy} 合金 · ${techCost} 科技点`}
                  reason={reason}
                  tone="gold"
                  onClick={() => onDeployElite(id)}
                />
              );
            })}
          </div>
        </section>
      )}

      {(() => {
        // 纪年征服：分成特殊兵种、本国兵种、外国兵种（外国兵加价）
        const cq = !!scenario.conquest;
        const costOf = (id: string) => cq ? conquestUnitCost(scenario, scenario.playerFaction, id) : { coins: UNIT_DEFS[id].costCoins, alloy: UNIT_DEFS[id].costAlloy };
        const ids = scenario.unlockedUnitIds.filter((id) => UNIT_DEFS[id]);
        const groups: [string, string[]][] = cq
          ? [
              ["国策特殊兵种", ids.filter((id) => isFocusSpecial(scenario, scenario.playerFaction, id))],
              ["本国兵种", ids.filter((id) => !isFocusSpecial(scenario, scenario.playerFaction, id) && isNativeUnit(scenario, scenario.playerFaction, id))],
              ["外国兵种（跨国采购，加价）", ids.filter((id) => !isNativeUnit(scenario, scenario.playerFaction, id))],
            ]
          : [["常规募兵", ids]];
        return groups.filter(([, list], i) => list.length > 0 || i === 0 && !cq).map(([title, list]) => (
          <section className="bm-section" key={title}>
            <div className="bm-section-title"><Users size={13} /> {title}</div>
            {list.length === 0 && <div className="bm-dim">本关不能征兵。</div>}
            <div className="bm-card-grid">
              {list.map((id) => {
                const def = UNIT_DEFS[id];
                const cost = costOf(id);
                const reason = launchReason(id) ?? (cq ? specialBlockReason(state, scenario.playerFaction, id) : null) ??
                  (coins < cost.coins ? "银币不足" : alloy < cost.alloy ? "合金不足" : null);
                return (
                  <ProduceCard
                    key={id}
                    defId={id}
                    name={def.name}
                    cost={`${cost.coins} 银币${cost.alloy ? ` · ${cost.alloy} 合金` : ""}`}
                    reason={reason}
                    tone={cq && isFocusSpecial(scenario, scenario.playerFaction, id) ? "gold" : undefined}
                    onClick={() => onRecruit(id)}
                  />
                );
              })}
            </div>
          </section>
        ));
      })()}
    </div>
  );
}

function ProduceCard({
  defId,
  name,
  cost,
  reason,
  tone,
  onClick,
}: {
  defId: string;
  name: string;
  cost: string;
  reason: string | null;
  tone?: "gold" | "green";
  onClick: () => void;
}) {
  const def = UNIT_DEFS[defId];
  const thumb = getUnitAssetPath(defId);
  return (
    <button
      type="button"
      className={`bm-produce${tone ? ` tone-${tone}` : ""}`}
      disabled={!!reason}
      onClick={onClick}
      title={def?.loreTag}
    >
      <span className="bm-produce-thumb">{thumb ? <img src={thumb} alt="" /> : <b>{name.slice(0, 1)}</b>}</span>
      <span className="bm-produce-info">
        <span className="bm-produce-name">{name}</span>
        {def && (
          <span className="bm-produce-stats">
            {branchText(def)} · 攻{def.attack} 防{def.defense} 移{def.move} 射{def.rangeMin}-{def.rangeMax}
          </span>
        )}
        <span className={`bm-produce-cost${reason ? " is-short" : ""}`}>{reason ?? cost}</span>
      </span>
    </button>
  );
}

function TileInfoPanel({ state, tile }: BattleActionModalProps) {
  const terrain = TERRAIN_STYLES[tile.terrain];
  const owner = FACTION_COLORS[tile.owner];
  const site = tile.terrain === "city" || tile.terrain === "shelter" ? siteVisual(tile, state.scenario.era) : null;
  const garrison = tile.terrain === "city" ? cityUpgradeBonus(tile).garrisonPct : 0;
  const income = tileIncome(tile);
  const rows: Array<[string, ReactNode]> = [
    ["归属", <span style={{ color: owner?.primary }}>{factionDisplayName(state.scenario, tile.owner)}</span>],
    ["地形", terrain.label],
    ["掩体减伤", `${terrain.defenseBonus >= 0 ? "+" : ""}${terrain.defenseBonus}%`],
    ["移动消耗", terrain.moveCost],
    ["坐标", `(${tile.q}, ${tile.r})`],
  ];
  if (site) rows.splice(1, 0, ["繁荣等级", TIER_NUMERAL[site.tier]]);
  if (garrison > 0) rows.push(["驻军减伤", `${garrison}%（升级所得）`]);
  if (tile.structure) {
    const sd = STRUCTURE_DEFS[tile.structure.kind];
    rows.push(["工事", `${sd.name}（${factionDisplayName(state.scenario, tile.structure.faction)}）`]);
  }
  if (income.coins || income.alloy) {
    rows.push(["每回合产出", `+${income.coins} 银币 / +${income.alloy} 合金`]);
  }
  if (tile.isKeyObjective) rows.push(["战略要地", "本关目标"]);

  return (
    <div className="bm-tile">
      <div className="bm-tile-name">{tile.label || terrain.label}</div>
      <dl className="bm-kv">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {tile.terrain === "shelter" && tile.owner === state.scenario.playerFaction && (
        <p className="bm-dim">己方避难所可以复活阵亡的部队。</p>
      )}
      {tile.structure && <p className="bm-dim">{STRUCTURE_DEFS[tile.structure.kind].summary}。</p>}
    </div>
  );
}
