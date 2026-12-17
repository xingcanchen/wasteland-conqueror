import { effectiveRange, passiveValue, preparePassives, transferCampaignEffects } from "./passives";
import { CAMPAIGN_TECHS, campaignTechLevel, campaignEffects } from "../data/campaignTech";
import { CONQUEST_TECH_IDS } from "../data/conquestTech";
import { unitBranch } from "./branches";
import { coordKey, hexDistance, hexNeighbors } from "./hexMath";
import { getReachableHexes } from "./pathfinding";
import { resolveCombat } from "./combat";
import { baseCityTier, cityLevel, combatTechOf, placeName, STRUCTURE_DEFS, tileIncome } from "./development";
import { ALLY_GENERAL_IDS, getEliteHpMultiplier, getGeneralRankHpBonus, getGeneralSkillLevel } from "./progression";
import { skillScale } from "./branches";
import { generalCap, lockedGeneralIds, selectableGeneralIds } from "./deployment";
import { ALLY_FACTION as ALLY, alliesName, canEngage, combatSideOf, factionDisplayName, isFriendlySide, playerCanRespawn } from "./sides";
import { annexOnCapitalCapture, canSeizeFrom, conquestOutcome, conquestUpkeep, techIncome } from "./conquest/rules";
import { conquestDeployment } from "./conquest/generals";
import { advanceFocusTurn, conquestUnitCost, specialBlockReason } from "./conquest/focus";
import { SPECIAL_UNIT_IDS } from "../data/conquest/focusTrees";
import { GENERAL_DEFS, UNIT_DEFS, UNIQUE_UNIT_IDS, seizesGround } from "../data/roster";
import { unitName } from "./unitDisplay";
import { TERRAIN_STYLES } from "../styles/palette";
import type {
  AxialCoord,
  FactionId,
  GeneralRank,
  HexTile,
  HqProgression,
  ScenarioDialogueLine,
  ScenarioDef,
  ScenarioObjective,
  UnitInstance,
  TechLevels,
} from "./types";

export interface FallenRespawnEntry {
  uid: string;
  defId: string;
  generalId?: string;
  veterancy: 0 | 1 | 2 | 3;
  respawnCostPoints: number;
  respawnCostCoins: number;
}

export interface CombatLogEntry {
  id: string;
  turn: number;
  text: string;
  tone: "alliance" | "enemy" | "system";
}

export type GameOutcome = "ongoing" | "victory" | "defeat";

export interface GameState {
  techLevels?: TechLevels;
  scenario: ScenarioDef;
  turn: number;
  activeFaction: FactionId;
  resources: {
    coins: number;
    alloy: number;
    tech: number;
    respawnPoints: number;
  };
  tiles: HexTile[];
  units: UnitInstance[];
  fallenRespawnPool: FallenRespawnEntry[];
  eliteCooldowns: Record<string, number>;
  triggeredEvents: string[];
  /** 剧本事件里投降撤离地图的单位（判定台词时仍算活着） */
  surrenderedUids?: string[];
  /** 跟着部队被剧情撤离或投降的我方将领：人不在战场上了，本局不能再委派给别的部队 */
  withdrawnGeneralIds?: string[];
  /** 守到剧情推进的坚守目标里，剧情发生那一刻还守着的：记下来就算守住了，之后再丢点不翻旧账 */
  heldObjectiveIds?: string[];
  pendingDialogues: ScenarioDialogueLine[];
  combatLog: CombatLogEntry[];
  outcome: GameOutcome;
  outcomeReason?: string;
  /**
   * 主要目标已经完成、玩家选了“继续作战”去补次要目标：胜利已锁定，之后不会再输；
   * 次要目标全部完成、回合用完、我方没有部队了或玩家点“结算战果”时按胜利结算。
   * turn 是主要目标完成的回合（星级的速通按它算），meritAwarded 是第一次胜利时已经发过的军功。
   */
  victoryLock?: { turn: number; reason: string; meritAwarded: number };
  earnedMerit: number; // 本局战功累计（胜利结算进入局外司令部军功池）
  nextSeq: number;
  enemyFunds?: Partial<Record<FactionId, { coins: number; alloy: number }>>;
  enemyProducedCount?: Partial<Record<FactionId, number>>;
  /** Production and income have already been processed for this turn. */
  enemyProductionTurn?: number;
  /** 开局时的局外司令部进度：剧情增援也按它套用军衔与精英等级 */
  hqProgression?: HqProgression;
  /** 本局能委派的将领（剧情将领 + 司令部已入伍的）和同时带兵的将领上限；旧存档没有此项或 cap 为 null，不限 */
  deployment?: { cap: number | null; generalIds: string[] };
}

/** 按局外司令部进度初始化一个单位（开局部队与剧情增援共用） */
function prepareUnit(u: UnitInstance, player: FactionId, hqProgression?: HqProgression, deployed?: string[]): UnitInstance {
  const isPlayer = u.faction === player;
  // 出征时没选上的剧情将领：他的部队照常出场，只是不带将领
  if (isPlayer && u.generalId && deployed && !deployed.includes(u.generalId)) {
    const { generalId: _unselected, ...rest } = u;
    u = rest;
  }
  const uDef = UNIT_DEFS[u.defId];
  const eliteLv = uDef?.isElite
    ? isPlayer
      ? hqProgression?.eliteLevels[u.defId] ?? 1
      : 1
    : undefined;
  const gRank: GeneralRank | undefined =
    u.generalId && isPlayer ? hqProgression?.generalRanks[u.generalId] ?? 1 : undefined;
  const skillLevel = u.generalId && isPlayer && hqProgression ? getGeneralSkillLevel(hqProgression, u.generalId) : undefined;
  const eliteMult = eliteLv ? getEliteHpMultiplier(eliteLv) : 1;
  const rankHp = gRank ? getGeneralRankHpBonus(gRank) : 0;
  const prepared: UnitInstance = {
    ...u,
    hp: Math.round(u.hp * eliteMult) + rankHp,
    maxHp: Math.round(u.maxHp * eliteMult) + rankHp,
    generalRank: gRank,
    ...(skillLevel && skillLevel > 1 ? { skillLevel } : {}),
    eliteLevel: eliteLv,
    hasMoved: false,
    acted: false,
  };
  return preparePassives(prepared, isPlayer ? hqProgression : undefined);
}

export function createInitialGameState(scenario: ScenarioDef, hqProgression?: HqProgression): GameState {
  const player = scenario.playerFaction;
  // 战役科技不带进征服模式，征服科技（cq_ 开头）不带进战役关卡；开打时留一份快照
  if (hqProgression) {
    const keep = (id: string) => (scenario.mode === "campaign") !== CONQUEST_TECH_IDS.has(id);
    hqProgression = { ...hqProgression, techLevels: Object.fromEntries(Object.entries(hqProgression.techLevels ?? {}).filter(([id]) => keep(id))) };
  }
  const deployment = scenario.conquest
    ? conquestDeployment(scenario, hqProgression)
    : { cap: generalCap(scenario), generalIds: selectableGeneralIds(scenario, hqProgression) };
  const initial: GameState = {
    scenario,
    turn: 1,
    activeFaction: player,
    resources: { ...scenario.startingResources,
      coins: scenario.startingResources.coins + CAMPAIGN_TECHS.reduce((sum, t) => sum + (t.coins ?? 0) * campaignTechLevel(hqProgression?.techLevels, t), 0),
      respawnPoints: scenario.startingResources.respawnPoints + CAMPAIGN_TECHS.reduce((sum, t) => sum + (t.respawnPoints ?? 0) * campaignTechLevel(hqProgression?.techLevels, t), 0),
    },
    techLevels: { infantry: 0, armor: 0, artillery: 0, civic: 0 },
    tiles: scenario.tiles.map((t) => ({ ...t })),
    units: scenario.units.map((u) => prepareUnit(u, player, hqProgression, deployment.generalIds)),
    fallenRespawnPool: [],
    eliteCooldowns: {},
    triggeredEvents: [],
    pendingDialogues: scenario.introDialogues ? [...scenario.introDialogues] : [],
    combatLog: [
      {
        id: "log-init",
        turn: 1,
        text: `废土纪元${scenario.era}年：${scenario.title} 作战打响！`,
        tone: "system",
      },
    ],
    outcome: "ongoing",
    earnedMerit: 0,
    nextSeq: 1,
    hqProgression,
    deployment,
  };
  // 第 1 回合的剧本事件在开局时触发（之后的回合在回合推进时触发）
  return applyScenarioEvents(initial, "turn");
}

export function indexTiles(tiles: HexTile[]): Map<string, HexTile> {
  const m = new Map<string, HexTile>();
  for (const t of tiles) m.set(coordKey(t.q, t.r), t);
  return m;
}

