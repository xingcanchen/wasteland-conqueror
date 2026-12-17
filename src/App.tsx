import { objectiveUnitMarks, type ObjectiveMark } from "./engine/objectiveMarks";
import { useEffect, useMemo, useRef, useState } from "react";
import { preloadSpriteAssets } from "./assets/assetLoader";
import { CampaignHall, hallFocusOnStage, type HallFocus } from "./components/CampaignHall";
import { CommandDock } from "./components/CommandDock";
import { DialogueOverlay } from "./components/DialogueOverlay";
import { ScenarioBriefDrawer } from "./components/ScenarioBriefDrawer";
import { BattleActionModal } from "./components/BattleActionModal";
import { MapHints } from "./components/MapHints";
import { SelectionActionBar, type BattleModalKind } from "./components/SelectionActionBar";
import { SaveLoadModal, SettingsModal } from "./components/SystemModals";
import { TacticalFeed } from "./components/TacticalFeed";
import { ConquestPanel } from "./components/ConquestPanel";
import { ConquestSetup } from "./components/ConquestSetup";
import { conquestScenarioById } from "./data/conquest";
import type { ConquestScenarioDef } from "./data/conquest/types";
import { createConquestGameState } from "./engine/conquest/setup";
import { conquestMerit, playerDeclareWar, researchGeneration, settleConquest, STORAGE_CONQUEST_CLEARS_KEY } from "./engine/conquest/actions";
import { nationOf } from "./engine/conquest/rules";
import { startFocus } from "./engine/conquest/focus";
import { betrayAlly, dissolveAlliance, playerAnswerOffer, playerProposeAlliance, playerProposeCeasefire } from "./engine/conquest/diplomacy";
import { TitleScreen } from "./components/TitleScreen";
import { TopHudBar } from "./components/TopHudBar";
import { TurnBanner } from "./components/TurnBanner";
import { UNIT_DEFS } from "./data/roster";
import { CAMPAIGN_BLUEPRINTS, CAMPAIGN_FACTION_LINES, nextPlayableStageId } from "./data/campaignCatalog";
import { CAMPAIGN_SCENARIOS } from "./data/scenarios";
import { hasActiveAllies, runAlliesAiTurn, runEnemyAiTurn, stepSingleAllyAi, stepSingleEnemyAi } from "./engine/ai";
import { alliesName, canEngage, combatSideOf } from "./engine/sides";
import { previewCombat } from "./engine/combat";
import {
  DIFFICULTIES,
  STORAGE_DIFFICULTY_KEY,
  freshScenarioFor,
  loadDifficultyProgress,
  recordDifficultyClear,
  saveDifficultyProgress,
  scenarioDifficulty,
  type DifficultyId,
  type DifficultyProgress,
} from "./engine/difficulty";
import {
  buildStructure,
  cityLevel,
  combatTechOf,
  demolishStructure,
  researchTech,
  STRUCTURE_DEFS,
  TECH_LINES,
  techLevelsOf,
  upgradeCity,
} from "./engine/development";
import { TIER_NUMERAL } from "./data/settlements";
import {
  advanceTurnAndIncome,
  assignGeneralToUnit,
  battleStars,
  attackUnit,
  createInitialGameState,
  deployEliteUnit,
  generalChangeBlockReason,
  getAvailablePlayerGenerals,
  indexTiles,
  moveUnit,
  recruitUnit,
  respawnFallenUnit,
  siteTouchesWater,
  continueAfterVictory,
  openOptionalObjectives,
  settleLockedVictory,
  type GameState,
} from "./engine/gameState";
import {
  awardBattleMerit,
  DEFAULT_HQ_PROGRESSION,
  FREE_RECRUITS_AFTER_STAGE,
  grantStageRecruits,
  hqGeneralIds,
  loadHqProgression,
  migrateHqProgression,
  promoteGeneralWithMerit,
  recruitGeneralWithMerit,
  saveHqProgression,
  STARTING_RECRUITS,
  grantClearedLineRecruits,
  upgradeEliteWithMerit,
  upgradeSkillWithMerit,
  purchaseCampaignTech,
} from "./engine/progression";
import { advanceCleared, migrateUnlockV1, unlockedOrderOnLine, type ClearedByLine } from "./engine/campaignProgress";
import { GENERAL_DEFS } from "./data/roster";
import {
  CONQUEST_SAVES_STORAGE_KEY,
  deleteSaveSlot,
  getLatestSaveSlot,
  loadAllSaveSlots,
  restoreSaveState,
  SAVES_STORAGE_KEY,
  saveKindOf,
  saveToSlot,
  type BattleSaveSlot,
  type SaveKind,
  type SaveSlotId,
} from "./engine/saveSystem";
import { loadGameSettings, saveGameSettings, type GameSettings } from "./engine/settings";
import { getAttackFxKind } from "./renderer/attackFx";
import { audio } from "./audio/audioEngine";
import { hallMusic } from "./audio/soundManifest";
import { battleMusic } from "./audio/battleMusic";
import { battleCues, battleIsTense, selectSound } from "./audio/battleCues";
import { isTesterMode, profileKey, setTesterMode, TESTER_UNLOCKED_ORDER, withTesterPerks } from "./engine/testerMode";
import { coordKey } from "./engine/hexMath";
import { getReachableHexes } from "./engine/pathfinding";
import { nextReadyUnit, readyUnits } from "./engine/readiness";
import { FACTION_COLORS } from "./styles/palette";
import type {
  AiSpeedMode,
  AxialCoord,
  CampaignLineId,
  FactionId,
  HqProgression,
  ScenarioDef,
  StructureKind,
  TechLine,
  UnitInstance,
} from "./engine/types";
import {
  HexMapCanvasRenderer,
  type CameraState,
  type CombatEffect,
  type FloatingText,
  type SelectionReaction,
} from "./renderer/HexMapCanvas";

const STORAGE_STARS_KEY = "wc404_campaign_stars_v1";
/** 每条战役线最远通关的关卡 id（v2）；v1 存的是“解锁到第 N 关”，第一次读到时迁移过来，原键不动 */
const STORAGE_UNLOCK_BY_LINE_KEY = "wc404_campaign_unlock_by_line_v2";
const LEGACY_UNLOCK_BY_LINE_KEY = "wc404_campaign_unlock_by_line_v1";

/** 胜利结算的局外军功：基础 120 + 每星 30 + 战场军功，再乘难度倍率 */
function battleMeritReward(state: GameState): number {
  const base = 120 + battleStars(state) * 30 + state.earnedMerit;
  return Math.round(base * DIFFICULTIES[scenarioDifficulty(state.scenario)].meritMult);
}

/** 这次结算还要发的军功：继续作战补次要目标的，减掉第一次胜利时已经发过的 */
function battleMeritDue(state: GameState): number {
  if (state.scenario.conquest) return conquestMerit(state);
  return Math.max(0, battleMeritReward(state) - (state.victoryLock?.meritAwarded ?? 0));
}

const CAMPAIGN_LINE_IDS: CampaignLineId[] = ["alliance", "legion", "tech_navy", "adversaries"];

function loadClearedByLine(): ClearedByLine {
  try {
    const raw = localStorage.getItem(profileKey(STORAGE_UNLOCK_BY_LINE_KEY));
    if (raw) return JSON.parse(raw) ?? {};
    const legacy = localStorage.getItem(profileKey(LEGACY_UNLOCK_BY_LINE_KEY));
    if (!legacy) return {};
    const migrated = migrateUnlockV1(JSON.parse(legacy) ?? {}, CAMPAIGN_SCENARIOS);
    localStorage.setItem(profileKey(STORAGE_UNLOCK_BY_LINE_KEY), JSON.stringify(migrated));
    return migrated;
  } catch {
    return {};
  }
}

/** 开局镜头：纪年征服地图很大，对准玩家首都；战役关卡整张图放进画面 */
function startCamera(renderer: HexMapCanvasRenderer, state: GameState | null): CameraState {
  const def = renderer.getDefaultCamera();
  const cap = state?.scenario.conquest ? nationOf(state.scenario, state.scenario.playerFaction)?.capital : null;
  return cap ? renderer.cameraFocusedOn(cap, { ...def, zoom: 0.8 }) : def;
}

