import type { DifficultyId } from "./difficulty";
export type EraId = "211" | "212" | "213" | "214" | "215";
export type HardDifficultyId = "veteran" | "hardcore";
/**
 * 高难度额外部队：veteran 老玩家与硬核都有；hardcore 只加在硬核（累加在 veteran 之上）；
 * veteranOnly 只在老玩家档出现——硬核另有更高的血量、科技和造兵，用它单独给老玩家加压而不牵动硬核。
 */
export type DifficultyExtraGroups = Partial<Record<HardDifficultyId | "veteranOnly", UnitInstance[]>>;

export type CampaignLineId = "alliance" | "legion" | "tech_navy" | "adversaries";

export type TheaterId =
  | "qingquan_404"
  | "river_valley"
  | "luoxia_oasis"
  | "jinchuan_marsh"
  | "boluo_southsea"
  | "weiland_desert";

export type FactionId =
  | "alliance"
  | "raiders"
  | "legion"
  | "falcon"
  | "enterprise"
  | "institute"
  | "torch"
  | "mutants"
  | "celestials"
  | "townguard"
  /** 纪年征服模式里单独成国的势力（战役里不用） */
  | "bloodhand"
  | "redriver"
  /** 212 年落霞行省的沙漠诸王（征服模式） */
  | "lion"
  | "goldlizard"
  | "camel"
  /** 214 年婆罗行省：婆罗国（阿布赛克）、虎州的猛虎军、豹州的黑豹军（征服模式） */
  | "borneo"
  | "tiger"
  | "panther"
  /** 友军：别国、地方和倒戈部队，和玩家同一边，由友军 AI 带（显示名见 ScenarioDef.alliesLabel） */
  | "allies"
  | "neutral";

export type TerrainType =
  | "plains"
  | "road"
  | "ruins"
  | "forest"
  | "mountain"
  | "river"
  | "bridge"
  | "shelter"
  | "city";

/**
 * 地块画面：只改地图上画成什么样，不改地形规则（围墙格的地形仍是废墟、河堤格仍是山地）。
 * wall 围墙、gate 墙门、tower 塔楼（三者连成一道墙）；levee 金属河堤、sluice 闸门、battery 堤上炮位（三者连成一道堤）；
 * wheat 麦田；tent 营帐。
 */
export type TileLook = "wall" | "gate" | "tower" | "levee" | "sluice" | "battery" | "wheat" | "tent";

export type TechLine = "infantry" | "armor" | "artillery" | "civic";
export type TechLevels = Record<TechLine, number>;
/** 战斗里用的科技：再加难度给敌方的伤害倍率 */
export type CombatTech = TechLevels & {
  damageMult?: number;
  /** 纪年征服国策：按兵种大类加伤害、减受到的伤害（all = 全军） */
  focusAttack?: Partial<Record<string, number>>;
  focusGuard?: Partial<Record<string, number>>;
};
export type StructureKind = "trench" | "bunker" | "depot";
export interface TileStructure { kind: StructureKind; faction: FactionId }

export type UnitCategory =
  | "infantry"
  | "armor"
  | "artillery"
  | "aa_special"
  | "air"
  | "naval";

export type AiSpeedMode = "normal" | "fast" | "instant";

export type GeneralRank = 1 | 2 | 3 | 4 | 5;

export interface HqProgression {
  merit: number; // 局外军功（战后结算获得，在战役大厅司令部晋升特种兵种与将领）
  eliteLevels: Record<string, number>; // 特种兵种等级 Lv.1~5
  generalRanks: Record<string, GeneralRank>; // 将领军衔 Lv.1~5
  /** 已入伍（司令部可用）的将领；旧存档没有此项，读档时迁移补齐 */
  recruited?: string[];
  /** 将领技能等级 Lv.1~5（不高于军衔），缺省 1 */
  skillLevels?: Record<string, number>;
  techLevels?: Record<string, number>;
  /** 提前招募时付的军功：到原定免费入伍时退一半 */
  purchased?: Record<string, number>;
}

/** 五大兵种：步兵、装甲、火炮、海军、空军（防空按底盘归装甲或火炮） */
export type UnitBranch = "infantry" | "armor" | "artillery" | "naval" | "air";

export interface AxialCoord {
  q: number;
  r: number;
}