/** 同一份地块数组只建一次索引（地块从不原地修改，换了内容就是新数组）；电脑回合里每支部队都要查，大地图上省不少时间 */
const tileIndexCache = new WeakMap<HexTile[], Map<string, HexTile>>();
export function indexTilesCached(tiles: HexTile[]): Map<string, HexTile> {
  let m = tileIndexCache.get(tiles);
  if (!m) {
    m = indexTiles(tiles);
    tileIndexCache.set(tiles, m);
  }
  return m;
}

export function appendLog(
  state: GameState,
  text: string,
  tone: CombatLogEntry["tone"]
): { combatLog: CombatLogEntry[]; nextSeq: number } {
  const entry: CombatLogEntry = {
    id: `log-${state.nextSeq}`,
    turn: state.turn,
    text,
    tone,
  };
  const combatLog = [entry, ...state.combatLog].slice(0, 35);
  return { combatLog, nextSeq: state.nextSeq + 1 };
}

/** 战报颜色：玩家与友军用我方色 */
function friendlyTone(state: GameState, faction: FactionId): CombatLogEntry["tone"] {
  return isFriendlySide(state.scenario, faction) ? "alliance" : "enemy";
}

/** 战报里的部队名：友军部队前面加友军名 */
function unitLabel(state: GameState, unit: UnitInstance): string {
  const name = unitName(unit);
  return unit.faction === ALLY ? `${alliesName(state.scenario)}的${name}` : name;
}

/**
 * 《世界征服者4》核心领土扩张与全图疆域实时重算：
 * 任意城市/避难所易主后，全图非城池地块按最近已占领城市归属实时重新划界（占领全城即 100% 统一标色，无孤立漏网格）。
 */
export function expandTerritoryAroundCity(
  tiles: HexTile[],
  capturedCity: HexTile,
  newOwner: FactionId
): HexTile[] {
  const updatedCities = tiles.map((t) =>
    t.q === capturedCity.q && t.r === capturedCity.r ? { ...t, owner: newOwner } : t
  );
  const cities = updatedCities.filter((t) => t.terrain === "city" || t.terrain === "shelter");
  if (cities.length === 0) return updatedCities;

  return updatedCities.map((t) => {
    if (t.terrain === "city" || t.terrain === "shelter") return t;

    let bestOwner: FactionId = newOwner;
    let bestDist = Infinity;
    let bestWeight = -1;

    for (const c of cities) {
      if (c.owner === "neutral") continue;
      const d = hexDistance(t, c);
      const w = c.territoryRadius ?? 2;
      if (
        d < bestDist ||
        (d === bestDist && w > bestWeight) ||
        (d === bestDist && w === bestWeight && c.q === capturedCity.q && c.r === capturedCity.r)
      ) {
        bestDist = d;
        bestWeight = w;
        bestOwner = c.owner;
      }
    }
    return { ...t, owner: bestOwner };
  });
}

/** 我方可复活单位阵亡时的复活池条目；战斗阵亡与剧本打击共用 */
function fallenEntryFor(u: UnitInstance, playerFaction: FactionId): FallenRespawnEntry | null {
  const uDef = UNIT_DEFS[u.defId];
  if (u.faction !== playerFaction || !uDef?.respawnable) return null;
  return {
    uid: u.uid,
    defId: u.defId,
    generalId: u.generalId,
    veterancy: u.veterancy,
    respawnCostPoints: Math.max(1, uDef.tier),
    respawnCostCoins: Math.round(uDef.costCoins * 0.35),
  };
}

/** 增援落位：原格空闲就用原格，否则找最近的空闲且该单位能站的格 */
function findSpawnSpot(su: UnitInstance, tileMap: Map<string, HexTile>, units: UnitInstance[]): AxialCoord | null {
  const occupied = new Set(units.map((u) => coordKey(u.q, u.r)));
  const cat = UNIT_DEFS[su.defId]?.category;
  const canStand = (c: AxialCoord) => {
    const t = tileMap.get(coordKey(c.q, c.r));
    if (!t || occupied.has(coordKey(c.q, c.r))) return false;
    if (cat === "air") return true;
    if (cat === "naval") return t.terrain === "river" || t.terrain === "bridge";
    return t.terrain !== "river" && t.terrain !== "mountain";
  };
  if (canStand(su)) return { q: su.q, r: su.r };
  const seen = new Set([coordKey(su.q, su.r)]);
  let frontier: AxialCoord[] = [{ q: su.q, r: su.r }];
  for (let ring = 0; ring < 3; ring++) {
    const next: AxialCoord[] = [];
    for (const c of frontier) {
      for (const n of hexNeighbors(c)) {
        const k = coordKey(n.q, n.r);
        if (seen.has(k) || !tileMap.has(k)) continue;
        seen.add(k);
        if (canStand(n)) return n;
        next.push(n);
      }
    }
    frontier = next;
  }
  return null;
}