/** 各敌对势力整场累计生产的部队数之和 */
function totalProduced(state: GameState): number {
  return Object.values(state.enemyProducedCount ?? {}).reduce((sum, n) => sum + (n ?? 0), 0);
}


export function App() {
  const [screen, setScreen] = useState<"title" | "hall" | "battle" | "conquest">("title");
  const [hallInitialTab, setHallInitialTab] = useState<"campaigns" | "hq">("campaigns");
  // 大厅当前在哪一页：选关页按阵营线放音乐，司令部、战役科技放司令部音乐
  const [hallTab, setHallTab] = useState<"campaigns" | "hq" | "tech">("campaigns");
  /** 进大厅时停在哪一页：音乐当场就跟着这一页，不会先放一下上次那页的曲子 */
  const openHallTab = (tab: "campaigns" | "hq") => {
    setHallInitialTab(tab);
    setHallTab(tab);
  };
  // 大厅停在哪（阵营线、战区、关）：从战斗回来、点“下一关”时回到对应阵营线，不再总是跳回联盟
  const [hallFocus, setHallFocus] = useState<HallFocus>({ lineId: "alliance", view: "global" });
  /** 回到战役大厅，停在某一关的备战界面（它所在阵营线的战区图） */
  const openHallAtStage = (stageId: string) => {
    if (aiTimerRef.current !== null) window.clearTimeout(aiTimerRef.current);
    setIsAiPlaying(false);
    setHallFocus(hallFocusOnStage(stageId));
    openHallTab("campaigns");
    setScreen("hall");
  };
  const [activeScenario, setActiveScenario] = useState<ScenarioDef | null>(
    CAMPAIGN_SCENARIOS[0] ?? null
  );
  // 测试者模式（封面点楚光的耳麦进入）：用单独的测试档，全部关卡和难度可玩、将领全部入伍、军功不限
  const [testerMode] = useState(isTesterMode);
  const switchTesterMode = (on: boolean) => {
    setTesterMode(on);
    window.location.reload();
  };
  const [clearedByLine, setClearedByLine] = useState<ClearedByLine>(loadClearedByLine);
  const unlockedOrderByLine = useMemo(
    () =>
      Object.fromEntries(
        CAMPAIGN_LINE_IDS.map((line) => [
          line,
          testerMode ? TESTER_UNLOCKED_ORDER : unlockedOrderOnLine(line, clearedByLine, CAMPAIGN_SCENARIOS),
        ])
      ) as Record<CampaignLineId, number>,
    [clearedByLine, testerMode]
  );
  const [starsByScenario, setStarsByScenario] = useState<Record<string, number>>(() => {
    try {
      return JSON.parse(localStorage.getItem(profileKey(STORAGE_STARS_KEY)) || "{}");
    } catch {
      return {};
    }
  });

  // 每关每档难度的最好星级；老存档只有总星级，按萌新通关迁移
  const [difficultyProgress, setDifficultyProgress] = useState<DifficultyProgress>(() =>
    loadDifficultyProgress(starsByScenario)
  );

  // 旧司令部存档第一次读到时补齐入伍名单（开局三人 + 已通关该发的 + 升过军衔的）；
  // 阵营线的将领进司令部以前打过的阵营线关卡，也把该发的人补上
  const [hqProgression, setHqProgression] = useState<HqProgression>(() => {
    const loaded = loadHqProgression();
    if (testerMode) return withTesterPerks(loaded, hqGeneralIds());
    const cleared = (alliance: boolean) => CAMPAIGN_SCENARIOS.filter(
      (s) => ((s.campaignLine ?? "alliance") === "alliance") === alliance && (starsByScenario[s.id] ?? 0) > 0
    ).map((s) => s.id);
    const migrated = grantClearedLineRecruits(loaded.recruited ? loaded : migrateHqProgression(loaded, cleared(true)), cleared(false));
    if (migrated !== loaded) saveHqProgression(migrated);
    return migrated;
  });
  // 测试档：军功花掉就补满，重置进度后将领也照样全部入伍
  useEffect(() => {
    if (!testerMode) return;
    const topped = withTesterPerks(hqProgression, hqGeneralIds());
    if (topped === hqProgression) return;
    saveHqProgression(topped);
    setHqProgression(topped);
  }, [testerMode, hqProgression]);
  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  // 战役和纪年征服的存档分开放，互不覆盖
  const [saveSlotsByKind, setSaveSlotsByKind] = useState<Record<SaveKind, Partial<Record<SaveSlotId, BattleSaveSlot>>>>(() => ({
    campaign: loadAllSaveSlots("campaign"),
    conquest: loadAllSaveSlots("conquest"),
  }));
  /** 不在战场时，存档弹窗显示哪一类存档 */
  const [savesKind, setSavesKind] = useState<SaveKind>("campaign");
  const storeSave = (slotId: SaveSlotId, state: GameState, coord: AxialCoord | null) =>
    setSaveSlotsByKind((prev) => ({ ...prev, [saveKindOf(state)]: saveToSlot(slotId, state, coord) }));
  /** 纪年征服：势力与外交面板 */
  const [conquestOpen, setConquestOpen] = useState(false);
  /** 纪年征服通关记录：剧本 id:势力 → 打通过的最高难度 */
  const [conquestClears, setConquestClears] = useState<Record<string, DifficultyId>>(() => {
    try {
      return JSON.parse(localStorage.getItem(profileKey(STORAGE_CONQUEST_CLEARS_KEY)) ?? "{}") ?? {};
    } catch {
      return {};
    }
  });
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [savesOpen, setSavesOpen] = useState(false);

  const meritAwardedForBattleRef = useRef(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<HexMapCanvasRenderer | null>(null);

  const [gameState, setGameState] = useState<GameState | null>(() =>
    CAMPAIGN_SCENARIOS[0]
      ? createInitialGameState(CAMPAIGN_SCENARIOS[0], loadHqProgression())
      : null
  );
  const gameStateRef = useRef(gameState);
  gameStateRef.current = gameState;

  const [moveUndoStack, setMoveUndoStack] = useState<
    Array<{ state: GameState; selectedCoord: AxialCoord | null }>
  >([]);

  const [camera, setCamera] = useState<CameraState>({ offsetX: 120, offsetY: 120, zoom: 1 });
  const [hoveredCoord, setHoveredCoord] = useState<AxialCoord | null>(null);
  const [selectedCoord, setSelectedCoord] = useState<AxialCoord | null>(() => {
    const first = CAMPAIGN_SCENARIOS[0]?.units.find(
      (u) => u.faction === CAMPAIGN_SCENARIOS[0].playerFaction
    );
    return first ? { q: first.q, r: first.r } : null;
  });
  const [activeAiCoord, setActiveAiCoord] = useState<AxialCoord | null>(null);

  const [briefOpen, setBriefOpen] = useState(false);
  /** 屏幕正中的操作弹窗；记下打开时选中的格子，选中别处后自动不再显示 */
  const [actionModal, setActionModal] = useState<{ kind: BattleModalKind; key: string } | null>(null);
  const [isAiPlaying, setIsAiPlaying] = useState(false);
  const aiTimerRef = useRef<number | null>(null);
  // 敌方回合开始时各敌对势力累计生产数之和，用于回合横幅提示本回合敌军新整备的部队
  const aiPhaseProducedRef = useRef(0);

  const showGrid = settings.showGrid;
  const showTerritory = settings.showTerritory;
  const showSupplyLines = settings.showSupplyLines;
  const aiSpeed = settings.aiSpeed;

  const updateSettings = (next: GameSettings) => {
    setSettings(next);
    saveGameSettings(next);
  };

  // 声音：三路音量跟设置走
  useEffect(() => {
    audio.setLevels({ music: settings.musicVolume, sfx: settings.sfxVolume, ui: settings.sfxVolume, muted: settings.muted });
  }, [settings.musicVolume, settings.sfxVolume, settings.muted]);

  // 界面上的按钮统一出点击声（禁用的按钮不响）
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const btn = (e.target as Element | null)?.closest?.("button");
      if (btn && !(btn as HTMLButtonElement).disabled) audio.play("ui_click");
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  // 背景音乐：主菜单、战役大厅（选关按阵营线换曲，司令部和战役科技另一首）、战斗（按关卡的地形和主题挑曲子，关键据点被逼近或回合快用完时换危急曲），打完由胜负乐句接上
  const battleTense = !!gameState && screen === "battle" && battleIsTense(gameState);
  const battleOver = !!gameState && gameState.outcome !== "ongoing";
  // 胜利界面上还能补的次要目标（第一次胜利时才给“继续作战”，继续作战后再结算的不再给）
  const victoryOpenOptionals = gameState && gameState.outcome === "victory" && !gameState.victoryLock
    ? openOptionalObjectives(gameState) : [];
  const handleContinueAfterVictory = () => {
    if (!gameState) return;
    const next = continueAfterVictory(gameState, battleMeritReward(gameState));
    if (next === gameState) return;
    // 第一次胜利的军功已经发过；最后结算时只补差额
    meritAwardedForBattleRef.current = false;
    setGameState(next);
  };
  const handleSettleVictory = () => {
    if (!gameState || isAiPlaying) return;
    setGameState(settleLockedVictory(gameState));
  };
  useEffect(() => {
    if (screen === "title") audio.playMusic("music_title");
    else if (screen === "hall") audio.playMusic(hallMusic(hallTab, hallFocus.lineId));
    else if (screen === "conquest") audio.playMusic(hallMusic("hq", "alliance"));
    else if (!gameState || battleOver) audio.playMusic(null);
    else {
      audio.playMusic(battleMusic(gameState.scenario, battleTense));
    }
  }, [screen, battleTense, battleOver, gameState?.scenario.id, hallTab, hallFocus.lineId]);

  // 战场音效：每一步（玩家操作、友军和敌军 AI 的每个动作）比较前后战局放对应的声音
  const lastSoundStateRef = useRef<GameState | null>(null);
  useEffect(() => {
    const prev = lastSoundStateRef.current;
    lastSoundStateRef.current = gameState;
    if (!prev || !gameState || screen !== "battle") return;
    for (const cue of battleCues(prev, gameState)) audio.play(cue.id, cue.delayMs);
  }, [gameState]);

  const [floatingTexts, setFloatingTexts] = useState<FloatingText[]>([]);
  const [combatEffects, setCombatEffects] = useState<CombatEffect[]>([]);
  const [selectionReaction, setSelectionReaction] = useState<SelectionReaction | null>(null);
  const [assetsTick, setAssetsTick] = useState(0);
  const [turnBanner, setTurnBanner] = useState<{
    title: string;
    subtitle: string;
    tone: "alliance" | "enemy" | "allies";
  } | null>(null);
  // 结束回合后先放友军回合，再放敌军回合
  const [aiPhase, setAiPhase] = useState<"allies" | "enemy">("enemy");
  const aiPhaseRef = useRef<"allies" | "enemy">("enemy");

  const dragRef = useRef<{ dragging: boolean; moved: boolean; lastX: number; lastY: number }>({
    dragging: false,
    moved: false,
    lastX: 0,
    lastY: 0,
  });
  const hasUserMovedCameraRef = useRef(false);
  const cameraPanRef = useRef<number | null>(null);
  // 镜头平移动画：拖动、滚轮、重置视角、换关卡时都要先停掉
  const stopCameraPan = () => {
    if (cameraPanRef.current !== null) {
      cancelAnimationFrame(cameraPanRef.current);
      cameraPanRef.current = null;
    }
  };


  const tileMap = useMemo(
    () => (gameState ? indexTiles(gameState.tiles) : new Map()),
    [gameState]
  );
  const unitMap = useMemo(() => {
    const map = new Map<string, UnitInstance>();
    if (!gameState) return map;
    for (const u of gameState.units) {
      if (u.hp > 0) map.set(coordKey(u.q, u.r), u);
    }
    return map;
  }, [gameState]);

  const availableGeneralIds = useMemo(
    () => (gameState ? getAvailablePlayerGenerals(gameState) : []),
    [gameState]
  );

  const pushFloatingText = (q: number, r: number, text: string, color: string) => {
    const item: FloatingText = {
      id: `${Date.now()}-${Math.random()}`,
      q,
      r,
      text,
      color,
      createdAt: Date.now(),
    };
    setFloatingTexts((prev) => [...prev.slice(-8), item]);
  };

  const pushCombatFx = (
    attackerUid: string,
    from: AxialCoord,
    to: AxialCoord,
    defId: string,
    killed: boolean
  ) => {
    if (!settings.enableAnimations) return;
    setCombatEffects((prev) => [
      ...prev.slice(-6),
      {
        id: `fx-${Date.now()}-${Math.random()}`,
        attackerUid,
        from,
        to,
        kind: getAttackFxKind(defId),
        killed,
        createdAt: Date.now(),
      },
    ]);
  };

  // 通关记录星级、解锁对应阵营下一关并结算局外军功
  useEffect(() => {
    if (!gameState || gameState.outcome !== "victory") return;
    // 纪年征服：发军功、记通关，不碰战役的星级和解锁
    if (gameState.scenario.conquest) {
      if (meritAwardedForBattleRef.current) return;
      meritAwardedForBattleRef.current = true;
      setHqProgression((prev) => awardBattleMerit(prev, conquestMerit(gameState)));
      const key = `${gameState.scenario.conquest.scenarioId}:${gameState.scenario.playerFaction}`;
      const diff = scenarioDifficulty(gameState.scenario);
      setConquestClears((prev) => {
        const order = ["rookie", "veteran", "hardcore"];
        if (prev[key] && order.indexOf(prev[key]) >= order.indexOf(diff)) return prev;
        const next = { ...prev, [key]: diff };
        try {
          localStorage.setItem(profileKey(STORAGE_CONQUEST_CLEARS_KEY), JSON.stringify(next));
        } catch {}
        return next;
      });
      return;
    }
    const earned = battleStars(gameState);
    if (!meritAwardedForBattleRef.current) {
      meritAwardedForBattleRef.current = true;
      setHqProgression((prev) => {
        // 继续作战后再结算的，只补发比第一次胜利多出来的部分
        const awarded = awardBattleMerit(prev, battleMeritDue(gameState));
        // 主线通关按发放表免费入伍；提前招募过的退一半军功
        return (gameState.scenario.campaignLine ?? "alliance") === "alliance"
          ? grantStageRecruits(awarded, gameState.scenario.id).prog
          : awarded;
      });
    }
    const difficulty = scenarioDifficulty(gameState.scenario);
    setDifficultyProgress((prev) => {
      if ((prev[gameState.scenario.id]?.[difficulty] ?? 0) >= earned) return prev;
      const next = recordDifficultyClear(prev, gameState.scenario.id, difficulty, earned);
      saveDifficultyProgress(next);
      return next;
    });
    setStarsByScenario((prev) => {
      const next = { ...prev, [gameState.scenario.id]: Math.max(prev[gameState.scenario.id] ?? 0, earned) };
      try {
        localStorage.setItem(profileKey(STORAGE_STARS_KEY), JSON.stringify(next));
      } catch {}
      return next;
    });
    setClearedByLine((prev) => {
      const next = advanceCleared(prev, gameState.scenario, CAMPAIGN_SCENARIOS);
      if (next !== prev) {
        try {
          localStorage.setItem(profileKey(STORAGE_UNLOCK_BY_LINE_KEY), JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  }, [gameState]);

  // 初始化 Canvas 渲染器与 ResizeObserver
  useEffect(() => {
    if (screen !== "battle" || !gameState || !activeScenario) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const renderer = new HexMapCanvasRenderer(canvas, gameState.tiles, gameState.units, {
      era: activeScenario.era,
      // 支线复用主线地图时沿用那一关的地区画面
      order: activeScenario.mapArtOrder ?? activeScenario.order,
      light: activeScenario.mapLight,
      landmarks: activeScenario.mapLandmarks,
    });
    rendererRef.current = renderer;
    renderer.onAssetLoaded = () => setAssetsTick((t) => t + 1);
    renderer.loadMapArt().then(() => setAssetsTick((t) => t + 1));
    hasUserMovedCameraRef.current = false;
    setCamera(startCamera(renderer, gameState));

    const ro = new ResizeObserver(() => {
      if (!hasUserMovedCameraRef.current) {
        setCamera(startCamera(renderer, gameStateRef.current ?? gameState));
      } else {
        setAssetsTick((t) => t + 1);
      }
    });
    ro.observe(canvas);

    preloadSpriteAssets().then((loaded) => {
      if (loaded.ready) {
        renderer.setAssets(loaded);
        setAssetsTick((t) => t + 1);
      }
    });

    return () => {
      ro.disconnect();
      if (aiTimerRef.current !== null) {
        window.clearTimeout(aiTimerRef.current);
        aiTimerRef.current = null;
      }
    };
  }, [screen, activeScenario?.id]);

  // 动画帧驱动（飘字、分兵种开火弹道与爆炸、点击敬礼/震动反应）
  useEffect(() => {
    if (floatingTexts.length === 0 && combatEffects.length === 0 && !selectionReaction) return;
    const id = window.setInterval(() => {
      const now = Date.now();
      setFloatingTexts((prev) => prev.filter((p) => now - p.createdAt < 1400));
      setCombatEffects((prev) => prev.filter((f) => now - f.createdAt < 780));
      setSelectionReaction((prev) => (prev && now - prev.createdAt < 460 ? prev : null));
    }, 33);
    return () => window.clearInterval(id);
  }, [floatingTexts.length, combatEffects.length, selectionReaction]);

  // 本回合还能行动的我方部队：定位按钮计数、地图上把其余我方部队画灰
  const readyList = useMemo(
    () =>
      gameState && gameState.outcome === "ongoing"
        ? readyUnits(gameState.units, gameState.scenario.playerFaction, gameState.scenario)
        : [],
    [gameState]
  );
  const readyUids = useMemo(() => new Set(readyList.map((u) => u.uid)), [readyList]);
  // 战略目标点到的部队：地图上标出来，免得不知道“瑞恩的指挥车”是哪一个
  const objectiveMarks = useMemo(() => (gameState ? objectiveUnitMarks(gameState) : new Map<string, ObjectiveMark>()), [gameState]);

  // Esc：先关掉正中的弹窗，没有弹窗时取消选中
  useEffect(() => {
    if (screen !== "battle") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (actionModal) setActionModal(null);
      else setSelectedCoord(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [screen, actionModal]);

  useEffect(() => {
    const renderer = rendererRef.current;
    if (!renderer || screen !== "battle" || !gameState) return;
    renderer.syncData(gameState.tiles, gameState.units);
    renderer.render(camera, {
      showGrid,
      showTerritory,
      showSupplyLines,
      hoveredCoord,
      selectedCoord,
      activeAiCoord,
      playerFaction: gameState.scenario.playerFaction,
      sideScope: gameState.scenario,
      floatingTexts,
      combatEffects,
      selectionReaction,
      readyUids: isAiPlaying ? undefined : readyUids,
      objectiveMarks,
    });
  }, [
    screen,
    gameState,
    camera,
    showGrid,
    showTerritory,
    showSupplyLines,
    hoveredCoord,
    selectedCoord,
    activeAiCoord,
    floatingTexts,
    combatEffects,
    selectionReaction,
    assetsTick,
    readyUids,
    objectiveMarks,
    isAiPlaying,
  ]);

  /** 总是从关卡原始数据套难度，避免「重新挑战」把已放大的数值再放大一次 */
  const startScenario = (picked: ScenarioDef, difficulty: DifficultyId = scenarioDifficulty(picked)) => {
    launchScenario(freshScenarioFor(picked, CAMPAIGN_SCENARIOS, difficulty));
  };

  const launchScenario = (sc: ScenarioDef, prebuilt?: GameState) => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    meritAwardedForBattleRef.current = false;
    stopCameraPan();
    setIsAiPlaying(false);
    setActiveAiCoord(null);
    setActiveScenario(sc);
    const fresh = prebuilt ?? createInitialGameState(sc, hqProgression);
    setConquestOpen(false);
    setGameState(fresh);
    setMoveUndoStack([]);
    setFloatingTexts([]);
    setCombatEffects([]);
    setSelectionReaction(null);
    setTurnBanner(null);
    const first = fresh.units.find((u) => u.faction === sc.playerFaction);
    setSelectedCoord(first ? { q: first.q, r: first.r } : null);
    setScreen("battle");
  };

  /** 开一局纪年征服（每局一个新的随机种子） */
  const startConquest = (def: ConquestScenarioDef, nation: FactionId, difficulty: DifficultyId) => {
    const st = createConquestGameState(def, nation, difficulty, hqProgression, Math.floor(Math.random() * 1e9));
    launchScenario(st.scenario, st);
  };

  const loadBattleFromSlot = (slot: BattleSaveSlot) => {
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    // 纪年征服的存档要把地图还原回来；局内关系表跟着存档走，不换成剧本数据
    const restored = restoreSaveState(slot);
    setConquestOpen(false);
    // 换成最新关卡数据，但保留存档的难度，否则高难度存档读回来会按萌新结算
    const matchedScenario = restored.scenario.conquest ? restored.scenario : freshScenarioFor(slot.state.scenario, CAMPAIGN_SCENARIOS);
    meritAwardedForBattleRef.current = slot.state.outcome === "victory";
    stopCameraPan();
    setIsAiPlaying(false);
    setActiveAiCoord(null);
    setActiveScenario(matchedScenario);
    // 旧存档没有记录司令部进度：用当前进度补齐，剧情增援才能套用军衔与精英等级
    setGameState({
      ...restored,
      scenario: matchedScenario,
      hqProgression: restored.hqProgression ?? hqProgression,
    });
    setMoveUndoStack([]);
    setFloatingTexts([]);
    setCombatEffects([]);
    setSelectionReaction(null);
    setTurnBanner(null);
    setSelectedCoord(slot.selectedCoord);
    setScreen("battle");
  };

  const handleUndoMove = () => {
    if (moveUndoStack.length === 0 || isAiPlaying || !gameState || gameState.outcome !== "ongoing") return;
    const prev = moveUndoStack[moveUndoStack.length - 1];
    setMoveUndoStack((stack) => stack.slice(0, -1));
    setGameState(prev.state);
    setSelectedCoord(prev.selectedCoord);
    if (prev.selectedCoord) {
      pushFloatingText(prev.selectedCoord.q, prev.selectedCoord.r, "已撤回机动", "#47E5FF");
    }
  };

  const selectedKey = selectedCoord ? coordKey(selectedCoord.q, selectedCoord.r) : null;
  // 选中目标一变就丢掉弹窗记录，免得之后再点回这一格时旧弹窗又冒出来
  useEffect(() => {
    setActionModal(null);
  }, [selectedKey]);
  const selectedTile = selectedKey ? tileMap.get(selectedKey) ?? null : null;
  const selectedUnit = selectedKey ? unitMap.get(selectedKey) ?? null : null;
  // 选中自己的部队：按兵种放一声（同一支部队移动后坐标变了不算重新选中）
  const lastSelectedUidRef = useRef<string | null>(null);
  useEffect(() => {
    const u = selectedUnit;
    const uid = u?.uid ?? null;
    if (u && uid !== lastSelectedUidRef.current && screen === "battle" && gameState && u.faction === gameState.scenario.playerFaction) {
      audio.play(selectSound(u.defId));
    }
    lastSelectedUidRef.current = uid;
  }, [selectedUnit?.uid]);
  const hoveredTile = hoveredCoord ? tileMap.get(coordKey(hoveredCoord.q, hoveredCoord.r)) ?? null : null;
  const hoveredUnit = hoveredCoord ? unitMap.get(coordKey(hoveredCoord.q, hoveredCoord.r)) ?? null : null;

  const combatForecast = useMemo(() => {
    if (
      !gameState ||
      !selectedUnit ||
      !hoveredUnit ||
      selectedUnit.faction !== gameState.scenario.playerFaction ||
      selectedUnit.acted ||
      !canEngage(gameState.scenario, hoveredUnit.faction, selectedUnit.faction)
    ) {
      return null;
    }
    const fc = previewCombat(selectedUnit, hoveredUnit, tileMap, gameState.units, combatTechOf(gameState), combatSideOf(gameState.scenario));
    return fc.canAttack ? fc : null;
  }, [gameState, selectedUnit, hoveredUnit, tileMap]);

  const generalBlockReason =
    gameState && selectedUnit ? generalChangeBlockReason(gameState, selectedUnit.uid) : null;
  const showActionBar = !!gameState && !!selectedTile && !isAiPlaying && gameState.outcome === "ongoing";
  const openModal = showActionBar && actionModal && actionModal.key === selectedKey ? actionModal.kind : null;

  /** 镜头平滑移到目标位置（关闭动画时直接跳过去） */
  const panCameraTo = (target: CameraState) => {
    stopCameraPan();
    hasUserMovedCameraRef.current = true;
    if (!settings.enableAnimations) {
      setCamera(target);
      return;
    }
    const from = camera;
    const t0 = performance.now();
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 280);
      const e = 1 - Math.pow(1 - k, 3);
      setCamera({
        zoom: target.zoom,
        offsetX: from.offsetX + (target.offsetX - from.offsetX) * e,
        offsetY: from.offsetY + (target.offsetY - from.offsetY) * e,
      });
      cameraPanRef.current = k < 1 ? requestAnimationFrame(step) : null;
    };
    cameraPanRef.current = requestAnimationFrame(step);
  };

  // 电脑（敌军、友军、其他势力）行动时镜头跟着走：正在行动的部队、出兵或升级的城跑到画面边上或外面时，把镜头移过去
  useEffect(() => {
    const renderer = rendererRef.current;
    if (!isAiPlaying || !activeAiCoord || !renderer) return;
    if (dragRef.current.dragging) return;
    if (renderer.isWellInView(activeAiCoord, camera)) return;
    panCameraTo(renderer.cameraFocusedOn(activeAiCoord, camera));
    // 只在行动的格子变了时跟一次，镜头自己动不触发
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeAiCoord, isAiPlaying]);

  /** 待命部队定位：选中当前选中部队之后的下一支还能行动的部队，并把镜头移过去 */
  const handleFocusNextReady = () => {
    if (!gameState || isAiPlaying || gameState.outcome !== "ongoing") return;
    const next = nextReadyUnit(gameState.units, gameState.scenario.playerFaction, selectedUnit?.uid ?? null, gameState.scenario);
    if (!next) return;
    setSelectedCoord({ q: next.q, r: next.r });
    const def = UNIT_DEFS[next.defId];
    if (def && settings.enableAnimations) {
      setSelectionReaction({ uid: next.uid, category: def.category, defId: def.id, q: next.q, r: next.r, createdAt: Date.now() });
    }
    const renderer = rendererRef.current;
    if (renderer) panCameraTo(renderer.cameraFocusedOn(next, camera));
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    stopCameraPan();
    dragRef.current = { dragging: true, moved: false, lastX: e.clientX, lastY: e.clientY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const renderer = rendererRef.current;
    if (!renderer) return;

    if (dragRef.current.dragging) {
      const dx = e.clientX - dragRef.current.lastX;
      const dy = e.clientY - dragRef.current.lastY;
      if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
        dragRef.current.moved = true;
        hasUserMovedCameraRef.current = true;
      }
      dragRef.current.lastX = e.clientX;
      dragRef.current.lastY = e.clientY;
      setCamera((prev) => ({
        ...prev,
        offsetX: prev.offsetX + dx,
        offsetY: prev.offsetY + dy,
      }));
      return;
    }

    const axial = renderer.screenToAxial(e.clientX, e.clientY, camera);
    if (tileMap.has(coordKey(axial.q, axial.r))) {
      // 还在同一格里就不更新，免得鼠标每动一下整页都重算一遍
      setHoveredCoord((prev) => (prev && prev.q === axial.q && prev.r === axial.r ? prev : axial));
    } else {
      setHoveredCoord(null);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.dragging = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (wasMoved || !rendererRef.current || isAiPlaying || !gameState) return;

    const axial = rendererRef.current.screenToAxial(e.clientX, e.clientY, camera);
    const clickedKey = coordKey(axial.q, axial.r);
    if (!tileMap.has(clickedKey)) return;

    const clickedUnit = unitMap.get(clickedKey) ?? null;
    const player = gameState.scenario.playerFaction;

    if (selectedUnit && selectedUnit.faction === player && !selectedUnit.acted && gameState.outcome === "ongoing") {
      if (clickedUnit && canEngage(gameState.scenario, clickedUnit.faction, selectedUnit.faction)) {
        const fc = previewCombat(selectedUnit, clickedUnit, tileMap, gameState.units, combatTechOf(gameState), combatSideOf(gameState.scenario));
        if (fc.canAttack) {
          const res = attackUnit(gameState, selectedUnit.uid, clickedUnit.uid);
          setGameState(res.state);
          setMoveUndoStack([]);
          pushCombatFx(
            selectedUnit.uid,
            { q: selectedUnit.q, r: selectedUnit.r },
            { q: clickedUnit.q, r: clickedUnit.r },
            selectedUnit.defId,
            res.defenderKilled
          );
          pushFloatingText(
            clickedUnit.q,
            clickedUnit.r,
            res.defenderKilled ? `歼灭 -${res.dealt}!` : `-${res.dealt}`,
            "#FF7B2E"
          );
          if (res.countered > 0) {
            pushFloatingText(selectedUnit.q, selectedUnit.r, `-${res.countered}`, "#E04F44");
          }
          return;
        }
      } else if (!clickedUnit && !selectedUnit.hasMoved) {
        const reachable = getReachableHexes(selectedUnit, tileMap, gameState.units, gameState.scenario);
        if (reachable.has(clickedKey)) {
          setMoveUndoStack((prev) => [...prev.slice(-11), { state: gameState, selectedCoord }]);
          const movedState = moveUnit(gameState, selectedUnit.uid, axial);
          setGameState(movedState);
          setSelectedCoord(axial);
          const tileAfter = movedState.tiles.find((t) => t.q === axial.q && t.r === axial.r);
          const prevTile = tileMap.get(clickedKey);
          if (tileAfter && prevTile && tileAfter.owner === player && prevTile.owner !== player) {
            pushFloatingText(axial.q, axial.r, "占领扩疆!", "#3BD16F");
          }
          return;
        }
      }
    }

    setSelectedCoord(axial);
    if (clickedUnit && settings.enableAnimations) {
      const def = UNIT_DEFS[clickedUnit.defId];
      if (def) {
        setSelectionReaction({
          uid: clickedUnit.uid,
          category: def.category,
          defId: def.id,
          q: clickedUnit.q,
          r: clickedUnit.r,
          createdAt: Date.now(),
        });
      }
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    stopCameraPan();
    hasUserMovedCameraRef.current = true;
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    const rect = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;

    setCamera((prev) => {
      const nextZoom = Math.max(gameState?.scenario.conquest ? 0.2 : 0.45, Math.min(2.2, prev.zoom * factor));
      const scaleChange = nextZoom / prev.zoom;
      return {
        zoom: nextZoom,
        offsetX: mx - (mx - prev.offsetX) * scaleChange,
        offsetY: my - (my - prev.offsetY) * scaleChange,
      };
    });
  };

  const finishAiAndShowPlayerTurn = (finalAiState: GameState) => {
    const nextState = advanceTurnAndIncome(finalAiState);
    setGameState(nextState);
    setMoveUndoStack([]);
    storeSave("auto", nextState, selectedCoord);
    setIsAiPlaying(false);
    setActiveAiCoord(null);
    const factionLabel = FACTION_COLORS[nextState.scenario.playerFaction]?.name ?? "我方部队";
    const newlyProduced = totalProduced(finalAiState) - aiPhaseProducedRef.current;
    setTurnBanner({
      title: `第 ${String(nextState.turn).padStart(2, "0")} 回合 · ${factionLabel}行动`,
      subtitle: newlyProduced > 0 ? `敌军整备了 ${newlyProduced} 支新部队，指挥官请下达作战指令` : "指挥官，请下达作战指令",
      tone: "alliance",
    });
    window.setTimeout(() => {
      setTurnBanner(null);
    }, newlyProduced > 0 ? 1500 : 650);
  };

  const setPhase = (phase: "allies" | "enemy") => {
    aiPhaseRef.current = phase;
    setAiPhase(phase);
  };
  // 敌军回合开始演播：战局里的行动方不会变（AI 是一步步演播的），所以战鼓在这里放，不走 battleCues
  const startEnemyPhase = () => {
    setPhase("enemy");
    audio.play("turn_enemy");
  };

  const stepAiPlaybackLoop = (delayMs: number) => {
    aiTimerRef.current = window.setTimeout(() => {
      if (!gameStateRef.current) return;
      const allyPhase = aiPhaseRef.current === "allies";
      const step = allyPhase ? stepSingleAllyAi(gameStateRef.current) : stepSingleEnemyAi(gameStateRef.current);
      if (step.done) {
        if (allyPhase && step.state.outcome === "ongoing") {
          // 友军走完，接着放敌军回合
          setGameState(step.state);
          setActiveAiCoord(null);
          startEnemyPhase();
          stepAiPlaybackLoop(delayMs);
          return;
        }
        finishAiAndShowPlayerTurn(step.state);
        return;
      }
      setGameState(step.state);
      setActiveAiCoord(step.actedUnitCoord ?? null);

      // 敌方扩建主城：在城上飘一行字
      for (const up of step.upgraded ?? []) {
        pushFloatingText(up.coord.q, up.coord.r, `敌城升至 ${TIER_NUMERAL[up.level as 1 | 2 | 3 | 4]}`, "#E04F44");
      }
      // 敌方整备新部队：先在出兵的据点亮一下，多停一拍；没造就直接进入单位行动
      if (step.produced || step.upgraded?.length) {
        const first = step.produced?.[0] ?? step.upgraded?.[0];
        setActiveAiCoord(first ? first.coord : null);
        stepAiPlaybackLoop(first ? delayMs * 2 : 0);
        return;
      }

      if (step.attackEvent) {
        const ev = step.attackEvent;
        const attacker = step.state.units.find((u) => u.q === ev.from.q && u.r === ev.from.r);
        pushCombatFx(attacker?.uid ?? "ai", ev.from, ev.to, ev.defId, ev.defenderKilled);
        pushFloatingText(ev.to.q, ev.to.r, ev.defenderKilled ? `歼灭 -${ev.dealt}!` : `-${ev.dealt}`,
          allyPhase ? FACTION_COLORS.allies.border : "#E04F44");
      }

      stepAiPlaybackLoop(delayMs);
    }, delayMs);
  };

  const handleEndTurn = () => {
    if (!gameState || gameState.outcome !== "ongoing" || isAiPlaying || turnBanner) return;
    setMoveUndoStack([]);
    aiPhaseProducedRef.current = totalProduced(gameState);

    if (aiSpeed === "instant") {
      const allied = runAlliesAiTurn(gameState).state;
      finishAiAndShowPlayerTurn(allied.outcome === "ongoing" ? runEnemyAiTurn(allied).state : allied);
      return;
    }

    // 纪年征服一回合要动的部队多，每一步放快些
    const delayMs = gameState.scenario.conquest ? (aiSpeed === "normal" ? 340 : 140) : aiSpeed === "normal" ? 520 : 210;
    setIsAiPlaying(true);
    if (hasActiveAllies(gameState)) {
      // 友军回合：先亮一下横幅
      setPhase("allies");
      setTurnBanner({ title: `友军回合 · ${alliesName(gameState.scenario)}`, subtitle: "友军按各自任务行动", tone: "allies" });
      aiTimerRef.current = window.setTimeout(() => {
        setTurnBanner(null);
        stepAiPlaybackLoop(delayMs);
      }, aiSpeed === "normal" ? 650 : 380);
      return;
    }
    startEnemyPhase();
    stepAiPlaybackLoop(delayMs);
  };

  const handleSkipAi = () => {
    if (!isAiPlaying || !gameStateRef.current) return;
    if (aiTimerRef.current !== null) {
      window.clearTimeout(aiTimerRef.current);
      aiTimerRef.current = null;
    }
    setTurnBanner(null);
    let cur = gameStateRef.current;
    if (aiPhaseRef.current === "allies") cur = runAlliesAiTurn(cur).state;
    setPhase("enemy");
    finishAiAndShowPlayerTurn(cur.outcome === "ongoing" ? runEnemyAiTurn(cur).state : cur);
  };

  const handleCycleAiSpeed = () => {
    const nextSpeed: AiSpeedMode =
      aiSpeed === "normal" ? "fast" : aiSpeed === "fast" ? "instant" : "normal";
    updateSettings({ ...settings, aiSpeed: nextSpeed });
  };

  const handleResetBattle = () => {
    const cq = gameState?.scenario.conquest;
    if (gameState && cq) {
      const def = conquestScenarioById(cq.scenarioId);
      if (def) startConquest(def, gameState.scenario.playerFaction, scenarioDifficulty(gameState.scenario));
      return;
    }
    if (activeScenario) startScenario(activeScenario, gameState ? scenarioDifficulty(gameState.scenario) : undefined);
  };

  const handleResetProgress = () => {
    try {
      localStorage.removeItem(profileKey(STORAGE_STARS_KEY));
      localStorage.removeItem(profileKey(STORAGE_UNLOCK_BY_LINE_KEY));
      localStorage.removeItem(profileKey(LEGACY_UNLOCK_BY_LINE_KEY));
      localStorage.removeItem(profileKey(STORAGE_DIFFICULTY_KEY));
      localStorage.removeItem(profileKey(SAVES_STORAGE_KEY));
    } catch {}
    const defHq = {
      ...DEFAULT_HQ_PROGRESSION,
      eliteLevels: { ...DEFAULT_HQ_PROGRESSION.eliteLevels },
      generalRanks: { ...DEFAULT_HQ_PROGRESSION.generalRanks },
      recruited: [...STARTING_RECRUITS],
    };
    saveHqProgression(defHq);
    setHqProgression(defHq);
    setStarsByScenario({});
    setDifficultyProgress({});
    setClearedByLine({});
    setSaveSlotsByKind({ campaign: {}, conquest: {} });
    try {
      localStorage.removeItem(profileKey(CONQUEST_SAVES_STORAGE_KEY));
      localStorage.removeItem(profileKey(STORAGE_CONQUEST_CLEARS_KEY));
    } catch {}
    setConquestClears({});
  };

  const handleRecruit = (defId: string) => {
    if (!selectedCoord || !gameState) return;
    const next = recruitUnit(gameState, defId, selectedCoord);
    if (next === gameState) return;
    setGameState(next);
    setActionModal(null);
    setMoveUndoStack([]);
    pushFloatingText(selectedCoord.q, selectedCoord.r, "部队部署!", "#47E5FF");
  };

  const handleDeployElite = (defId: string) => {
    if (!selectedCoord || !gameState) return;
    const next = deployEliteUnit(gameState, defId, selectedCoord, hqProgression);
    if (next === gameState) return;
    setGameState(next);
    setActionModal(null);
    setMoveUndoStack([]);
    pushFloatingText(selectedCoord.q, selectedCoord.r, "特种王牌空降!", "#F2B830");
  };

  const handleRespawn = (fallenUid: string) => {
    if (!selectedCoord || !gameState) return;
    const next = respawnFallenUnit(gameState, fallenUid, selectedCoord, hqProgression);
    if (next === gameState) return;
    setGameState(next);
    setActionModal(null);
    setMoveUndoStack([]);
    pushFloatingText(selectedCoord.q, selectedCoord.r, "第四天灾上线!", "#3BD16F");
  };

  const handleAssignGeneral = (unitUid: string, generalId: string) => {
    if (!gameState) return;
    const next = assignGeneralToUnit(gameState, unitUid, generalId, hqProgression);
    if (next === gameState) return;
    setGameState(next);
    setActionModal(null);
    setMoveUndoStack([]);
    if (selectedCoord) {
      pushFloatingText(selectedCoord.q, selectedCoord.r, "将领就位!", "#F2B830");
    }
  };

  const handleUpgradeCity = () => {
    if (!selectedCoord || !gameState) return;
    const next = upgradeCity(gameState, selectedCoord);
    if (next === gameState) return;
    setGameState(next);
    setActionModal(null);
    setMoveUndoStack([]);
    const tile = next.tiles.find((t) => t.q === selectedCoord.q && t.r === selectedCoord.r);
    if (tile) pushFloatingText(selectedCoord.q, selectedCoord.r, `升至繁荣 ${TIER_NUMERAL[cityLevel(tile)]}`, "#F2B830");
  };

  // 科技可以连着点几条，所以研究后不关弹窗
  const handleResearch = (line: TechLine) => {
    if (!gameState) return;
    const next = researchTech(gameState, line);
    if (next === gameState) return;
    setGameState(next);
    setMoveUndoStack([]);
    if (selectedCoord) {
      const name = TECH_LINES.find((l) => l.id === line)?.name ?? "科技";
      pushFloatingText(selectedCoord.q, selectedCoord.r, `${name}科技 ${techLevelsOf(next)[line]} 级`, "#47E5FF");
    }
  };

  const handleBuild = (kind: StructureKind) => {
    if (!selectedCoord || !gameState) return;
    const next = buildStructure(gameState, selectedCoord, kind);
    if (next === gameState) return;
    setGameState(next);
    setActionModal(null);
    setMoveUndoStack([]);
    pushFloatingText(selectedCoord.q, selectedCoord.r, `${STRUCTURE_DEFS[kind].name}完工`, "#F2B830");
  };

  const handleDemolish = () => {
    if (!selectedCoord || !gameState) return;
    const next = demolishStructure(gameState, selectedCoord);
    if (next === gameState) return;
    setGameState(next);
    setActionModal(null);
    setMoveUndoStack([]);
    pushFloatingText(selectedCoord.q, selectedCoord.r, "工事已拆除", "#C9C4B8");
  };

  const latestSave = useMemo(() => getLatestSaveSlot(), [saveSlotsByKind]);
  const latestConquestSave = useMemo(
    () => Object.values(saveSlotsByKind.conquest).filter((v): v is BattleSaveSlot => !!v).sort((a, b) => b.savedAt.localeCompare(a.savedAt))[0] ?? null,
    [saveSlotsByKind]
  );
  const savesModalKind: SaveKind = screen === "battle" && gameState ? saveKindOf(gameState) : savesKind;

  const sharedModals = (
    <>
      <SettingsModal
        open={settingsOpen}
        settings={settings}
        onUpdateSettings={updateSettings}
        onResetProgress={handleResetProgress}
        onClose={() => setSettingsOpen(false)}
      />
      <SaveLoadModal
        open={savesOpen}
        inBattle={screen === "battle" && !!gameState}
        slots={saveSlotsByKind[savesModalKind]}
        kind={savesModalKind}
        onSaveToSlot={(slotId) => {
          if (gameState) storeSave(slotId, gameState, selectedCoord);
        }}
        onLoadSlot={loadBattleFromSlot}
        onDeleteSlot={(slotId) => setSaveSlotsByKind((prev) => ({ ...prev, [savesModalKind]: deleteSaveSlot(slotId, savesModalKind) }))}
        onClose={() => setSavesOpen(false)}
      />
    </>
  );

  // 胜利结算的“下一关”：同一条阵营线上紧接着的那一关（还没做成的跳过）
  const nextStageId = gameState ? nextPlayableStageId(gameState.scenario.id, (id) => CAMPAIGN_SCENARIOS.some((s) => s.id === id)) : null;
  const nextStage = nextStageId ? CAMPAIGN_BLUEPRINTS.find((b) => b.id === nextStageId) ?? null : null;
  const lineShortName = (sc: ScenarioDef) =>
    CAMPAIGN_FACTION_LINES.find((l) => l.id === (sc.campaignLine ?? "alliance"))?.shortName ?? "";

  if (screen === "title") {
    return (
      <>
        <TitleScreen
          hqProgression={hqProgression}
          testerMode={testerMode}
          onSwitchTesterMode={switchTesterMode}
          latestSave={latestSave}
          onStartCampaigns={() => {
            openHallTab("campaigns");
            setScreen("hall");
          }}
          onOpenHq={() => {
            openHallTab("hq");
            setScreen("hall");
          }}
          onContinueLatest={() => {
            if (latestSave) loadBattleFromSlot(latestSave);
          }}
          onOpenSaves={() => {
            setSavesKind("campaign");
            setSavesOpen(true);
          }}
          onStartConquest={() => setScreen("conquest")}
          onOpenSettings={() => setSettingsOpen(true)}
        />
        {sharedModals}
      </>
    );
  }

  if (screen === "conquest") {
    return (
      <>
        <ConquestSetup
          hqProgression={hqProgression}
          latestSave={latestConquestSave}
          clears={conquestClears}
          onStart={startConquest}
          onContinue={loadBattleFromSlot}
          onOpenSaves={() => {
            setSavesKind("conquest");
            setSavesOpen(true);
          }}
          onBack={() => setScreen("title")}
        />
        {sharedModals}
      </>
    );
  }

  if (screen === "hall" || !gameState || !activeScenario) {
    return (
      <>
        <CampaignHall
          scenarios={CAMPAIGN_SCENARIOS}
          starsByScenario={starsByScenario}
          difficultyProgress={difficultyProgress}
          unlockedOrderByLine={unlockedOrderByLine}
          hqProgression={hqProgression}
          testerMode={testerMode}
          initialTab={hallInitialTab}
          focus={hallFocus}
          onFocusChange={setHallFocus}
          onTabChange={setHallTab}
          onUpgradeElite={(eid) => setHqProgression((prev) => upgradeEliteWithMerit(prev, eid))}
          onPromoteGeneral={(gid) => setHqProgression((prev) => promoteGeneralWithMerit(prev, gid))}
          onPurchaseTech={(id) => setHqProgression((prev) => purchaseCampaignTech(prev, id))}
          onUpgradeSkill={(gid) => setHqProgression((prev) => upgradeSkillWithMerit(prev, gid))}
          onRecruitGeneral={(gid) => setHqProgression((prev) => recruitGeneralWithMerit(prev, gid))}
          onSelectScenario={startScenario}
          onBackToTitle={() => setScreen("title")}
          onOpenSettings={() => setSettingsOpen(true)}
        />
        {sharedModals}
      </>
    );
  }

  return (
    <div className="app-shell battle-shell">
      <canvas
        ref={canvasRef}
        className="map-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
      />

      <TopHudBar
        gameState={gameState}
        showGrid={showGrid}
        showTerritory={showTerritory}
        showSupplyLines={showSupplyLines}
        aiSpeed={aiSpeed}
        onCycleAiSpeed={handleCycleAiSpeed}
        onToggleGrid={() => updateSettings({ ...settings, showGrid: !showGrid })}
        onToggleTerritory={() => updateSettings({ ...settings, showTerritory: !showTerritory })}
        onToggleSupply={() => updateSettings({ ...settings, showSupplyLines: !showSupplyLines })}
        onResetCamera={() => {
          stopCameraPan();
          hasUserMovedCameraRef.current = false;
          if (rendererRef.current) setCamera(startCamera(rendererRef.current, gameState));
        }}
        onResetBattle={handleResetBattle}
        onOpenBriefing={() => setBriefOpen(true)}
        onOpenSaves={() => setSavesOpen(true)}
        onOpenSettings={() => setSettingsOpen(true)}
        onBackToHall={() => (gameState.scenario.conquest ? setScreen("conquest") : openHallAtStage(gameState.scenario.id))}
      />

      {isAiPlaying && (
        <div className={`ai-live-pill wc4-bevel ${aiPhase === "allies" ? "phase-allies" : ""}`}>
          <span className="ai-dot" />
          <span>
            {aiPhase === "allies" ? `友军回合（${alliesName(gameState.scenario)}）` : gameState.scenario.conquest ? "各势力回合" : "敌军回合"}演播中（可在右上调节 AI 速度）
          </span>
        </div>
      )}

      <TacticalFeed gameState={gameState} onOpenConquest={() => setConquestOpen(true)} />

      {conquestOpen && gameState.scenario.conquest && (
        <ConquestPanel
          state={gameState}
          disabled={isAiPlaying || gameState.outcome !== "ongoing"}
          onDeclareWar={(f) => {
            setGameState(playerDeclareWar(gameState, f));
            setMoveUndoStack([]);
          }}
          onProposeCeasefire={(f) => {
            const r = playerProposeCeasefire(gameState, f);
            setGameState(r.state);
            setMoveUndoStack([]);
            return r.message;
          }}
          onProposeAlliance={(f) => {
            const r = playerProposeAlliance(gameState, f);
            setGameState(r.state);
            setMoveUndoStack([]);
            return r.message;
          }}
          onDissolveAlliance={(f) => {
            setGameState(dissolveAlliance(gameState, gameState.scenario.playerFaction, f));
            setMoveUndoStack([]);
          }}
          onBetray={(f) => {
            setGameState(betrayAlly(gameState, gameState.scenario.playerFaction, f));
            setMoveUndoStack([]);
          }}
          onAnswerOffer={(o, ok) => {
            setGameState(playerAnswerOffer(gameState, o, ok));
            setMoveUndoStack([]);
          }}
          onResearchGen={() => {
            setGameState(researchGeneration(gameState));
            setMoveUndoStack([]);
          }}
          onStartFocus={(id) => {
            setGameState(startFocus(gameState, id));
            setMoveUndoStack([]);
          }}
          onSettle={() => {
            setGameState(settleConquest(gameState));
            setConquestOpen(false);
          }}
          onClose={() => setConquestOpen(false)}
        />
      )}

      <MapHints hoveredCoord={hoveredCoord} hoveredTile={hoveredTile} combatForecast={combatForecast} scenario={gameState?.scenario} />

      <div className="bottom-center-stack">
        {showActionBar && selectedTile && (
          <SelectionActionBar
            key={selectedKey ?? ""}
            unit={selectedUnit}
            tile={selectedTile}
            era={gameState.scenario.era}
            playerFaction={gameState.scenario.playerFaction}
            alliesLabel={gameState.scenario.alliesLabel}
            factionLabels={gameState.scenario.factionLabels}
            generalBlockReason={generalBlockReason}
            freeGeneralCount={availableGeneralIds.length}
            canLaunchShips={
              siteTouchesWater(gameState, selectedTile) &&
              gameState.scenario.unlockedUnitIds.some((id) => UNIT_DEFS[id]?.category === "naval")
            }
            onOpen={(kind) => selectedKey && setActionModal({ kind, key: selectedKey })}
          />
        )}
      </div>

      {settings.enableRadioDialogues && (
        <DialogueOverlay
          lines={gameState.pendingDialogues}
          animated={settings.enableAnimations}
          onDismiss={() =>
            setGameState((prev) =>
              prev ? { ...prev, pendingDialogues: prev.pendingDialogues.slice(1) } : prev
            )
          }
        />
      )}

      <CommandDock
        readyCount={readyList.length}
        canUndo={moveUndoStack.length > 0 && gameState.outcome === "ongoing"}
        isAiPlaying={isAiPlaying}
        endTurnDisabled={gameState.outcome !== "ongoing" || !!turnBanner}
        onFocusNextReady={handleFocusNextReady}
        onUndo={handleUndoMove}
        onSkipAi={handleSkipAi}
        onEndTurn={handleEndTurn}
        onSettleVictory={gameState.victoryLock && gameState.outcome === "ongoing" ? handleSettleVictory : undefined}
      />

      {turnBanner && (
        <TurnBanner title={turnBanner.title} subtitle={turnBanner.subtitle} tone={turnBanner.tone} />
      )}

      {gameState.outcome !== "ongoing" &&
        !(gameState.outcome === "victory" && settings.enableRadioDialogues && gameState.pendingDialogues.length > 0) && (
        <div className="modal-backdrop">
          <div className="brief-modal wc4-bevel">
            <div className="brief-header">
              <div>
                <div className="brief-kicker">
                  {gameState.scenario.conquest
                    ? gameState.outcome === "victory" ? "CONQUEST VICTORY" : "CONQUEST DEFEAT"
                    : gameState.outcome === "victory" ? "CAMPAIGN VICTORY" : "CAMPAIGN DEFEAT"}
                </div>
                <h2>{gameState.scenario.conquest
                  ? gameState.outcome === "victory" ? `征服胜利！（第 ${gameState.turn} 回合）` : "首都失守"
                  : gameState.outcome === "victory" ? "战役胜利！" : "战线失守"}</h2>
              </div>
            </div>
            <p className="brief-text">{gameState.outcomeReason}</p>
            {gameState.outcome === "victory" && (
              <p className="brief-text" style={{ color: "#F2B830", marginTop: "-6px" }}>
                战果结算：司令部获得 +{battleMeritDue(gameState)} 军功勋章{gameState.victoryLock ? "（继续作战追加）" : ""}！
                {scenarioDifficulty(gameState.scenario) !== "rookie" &&
                  `（${DIFFICULTIES[scenarioDifficulty(gameState.scenario)].name}难度 ×${DIFFICULTIES[scenarioDifficulty(gameState.scenario)].meritMult}）`}
              </p>
            )}
            {gameState.outcome === "victory" &&
              (gameState.scenario.campaignLine ?? "alliance") === "alliance" &&
              (FREE_RECRUITS_AFTER_STAGE[gameState.scenario.id]?.length ?? 0) > 0 && (
                <p className="brief-text" style={{ color: "#3bd16f", marginTop: "-6px" }}>
                  新将领入伍司令部：
                  {FREE_RECRUITS_AFTER_STAGE[gameState.scenario.id].map((id) => GENERAL_DEFS[id]?.name ?? id).join("、")}
                </p>
              )}
            {victoryOpenOptionals.length > 0 && (
              <p className="brief-text" style={{ color: "#9fd3ff", marginTop: "-6px" }}>
                还有 {victoryOpenOptionals.length} 个次要目标没完成（{victoryOpenOptionals.map((o) => o.text).join("；")}）。
                可以继续作战：胜利已经锁定，不会再输；次要目标做完或回合用完时结算，中途也能随时点“结算战果”。
              </p>
            )}
            <div className="brief-footer result-footer">
              {victoryOpenOptionals.length > 0 && (
                <button type="button" className="hud-btn hud-btn-primary" onClick={handleContinueAfterVictory}>
                  继续作战，完成次要目标
                </button>
              )}
              <button type="button" className="hud-btn" onClick={() => setScreen("title")}>
                回到主菜单
              </button>
              {gameState.scenario.conquest ? (
                <button type="button" className="hud-btn" onClick={() => setScreen("conquest")}>
                  返回纪年征服
                </button>
              ) : (
                <button type="button" className="hud-btn" onClick={() => openHallAtStage(gameState.scenario.id)}>
                  返回{lineShortName(gameState.scenario)}战役
                </button>
              )}
              <button
                type="button"
                className={`hud-btn ${gameState.outcome === "victory" && nextStage ? "" : "hud-btn-primary"}`}
                onClick={handleResetBattle}
              >
                {gameState.scenario.conquest ? "用同一势力重新开一局" : "重新挑战本关"}
              </button>
              {gameState.outcome === "victory" && nextStage && (
                <button
                  type="button"
                  className="hud-btn hud-btn-primary"
                  title={nextStage.title}
                  onClick={() => openHallAtStage(nextStage.id)}
                >
                  下一关：{nextStage.title.replace(/^.*?第\d+关：/, "")}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {openModal && selectedTile && (
        <BattleActionModal
          kind={openModal}
          state={gameState}
          unit={selectedUnit}
          tile={selectedTile}
          hqProgression={hqProgression}
          unitReady={!!selectedUnit && readyUids.has(selectedUnit.uid)}
          availableGeneralIds={availableGeneralIds}
          generalBlockReason={generalBlockReason}
          onAssignGeneral={handleAssignGeneral}
          onRecruit={handleRecruit}
          onDeployElite={handleDeployElite}
          onRespawn={handleRespawn}
          onUpgradeCity={handleUpgradeCity}
          onResearch={handleResearch}
          onBuild={handleBuild}
          onDemolish={handleDemolish}
          onClose={() => setActionModal(null)}
        />
      )}

      <ScenarioBriefDrawer
        scenario={activeScenario}
        open={briefOpen}
        onClose={() => setBriefOpen(false)}
      />

      {sharedModals}
    </div>
  );
}

export default App;
