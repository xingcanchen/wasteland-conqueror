import { CAMPAIGN_TECHS, TECH_BRANCH_LABELS, campaignTechLevel } from "../data/campaignTech";
import { techPurchaseBlockReason } from "../engine/progression";
import { CONQUEST_TECHS, CQ_BRANCH_LABELS, conquestTechLevel } from "../data/conquestTech";
import { useEffect, useMemo, useState } from "react";
import {
  Award,
  ArrowUpCircle,
  ChevronLeft,
  Compass,
  Crosshair,
  Flag,
  Globe,
  Lock,
  Medal,
  Play,
  Settings,
  Shield,
  Skull,
  Star,
  Swords,
  Target,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { getUnitAssetPath } from "../assets/assetLoader";
import { PortraitImage } from "./PortraitImage";
import {
  CAMPAIGN_BLUEPRINTS,
  CAMPAIGN_FACTION_LINES,
  THEATER_META,
  type CampaignStageBlueprint,
} from "../data/campaignCatalog";
import { GENERAL_DEFS, UNIT_DEFS } from "../data/roster";
import { objectiveTag } from "./objectiveTag";
import {
  DIFFICULTIES,
  DIFFICULTY_ORDER,
  isDifficultyUnlocked,
  maxTurnsFor,
  type DifficultyId,
  type DifficultyProgress,
} from "../engine/difficulty";
import {
  ELITE_UPGRADE_COSTS,
  GENERAL_PROMOTE_COSTS,
  effectiveUnlockedOrder,
  RANK_LABELS,
  SKILL_UPGRADE_COSTS,
  freeRecruitStage,
  getEliteHpMultiplier,
  getGeneralRankHpBonus,
  getGeneralSkillLevel,
  hqGeneralIds,
  isRecruited,
  recruitPrice,
  skillUpgradeBlockReason,
} from "../engine/progression";
import { AptitudeChips, SkillList } from "./GeneralTraits";
import { MapZoomLayer, ZoomableMapImage } from "./MapZoomLayer";
import { MAP_CREDIT } from "../data/about";
import { meritLabel } from "../engine/testerMode";
import type {
  CampaignLineId,
  EraId,
  FactionId,
  GeneralRank,
  HqProgression,
  ScenarioDef,
  TheaterId,
} from "../engine/types";

/** "战区 III" → "III"，地图圆点里只写编号 */
function theaterNumeral(code: string): string {
  return code.replace(/^战区\s*/, "");
}

/** 地图右下角、缩放按钮上方常驻的底图署名（不挡点击） */
function MapCredit() {
  return <div className="map-credit">{MAP_CREDIT}</div>;
}

interface CampaignHallProps {
  scenarios: ScenarioDef[];
  starsByScenario: Record<string, number>;
  difficultyProgress: DifficultyProgress;
  unlockedOrderByLine: Record<CampaignLineId, number>;
  hqProgression: HqProgression;
  /** 测试者模式：三档难度都直接可选，军功显示成 ∞ */
  testerMode?: boolean;
  initialTab?: "campaigns" | "hq";
  /** 打开时停在哪（阵营线、战区、关）；不给就从 404 联盟的全局图开始 */
  focus?: HallFocus;
  onFocusChange?: (focus: HallFocus) => void;
  /** 当前在哪一页（选关、司令部、战役科技）：上层按它换背景音乐 */
  onTabChange?: (tab: "campaigns" | "hq" | "tech") => void;
  onUpgradeElite: (eliteDefId: string) => void;
  onPromoteGeneral: (generalId: string) => void;
  onUpgradeSkill: (generalId: string) => void;
  onPurchaseTech: (id: string) => void;
  onRecruitGeneral: (generalId: string) => void;
  onSelectScenario: (scenario: ScenarioDef, difficulty: DifficultyId) => void;
  onBackToTitle: () => void;
  onOpenSettings: () => void;
}

/** 大厅停在哪：阵营线、战区、选中的关、全局图还是战区图。离开大厅再回来时照原样恢复 */
export interface HallFocus {
  lineId: CampaignLineId;
  theaterId?: TheaterId;
  stageId?: string;
  view: "global" | "theater";
}

/** 停在某一关的备战界面：它所在阵营线的战区图，右侧显示这一关 */
export function hallFocusOnStage(stageId: string): HallFocus {
  const bp = CAMPAIGN_BLUEPRINTS.find((b) => b.id === stageId);
  if (!bp) return { lineId: "alliance", view: "global" };
  return { lineId: bp.campaignLine, theaterId: bp.theaterId, stageId: bp.id, view: "theater" };
}

type HqFactionFilter = "all" | "alliance" | "legion" | "tech_navy" | "adversaries";

const HQ_FACTION_FILTERS: Array<{ id: HqFactionFilter; label: string; factions: FactionId[] | null }> = [
  { id: "all", label: "全部名将", factions: null },
  { id: "alliance", label: "404 · 新联盟", factions: ["alliance"] },
  { id: "legion", label: "威兰特军团 · 猎鹰", factions: ["legion", "falcon"] },
  { id: "tech_navy", label: "企业 · 南群岛", factions: ["enterprise"] },
  { id: "adversaries", label: "掠夺者 · 变种 · 火炬 · 天国", factions: ["raiders", "mutants", "torch", "celestials"] },
];

export function CampaignHall({
  scenarios,
  starsByScenario,
  difficultyProgress,
  unlockedOrderByLine,
  hqProgression,
  testerMode = false,
  initialTab = "campaigns",
  focus,
  onFocusChange,
  onUpgradeElite,
  onPromoteGeneral,
  onUpgradeSkill,
  onPurchaseTech,
  onRecruitGeneral,
  onSelectScenario,
  onBackToTitle,
  onOpenSettings,
  onTabChange,
}: CampaignHallProps) {
  const [tab, setTab] = useState<"campaigns" | "hq" | "tech">(initialTab);
  useEffect(() => {
    onTabChange?.(tab);
  }, [tab]);
  const [activeLineId, setActiveLineId] = useState<CampaignLineId>(focus?.lineId ?? "alliance");

  // 双层大地图状态：先全局视图选战区 -> 平滑缩放进入该战区显示具体关卡
  const [viewLevel, setViewLevel] = useState<"global" | "theater">(focus?.view ?? "global");
  const [focusedTheaterId, setFocusedTheaterId] = useState<TheaterId>(
    () =>
      focus?.theaterId ??
      CAMPAIGN_BLUEPRINTS.find((b) => b.campaignLine === (focus?.lineId ?? "alliance"))?.theaterId ??
      "qingquan_404"
  );
  const [zoomingToTheaterId, setZoomingToTheaterId] = useState<TheaterId | null>(null);

  const [eraFilter, setEraFilter] = useState<"all" | EraId>("all");
  const [selectedStageId, setSelectedStageId] = useState<string>(focus?.stageId ?? "");

  // 把停在哪报给上层，离开大厅（进战斗、回主界面）再回来时照原样恢复
  useEffect(() => {
    if (zoomingToTheaterId) return;
    onFocusChange?.({ lineId: activeLineId, theaterId: focusedTheaterId, stageId: selectedStageId || undefined, view: viewLevel });
  }, [activeLineId, focusedTheaterId, selectedStageId, viewLevel, zoomingToTheaterId]);
  const [hqFilter, setHqFilter] = useState<HqFactionFilter>("alliance");
  // 每关玩家点选的难度；没点过就默认已解锁的最高一档
  const [pickedDifficulty, setPickedDifficulty] = useState<Record<string, DifficultyId>>({});

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const scenarioById = useMemo(() => {
    const map = new Map<string, ScenarioDef>();
    for (const s of scenarios) map.set(s.id, s);
    return map;
  }, [scenarios]);

  const activeLine =
    CAMPAIGN_FACTION_LINES.find((l) => l.id === activeLineId) ?? CAMPAIGN_FACTION_LINES[0];

  const lineBlueprints = useMemo(
    () =>
      CAMPAIGN_BLUEPRINTS.filter((b) => b.campaignLine === activeLineId).sort(
        (a, b) => a.order - b.order
      ),
    [activeLineId]
  );

  // 当前阵营下实际拥有的战区列表（按战区出现顺序保持战略层级）
  const lineTheaters = useMemo(() => {
    const seen = new Set<TheaterId>();
    const list: (typeof THEATER_META)[TheaterId][] = [];
    for (const bp of lineBlueprints) {
      if (!seen.has(bp.theaterId)) {
        seen.add(bp.theaterId);
        list.push(THEATER_META[bp.theaterId]);
      }
    }
    return list;
  }, [lineBlueprints]);

  const activeTheater =
    lineTheaters.find((t) => t.id === focusedTheaterId) ?? lineTheaters[0] ?? THEATER_META.qingquan_404;

  const theaterBlueprints = useMemo(
    () => lineBlueprints.filter((b) => b.theaterId === activeTheater.id),
    [lineBlueprints, activeTheater.id]
  );

  const theaterEras = useMemo(() => {
    const eras = Array.from(new Set(theaterBlueprints.map((b) => b.era)));
    return eras.sort();
  }, [theaterBlueprints]);

  const selectedStage: CampaignStageBlueprint | null =
    theaterBlueprints.find((b) => b.id === selectedStageId) ?? theaterBlueprints[0] ?? null;

  const selectedPlayableScenario = selectedStage
    ? scenarioById.get(selectedStage.id) ?? null
    : null;

  // 测试者模式下三档难度都算已解锁
  const difficultyUnlocked = (stageId: string, d: DifficultyId) =>
    testerMode || isDifficultyUnlocked(difficultyProgress, stageId, d);
  const stageDifficulty: DifficultyId = (() => {
    if (!selectedStage) return "rookie";
    const picked = pickedDifficulty[selectedStage.id];
    if (picked && difficultyUnlocked(selectedStage.id, picked)) return picked;
    // 测试者模式没选过就从萌新开始，不默认跳到硬核
    if (testerMode) return "rookie";
    return [...DIFFICULTY_ORDER].reverse().find((d) => difficultyUnlocked(selectedStage.id, d)) ?? "rookie";
  })();

  const zoomingTheater = zoomingToTheaterId ? THEATER_META[zoomingToTheaterId] : null;

  const handleSelectFactionLine = (lineId: CampaignLineId) => {
    setActiveLineId(lineId);
    setViewLevel("global");
    setZoomingToTheaterId(null);
    setEraFilter("all");
    const firstBp = CAMPAIGN_BLUEPRINTS.find((b) => b.campaignLine === lineId);
    if (firstBp) {
      setFocusedTheaterId(firstBp.theaterId);
      setSelectedStageId(firstBp.id);
    }
  };

  const enterTheaterWithZoom = (theaterId: TheaterId, initialStageId?: string) => {
    setFocusedTheaterId(theaterId);
    setEraFilter("all");
    const firstStage = lineBlueprints.find((b) => b.theaterId === theaterId);
    setSelectedStageId(initialStageId ?? firstStage?.id ?? "");
    setZoomingToTheaterId(theaterId);
    window.setTimeout(() => {
      setZoomingToTheaterId(null);
      setViewLevel("theater");
    }, 320);
  };

  const handleBackToGlobal = () => {
    setViewLevel("global");
    setZoomingToTheaterId(null);
    setEraFilter("all");
  };

  const getLineStats = (lineId: CampaignLineId) => {
    const bps = CAMPAIGN_BLUEPRINTS.filter((b) => b.campaignLine === lineId);
    const readyCount = bps.filter((b) => scenarioById.has(b.id)).length;
    const earned = bps.reduce((acc, b) => acc + (starsByScenario[b.id] ?? 0), 0);
    return { readyCount, totalCount: bps.length, earned, maxStars: bps.length * 3 };
  };

  const getTheaterStats = (theaterId: TheaterId) => {
    const bps = lineBlueprints.filter((b) => b.theaterId === theaterId);
    const readyCount = bps.filter((b) => scenarioById.has(b.id)).length;
    const earned = bps.reduce((acc, b) => acc + (starsByScenario[b.id] ?? 0), 0);
    return { readyCount, totalCount: bps.length, earned, maxStars: bps.length * 3 };
  };

  const eliteDefs = Object.values(UNIT_DEFS).filter((u) => u.isElite);
  // 免费入伍那一关在当前排序里是第几关（发放表按关卡 id 记）
  const recruitOrder = (generalId: string) => {
    const stageId = freeRecruitStage(generalId);
    return stageId ? scenarios.find((s) => s.id === stageId)?.order : undefined;
  };
  // 免费入伍那一关的说法：主线写“第 N 关”，阵营线带上线名
  const recruitStageLabel = (generalId: string) => {
    const stage = scenarios.find((s) => s.id === freeRecruitStage(generalId));
    if (!stage) return undefined;
    const line = stage.campaignLine ?? "alliance";
    const name = line === "alliance" ? "" : `${CAMPAIGN_FACTION_LINES.find((l) => l.id === line)?.shortName ?? ""}线`;
    return `${name}第 ${stage.order} 关`;
  };
  // 别国统帅（塞恩、亚德）由友军 AI 带，不进司令部；同一阵营里已入伍的排前面，未入伍的按入伍先后
  // 学院暂时没有能打的关卡，它的将领不进司令部（hqGeneralIds）
  const hqIds = new Set(hqGeneralIds());
  const allGenerals = Object.values(GENERAL_DEFS)
    .filter((g) => hqIds.has(g.id))
    .sort((a, b) => {
      if (a.faction !== b.faction) return 0;
      const ra = isRecruited(hqProgression, a.id), rb = isRecruited(hqProgression, b.id);
      if (ra !== rb) return ra ? -1 : 1;
      return ra ? 0 : (recruitOrder(a.id) ?? 999) - (recruitOrder(b.id) ?? 999);
    });
  const activeHqFilterDef = HQ_FACTION_FILTERS.find((f) => f.id === hqFilter) ?? HQ_FACTION_FILTERS[0];
  const visibleHqGenerals = activeHqFilterDef.factions
    ? allGenerals.filter((g) => activeHqFilterDef.factions!.includes(g.faction))
    : allGenerals;

  // 中间缺关（例如第 17 关还没做）时顺延到下一个已实装的关
  const lineUnlockedOrder = effectiveUnlockedOrder(
    unlockedOrderByLine[activeLineId] ?? 1,
    scenarios.filter((s) => (s.campaignLine ?? "alliance") === activeLineId).map((s) => s.order),
  );

  return (
    <div className="campaign-hall">
      <header className="hall-header wc4-steel-bar">
        <div className="hall-brand">
          <button type="button" className="hud-btn" onClick={onBackToTitle}>
            <ChevronLeft size={14} />
            <span>主界面</span>
          </button>
          <Shield size={22} className="icon-gold" />
          <div>
            <h1>废土征服者：404号避难所</h1>
            <p>
              {tab === "tech" ? "科技 · 战役科技管部队强弱，纪年征服科技管征服模式的家底和名额" : tab === "hq"
                ? "司令部军功晋升 · 跨阵营特种部队与名将整编"
                : viewLevel === "global"
                ? `${activeLine.name} · 全球战区战略总览`
                : `${activeLine.shortName} · ${activeTheater.name}`}
            </p>
          </div>
        </div>

        <div className="hall-mode-tabs">
          <div className="res-pill" title="战役胜利与歼敌积累的局外军功，可在司令部永久晋升特种精英与将领军衔">
            <Medal size={15} className="icon-gold" />
            <span>局外军功：{meritLabel(hqProgression.merit, testerMode)}</span>
          </div>

          <button
            type="button"
            className={`mode-tab ${tab === "campaigns" ? "active" : ""}`}
            onClick={() => setTab("campaigns")}
          >
            <Compass size={13} /> 多阵营战区选关
          </button>

          <button
            type="button"
            className={`mode-tab ${tab === "hq" ? "active" : ""}`}
            onClick={() => setTab("hq")}
          >
            <Award size={13} /> 司令部 · 军功晋升
          </button>

          <button type="button" className={`mode-tab ${tab === "tech" ? "active" : ""}`} onClick={() => setTab("tech")}>
            <Shield size={16} /><span>科技</span>
          </button>
          <button type="button" className="hud-btn" onClick={onOpenSettings} title="系统设置">
            <Settings size={14} />
          </button>
        </div>
      </header>

      {tab === "tech" ? (
        <main className="hq-panel">
          <div className="hq-elite-grid">
            {Object.entries(TECH_BRANCH_LABELS).map(([branch, label]) => (
              <section className="hq-section" key={branch}>
                <h2>{label}</h2>
                {CAMPAIGN_TECHS.filter(t => t.branch === branch).map(t => {
                  const lv = campaignTechLevel(hqProgression.techLevels, t);
                  const reason = techPurchaseBlockReason(hqProgression, t.id);
                  return <article key={t.id} className="hq-card wc4-bevel">
                    <div className="hq-card-title">{t.name} · Lv.{lv}/{t.maxLevel}</div>
                    <p className="hq-card-desc">{t.summary}</p>
                    <p className="hq-hint">前置：{t.prerequisites.map(p => `${CAMPAIGN_TECHS.find(d => d.id === p.id)?.name} Lv.${p.level}`).join("、") || "无"}</p>
                    <button type="button" className="hud-btn hud-btn-primary" disabled={!!reason}
                      title={reason ?? t.summary} onClick={() => onPurchaseTech(t.id)}>
                      {lv >= t.maxLevel ? "已满级" : `研究（${t.costs[lv]} 军功）${reason ? ` · ${reason}` : ""}`}
                    </button>
                  </article>;
                })}
              </section>
            ))}
          </div>
          <h2 className="hq-subhead">纪年征服科技 · 只在纪年征服里生效</h2>
          <p className="hq-hint">不加部队攻防，管开局家底、国策速度、跨国采购、军备升级、将领和特殊兵种名额。每局开打时按当时的等级算。</p>
          <div className="hq-elite-grid">
            {Object.entries(CQ_BRANCH_LABELS).map(([branch, label]) => (
              <section className="hq-section" key={branch}>
                <h2>{label}</h2>
                {CONQUEST_TECHS.filter(t => t.branch === branch).map(t => {
                  const lv = conquestTechLevel(hqProgression.techLevels, t.id);
                  const reason = techPurchaseBlockReason(hqProgression, t.id);
                  return <article key={t.id} className="hq-card wc4-bevel">
                    <div className="hq-card-title">{t.name} · Lv.{lv}/{t.maxLevel}</div>
                    <p className="hq-card-desc">{t.summary}</p>
                    <p className="hq-hint">前置：{t.prerequisites.map(p => `${CONQUEST_TECHS.find(d => d.id === p.id)?.name} Lv.${p.level}`).join("、") || "无"}</p>
                    <button type="button" className="hud-btn hud-btn-primary" disabled={!!reason}
                      title={reason ?? t.summary} onClick={() => onPurchaseTech(t.id)}>
                      {lv >= t.maxLevel ? "已满级" : `研究（${t.costs[lv]} 军功）${reason ? ` · ${reason}` : ""}`}
                    </button>
                  </article>;
                })}
              </section>
            ))}
          </div>
        </main>
      ) : tab === "campaigns" ? (
        <>
          {/* === 《世界征服者4》风格多阵营战役切换栏 === */}
          <nav className="faction-campaign-bar wc4-steel-bar" aria-label="阵营战役路线选择">
            {CAMPAIGN_FACTION_LINES.map((line) => {
              const isActive = line.id === activeLineId;
              const stats = getLineStats(line.id);
              return (
                <button
                  key={line.id}
                  type="button"
                  className={`faction-tab-btn wc4-bevel ${isActive ? "active" : ""}`}
                  style={
                    isActive
                      ? {
                          borderColor: line.accentColor,
                          boxShadow: `inset 0 2px 0 ${line.accentColor}`,
                        }
                      : undefined
                  }
                  onClick={() => handleSelectFactionLine(line.id)}
                >
                  <div className="faction-tab-top">
                    <span className="faction-tab-code" style={{ color: line.accentColor }}>
                      {line.code}
                    </span>
                    <span className="faction-tab-era">{line.eraRange}</span>
                  </div>
                  <div className="faction-tab-name">
                    <Flag size={13} style={{ color: line.accentColor }} />
                    <span>{line.name}</span>
                  </div>
                  <div className="faction-tab-meta">
                    <span>
                      剧本 {stats.readyCount}/{stats.totalCount} 已编纂
                    </span>
                    <span className="faction-tab-stars">
                      ★ {stats.earned}/{stats.maxStars}
                    </span>
                  </div>
                </button>
              );
            })}
          </nav>

          <main className="campaign-map-stage">
            <div className="campaign-map-viewport">
              {viewLevel === "global" ? (
                /* === 第一层：当前选中阵营的中州大陆战区分布（源于 20K 原图暗黑重绘） === */
                <div
                  className={`campaign-map-frame world ${zoomingTheater ? "zooming-in" : ""}`}
                  style={{
                    aspectRatio: "2200 / 1815",
                    transformOrigin: zoomingTheater?.zoomOrigin ?? "50% 50%",
                  }}
                >
                  <MapZoomLayer key={`world-${activeLineId}`}>
                  <ZoomableMapImage
                    src="./assets/maps/map_continent_overview.jpg"
                    alt="中州大陆战略总览地图"
                    className="campaign-map-img"
                  />
                  <div className="campaign-map-grid-overlay" />

                  {/* 当前阵营战区推进航线 */}
                  {lineTheaters.length >= 2 && (
                    <svg className="campaign-route-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
                      <polyline
                        points={lineTheaters.map((t) => `${t.worldXPct},${t.worldYPct}`).join(" ")}
                        fill="none"
                        stroke={activeLine.accentColor}
                        style={{ strokeWidth: "calc(0.42px / var(--map-zoom, 1))" }}
                        strokeDasharray="1.1,0.85"
                        strokeOpacity="0.82"
                      />
                    </svg>
                  )}

                  {lineTheaters.map((th) => {
                    const isFocused = activeTheater.id === th.id;
                    const stats = getTheaterStats(th.id);
                    const hasPlayable = stats.readyCount > 0;

                    return (
                      <button
                        key={th.id}
                        type="button"
                        className={`theater-zone-pin anchor-${th.badgeAnchor} ${
                          isFocused ? "focused" : ""
                        } ${hasPlayable ? "unlocked" : "planned"}`}
                        style={{ left: `${th.worldXPct}%`, top: `${th.worldYPct}%` }}
                        title={`${th.code} · ${th.name}（${hasPlayable ? `已实装 ${stats.readyCount}/${stats.totalCount} 关` : `规划 ${stats.totalCount} 关`}）`}
                        onMouseEnter={() => setFocusedTheaterId(th.id)}
                        onClick={() => enterTheaterWithZoom(th.id)}
                      >
                        {isFocused && (
                          <span
                            className="theater-zone-ring"
                            style={{ borderColor: activeLine.accentColor }}
                          />
                        )}
                        <span
                          className="theater-disc wc4-bevel"
                          style={{
                            borderColor: activeLine.accentColor,
                            background: isFocused ? activeLine.accentColor : undefined,
                            color: isFocused ? "#0d1216" : undefined,
                          }}
                        >
                          {theaterNumeral(th.code)}
                        </span>
                      </button>
                    );
                  })}
                  </MapZoomLayer>

                  <div className="global-view-hint wc4-bevel">
                    <Globe size={14} style={{ color: activeLine.accentColor }} />
                    <span>
                      当前路线：<strong>{activeLine.name}</strong>（{activeLine.wc4Analog}）· 点击战区切换高清局部图
                    </span>
                  </div>
                  <MapCredit />
                </div>
              ) : (
                /* === 第二层：缩放进入选定战区后的 20K 原图裁切高清局部底图 === */
                <div
                  className="campaign-map-frame theater-zoomed"
                  style={{
                    aspectRatio: activeTheater.aspectRatio,
                  }}
                >
                  <MapZoomLayer key={`theater-${activeLineId}-${activeTheater.id}`}>
                  <ZoomableMapImage
                    src={activeTheater.mapImage}
                    alt={activeTheater.name}
                    className="campaign-map-img"
                  />
                  <div className="campaign-map-grid-overlay" />

                  {theaterBlueprints.length >= 2 && (
                    <svg className="campaign-route-svg" viewBox="0 0 100 100" preserveAspectRatio="none">
                      <polyline
                        points={theaterBlueprints.map((bp) => `${bp.xPct},${bp.yPct}`).join(" ")}
                        fill="none"
                        stroke={activeLine.accentColor}
                        style={{ strokeWidth: "calc(0.46px / var(--map-zoom, 1))" }}
                        strokeDasharray="1.1,0.9"
                        strokeOpacity="0.88"
                      />
                    </svg>
                  )}

                  {theaterBlueprints.map((bp) => {
                    const x = bp.xPct;
                    const y = bp.yPct;
                    const playable = scenarioById.get(bp.id);
                    const isUnlocked = !!playable && playable.order <= lineUnlockedOrder;
                    const isSelected = selectedStage?.id === bp.id;
                    const dimmed = eraFilter !== "all" && bp.era !== eraFilter;
                    const lockNote = !playable ? "（剧本待编纂）" : isUnlocked ? "" : "（未解锁）";

                    // 地图上只放数字圆点，关卡名、年代、星级都在右侧栏显示，标签不再互相遮挡
                    return (
                      <button
                        key={bp.id}
                        type="button"
                        className={`map-node-pin ${isSelected ? "selected" : ""} ${
                          isUnlocked ? "unlocked" : "future"
                        } ${dimmed ? "dimmed" : ""}`}
                        style={{ left: `${x}%`, top: `${y}%` }}
                        onClick={() => setSelectedStageId(bp.id)}
                        title={`${String(bp.order).padStart(2, "0")} · ${bp.title}${lockNote}`}
                      >
                        {isSelected && (
                          <span
                            className="map-node-pulse"
                            style={{ borderColor: activeLine.accentColor }}
                          />
                        )}
                        <div
                          className={`map-node-disc wc4-bevel ${isUnlocked ? "" : "locked"}`}
                          style={
                            isSelected
                              ? { borderColor: activeLine.accentColor }
                              : undefined
                          }
                        >
                          <span className={`map-node-num ${playable ? "" : "planned"}`}>
                            {String(bp.order).padStart(2, "0")}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                  </MapZoomLayer>

                  <div className="theater-back-bar">
                    <button
                      type="button"
                      className="hud-btn hud-btn-primary theater-zoom-out-btn"
                      onClick={handleBackToGlobal}
                    >
                      <ZoomOut size={14} />
                      <span>返回全局战区视图</span>
                    </button>
                    <div className="theater-crumb wc4-bevel">
                      <span style={{ color: activeLine.accentColor }}>{activeLine.shortName}</span> ·{" "}
                      <span>{activeTheater.code}</span> {activeTheater.name}
                    </div>
                  </div>

                  {theaterEras.length > 0 && (
                    <div className="map-era-bar wc4-bevel">
                      <span className="era-bar-title">战区纪年：</span>
                      <button
                        type="button"
                        className={`era-filter-btn ${eraFilter === "all" ? "active" : ""}`}
                        onClick={() => setEraFilter("all")}
                      >
                        全部 ({theaterBlueprints.length})
                      </button>
                      {theaterEras.map((era) => (
                        <button
                          key={era}
                          type="button"
                          className={`era-filter-btn ${eraFilter === era ? "active" : ""}`}
                          onClick={() => setEraFilter(era)}
                        >
                          {era}年
                        </button>
                      ))}
                    </div>
                  )}
                  <MapCredit />
                </div>
              )}
            </div>

            {/* === 右侧栏：全局视图展示战区与下辖原著战役表；局部视图展示选中关卡详情 === */}
            <aside className="campaign-map-drawer wc4-bevel">
              {viewLevel === "global" ? (
                <>
                  <div className="drawer-top-meta">
                    <span
                      className="era-tag"
                      style={{ color: activeLine.accentColor }}
                    >
                      {activeLine.code} · {activeTheater.eraRange}
                    </span>
                    <span className="future-lock-badge">{activeTheater.code}</span>
                  </div>
                  <h2 className="drawer-title">{activeTheater.name}</h2>
                  <div className="drawer-subtitle">{activeLine.wc4Analog}</div>
                  <p className="drawer-briefing">{activeTheater.summary}</p>
                  <p className="drawer-line-note">{activeLine.summary}</p>

                  <div className="drawer-section">
                    <div className="drawer-section-title">
                      <Target size={13} className="icon-gold" /> 本战区原著战役排期（{theaterBlueprints.length} 关）
                    </div>
                    <div className="theater-stage-list">
                      {theaterBlueprints.map((bp) => {
                        const playable = scenarioById.get(bp.id);
                        return (
                          <button
                            key={bp.id}
                            type="button"
                            className={`theater-stage-item wc4-bevel ${playable ? "" : "locked"}`}
                            onClick={() => enterTheaterWithZoom(activeTheater.id, bp.id)}
                          >
                            <div className="ts-left">
                              <div className="ts-title">{bp.title}</div>
                              <div className="ts-sub">
                                {bp.chapterRef} · {bp.playerFactionLabel} vs {bp.enemyFactionLabel}
                              </div>
                            </div>
                            {playable ? (
                              <span className="ts-stars">★{starsByScenario[bp.id] ?? 0}/3</span>
                            ) : (
                              <span className="ts-planned">待编纂</span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="drawer-footer">
                    <button
                      type="button"
                      className="end-turn-btn wc4-command-btn drawer-deploy-btn"
                      onClick={() => enterTheaterWithZoom(activeTheater.id)}
                    >
                      <ZoomIn size={16} />
                      <span>缩放进入 {activeTheater.code}</span>
                    </button>
                  </div>
                </>
              ) : selectedStage ? (
                <>
                  {theaterBlueprints.length > 1 && (
                    <div className="drawer-stage-switcher">
                      {theaterBlueprints.map((bp) => {
                        const isCur = bp.id === selectedStage.id;
                        return (
                          <button
                            key={bp.id}
                            type="button"
                            className={`stage-chip-btn ${isCur ? "active" : ""}`}
                            style={isCur ? { borderColor: activeLine.accentColor, color: activeLine.accentColor } : undefined}
                            onClick={() => setSelectedStageId(bp.id)}
                            title={bp.title}
                          >
                            {String(bp.order).padStart(2, "0")}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <div className="drawer-top-meta">
                    <span className="era-tag" style={{ color: activeLine.accentColor }}>
                      废土纪元 {selectedStage.era}年 · {activeLine.shortName}
                    </span>
                    <div className="campaign-stars">
                      {selectedPlayableScenario ? (
                        [1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            size={15}
                            fill={
                              n <= (starsByScenario[selectedStage.id] ?? 0)
                                ? "#F2B830"
                                : "transparent"
                            }
                            stroke={
                              n <= (starsByScenario[selectedStage.id] ?? 0)
                                ? "#F2B830"
                                : "#556470"
                            }
                          />
                        ))
                      ) : (
                        <span className="future-lock-badge">剧本待实装</span>
                      )}
                    </div>
                  </div>

                  <h2 className="drawer-title">{selectedStage.title}</h2>
                  <div className="drawer-subtitle">{selectedStage.subtitle}</div>
                  <div className="drawer-chapter">{selectedStage.chapterRef}</div>

                  <div className="drawer-belligerents wc4-bevel">
                    <div>
                      <span className="bel-tag ally">我方</span>
                      <span>{selectedStage.playerFactionLabel}</span>
                    </div>
                    <div>
                      <span className="bel-tag foe">敌方</span>
                      <span>{selectedStage.enemyFactionLabel}</span>
                    </div>
                  </div>

                  <p className="drawer-briefing">{selectedStage.briefing}</p>

                  {selectedPlayableScenario && (
                    <div className="drawer-section">
                      <div className="drawer-section-title">
                        <Target size={13} className="icon-gold" /> 战略目标（上限{" "}
                        {maxTurnsFor(selectedPlayableScenario, stageDifficulty)} 回合）
                      </div>
                      <ul className="drawer-obj-list">
                        {selectedPlayableScenario.objectives.map((obj) => (
                          <li key={obj.id} className={obj.optional ? "obj-optional" : undefined}>
                            <Crosshair size={11} className={obj.optional ? "icon-muted" : "icon-cyan"} />
                            <span className="obj-tag">
                              {objectiveTag(obj, maxTurnsFor(selectedPlayableScenario, stageDifficulty))}
                            </span>
                            <span>{obj.text}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {selectedStage.featuredGeneralIds.length > 0 && (
                    <div className="drawer-section">
                      <div className="drawer-section-title">本关考据登场 / 核心将领</div>
                      <div className="drawer-generals-strip">
                        {selectedStage.featuredGeneralIds.map((gid) => {
                          const g = GENERAL_DEFS[gid];
                          if (!g) return null;
                          return (
                            <PortraitImage
                              key={gid}
                              portraitId={g.portraitId ?? g.id}
                              name={g.name}
                              title={`${g.name} · ${g.title}`}
                              className="drawer-gen-avatar"
                            />
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {selectedPlayableScenario && (
                    <div className="drawer-section">
                      <div className="drawer-section-title">本关开放列装兵种</div>
                      <div className="drawer-units-tags">
                        {selectedPlayableScenario.unlockedUnitIds.map((uid) => (
                          <span key={uid} className="drawer-unit-chip">
                            {UNIT_DEFS[uid]?.name ?? uid}
                          </span>
                        ))}
                        {selectedPlayableScenario.unlockedEliteIds.map((eid) => (
                          <span key={eid} className="drawer-unit-chip elite">
                            [特种] {UNIT_DEFS[eid]?.name ?? eid}
                          </span>
                        ))}
                        {selectedPlayableScenario.unlockedUnitIds.length === 0 && selectedPlayableScenario.unlockedEliteIds.length === 0 && (
                          <span className="drawer-unit-chip">本关不能征兵</span>
                        )}
                      </div>
                    </div>
                  )}

                  {selectedPlayableScenario && (
                    <div className="drawer-section">
                      <div className="drawer-section-title">
                        <Skull size={13} className="icon-gold" /> 作战难度
                      </div>
                      <div className="difficulty-picker">
                        {DIFFICULTY_ORDER.map((d, i) => {
                          const unlocked = difficultyUnlocked(selectedStage.id, d);
                          const stars = difficultyProgress[selectedStage.id]?.[d] ?? 0;
                          const prevName = i > 0 ? DIFFICULTIES[DIFFICULTY_ORDER[i - 1]].name : "";
                          return (
                            <button
                              key={d}
                              type="button"
                              className={`difficulty-btn difficulty-${d} ${stageDifficulty === d ? "active" : ""}`}
                              disabled={!unlocked}
                              title={unlocked ? DIFFICULTIES[d].blurb : `通关本关「${prevName}」后解锁`}
                              onClick={() => setPickedDifficulty((prev) => ({ ...prev, [selectedStage.id]: d }))}
                            >
                              <span className="difficulty-name">
                                {!unlocked && <Lock size={11} />}
                                {DIFFICULTIES[d].name}
                              </span>
                              <span className="difficulty-stars">
                                {[1, 2, 3].map((n) => (
                                  <Star
                                    key={n}
                                    size={10}
                                    fill={n <= stars ? "#F2B830" : "transparent"}
                                    stroke={n <= stars ? "#F2B830" : "#556470"}
                                  />
                                ))}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <p className="difficulty-blurb">
                        {DIFFICULTIES[stageDifficulty].blurb}
                        <span className="difficulty-merit">
                          军功 ×{DIFFICULTIES[stageDifficulty].meritMult}
                        </span>
                      </p>
                      {stageDifficulty !== "hardcore" && (() => {
                        const next = DIFFICULTY_ORDER[DIFFICULTY_ORDER.indexOf(stageDifficulty) + 1];
                        return difficultyUnlocked(selectedStage.id, next) ? null : (
                          <p className="difficulty-lock-hint">
                            <Lock size={11} /> 通关本关「{DIFFICULTIES[stageDifficulty].name}」解锁「{DIFFICULTIES[next].name}」
                          </p>
                        );
                      })()}
                    </div>
                  )}

                  <div className="drawer-footer">
                    {selectedPlayableScenario ? (
                      <button
                        type="button"
                        className="end-turn-btn wc4-command-btn drawer-deploy-btn"
                        disabled={selectedPlayableScenario.order > lineUnlockedOrder}
                        onClick={() => onSelectScenario(selectedPlayableScenario, stageDifficulty)}
                      >
                        {selectedPlayableScenario.order <= lineUnlockedOrder ? (
                          <Play size={16} />
                        ) : (
                          <Lock size={16} />
                        )}
                        <span>
                          {selectedPlayableScenario.order <= lineUnlockedOrder
                            ? `开始出征 · ${DIFFICULTIES[stageDifficulty].name}`
                            : "通关前置关卡解锁"}
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="hud-btn drawer-deploy-btn"
                        disabled
                        title="旧版混乱剧本已清空，将在下一步按原著考据逐关编纂实装"
                      >
                        <Lock size={15} />
                        <span>剧本待按原著逐关编纂（敬请期待）</span>
                      </button>
                    )}
                  </div>
                </>
              ) : null}
            </aside>
          </main>
        </>
      ) : (
        <main className="hq-panel">
          <section className="hq-section">
            <div className="hq-section-head">
              <h2>
                <Swords size={16} className="icon-gold" /> 特种精英兵种晋升（局外永久强化 · Lv.1 →
                Lv.5）
              </h2>
              <span className="hq-hint">
                升级后，任意阵营战役中部署或参战的特种部队将永久继承对应等级火力与生命加成
              </span>
            </div>

            <div className="hq-elite-grid">
              {eliteDefs.map((def) => {
                const lv = hqProgression.eliteLevels[def.id] ?? 1;
                const cost = ELITE_UPGRADE_COSTS[lv];
                const isMax = lv >= 5;
                const canAfford = !isMax && hqProgression.merit >= (cost ?? Infinity);
                const effHp = Math.round(def.maxHp * getEliteHpMultiplier(lv));
                const effAtk = Math.round(def.attack * (1 + (lv - 1) * 0.12));

                return (
                  <article key={def.id} className="hq-card wc4-bevel">
                    <div className="hq-card-top">
                      <img src={getUnitAssetPath(def.id) ?? "./assets/units/power_armor.png"} alt={def.name} className="hq-unit-thumb" />
                      <div>
                        <div className="hq-card-title">{def.name}</div>
                        <div className="hq-lv-badge">司令部特种等级 Lv.{lv}/5</div>
                      </div>
                    </div>
                    <p className="hq-card-desc">{def.loreTag}</p>
                    <div className="hq-stats-row">
                      <span>部署 HP: {effHp}</span>
                      <span>实战火力: {effAtk}</span>
                      <span>防御加成: +{Math.max(0, lv - 1) * 10}%</span>
                    </div>
                    <button
                      type="button"
                      className="hud-btn hud-btn-primary"
                      disabled={!canAfford}
                      onClick={() => onUpgradeElite(def.id)}
                    >
                      <ArrowUpCircle size={14} />
                      <span>{isMax ? "已达最高级 Lv.5" : `军功升级（消耗 ${cost} 军功）`}</span>
                    </button>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="hq-section">
            <div className="hq-section-head">
              <h2>
                <Medal size={16} className="icon-gold" /> 名将入伍、军衔与技能（少尉 → 元帅）
              </h2>
              <div className="hq-faction-filters">
                {HQ_FACTION_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`era-filter-btn ${hqFilter === f.id ? "active" : ""}`}
                    onClick={() => setHqFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="hq-general-grid">
              {visibleHqGenerals.map((g) => {
                const rank = (hqProgression.generalRanks[g.id] ?? 1) as GeneralRank;
                const cost = GENERAL_PROMOTE_COSTS[rank];
                const isMax = rank >= 5;
                const canAfford = !isMax && hqProgression.merit >= (cost ?? Infinity);
                if (!isRecruited(hqProgression, g.id)) {
                  const stage = recruitStageLabel(g.id);
                  const price = recruitPrice(g.id);
                  return (
                    <article key={g.id} className="hq-gen-card hq-gen-locked wc4-bevel">
                      <PortraitImage portraitId={g.portraitId ?? g.id} name={g.name} className="hq-gen-portrait" />
                      <div className="hq-gen-body">
                        <div className="hq-gen-title"><span>{g.name}</span><span className="hq-rank-pill">未入伍</span></div>
                        <div className="hq-gen-sub">{g.title}</div>
                        <AptitudeChips gen={g} />
                        <div className="hq-gen-note">
                          <Lock size={12} /> {stage ? `通关${stage}免费入伍` : g.faction === "alliance" ? "后续剧情关免费入伍" : "没有免费入伍的关卡，可用军功招募"}
                        </div>
                        <button
                          type="button"
                          className="hud-btn hud-btn-primary"
                          disabled={hqProgression.merit < price}
                          title={stage ? `${stage}通关时退还 ${Math.floor(price / 2)} 军功` : undefined}
                          onClick={() => onRecruitGeneral(g.id)}
                        >
                          <ArrowUpCircle size={13} />
                          <span>提前招募（{price} 军功）</span>
                        </button>
                      </div>
                    </article>
                  );
                }
                const skillLv = getGeneralSkillLevel(hqProgression, g.id);
                const skillBlock = skillUpgradeBlockReason(hqProgression, g.id);
                return (
                  <article key={g.id} className="hq-gen-card wc4-bevel">
                    <PortraitImage
                      portraitId={g.portraitId ?? g.id}
                      name={g.name}
                      className="hq-gen-portrait"
                    />
                    <div className="hq-gen-body">
                      <div className="hq-gen-title">
                        <span>{g.name}</span>
                        <span className="hq-rank-pill">{RANK_LABELS[rank]}</span>
                      </div>
                      <div className="hq-gen-sub">{g.title}</div>
                      <AptitudeChips gen={g} />
                      <div className="hq-gen-bonus">
                        军衔加成：+{getGeneralRankHpBonus(rank)} HP · +{(rank - 1) * 6}% 火力 · 技能 Lv.{skillLv}/5
                      </div>
                      <SkillList gen={g} level={skillLv} />
                      <div className="hq-gen-actions">
                        <button
                          type="button"
                          className="hud-btn"
                          disabled={!canAfford}
                          onClick={() => onPromoteGeneral(g.id)}
                        >
                          <ArrowUpCircle size={13} />
                          <span>{isMax ? "已晋升元帅" : `晋升军衔（${cost} 军功）`}</span>
                        </button>
                        <button
                          type="button"
                          className="hud-btn"
                          disabled={!!skillBlock}
                          title={skillBlock === "先晋升军衔" ? "技能等级不能高于军衔等级" : undefined}
                          onClick={() => onUpgradeSkill(g.id)}
                        >
                          <ArrowUpCircle size={13} />
                          <span>
                            {skillBlock === "技能已满级"
                              ? "技能已满级"
                              : skillBlock === "先晋升军衔"
                                ? "升级技能（先晋升军衔）"
                                : `升级技能（${SKILL_UPGRADE_COSTS[skillLv]} 军功）`}
                          </span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </main>
      )}
    </div>
  );
}