function applyScenarioEvents(
  state: GameState,
  triggerType: "turn" | "capture",
  captureCoord?: AxialCoord
): GameState {
  const rules = state.scenario.events;
  if (!rules || rules.length === 0) return state;

  let cur = state;
  for (const ev of rules) {
    if (cur.triggeredEvents.includes(ev.id)) continue;
    if (ev.unlessEventIds?.some((id) => cur.triggeredEvents.includes(id))) continue;
    const prereqMet = (ev.afterEventIds ?? []).every((id) => cur.triggeredEvents.includes(id));
    // 写了前置的回合事件：从第 turn 回合起（不填从头算），前置都发生后的第一个回合开始时触发
    const matchTurn = ev.trigger === "turn" && triggerType === "turn" &&
      (ev.afterEventIds?.length ? prereqMet && cur.turn >= (ev.turn ?? 1) : ev.turn === cur.turn);
    const matchCap =
      ev.trigger === "capture" &&
      triggerType === "capture" &&
      prereqMet &&
      ev.coord &&
      captureCoord &&
      ev.coord.q === captureCoord.q &&
      ev.coord.r === captureCoord.r;
    // 有前置的占领事件：前置刚满足时该格已在我方手里，就接着触发
    const matchHeld =
      ev.trigger === "capture" &&
      !!ev.afterEventIds?.length &&
      prereqMet &&
      !!ev.coord &&
      cur.tiles.some((t) => t.q === ev.coord!.q && t.r === ev.coord!.r && isFriendlySide(cur.scenario, t.owner));
    if (!matchTurn && !matchCap && !matchHeld) continue;
    if (ev.whileAlive && !ev.whileAlive.some((uid) => cur.units.some((u) => u.uid === uid && u.hp > 0))) continue;
    if (ev.whileHeld?.some((c) => !cur.tiles.some((t) => t.q === c.q && t.r === c.r && isFriendlySide(cur.scenario, t.owner)))) continue;

    // 台词按事件生效前的战场判定（例如“黑蛇求饶”只在黑蛇还活着时播）
    const lines = playableLines(ev.dialogues, cur.units, cur.surrenderedUids);
    let units = cur.units;
    if (ev.defectToFaction) {
      units = units.map((u) => {
        if (!((ev.defectGeneralId && u.generalId === ev.defectGeneralId) || ev.defectUnitUids?.includes(u.uid))) return u;
        // 写了来源阵营的只转那一边的人（旧存档里已归玩家的同名将领不会被转走）
        if (ev.defectFactionFrom && u.faction !== ev.defectFactionFrom) return u;
        const { dormant: _wasDormant, dormantNote: _note, anchor: _anchor, aiOrder: _order, ...rest } = u;
        // 倒戈为友军时按事件给的任务行动（坚守 = anchor）
        const transferred = transferCampaignEffects({ ...rest, faction: ev.defectToFaction! },
          ev.defectToFaction === cur.scenario.playerFaction ? cur.hqProgression : undefined);
        return {
          ...transferred,
          faction: ev.defectToFaction!,
          acted: false,
          hasMoved: false,
          ...(ev.defectAnchor ? { anchor: { ...ev.defectAnchor } } : {}),
          ...(ev.defectAiOrder ? { aiOrder: ev.defectAiOrder } : {}),
        };
      });
    }
    let surrenderedUids = cur.surrenderedUids ?? [];
    let withdrawnGeneralIds = cur.withdrawnGeneralIds ?? [];
    const generalsOf = (list: UnitInstance[]) => list.map((u) => u.generalId).filter((id): id is string => !!id);
    let surrenderNote = "";
    if (ev.surrenderUnitUids?.length || ev.surrenderFactions?.length) {
      const gone = units.filter((u) => u.hp > 0 &&
        (ev.surrenderUnitUids?.includes(u.uid) || ev.surrenderFactions?.includes(u.faction)));
      if (gone.length) {
        units = units.filter((u) => !gone.includes(u));
        surrenderedUids = [...surrenderedUids, ...gone.map((u) => u.uid)];
        withdrawnGeneralIds = [...withdrawnGeneralIds, ...generalsOf(gone)];
        surrenderNote = `（${(ev.surrenderLog ?? "{n} 支敌军放下武器投降").replace("{n}", String(gone.length))}）`;
      }
    }
    if (ev.withdrawUnitUids?.length) {
      const left = units.filter((u) => u.hp > 0 && ev.withdrawUnitUids!.includes(u.uid));
      if (left.length) {
        units = units.filter((u) => !left.includes(u));
        // 撤走的人仍然活着：台词判定与投降一样算在场
        surrenderedUids = [...surrenderedUids, ...left.map((u) => u.uid)];
        withdrawnGeneralIds = [...withdrawnGeneralIds, ...generalsOf(left)];
        surrenderNote += `（${(ev.withdrawLog ?? "{n} 支敌军撤离战场").replace("{n}", String(left.length))}）`;
      }
    }
    if (ev.spawnUnits && ev.spawnUnits.length > 0) {
      const tileMap = indexTiles(cur.tiles);
      for (const su of ev.spawnUnits) {
        // 目标格被占时就近落位，不让增援凭空消失（否则歼灭目标会被白白判定达成）
        const spot = findSpawnSpot(su, tileMap, units);
        if (spot) {
          const ready = prepareUnit(su, cur.scenario.playerFaction, cur.hqProgression, cur.deployment?.generalIds);
          units = [...units, { ...ready, q: spot.q, r: spot.r }];
        }
      }
    }

    // 剧本区域打击：无反击、无军功；同一单位只挨一次；阵亡与战斗阵亡同样进入复活池
    let fallenRespawnPool = cur.fallenRespawnPool;
    let bombardNote = "";
    if (ev.bombard && (!ev.bombard.firedBy || ev.bombard.firedBy.some((uid) => units.some((u) => u.uid === uid && u.hp > 0)))) {
      const { coords, damage, targetFactions, targetUnitUids } = ev.bombard;
      const targets = new Set(coords.map((c) => coordKey(c.q, c.r)));
      const named = new Set(targetUnitUids ?? []);
      // 剧情打击不直接打死必须保住、必须撤出去的部队（一支都不能少的那种），否则玩家怎么打都救不回来
      const mustLive = new Set(cur.scenario.objectives
        .filter((o) => !o.optional && (o.type === "protect" || o.type === "evacuate") && o.minCount === undefined)
        .flatMap((o) => o.targetUnitUids ?? []));
      let hits = 0;
      const killed: UnitInstance[] = [];
      units = units
        .map((u) => {
          const aimed = targets.has(coordKey(u.q, u.r)) || named.has(u.uid);
          if (!aimed || u.dormant || (targetFactions && !targetFactions.includes(u.faction))) return u;
          hits++;
          const hit = { ...u, hp: Math.max(mustLive.has(u.uid) ? 1 : 0, u.hp - Math.max(0, damage)) };
          if (hit.hp <= 0) killed.push(hit);
          return hit;
        })
        .filter((u) => u.hp > 0);
      const entries = killed.flatMap((u) => {
        const e = fallenEntryFor(u, cur.scenario.playerFaction);
        return e ? [e] : [];
      });
      fallenRespawnPool = [...fallenRespawnPool, ...entries];
      bombardNote = `（区域打击命中 ${hits} 个目标，击毁 ${killed.length} 个）`;
    }

    let tiles = cur.tiles;
    if (ev.seizeTiles) {
      const seized = new Set(ev.seizeTiles.coords.map((c) => coordKey(c.q, c.r)));
      // 炸平的据点在地图上标出来，免得玩家走上去才发现占不回来
      const raze = (t: HexTile) => (ev.seizeTiles!.raze ? { razed: true, label: t.label ? `已炸平 · ${t.label}` : "已炸平" } : {});
      tiles = tiles.map((t) => (seized.has(coordKey(t.q, t.r)) ? { ...t, owner: ev.seizeTiles!.faction, ...raze(t) } : t));
    }

    const logUpd = appendLog(cur, `战区事件触发：${lines[0]?.text ?? "战场形势变化"}${bombardNote}${surrenderNote}`, "system");
    cur = {
      ...cur,
      units,
      tiles,
      fallenRespawnPool,
      surrenderedUids,
      withdrawnGeneralIds,
      triggeredEvents: [...cur.triggeredEvents, ev.id],
      pendingDialogues: [...cur.pendingDialogues, ...lines],
      ...logUpd,
    };
    // 守到这段剧情为止的坚守目标：剧情发生的这一刻还守着，就记为已守住
    const state = cur;
    const friendly = indexTiles(state.tiles);
    const heldNow = state.scenario.objectives.filter((o) =>
      o.type === "survive" && !!o.untilEventIds?.includes(ev.id) &&
      o.untilEventIds.every((id) => state.triggeredEvents.includes(id)) &&
      !(state.heldObjectiveIds ?? []).includes(o.id) &&
      holdsEnough(o, (c) => {
        const owner = friendly.get(coordKey(c.q, c.r))?.owner;
        return !!owner && isFriendlySide(state.scenario, owner);
      }));
    if (heldNow.length) cur = { ...cur, heldObjectiveIds: [...(cur.heldObjectiveIds ?? []), ...heldNow.map((o) => o.id)] };
  }
  return cur;
}

/** 按台词的 ifAlive / ifDead 条件筛出此刻该播的台词；投降撤离的单位算活着 */
export function playableLines(
  lines: ScenarioDialogueLine[],
  units: UnitInstance[],
  surrenderedUids: string[] = []
): ScenarioDialogueLine[] {
  const alive = (uid: string) => surrenderedUids.includes(uid) || units.some((u) => u.uid === uid && u.hp > 0);
  return lines.filter((l) =>
    (!l.ifAlive || l.ifAlive.every(alive)) && (!l.ifAnyAlive || l.ifAnyAlive.some(alive)) && (!l.ifDead || l.ifDead.every((uid) => !alive(uid)))
  );
}

/** 写入胜负结果；刚取得胜利时把关卡的胜利对白排进对白队列 */
function settleOutcome(
  s: GameState,
  res: { outcome: GameOutcome; outcomeReason?: string }
): GameState {
  // 胜利已锁定、继续作战中：不再判负，次要目标做完、回合用完或我方没有部队了就结算
  if (s.victoryLock && s.outcome === "ongoing") {
    const player = s.scenario.playerFaction;
    const done = openOptionalObjectives(s).length === 0;
    const over = s.turn > s.scenario.maxTurns || !s.units.some((u) => u.faction === player && u.hp > 0);
    return done || over ? { ...s, outcome: "victory", outcomeReason: lockedVictoryReason(s) } : s;
  }
  const justWon = s.outcome !== "victory" && res.outcome === "victory";
  const lines = justWon ? playableLines(s.scenario.victoryDialogues ?? [], s.units, s.surrenderedUids) : [];
  return { ...s, ...res, pendingDialogues: lines.length ? [...s.pendingDialogues, ...lines] : s.pendingDialogues };
}

function lockedVictoryReason(s: GameState): string {
  const optionals = s.scenario.objectives.filter((o) => o.optional);
  const done = optionals.filter((o) => objectiveDone(o, s)).length;
  return `${s.victoryLock!.reason} 继续作战后结算：次要目标完成 ${done}/${optionals.length}。`;
}

function objectiveDone(o: ScenarioObjective, s: GameState): boolean {
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds).done;
}

/**
 * 还没完成、但还有可能完成的次要目标：要保护的已经阵亡、要撤离的人凑不够、要歼灭的跑了凑不够的，不算。
 * 胜利界面据此决定要不要给“继续作战”，继续作战中据此判断是否该结算。
 */
export function openOptionalObjectives(s: GameState): ScenarioObjective[] {
  if (s.turn > s.scenario.maxTurns) return [];
  const sc = s.scenario;
  const surrendered = s.surrenderedUids ?? [];
  const alive = (uid: string) => s.units.some((u) => u.uid === uid && u.hp > 0);
  const exists = (uid: string) => unitExists(sc, uid);
  return sc.objectives.filter((o) => {
    if (!o.optional || objectiveDone(o, s)) return false;
    const uids = (o.targetUnitUids ?? []).filter(exists);
    const need = Math.min(o.minCount ?? uids.length, uids.length);
    if (o.type === "protect") {
      // 已经上场又没了的救不回来；还没上场的（剧情后来才刷出）算还有机会
      const lost = uids.filter((uid) => !surrendered.includes(uid) && !alive(uid) && spawnedAlready(s, uid)).length;
      return uids.length - lost >= need;
    }
    if (o.type === "evacuate") {
      const lost = uids.filter((uid) => !surrendered.includes(uid) && !alive(uid) && spawnedAlready(s, uid)).length;
      return uids.length - lost >= need;
    }
    if (o.type === "eliminate") {
      // 投降或撤出地图的目标再也打不到了
      const escaped = uids.filter((uid) => surrendered.includes(uid)).length;
      return uids.length - escaped >= need;
    }
    return true;
  });
}