export interface UnitDef {
  id: string;
  name: string;
  category: UnitCategory;
  tier: 1 | 2 | 3 | 4 | 5;
  maxHp: number;
  attack: number;
  defense: number;
  move: number;
  rangeMin: number;
  rangeMax: number;
  vision: number;
  costCoins: number;
  costAlloy: number;
  respawnable?: boolean;
  /** 空军也能落地占城、拆工事（蝠翼人是会爬上甲板的生物兵器）；普通空军飞过不占 */
  landsToSeize?: boolean;
  isElite?: boolean;
  eliteCostTech?: number;
  eliteCooldownTurns?: number;
  /** 兵种自带的被动（特种精英的兵团专长）；不含生命加成 */
  passives?: Omit<PassiveEffects, "hp">;
  minEra?: EraId;
  canonScope?: string;
  loreTag: string;
}

/** Shared general/campaign effects; coefficients are additive within each source. */
export interface PassiveEffects {
  attack?: number; defense?: number; hp?: number;
  move?: number; range?: number; turnHeal?: number; counter?: number; aura?: number;
  steadfast?: number; extraAction?: number; urbanCut?: number; suppression?: number;
}
export interface GeneralSkill {
  effects?: PassiveEffects;
  id: string;
  name: string;
  summary: string;
  /** 比例用小数；防御加成在结算时转换为百分点。 */
  values: Partial<Record<"attack" | "defense" | "generalAttack" | "heal" | "coverCut" | "counterCut" | "hpThreshold" | "attackPerLevel" | "captureRespawn", number>>;
  /** 生效兵种：将领带着这些兵种时技能才生效；不填 = 全兵种 */
  branches?: UnitBranch[];
}

export interface GeneralDef {
  id: string;
  name: string;
  title: string;
  faction: FactionId;
  /** 原著中名字首次出现的章节号（下限）：战役里登场的章节不得早于它 */
  debutChapter: number;
  corps?: string;
  portraitId?: string;
  stars: {
    infantry: number;
    armor: number;
    artillery: number;
    air: number;
    naval: number;
    march: number;
  };
  skills: GeneralSkill[];
}

export interface HexTile {
  structure?: TileStructure;
  cityLevel?: 1 | 2 | 3 | 4;
  lastUpgradeTurn?: number;
  q: number;
  r: number;
  terrain: TerrainType;
  owner: FactionId;
  label?: string;
  isKeyObjective?: boolean;
  incomeCoins?: number;
  incomeAlloy?: number;
  supplyRoad?: boolean;
  territoryRadius?: number; // 占领城市同步扩展周边疆域半径
  /** 剧情里被炸平的据点（seizeTiles 写了 raze）：归属锁死，谁走上去都占不回来 */
  razed?: boolean;
  /** 地块画面（见 TileLook）：只影响地图怎么画 */
  look?: TileLook;
  /** 纪年征服：这是哪个势力的首都（本势力守着时驻军防御 +25%） */
  capitalOf?: FactionId;
}

export interface UnitInstance {
  uid: string;
  defId: string;
  faction: FactionId;
  q: number;
  r: number;
  hp: number;
  maxHp: number;
  morale: "high" | "normal" | "low";
  generalId?: string;
  generalRank?: GeneralRank; // 局外晋升的将领军衔（1~5）
  skillLevel?: number; // 局外升级的将领技能等级（1~5），随将领走
  veterancy: 0 | 1 | 2 | 3; // 局内连战老兵星级
  eliteLevel?: number; // 局外司令部强化的特种兵等级 1~5
  campaignEffects?: PassiveEffects;
  generalHpBonus?: number;
  extraActionUsed?: boolean;
  /** Suppression lasts through the target's next faction phase. */
  suppression?: number;
  suppressionFresh?: boolean;
  hasMoved?: boolean;
  acted: boolean;
  /** 内应：倒戈前按兵不动，双方都不能攻击它（剧本倒戈事件触发时解除） */
  dormant?: boolean;
  /** 不是内应的按兵不动单位（剧情里打不动的、系泊的飞艇、人质）：部队信息里用这句话代替“等待倒戈时机” */
  dormantNote?: string;
  /** 驻守：敌军 AI 移动时不离开 coord 周围 radius 格（Boss 守老巢、亲卫守在 Boss 身边） */
  anchor?: { q: number; r: number; radius: number };
  /**
   * 友军任务（坚守沿用 anchor）：attack 朝 target 推进，路上照常打敌人、进空城；
   * follow 跟着最近的玩家部队（1~2 格）。都不填 = 和敌军默认一样找敌人、抢城。
   */
  aiOrder?: { kind: "attack"; target: AxialCoord } | { kind: "follow" };
  /**
   * 专用兵牌：数值沿用 defId 的兵种，地图和部队信息里画 UNIT_ASSET_FILES 里的这一张。
   * 给借用别的兵种数值的剧情单位用（例如消杀小组沿用外骨骼突击队的数值）。
   */
  art?: string;
  /** 部队名：数值沿用 defId 的兵种，部队信息和战报里显示这个名字 */
  label?: string;
}