function spawnedAlready(s: GameState, uid: string): boolean {
  return s.scenario.units.some((u) => u.uid === uid) ||
    !!s.scenario.events?.some((e) => s.triggeredEvents.includes(e.id) && e.spawnUnits?.some((u) => u.uid === uid));
}

/** 胜利界面的“继续作战”：主要目标已经完成，留在战场上补次要目标；胜利锁定，不会再输 */
export function continueAfterVictory(state: GameState, meritAwarded: number): GameState {
  if (state.outcome !== "victory" || state.victoryLock || openOptionalObjectives(state).length === 0) return state;
  return {
    ...state,
    outcome: "ongoing",
    outcomeReason: undefined,
    victoryLock: { turn: state.turn, reason: state.outcomeReason ?? "我方已完成全部必要战略目标，胜利锁定！", meritAwarded },
    ...appendLog(state, "主要目标已完成、胜利锁定：部队留在战场上继续完成次要目标。", "system"),
  };
}

/** 继续作战中随时结算战果 */
export function settleLockedVictory(state: GameState): GameState {
  if (!state.victoryLock || state.outcome !== "ongoing") return state;
  return { ...state, outcome: "victory", outcomeReason: lockedVictoryReason(state) };
}

export interface ObjectiveProgress {
  done: boolean;
  /** 已完成的数量：夺控为已控据点数，歼灭为已消灭目标数，坚守为已坚守的回合数 */
  current: number;
  total: number;
  /** 已经控制或歼灭，但还在等前置剧情事件 */
  waiting?: boolean;
  /** 要保护的部队里还没随剧情到场的支数（不算阵亡） */
  pending?: number;
}

/** 单个剧本目标的完成情况；胜负判定与界面进度共用这一份规则 */
export function objectiveProgress(
  o: ScenarioObjective,
  scenario: ScenarioDef,
  tiles: HexTile[],
  units: UnitInstance[],
  turn: number,
  triggeredEvents: string[] = [],
  /** 剧情里投降或撤离战场的单位：人还活着，不算被歼灭 */
  surrenderedUids: string[] = [],
  /** 已经守到剧情发生的坚守目标（GameState.heldObjectiveIds） */
  heldObjectiveIds: string[] = []
): ObjectiveProgress {
  const p = rawObjectiveProgress(o, scenario, tiles, units, turn, triggeredEvents, surrenderedUids, heldObjectiveIds);
  const waiting = [...(o.afterEventIds ?? []), ...(o.untilEventIds ?? [])].some((id) => !triggeredEvents.includes(id));
  return waiting ? { ...p, done: false, waiting: p.done } : p;
}

function rawObjectiveProgress(
  o: ScenarioObjective,
  scenario: ScenarioDef,
  tiles: HexTile[],
  units: UnitInstance[],
  turn: number,
  triggeredEvents: string[],
  surrenderedUids: string[],
  heldObjectiveIds: string[]
): ObjectiveProgress {
  const tileMap = indexTiles(tiles);
  // 友军占下的格子也算我方
  const owned = (c: AxialCoord) => {
    const owner = tileMap.get(coordKey(c.q, c.r))?.owner;
    return !!owner && isFriendlySide(scenario, owner);
  };
  if (o.type === "eliminate") {
    // 只算本局真会出现的部队：目标名单可以连同老玩家/硬核多出来的增援一起列，萌新局里不存在的那几支不计
    const uids = (o.targetUnitUids ?? []).filter((uid) => unitExists(scenario, uid));
    const gone = uids.filter((uid) => {
      if (units.some((u) => u.uid === uid && u.hp > 0)) return false;
      // 投降或逃走的不算打掉：例如掠夺者开着卡车跑了，“留下一辆卡车”就没做到
      if (surrenderedUids.includes(uid)) return false;
      if (scenario.units.some((u) => u.uid === uid)) return true;
      // 尚未刷出的增援不算已歼灭
      const spawnEvents = scenario.events?.filter((e) => e.spawnUnits?.some((u) => u.uid === uid)) ?? [];
      return spawnEvents.length > 0 && spawnEvents.every((e) => triggeredEvents.includes(e.id));
    }).length;
    // 写了 minCount 的歼灭：打掉这么多支就算达成（例如伞兵小组打掉至少八支，剩下的跑了不追究）
    const need = Math.min(o.minCount ?? uids.length, uids.length);
    return { done: uids.length > 0 && gone >= need, current: gone, total: need };
  }
  if (o.type === "protect") {
    const uids = (o.targetUnitUids ?? []).filter((uid) => unitExists(scenario, uid));
    const isAlive = (uid: string) => surrenderedUids.includes(uid) || units.some((u) => u.uid === uid && u.hp > 0);
    const alive = uids.filter(isAlive).length;
    // 还没随剧情到场的（例如第 5 回合才到的消杀小组）：界面写“未到场”，不写成“存活 0/1”
    const pending = uids.filter((uid) => !isAlive(uid) && !scenario.units.some((u) => u.uid === uid) &&
      !scenario.events?.some((e) => triggeredEvents.includes(e.id) && e.spawnUnits?.some((u) => u.uid === uid))).length;
    // 写了 minCount 的保护：活着的够这个数就算保住（例如十三支部队伤亡不超过两成）
    return { done: alive >= Math.min(o.minCount ?? uids.length, uids.length), current: alive, total: uids.length, ...(pending ? { pending } : {}) };
  }
  if (o.type === "evacuate") {
    const uids = (o.targetUnitUids ?? []).filter((uid) => unitExists(scenario, uid));
    const out = uids.filter((uid) => surrenderedUids.includes(uid) && !units.some((u) => u.uid === uid)).length;
    const need = Math.min(o.minCount ?? uids.length, uids.length);
    return { done: uids.length > 0 && out >= need, current: out, total: need };
  }
  if (o.type === "survive") {
    const held = holdsEnough(o, owned);
    // 守到剧情推进的坚守（untilEventIds，例如反攻夺回北门）：不用撑满回合；中途失守照样判负。
    // 只写 afterEventIds 的坚守仍要撑满回合，剧情只是多一道前置
    // 全程坚守：任何时候丢了都判负，不用撑满回合，别的主要目标完成就赢
    if (o.wholeBattle) return { done: held, current: held ? 1 : 0, total: 1 };
    if (o.untilEventIds?.length) {
      // 剧情发生那一刻守着的已经记下（heldObjectiveIds），之后丢点不翻旧账
      const kept = held || heldObjectiveIds.includes(o.id);
      return { done: kept, current: kept ? 1 : 0, total: 1 };
    }
    const survived = Math.min(Math.max(turn - 1, 0), scenario.maxTurns);
    return { done: turn > scenario.maxTurns && held, current: survived, total: scenario.maxTurns };
  }
  const coords = o.targetCoords ?? [];
  const held = coords.filter(owned).length;
  // 写了 minCount 的夺控：占下这么多处就算达成（例如军列上两门炮至少砸掉一门）
  const need = Math.min(o.minCount ?? coords.length, coords.length);
  return { done: coords.length > 0 && held >= need, current: Math.min(held, need), total: need };
}

/** 坚守目标的据点守得够不够：默认要全部在手；写了 minCount 的守住这么多处就行 */
function holdsEnough(o: ScenarioObjective, owned: (c: AxialCoord) => boolean): boolean {
  const coords = o.targetCoords ?? [];
  return coords.filter(owned).length >= Math.min(o.minCount ?? coords.length, coords.length);
}

/** 本局真会出现的部队：开局就在，或由剧情刷出（老玩家/硬核多出来的不算） */
function unitExists(scenario: ScenarioDef, uid: string): boolean {
  return scenario.units.some((u) => u.uid === uid) || !!scenario.events?.some((e) => e.spawnUnits?.some((u) => u.uid === uid));
}

/** 剧情最早在第几回合发生：回合事件看 turn，写了前置的再取前置里最晚的那个；占领事件最早第 1 回合 */
export function earliestEventTurn(scenario: ScenarioDef, id: string, seen: string[] = []): number {
  const ev = scenario.events?.find((e) => e.id === id);
  if (!ev || seen.includes(id)) return 1;
  const own = ev.trigger === "turn" ? ev.turn ?? 1 : 1;
  return Math.max(own, ...(ev.afterEventIds ?? []).map((p) => earliestEventTurn(scenario, p, [...seen, id])));
}

/** 三星的速通回合：回合上限的 65%，但不早于主要目标等的剧情（或要歼灭的敌人随剧情上场）最早发生的回合 */
export function fastClearTurn(scenario: ScenarioDef): number {
  const spawnedBy = (uid: string) => (scenario.events ?? []).filter((e) =>
    [...(e.spawnUnits ?? []), ...Object.values(e.difficultySpawns ?? {}).flat()].some((u) => u.uid === uid)).map((e) => e.id);
  const gates = scenario.objectives.filter((o) => !o.optional).flatMap((o) => [...(o.afterEventIds ?? []), ...(o.untilEventIds ?? []),
    ...(o.type === "eliminate" ? (o.targetUnitUids ?? []).flatMap(spawnedBy) : [])]);
  return Math.max(Math.ceil(scenario.maxTurns * 0.65), ...gates.map((id) => earliestEventTurn(scenario, id)));
}

/**
 * 胜利星级：2 星保底；3 星要求全部次要目标完成，且（限时关）在回合上限的 65% 内取胜。
 * 含必守“坚守”目标的关卡必须守满回合才算赢，所以不看速度。
 * 主要目标要等剧情发生才能完成时，速通回合不早于那段剧情最早发生的回合（见 fastClearTurn）。
 */
export function battleStars(state: GameState): 2 | 3 {
  const { scenario } = state;
  const hasSurvive = scenario.objectives.some((o) => o.type === "survive" && !o.optional && !o.untilEventIds?.length && !o.wholeBattle);
  // 继续作战补次要目标的，速度按主要目标完成的那一回合算
  const fast = hasSurvive || (state.victoryLock?.turn ?? state.turn) <= fastClearTurn(scenario);
  const optionalsDone = scenario.objectives
    .filter((o) => o.optional)
    .every((o) => objectiveProgress(o, scenario, state.tiles, state.units, state.turn, state.triggeredEvents, state.surrenderedUids, state.heldObjectiveIds).done);
  return fast && optionalsDone ? 3 : 2;
}

export function evaluateOutcome(
  scenario: ScenarioDef,
  tiles: HexTile[],
  units: UnitInstance[],
  turn: number,
  fallenPool: FallenRespawnEntry[],
  respawnPoints: number,
  triggeredEvents: string[] = [],
  surrenderedUids: string[] = [],
  heldObjectiveIds: string[] = []
): { outcome: GameOutcome; outcomeReason?: string } {
  // 纪年征服：没有关卡目标，按首都和交战势力判胜负
  if (scenario.conquest) return conquestOutcome(scenario, tiles);
  const player = scenario.playerFaction;
  const tileMap = indexTiles(tiles);
  // 据点归玩家或友军都算守住；“全军覆没”只看玩家自己的部队
  const owned = (c: AxialCoord) => {
    const owner = tileMap.get(coordKey(c.q, c.r))?.owner;
    return !!owner && isFriendlySide(scenario, owner);
  };
  const lostShelter = scenario.tiles.find((t) =>
    t.terrain === "shelter" && t.owner === player && !owned(t)
  );
  if (lostShelter) {
    return {
      outcome: "defeat",
      outcomeReason: `核心基地 ${lostShelter.label ?? "避难所"} 已被敌军攻陷！`,
    };
  }

  const required = scenario.objectives.filter((o) => !o.optional);
  const complete = required.length > 0 && required.every((o) =>
    objectiveProgress(o, scenario, tiles, units, turn, triggeredEvents, surrenderedUids, heldObjectiveIds).done
  );
  const playerAlive = units.some((u) => u.faction === player && u.hp > 0);
  // 复活只能在自己的避难所上线：没有避难所（如第 27 关空间站）或玩家不是 404（支线），复活池和复活点都救不回来
  const canRespawnSomewhere = playerCanRespawn(scenario) && tiles.some((t) => t.terrain === "shelter" && t.owner === player);
  // 最后一支部队护送撤离出去、目标全部完成的，不算全军覆没
  if (!playerAlive && !complete && (fallenPool.length === 0 || respawnPoints <= 0 || !canRespawnSomewhere)) {
    return {
      outcome: "defeat",
      outcomeReason: "我方参战部队已全军覆没，也没有能用的复活增援。",
    };
  }

  // 护送撤离、保护：要撤出去或要保住的部队（已经上场的）阵亡，当场判负
  const lost = (uid: string) => !surrenderedUids.includes(uid) && !units.some((u) => u.uid === uid && u.hp > 0) &&
    (scenario.units.some((u) => u.uid === uid) || !!scenario.events?.some((e) => triggeredEvents.includes(e.id) && e.spawnUnits?.some((u) => u.uid === uid)));
  // 写了 minCount 的撤离和保护：阵亡多到剩下的凑不够这个数才判负
  const short = required.find((o) => {
    if ((o.type !== "evacuate" && o.type !== "protect") || o.minCount === undefined) return false;
    const uids = (o.targetUnitUids ?? []).filter((uid) => unitExists(scenario, uid));
    return uids.filter(lost).length > uids.length - Math.min(o.minCount, uids.length);
  });
  if (short) return { outcome: "defeat", outcomeReason: short.type === "protect" ? "伤亡太大，要保住的部队已经凑不够了！" : "撤出去的人已经凑不够了，撤离失败！" };
  const strict = required.filter((o) => (o.type === "protect" || o.type === "evacuate") && o.minCount === undefined);
  const lostEscort = strict.flatMap((o) => o.targetUnitUids ?? []).find(lost);
  if (lostEscort) {
    const protect = strict.some((o) => o.type === "protect" && o.targetUnitUids?.includes(lostEscort));
    return { outcome: "defeat", outcomeReason: protect ? "必须保住的部队阵亡了！" : "要护送撤离的部队阵亡了，撤离失败！" };
  }
  // 已经守到剧情发生的坚守不再看据点归属
  const survival = required.filter((o) => o.type === "survive" && !heldObjectiveIds.includes(o.id));
  if (survival.some((o) => !holdsEnough(o, owned))) {
    return { outcome: "defeat", outcomeReason: "必须坚守的战略据点已失守！" };
  }
  const keyObjectives = tiles.filter((t) => t.isKeyObjective);
  const legacyComplete = required.length === 0 && keyObjectives.length > 0 &&
    keyObjectives.every((t) => isFriendlySide(scenario, t.owner));
  if (complete || legacyComplete) {
    return { outcome: "victory", outcomeReason: "我方已完成全部必要战略目标，胜利锁定！" };
  }

  if (turn > scenario.maxTurns) {
    return {
      outcome: "defeat",
      outcomeReason: `未能在 ${scenario.maxTurns} 回合内完成战略目标，行动超时。`,
    };
  }

  return { outcome: "ongoing" };
}

export function moveUnit(state: GameState, unitUid: string, target: AxialCoord): GameState {
  if (state.outcome !== "ongoing") return state;
  const unitIdx = state.units.findIndex((u) => u.uid === unitUid);
  if (unitIdx === -1) return state;
  const unit = state.units[unitIdx];
  if (unit.acted || unit.hasMoved) return state;

  const tileMap = indexTiles(state.tiles);
  const reachable = getReachableHexes(unit, tileMap, state.units, state.scenario);
  if (!reachable.has(coordKey(target.q, target.r))) return state;

  const newUnits = state.units.map((u, idx) =>
    idx === unitIdx ? { ...u, q: target.q, r: target.r, hasMoved: true } : u
  );

  const targetTile = tileMap.get(coordKey(target.q, target.r));
  const canCapture = seizesGround(unit.defId);

  let newTiles = state.tiles;
  let capturedCity: HexTile | null = null;

  if (
    canCapture &&
    targetTile &&
    (targetTile.terrain === "city" || targetTile.terrain === "shelter") &&
    !targetTile.razed &&
    canSeizeFrom(state.scenario, targetTile.owner, unit.faction)
  ) {
    capturedCity = targetTile;
    newTiles = expandTerritoryAroundCity(state.tiles, targetTile, unit.faction);
    if (targetTile.terrain === "city") {
      const level = Math.max(baseCityTier(targetTile), cityLevel(targetTile) - 1) as 1 | 2 | 3 | 4;
      newTiles = newTiles.map(t => t.q === target.q && t.r === target.r ? { ...t, cityLevel: level } : t);
    }
  }

  const destroyed = canCapture && targetTile?.structure &&
    canEngage(state.scenario, targetTile.structure.faction, unit.faction)
    ? targetTile.structure : undefined;
  if (destroyed) newTiles = newTiles.map(t => {
    if (t.q !== target.q || t.r !== target.r) return t;
    const copy = { ...t }; delete copy.structure; return copy;
  });

  let nextState: GameState = {
    ...state,
    tiles: newTiles,
    units: newUnits,
  };

  // 护送撤离：要撤出去的部队走到撤离点就离开战场，记进离场名单（不算阵亡）
  const exit = state.scenario.objectives.find((o) => o.type === "evacuate" && o.targetUnitUids?.includes(unit.uid) &&
    o.targetCoords?.some((c) => c.q === target.q && c.r === target.r) &&
    (o.afterEventIds ?? []).every((id) => state.triggeredEvents.includes(id)));
  if (exit && unit.faction === state.scenario.playerFaction) {
    nextState = {
      ...nextState,
      units: nextState.units.filter((u) => u.uid !== unit.uid),
      surrenderedUids: [...(nextState.surrenderedUids ?? []), unit.uid],
      ...appendLog(nextState, `${unitLabel(state, unit)} 抵达${placeName(targetTile!)}，撤出了战场。`, friendlyTone(state, unit.faction)),
    };
  }

  if (destroyed) nextState = { ...nextState, ...appendLog(nextState,
    `${unitName(unit)} 拆毁了${factionDisplayName(state.scenario, destroyed.faction)}在${placeName(targetTile!)}的${STRUCTURE_DEFS[destroyed.kind].name}`,
    friendlyTone(state, unit.faction)) };

  if (capturedCity) {
    const chuguangBoost = unit.generalId === "chuguang" && unit.faction === state.scenario.playerFaction ? (GENERAL_DEFS.chuguang.skills.find(s => s.id === "admin_authority")?.values.captureRespawn ?? 0) : 0;
    const capMerit = unit.faction === state.scenario.playerFaction ? 25 : 0;
    const logUpdate = appendLog(
      nextState,
      `${unitLabel(state, unit)} 攻占 ${capturedCity.label ?? "据点"} 并扩张周边疆域！`,
      friendlyTone(state, unit.faction)
    );
    nextState = {
      ...nextState,
      earnedMerit: nextState.earnedMerit + capMerit,
      resources: {
        ...nextState.resources,
        respawnPoints: nextState.resources.respawnPoints + chuguangBoost,
      },
      ...logUpdate,
    };
    // 友军占下剧情据点同样触发剧情（军功仍只给玩家）
    if (isFriendlySide(state.scenario, unit.faction) && !state.scenario.conquest) {
      nextState = applyScenarioEvents(nextState, "capture", target);
    }
    // 征服模式：占的是首都，这个势力亡国
    if (state.scenario.conquest) {
      const annex = annexOnCapitalCapture(nextState.scenario, nextState.tiles, nextState.units, target, unit.faction, capturedCity.owner, nextState.turn);
      nextState = { ...nextState, scenario: annex.scenario, tiles: annex.tiles, units: annex.units,
        earnedMerit: nextState.earnedMerit + (annex.fallen && unit.faction === state.scenario.playerFaction ? 150 : 0) };
      for (const line of annex.logs) nextState = { ...nextState, ...appendLog(nextState, line, "system") };
    }
  }

  const evalRes = evaluateOutcome(
    nextState.scenario,
    nextState.tiles,
    nextState.units,
    nextState.turn,
    nextState.fallenRespawnPool,
    nextState.resources.respawnPoints,
    nextState.triggeredEvents,
    nextState.surrenderedUids,
    nextState.heldObjectiveIds
  );

  return settleOutcome(nextState, evalRes);
}