export interface ScenarioObjective {
  id: string;
  text: string;
  /**
   * capture：targetCoords 全部归我方即达成；写了 minCount 的夺控只要占下这么多处（例如军列上两门炮至少砸掉一门）。
   * eliminate：targetUnitUids 指定的单位全部被消灭即达成；剧情里投降或撤离战场的不算消灭。
   * 写了 minCount 的歼灭只要消灭这么多支（例如满城乱窜的伞兵小组至少打掉八支）。
   * survive：撑到 maxTurns 回合结束时 targetCoords 仍全部归我方即达成（撑满回合不再判超时失败）；
   * 写了 untilEventIds 的坚守不用撑满回合，守到这些剧情都发生即达成。两种坚守中途失守都判负。
   * 写了 minCount 的坚守只要守住 targetCoords 里这么多处（例如两处炮兵阵地至少守住一处）；丢到不够这个数才判负。
   * evacuate：护送撤离。targetUnitUids 是要活着撤出去的我方部队，targetCoords 是撤离点；
   * 部队走到任一撤离点就离开战场（算活着撤出），全部撤出即达成；其中任何一支阵亡当场判负。
   * 写了 minCount 的撤离只要撤出这么多支就达成；阵亡多到凑不够这个数才判负。
   * 写了 afterEventIds 的撤离，这些剧情发生之前撤离点不开放（走上去也不离场）。
   * protect：targetUnitUids 指定的我方部队整场不能阵亡（阵亡当场判负）；只写在主要目标上，别的主要目标完成就获胜。
   * 写了 minCount 的保护只要至少这么多支活着（例如十三支部队伤亡不超过两成）；阵亡多到凑不够这个数才判负。
   */
  type: "capture" | "eliminate" | "survive" | "evacuate" | "protect";
  targetCoords?: AxialCoord[];
  targetUnitUids?: string[];
  /** 次要目标：不影响胜负，只用于结算星级 */
  optional?: boolean;
  /**
   * 夺控：targetCoords 里占下这么多处就算达成（例如两门炮至少砸掉一门）。
   * 歼灭：targetUnitUids 里消灭这么多支就算达成（例如伞兵小组至少打掉八支）。
   * 撤离：targetUnitUids 里撤出这么多支就算达成（例如十个小队至少撤出六个）。
   * 坚守：targetCoords 里守住这么多处就算守住（例如两处炮兵阵地至少守住一处）。
   * 保护：targetUnitUids 里至少这么多支活着就算保住（例如十三支部队至少保住十一支）。
   */
  minCount?: number;
  /**
   * 这些剧情事件都发生后才算完成（例如友军到场才算拿下），防止抢在主线剧情前过关。
   * 写在坚守目标上只是多一道前置：照样要撑满回合（例如撑到第 12 回合结束，且伽恩已经登舰）。
   */
  afterEventIds?: string[];
  /**
   * 只用于坚守目标：守到这些剧情都发生就算达成，不用撑满回合（例如守住存档点直到灰狼投降）。
   * 剧情发生之前失守当场判负；剧情发生那一刻还守着就记为已守住，后面的反攻阶段再丢点不判负。
   * 和 afterEventIds 不是一回事，也不要同时写。
   */
  untilEventIds?: string[];
  /**
   * 只用于坚守目标：全程不能丢（任何时候失守都判负），但不用撑满回合，别的主要目标完成就获胜
   * （例如别让死爪冲进图书馆，同时赶在雾散前放倒永氏）。不和 untilEventIds、afterEventIds 同时写。
   */
  wholeBattle?: boolean;
}