export function attackUnit(
  state: GameState,
  attackerUid: string,
  defenderUid: string
): { state: GameState; dealt: number; countered: number; defenderKilled: boolean } {
  if (state.outcome !== "ongoing") {
    return { state, dealt: 0, countered: 0, defenderKilled: false };
  }
  const attacker = state.units.find((u) => u.uid === attackerUid);
  const defender = state.units.find((u) => u.uid === defenderUid);
  // 同一边（玩家与友军、各敌对阵营之间）不能互相攻击
  if (!attacker || !defender || attacker.acted ||
      !canEngage(state.scenario, attacker.faction, defender.faction) ||
      attacker.dormant || defender.dormant) {
    return { state, dealt: 0, countered: 0, defenderKilled: false };
  }

  const aDef = UNIT_DEFS[attacker.defId];
  const dist = hexDistance(attacker, defender);
  if (!aDef || dist < aDef.rangeMin || dist > effectiveRange(attacker)) {
    return { state, dealt: 0, countered: 0, defenderKilled: false };
  }

  const tileMap = indexTiles(state.tiles);
  const res = resolveCombat(attacker, defender, tileMap, state.units, combatTechOf(state), combatSideOf(state.scenario));

  const newFallenPool = [...state.fallenRespawnPool];
  const enqueueFallen = (u: UnitInstance) => {
    const entry = fallenEntryFor(u, state.scenario.playerFaction);
    if (entry) newFallenPool.push(entry);
  };

  if (res.defenderKilled) enqueueFallen(defender);
  if (res.attackerKilled) enqueueFallen(attacker);

  const meritBonus =
    attacker.faction === state.scenario.playerFaction && res.defenderKilled
      ? defender.generalId
        ? 35
        : 10
      : 0;

  const extraAction = res.defenderKilled && !res.attackerKilled && !attacker.extraActionUsed && passiveValue(attacker, "extraAction") > 0;
  const suppression = Math.min(.8, passiveValue(attacker, "suppression"));
  const counterSuppression = Math.min(.8, passiveValue(defender, "suppression"));
  const newUnits = state.units
    .map((u) => {
      if (u.uid === attacker.uid) {
        return {
          ...u,
          hp: res.attackerHpAfter,
          morale: res.attackerMoraleAfter,
          acted: !extraAction,
          hasMoved: extraAction ? false : u.hasMoved,
          extraActionUsed: u.extraActionUsed || extraAction,
          ...(res.defenderDamageDealt > 0 && counterSuppression > 0 ? {
            suppression: Math.max(u.suppression ?? 0, counterSuppression), suppressionFresh: true } : {}),
          veterancy:
            res.defenderKilled && u.veterancy < 3
              ? ((u.veterancy + 1) as 0 | 1 | 2 | 3)
              : u.veterancy,
        };
      }
      if (u.uid === defender.uid) {
        return {
          ...u,
          hp: res.defenderHpAfter,
          morale: res.defenderMoraleAfter,
          ...(res.attackerDamageDealt > 0 && suppression > 0 ? {
            suppression: Math.max(u.suppression ?? 0, suppression), suppressionFresh: true } : {}),
        };
      }
      return u;
    })
    .filter((u) => u.hp > 0);

  const aName = unitName(attacker);
  const dName = unitName(defender, "敌军");
  const killNote = res.defenderKilled ? "（歼灭！）" : "";
  const counterNote = res.defenderDamageDealt > 0 ? `，受反击 -${res.defenderDamageDealt}` : "";
  const logUpdate = appendLog(
    state,
    `${attacker.faction === ALLY ? `${alliesName(state.scenario)}的` : ""}${aName} 打击 ${dName} 造成 -${res.attackerDamageDealt}${killNote}${counterNote}`,
    friendlyTone(state, attacker.faction)
  );

  const evalRes = evaluateOutcome(
    state.scenario,
    state.tiles,
    newUnits,
    state.turn,
    newFallenPool,
    state.resources.respawnPoints,
    state.triggeredEvents,
    state.surrenderedUids,
    state.heldObjectiveIds
  );

  return {
    state: settleOutcome(
      {
        ...state,
        units: newUnits,
        fallenRespawnPool: newFallenPool,
        earnedMerit: state.earnedMerit + meritBonus,
        ...logUpdate,
      },
      evalRes
    ),
    dealt: res.attackerDamageDealt,
    countered: res.defenderDamageDealt,
    defenderKilled: res.defenderKilled,
  };
}

/**
 * 获取当前可用于委派到任意己方无将领部队的空闲将领列表
 */
export function getAvailablePlayerGenerals(state: GameState): string[] {
  const player = state.scenario.playerFaction;
  // 选过将的局只能用选上的将领；旧存档按本关可委派名单
  const allowed = state.deployment
    ? new Set(state.deployment.generalIds)
    : state.scenario.allowedGeneralIds ? new Set(state.scenario.allowedGeneralIds) : null;
  const activeIds = new Set(
    state.units.filter((u) => u.hp > 0 && u.generalId).map((u) => u.generalId!)
  );
  const fallenIds = new Set(
    state.fallenRespawnPool.filter((f) => f.generalId).map((f) => f.generalId!)
  );
  // 稍后由剧情刷出或倒戈加入的将领先预留，避免同一将领出现两次
  const reservedIds = new Set(
    (state.scenario.events ?? [])
      .filter((e) => !state.triggeredEvents.includes(e.id))
      .flatMap((e) => [
        ...(e.spawnUnits ?? []).map((u) => u.generalId),
        e.defectToFaction === player ? e.defectGeneralId : undefined,
      ])
      .filter((id): id is string => !!id)
  );

  // 被剧情带离战场的将领（重伤下线、随部队撤走）不回到名单里
  const withdrawnIds = new Set(state.withdrawnGeneralIds ?? []);

  return Object.values(GENERAL_DEFS)
    .filter(
      (g) =>
        g.faction === player &&
        !withdrawnIds.has(g.id) &&
        !ALLY_GENERAL_IDS.has(g.id) &&
        (!allowed || allowed.has(g.id)) &&
        !activeIds.has(g.id) &&
        !fallenIds.has(g.id) &&
        !reservedIds.has(g.id)
    )
    .map((g) => g.id);
}