/** 事件触发的区域打击：空袭、火箭雨、炸弹机器人、EMP 等 */
export interface ScenarioBombard {
  coords: AxialCoord[];
  damage: number;
  /** 只伤害这些阵营的单位；不填则格子上的任何单位都受伤 */
  targetFactions?: FactionId[];
  /** 指名打击的单位：无论移动到哪里都会命中（原著里必然被摧毁的目标） */
  targetUnitUids?: string[];
  /** 开火的是图上这些部队：一个都不在场了就不打这一轮（事件的对白、增援照常） */
  firedBy?: string[];
}

export interface ScenarioDialogueLine {
  speaker: string;
  portraitId?: string;
  text: string;
  /** 只在这些单位都还活着（在场或已投降）时播放；在事件效果生效前判定 */
  ifAlive?: string[];
  /** 只在这些单位里至少一个还在场时播放（例如“炮兵组开炮”要还有炮兵组） */
  ifAnyAlive?: string[];
  /** 只在这些单位都已被消灭（不在场且没有投降）时播放 */
  ifDead?: string[];
}

export interface ScenarioEventRule {
  id: string;
  trigger: "turn" | "capture";
  turn?: number;
  coord?: AxialCoord;
  dialogues: ScenarioDialogueLine[];
  defectFactionFrom?: FactionId;
  defectToFaction?: FactionId;
  defectGeneralId?: string;
  /** 倒戈为友军后的任务：坚守（驻地 + 半径）或 attack/follow；不填按友军默认行为 */
  defectAnchor?: { q: number; r: number; radius: number };
  defectAiOrder?: UnitInstance["aiOrder"];
  /** 指定单位整体转到 defectToFaction（无将领的部队投降/倒戈用） */
  defectUnitUids?: string[];
  /** 放下武器投降：从地图上撤走，不算阵亡、不进复活池 */
  surrenderUnitUids?: string[];
  /** 撤离战场（不是投降）：从地图上撤走，不算阵亡、不进复活池；用于原著里活着退走、之后还会出场的人 */
  withdrawUnitUids?: string[];
  /** 撤离时写进战报的话，{n} 换成撤走的队数；不填写“{n} 支敌军撤离战场”（撤走的是我方的人时要自己写） */
  withdrawLog?: string;
  /**
   * 占领事件的前置：这些事件都发生后才会触发。前置未满足时先占下该格不播剧情；
   * 前置满足的那一刻若该格已归我方，紧接着触发（例如先拿机场、再送核弹入坑）。
   * 回合事件写了前置：不再只看 turn 那一回合，而是从第 turn 回合起（不填从第 1 回合起），
   * 前置都发生后的第一个回合开始时触发（例如占下街口、女皇现身，下一回合蚊子撞进钟楼）。
   * 前置若是同一回合开始时排在前面的回合事件，本事件同一回合紧接着触发。
   */
  afterEventIds?: string[];
  /** 这些事件里任一已经发生，本事件就不再触发（例如守军已经投降，原定的后续增援不再开来） */
  unlessEventIds?: string[];
  /**
   * 这些格子此刻都在我方（或友军）手里才触发。写了前置的回合事件会一直等到条件满足的那个回合；
   * 固定某一回合的事件到时不满足就不再触发。例如报坐标要电台和医院都还在手里。
   */
  whileHeld?: AxialCoord[];
  /** 这些单位里至少一个还在场上才触发（例如打炮的车都被打掉了，就不再有这一轮炮击） */
  whileAlive?: string[];
  /** 这些阵营此刻在图上的全部部队一起放下武器（整国投降；含敌军自己造出的兵） */
  surrenderFactions?: FactionId[];
  /** 投降撤走时战报里的说法，{n} 换成撤走的数量；不填写“{n} 支敌军放下武器投降”（例如机器被格式化是停机，不是投降） */
  surrenderLog?: string;
  /** 事件触发后这些阵营不再造兵（整国投降、停火） */
  endProductionFactions?: FactionId[];
  spawnUnits?: UnitInstance[];
  difficultySpawns?: DifficultyExtraGroups;
  bombard?: ScenarioBombard;
  /**
   * 剧情里据点易手：这些格子直接归 faction（不扩张周边领地）。用于原著里必然发生的失守，
   * 例如大门被炸开、守军退进楼里；格子上原有的部队不动，要伤到他们另配 bombard。
   * raze：同时炸平，之后谁也占不回来（例如工厂挨了一轮航弹，坚守目标里这一处就算丢了）。
   */
  seizeTiles?: { coords: AxialCoord[]; faction: FactionId; raze?: boolean };
}