/**
 * 这支部队现在能否换将：不能时返回原因。
 * 撤下原将领会同时减去他带来的军衔生命加成；剩余生命不超过这部分加成时不许换，
 * 否则生命会被压到 1 再加回新将领的加成，来回换将就能白白回血。
 */
export function generalChangeBlockReason(state: GameState, unitUid: string): string | null {
  if (state.outcome !== "ongoing") return "战斗已结束";
  const unit = state.units.find((u) => u.uid === unitUid);
  if (!unit || unit.hp <= 0) return "部队不存在";
  if (unit.faction !== state.scenario.playerFaction) return "只能给我方部队委派将领";
  if (unit.generalId && lockedGeneralIds(state.scenario).includes(unit.generalId)) return `${GENERAL_DEFS[unit.generalId]?.name ?? "他"}是本关剧情主将，不能换下`;
  if (unit.generalId && unit.hp <= (getGeneralRankHpBonus(unit.generalRank) + (unit.generalHpBonus ?? 0))) return "部队伤势过重，无法换将";
  const cap = state.deployment?.cap;
  if (!unit.generalId && cap != null && generalsInPlay(state).length >= cap) return `本局同时带兵的将领已满（${cap} 名），只能换将`;
  return null;
}

/**
 * 占委派名额的我方将领：场上部队的将领，加上阵亡后带着将领等复活的部队；锁定的剧情主将不算。
 * 委派上限按这个数算；剧情中途到场、复活归队的将领照常上场，只是满员时不能再委派新人。
 */
export function generalsInPlay(state: GameState): string[] {
  const player = state.scenario.playerFaction;
  const locked = new Set(lockedGeneralIds(state.scenario));
  const ids = [
    ...state.units.filter((u) => u.faction === player && u.hp > 0 && u.generalId).map((u) => u.generalId!),
    ...state.fallenRespawnPool.filter((f) => f.generalId).map((f) => f.generalId!),
  ];
  return [...new Set(ids)].filter((id) => !locked.has(id));
}

/**
 * 《世征4》将领自由委派：向己方部队指派空闲将领（同步继承局外军衔生命加成）。
 * 部队已有将领时为换将：原将领回到待命名单，他的军衔生命加成随之撤走。
 */
export function assignGeneralToUnit(
  state: GameState,
  unitUid: string,
  generalId: string,
  hqProgression?: HqProgression
): GameState {
  if (generalChangeBlockReason(state, unitUid)) return state;
  const gen = GENERAL_DEFS[generalId];
  if (!gen || gen.faction !== state.scenario.playerFaction) return state;

  const available = getAvailablePlayerGenerals(state);
  if (!available.includes(generalId)) return state;

  const target = state.units.find((u) => u.uid === unitUid)!;
  const oldGen = target.generalId ? GENERAL_DEFS[target.generalId] : undefined;
  const oldBonusHp = target.generalId ? getGeneralRankHpBonus(target.generalRank) + (target.generalHpBonus ?? 0) : 0;

  const gRank = ((hqProgression ?? state.hqProgression)?.generalRanks[generalId] ?? 1) as GeneralRank;
  const bonusHp = getGeneralRankHpBonus(gRank);
  const hq = hqProgression ?? state.hqProgression;
  const skillLevel = hq ? getGeneralSkillLevel(hq, generalId) : 1;
  const generalHpBonus = Math.round((target.maxHp - oldBonusHp + bonusHp) * passiveValue({ ...target, generalId, skillLevel, campaignEffects: {} }, "hp"));

  const newUnits = state.units.map((u) =>
    u.uid === unitUid
      ? {
          ...u,
          generalId,
          generalRank: gRank,
          skillLevel,
          generalHpBonus,
          campaignEffects: campaignEffects((state.hqProgression ?? hq)?.techLevels, unitBranch(UNIT_DEFS[u.defId]), true),
          hp: u.hp - oldBonusHp + bonusHp + generalHpBonus,
          maxHp: u.maxHp - oldBonusHp + bonusHp + generalHpBonus,
        }
      : u
  );
  const targetName = unitName(target);
  const logUpdate = appendLog(
    state,
    oldGen
      ? `将领换防：${gen.name} 接替 ${oldGen.name} 指挥 ${targetName}，${oldGen.name} 回到待命名单。`
      : `将领委派：${gen.name} 已空降接管 ${targetName} 指挥权！`,
    "alliance"
  );

  return {
    ...state,
    units: newUnits,
    ...logUpdate,
  };
}

/** 据点出兵的落位：陆军、空军落在据点格（须空着）；舰船只能从靠水的据点下水，落到据点旁第一个空着的水格 */
export function sitePlacement(state: GameState, defId: string, coord: AxialCoord): AxialCoord | null {
  const occupied = (q: number, r: number) => state.units.some((u) => u.q === q && u.r === r && u.hp > 0);
  if (UNIT_DEFS[defId]?.category !== "naval") {
    if (!occupied(coord.q, coord.r)) return { q: coord.q, r: coord.r };
    // 纪年征服：城里站着守军时，新兵出在城边自家的空地上
    if (!state.scenario.conquest) return null;
    const site = state.tiles.find((x) => x.q === coord.q && x.r === coord.r);
    for (const n of hexNeighbors(coord)) {
      const t = state.tiles.find((x) => x.q === n.q && x.r === n.r);
      if (t && site && t.owner === site.owner && TERRAIN_STYLES[t.terrain].passableGround && t.terrain !== "mountain" && !occupied(n.q, n.r)) return { q: n.q, r: n.r };
    }
    return null;
  }
  for (const n of hexNeighbors(coord)) {
    const t = state.tiles.find((x) => x.q === n.q && x.r === n.r);
    if (t && (t.terrain === "river" || t.terrain === "bridge") && !occupied(n.q, n.r)) return { q: n.q, r: n.r };
  }
  return null;
}

/** 据点旁有没有水格（舰船能不能从这里下水，不看水格当前是否被占） */
export function siteTouchesWater(state: GameState, coord: AxialCoord): boolean {
  return hexNeighbors(coord).some((n) => {
    const t = state.tiles.find((x) => x.q === n.q && x.r === n.r);
    return !!t && (t.terrain === "river" || t.terrain === "bridge");
  });
}

export function recruitUnit(state: GameState, defId: string, coord: AxialCoord): GameState {
  if (state.outcome !== "ongoing") return state;
  const def = UNIT_DEFS[defId];
  if (!def || def.isElite) return state;
  // 唯一单位只有征服模式国策解锁的特殊兵种能造（有同时在场上限）
  const special = !!state.scenario.conquest && SPECIAL_UNIT_IDS.has(defId);
  if (UNIQUE_UNIT_IDS.has(defId) && !special) return state;
  if (special && specialBlockReason(state, state.scenario.playerFaction, defId)) return state;
  const cost = state.scenario.conquest ? conquestUnitCost(state.scenario, state.scenario.playerFaction, defId) : { coins: def.costCoins, alloy: def.costAlloy };

  const tile = state.tiles.find((t) => t.q === coord.q && t.r === coord.r);
  if (!tile || tile.owner !== state.scenario.playerFaction) return state;
  if (tile.terrain !== "shelter" && tile.terrain !== "city") return state;

  const spot = sitePlacement(state, defId, coord);
  if (!spot) return state;

  if (state.resources.coins < cost.coins || state.resources.alloy < cost.alloy) {
    return state;
  }

  const newUnit: UnitInstance = {
    uid: `u-rec-${state.nextSeq}`,
    defId,
    faction: state.scenario.playerFaction,
    q: spot.q,
    r: spot.r,
    hp: def.maxHp,
    maxHp: def.maxHp,
    morale: "normal",
    veterancy: 0,
    hasMoved: true,
    acted: true,
  };

  const logUpdate = appendLog(
    state,
    `在 ${tile.label ?? "己方据点"} 整备部署了新的 ${def.name}。`,
    "alliance"
  );

  return {
    ...state,
    resources: {
      ...state.resources,
      coins: state.resources.coins - cost.coins,
      alloy: state.resources.alloy - cost.alloy,
    },
    units: [...state.units, preparePassives(newUnit, state.hqProgression)],
    ...logUpdate,
  };
}

/**
 * 部署独立特种精英兵种（继承局外司令部军功强化等级 Lv.1~5）
 */