export interface EnemyProductionRule {
  faction: FactionId;
  /** Only non-elite types already deployed by this faction in this scenario. */
  unitIds: string[];
  startingFunds: { coins: number; alloy: number };
  /** Owned tile income multiplier; defaults to 1. */
  incomeMultiplier?: number;
  maxAlive?: number;
  maxProduced?: number;
  fromTurn?: number;
  untilTurn?: number;
}

export interface ScenarioDef {
  difficulty?: DifficultyId;
  id: string;
  order: number;
  campaignLine?: CampaignLineId;
  /**
   * 地图画面（地区风貌、地物）用画面表（renderer/mapArt.ts 的 BIOMES）里的第几号；不填 = 用本关 order。
   * 注意：画面表的号是插关前的旧主线序号，不是现在主线关的序号（例如雪原“春雷”现在是主线第 12 关，画面是 4 号）；
   * 要和某一关同一张地图，就抄那一关的 mapArtOrder。战斗音乐也按这个号挑（audio/battleMusic.ts）。
   * 支线的 order 是支线里的序号，和主线同号的关不是同一个地方，所以支线关必须填（多半是复用的那张主线地图）。
   */
  mapArtOrder?: number;
  /** 地图光照：night 夜里（压暗，据点和塔楼亮灯）、dusk 黄昏（暖色斜阳）；不填 = 白天 */
  mapLight?: "night" | "dusk";
  /** 跨格大地标（例如丛林激战的巨蛋）：画在树和房子那一层上，部队和地名照常画在上面 */
  mapLandmarks?: MapLandmark[];
  /**
   * 关卡内容版本：地图、目标或事件编号大改（整关重做）时加一，不写算 1。
   * 读档时存档里记的版本和目录里的不同，就接着用存档里那一版打完，不换成新数据（否则旧事件编号会对不上新剧情）。
   */
  contentRevision?: number;
  theaterId?: TheaterId;
  mode: "campaign" | "conquest";
  era: EraId;
  chapterRef: string;
  title: string;
  subtitle: string;
  briefing: string;
  width: number;
  height: number;
  playerFaction: FactionId;
  hostileFactions: FactionId[];
  /** 本关友军的显示名（如“驼峰王国”）；不填显示“友军” */
  alliesLabel?: string;
  /** 本关敌对阵营的显示名（如借 falcon 阵营槽表现西岚帝国时写“西岚帝国港防军”）；不填用阵营默认名 */
  factionLabels?: Partial<Record<FactionId, string>>;
  unlockedUnitIds: string[];
  unlockedEliteIds: string[];
  allowedGeneralIds?: string[]; // 按原著剧情时间线严格限定本关可登场/委派的我方将领
  /** 剧情主将：一直带着开局那支部队，不能换下 */
  deployment?: { lockedGeneralIds: string[] };
  /** 本局同时带兵的将领上限，6~10 名，锁定的剧情主将不占名额；不填为 8 名（engine/deployment.ts generalCap） */
  generalCap?: number;
  mapPosition?: {
    xPct: number;
    yPct: number;
    valleyXPct?: number;
    valleyYPct?: number;
    regionName: string;
  }; // 战役大地图坐标位置（含全景与河谷局部精确坐标）
  startingResources: {
    coins: number;
    alloy: number;
    tech: number;
    respawnPoints: number;
  };
  maxTurns: number;
  tiles: HexTile[];
  units: UnitInstance[];
  difficultyUnits?: DifficultyExtraGroups;
  /** 本关难度微调：老玩家/硬核的敌军生命、伤害在全局倍率上再乘的系数；turns 是这一档回合上限的增减（例如 -1 少给一回合） */
  difficultyMults?: Partial<Record<HardDifficultyId, { hp?: number; damage?: number; turns?: number }>>;
  objectives: ScenarioObjective[];
  introDialogues?: ScenarioDialogueLine[];
  /** 取得胜利的那一刻播放，播完再弹结算 */
  victoryDialogues?: ScenarioDialogueLine[];
  events?: ScenarioEventRule[];
  enemyProduction?: EnemyProductionRule[];
  /** 纪年征服模式的局内状态：各势力、外交关系、AI 行动顺序（只有 mode 为 conquest 时有） */
  conquest?: ConquestRuntime;
}

/** 两个势力之间的关系：交战、中立（互不攻击）、同盟 */
export type ConquestRelation = "war" | "peace" | "ally";