export function deployEliteUnit(
  state: GameState,
  eliteDefId: string,
  coord: AxialCoord,
  hqProgression?: HqProgression
): GameState {
  if (state.outcome !== "ongoing") return state;
  const def = UNIT_DEFS[eliteDefId];
  if (!def || !def.isElite) return state;
  if ((state.eliteCooldowns[eliteDefId] ?? 0) > 0) return state;

  const tile = state.tiles.find((t) => t.q === coord.q && t.r === coord.r);
  if (!tile || tile.owner !== state.scenario.playerFaction) return state;
  if (tile.terrain !== "shelter" && tile.terrain !== "city") return state;

  const spot = sitePlacement(state, eliteDefId, coord);
  if (!spot) return state;

  const techCost = def.eliteCostTech ?? 100;
  if (
    state.resources.coins < def.costCoins ||
    state.resources.alloy < def.costAlloy ||
    state.resources.tech < techCost
  ) {
    return state;
  }

  const eliteLv = hqProgression?.eliteLevels[eliteDefId] ?? 1;
  const scaledHp = Math.round(def.maxHp * getEliteHpMultiplier(eliteLv));

  const eliteUnit: UnitInstance = {
    uid: `u-elite-${state.nextSeq}`,
    defId: eliteDefId,
    faction: state.scenario.playerFaction,
    q: spot.q,
    r: spot.r,
    hp: scaledHp,
    maxHp: scaledHp,
    morale: "high",
    veterancy: 1,
    eliteLevel: eliteLv,
    hasMoved: false,
    acted: false, // 特种精锐落地当回合即可突击！
  };

  const logUpdate = appendLog(
    state,
    `特种王牌空降！${def.name}（Lv.${eliteLv}）已在 ${tile.label ?? "前线据点"} 完成战备！`,
    "alliance"
  );

  return {
    ...state,
    resources: {
      ...state.resources,
      coins: state.resources.coins - def.costCoins,
      alloy: state.resources.alloy - def.costAlloy,
      tech: state.resources.tech - techCost,
    },
    units: [...state.units, preparePassives(eliteUnit, state.hqProgression)],
    eliteCooldowns: {
      ...state.eliteCooldowns,
      [eliteDefId]: def.eliteCooldownTurns ?? 3,
    },
    ...logUpdate,
  };
}

export function respawnFallenUnit(
  state: GameState,
  fallenUid: string,
  coord: AxialCoord,
  hqProgression?: HqProgression
): GameState {
  if (state.outcome !== "ongoing") return state;
  const entryIdx = state.fallenRespawnPool.findIndex((f) => f.uid === fallenUid);
  if (entryIdx === -1) return state;
  const entry = state.fallenRespawnPool[entryIdx];
  const def = UNIT_DEFS[entry.defId];
  if (!def) return state;

  const tile = state.tiles.find((t) => t.q === coord.q && t.r === coord.r);
  // 只有 404 的玩家会重连；支线里玩家扮演的军团等占了避难所也不能复活
  if (!playerCanRespawn({ ...state.scenario, tiles: state.tiles }) || !tile || tile.owner !== state.scenario.playerFaction || tile.terrain !== "shelter") {
    return state;
  }

  const spot = sitePlacement(state, entry.defId, coord);
  if (!spot) return state;

  if (
    state.resources.respawnPoints < entry.respawnCostPoints ||
    state.resources.coins < entry.respawnCostCoins
  ) {
    return state;
  }

  const hq = hqProgression ?? state.hqProgression;
  const eliteLv = def.isElite ? hq?.eliteLevels[entry.defId] ?? 1 : undefined;
  const gRank = entry.generalId
    ? ((hq?.generalRanks[entry.generalId] ?? 1) as GeneralRank)
    : undefined;
  // 将领技能等级随将领走：复活后照旧按局外升级的等级结算
  const skillLevel = entry.generalId && hq ? getGeneralSkillLevel(hq, entry.generalId) : undefined;
  const scaledHp =
    Math.round(def.maxHp * (eliteLv ? getEliteHpMultiplier(eliteLv) : 1)) +
    (gRank ? getGeneralRankHpBonus(gRank) : 0);

  const revived: UnitInstance = {
    uid: `${entry.uid}-r${state.nextSeq}`,
    defId: entry.defId,
    faction: state.scenario.playerFaction,
    q: spot.q,
    r: spot.r,
    hp: scaledHp,
    maxHp: scaledHp,
    morale: "high",
    generalId: entry.generalId,
    generalRank: gRank,
    ...(skillLevel && skillLevel > 1 ? { skillLevel } : {}),
    veterancy: entry.veterancy,
    eliteLevel: eliteLv,
    hasMoved: false,
    acted: false,
  };

  const newPool = state.fallenRespawnPool.filter((_, i) => i !== entryIdx);
  const logUpdate = appendLog(
    state,
    `第四天灾重连成功！${def.name} 已从 ${tile.label ?? "404避难所"} 培养槽上线！`,
    "alliance"
  );

  return {
    ...state,
    resources: {
      ...state.resources,
      respawnPoints: state.resources.respawnPoints - entry.respawnCostPoints,
      coins: state.resources.coins - entry.respawnCostCoins,
    },
    units: [...state.units, preparePassives(revived, state.hqProgression ?? hq)],
    fallenRespawnPool: newPool,
    ...logUpdate,
  };
}

export function advanceTurnAndIncome(state: GameState): GameState {
  if (state.outcome !== "ongoing") return state;
  const nextTurn = state.turn + 1;
  const player = state.scenario.playerFaction;

  let addedCoins = 0;
  let addedAlloy = 0;
  for (const t of state.tiles) {
    if (t.owner === player) {
      const income = tileIncome(t);
      addedCoins += income.coins;
      addedAlloy += income.alloy;
    }
  }
  // 征服模式一局很长，404 的复活点每回合 +1（战役里每两回合 +1）
  const addedRespawn = state.scenario.conquest || nextTurn % 2 === 0 ? 1 : 0;

  // 赫娅生物稳态：每回合恢复自身与周围1格友军10%生命
  const heyaUnits = state.units.filter((u) => u.generalId === "heya" && u.hp > 0);
  const depots = state.tiles.filter(t => t.structure?.kind === "depot");
  let supplied = 0;
  const refreshedUnits = state.units.map((u) => {
    let hp = u.hp;
    if (hp > 0 && depots.some(t => t.structure!.faction === u.faction && hexDistance(t, u) <= 1)) {
      hp = Math.min(u.maxHp, hp + Math.round(u.maxHp * 0.1));
      if (hp > u.hp) supplied++;
    }
    const heyaNear = heyaUnits.filter((h) => hexDistance(h, u) <= 1);
    if (isFriendlySide(state.scenario, u.faction) && heyaNear.length) {
      const heal = Math.max(...heyaNear.map((h) => (GENERAL_DEFS[h.generalId!].skills.find(s => s.id === "bio_regen")?.values.heal ?? 0) * skillScale(h.skillLevel)));
      hp = Math.min(u.maxHp, hp + Math.round(u.maxHp * heal));
    }
    hp = Math.min(u.maxHp, hp + (hp > 0 && !u.dormant ? Math.round(u.maxHp * passiveValue(u, "turnHeal")) : 0));
    return {
      ...u,
      hp,
      ...(u.extraActionUsed !== undefined ? { extraActionUsed: false } : {}),
      ...(u.suppression !== undefined ? { suppression: u.suppressionFresh ? u.suppression : undefined, suppressionFresh: false } : {}),
      hasMoved: false,
      acted: false,
    };
  });

  const nextCooldowns: Record<string, number> = {};
  for (const [k, cd] of Object.entries(state.eliteCooldowns)) {
    if (cd > 1) nextCooldowns[k] = cd - 1;
  }

  const newResources = {
    coins: state.resources.coins + addedCoins,
    alloy: state.resources.alloy + addedAlloy,
    tech: state.resources.tech + (state.scenario.conquest ? techIncome(state.tiles, player) : 18),
    respawnPoints: Math.min(20, state.resources.respawnPoints + addedRespawn),
  };

  let nextState: GameState = {
    ...state,
    turn: nextTurn,
    activeFaction: player,
    resources: newResources,
    units: refreshedUnits,
    eliteCooldowns: nextCooldowns,
  };
  if (supplied) nextState = { ...nextState,
    ...appendLog(nextState, `补给站为 ${supplied} 支部队恢复了生命`, "system") };
  // 征服模式：各 AI 势力也按城收钱、攒科技点
  if (nextState.scenario.conquest) {
    const upkeep = conquestUpkeep(nextState.scenario, nextState.tiles, nextState.enemyFunds ?? {});
    nextState = { ...nextState, scenario: upkeep.scenario, enemyFunds: upkeep.enemyFunds };
    nextState = advanceFocusTurn(nextState);
  }

  const logUpdate = appendLog(
    nextState,
    `第 ${nextTurn} 回合开始：据点产出 +${addedCoins} 银币 / +${addedAlloy} 合金${addedRespawn && playerCanRespawn(state.scenario) ? " / +1 复活点" : ""}。`,
    "system"
  );
  nextState = { ...nextState, ...logUpdate };
  nextState = applyScenarioEvents(nextState, "turn");

  const evalRes = evaluateOutcome(
    nextState.scenario,
    nextState.tiles,
    nextState.units,
    nextState.turn,
    nextState.fallenRespawnPool,
    nextState.resources.respawnPoints,
    nextState.triggeredEvents,
    nextState.surrenderedUids,
    nextState.heldObjectiveIds
  );

  return settleOutcome(nextState, evalRes);
}