export interface ConquestNationState {
  id: FactionId;
  name: string;
  /** 首都：被敌人占领即亡国，剩下的城归占领方，部队解散 */
  capital: AxialCoord;
  eliminated?: boolean;
  /** 亡国的回合和灭它的势力（排行和战报用） */
  eliminatedTurn?: number;
  eliminatedBy?: FactionId;
  /** 和所有势力永远交战，不能宣战、停战（清泉母巢这类） */
  alwaysHostile?: boolean;
  /** 兵种代际：1 = 剧本那一年的兵种，每升一代解锁下一年出现的兵种和将领（最高 5） */
  gen: number;
  /** AI 势力的科技点（玩家的在 resources.tech） */
  techPoints?: number;
  /** AI 势力的战斗科技等级（玩家的在 GameState.techLevels） */
  techLevels?: TechLevels;
  /** 能造的兵种（按代际解锁，见 gen） */
  roster: string[];
  /** 不等代际、第 1 代就能造的本国兵种（剧本里写的 earlyRoster） */
  earlyRoster?: string[];
  /** 这个势力的将领（登场章节不晚于当前代际的年份才能用；玩家还要在司令部入伍） */
  generals: string[];
  /** 已完成的国策（data/conquest/focusTrees.ts） */
  focusDone?: string[];
  /** 正在推进的国策和剩下的回合 */
  focus?: { id: string; left: number };
}

export interface ConquestRuntime {
  /** 剧本 id（data/conquest 里的 CONQUEST_SCENARIOS） */
  scenarioId: string;
  nations: ConquestNationState[];
  /** 关系表：键为按字母排的 "a|b"，没写的算中立 */
  relations: Record<string, ConquestRelation>;
  /** 本轮还没行动的 AI 势力（玩家结束回合时排好，按顺序轮流行动） */
  aiQueue: FactionId[];
  /** 这一轮已经造过兵、做过外交的 AI 势力 */
  aiPrepared: FactionId[];
  /** 战报和外交消息里给玩家看的大事（宣战、亡国），玩家下一回合开始时弹出后清空 */
  news: string[];
  /** 本局难度对应的 AI 收入倍率 */
  aiIncomeMult: number;
  /** 这一局的随机种子：电脑宣战、选兵的掷骰按它算（同一局读档后结果不变） */
  seed?: number;
  /** 停战期：关系键 → 到第几回合前不能宣战 */
  truces?: Record<string, number>;
  /** 背过盟的势力 → 背盟的回合（之后一段时间没人肯和它结盟） */
  betrayals?: Partial<Record<FactionId, number>>;
  /** 被拒绝过的提议 "提议方>对方:种类" → 回合（冷却） */
  asked?: Record<string, number>;
  /** 电脑给玩家的停战、结盟提议，玩家在外交面板里答复 */
  offers?: DiplomacyOffer[];
  /** 和玩家打过仗的势力（胜利时要把它们打掉，除非已经结盟） */
  foughtPlayer?: FactionId[];
  /** 世仇（关系键）：不停战、不结盟 */
  feuds?: string[];
  /** 开局时玩家的局外征服科技等级（cq_ 开头，data/conquestTech.ts），整局按这份算 */
  cqTech?: Record<string, number>;
}

export type DiplomacyOfferKind = "ceasefire" | "alliance";
export interface DiplomacyOffer {
  from: FactionId;
  to: FactionId;
  kind: DiplomacyOfferKind;
  /** 提出的回合 */
  turn: number;
}

/**
 * 一个跨格大地标贴图（透明底 PNG，放在 public/ 下）。位置按地图的列、行（偏移坐标）定，
 * 长度单位都是六角格的“半径”（格子中心到顶点）。
 */
export interface MapLandmark {
  /** public/ 下的路径，例如 assets/map-props/landmarks/jungle_dome.png */
  image: string;
  col: number;
  row: number;
  /** 贴图底边中点相对这一格中心的偏移 */
  dx?: number;
  dy?: number;
  /** 贴图宽度 */
  width: number;
  /** 落地阴影的浓度（0 = 不画）；飞在天上的画一块错开的影子 */
  shadow?: number;
  /** 飞在天上（贴图中心对准这一格，地上画一块错开的影子） */
  flying?: boolean;
  /** 这些格子里原来的树和房子清掉，由地标接管 */
  clearCells?: [number, number][];
}
