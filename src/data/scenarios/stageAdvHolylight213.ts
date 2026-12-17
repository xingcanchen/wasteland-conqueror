import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 狂潮线，火炬“圣光”骑士团视角的逆转推演（第 792~795 章）：213 年 11 月中旬以后的一个夜里，海涯行省西南部。
// 兽王战败后，炎洞氏族（首领博鲁多·炎洞）撤到 20 号避难所附近的城市废墟里，用钢筋混凝土的碎块修地堡（792）。
// “霸王”炮艇机的 155mm 炮和四架 P-2 攻击机打哑了阵地上的防空炮，燃烧兵团一营四百多人穿着外骨骼跳伞落在阵地头顶，
// 二连一排分成三人一组、从九个方向突进地堡，第一道防线很快被攻破（792）。火炬的指挥官派出驻守避难所入口的近卫部队
// “圣光”骑士团，穿着重型外骨骼乃至动力装甲沿着掩体支援过去（792）。圣子离开之后，原本稳扎稳打的骑士团疯了似的冲锋，
// 一营伤亡大半（794）；老白拿下 20 号之后带机械化步兵连杀到，把骑士团切成两段，云蜓的火箭巢覆盖了侧翼，骑士团全军覆没，
// 博鲁多拒绝投降、战死（795）。
// 逆转推演：圣子离开之后不发疯冲锋，照原来的稳扎稳打推进，赶在机械化步兵连杀进来之前（八个回合内）打垮一营；
// “不拿命去填”做成主要目标：骑士团八支部队至少保住五支。
// 只打仗：炎洞氏族阵地深处的地牢和里面的幸存者不上地图、不写；平民不做兵牌。
// 圣光骑士团团长原著没写名字，不做将领，只用“圣光骑士团团长”的立绘说那句“天国万岁”；博鲁多·炎洞用自己的立绘说原话；圣子只在旁白里；
// 杀人之匕用自己的立绘说频道里的原话。老白有立绘，只说原著里的原话。
// 兵牌：圣骑士（重型外骨骼、动力装甲）沿用裁判庭行刑者的数值、换了自己的兵牌（和军团线广田的“烈焰”骑士团一样），骑士团的外骨骼轻步兵
// 暂用火炬外骨骼渗透兵的兵牌；炎洞的“勇士”（机械化改造的变种人）沿用奇部落义体绿皮巨兽的数值，扛北岛造破甲榴弹发射器、
// 火箭筒的绿皮沿用变种人无后坐力炮组的数值，这两种也换了自己的兵牌；一营的外骨骼小队用外骨骼突击队，力量系的重步兵用燃烧兵团重步兵突击队；
// 机械化步兵连的“六式”重型外骨骼用燃烧兵团重步兵突击队，“霞光”动力装甲沿用 OD-10“龙骑兵”的数值、换了自己的兵牌。
// 炮艇机和云蜓扑翼机不上地图，只按回合由剧情打击。被打哑的防空炮只画在地图上。
const MAP = [
  "uuuuu.uuuuu.uuuu", // 0
  "uAuuu.uRRRRRRRuu", // 1 (1,1) 被打哑的防空炮阵地；北边的狭窄巷道
  "uuCuu.uuu.uu.uRu", // 2 (2,2) 炎洞氏族的碉堡（北）；(14,2)~(14,8) 骑士团沿着掩体压过来的巷子
  "uKuu.uu....uuuRu", // 3 (1,3) 坑道口；(5,3) 第一道防线北段
  "uuuX.u.....uTuRu", // 4 (3,4) 被钻地弹点着的弹药库；(6~10,3~7) 一营的空降场
  "uCuu.Cu....uTRRR", // 5 (1,5) 地堡深处（博鲁多坐镇）；(5,5) 地堡前厅（第一道防线）；(15,5) 往 20 号避难所入口
  "uuu..u.....uTuRu", // 6 (12,4)~(12,6) 蜿蜒的掩体
  "uKuu.uu....uuuRu", // 7 (1,7) 坑道口；(5,7) 第一道防线南段
  "uuCuu.uuu.uu.uRu", // 8 (2,8) 炎洞氏族的碉堡（南）
  "uAuuu.uRRRRRRRuu", // 9 (1,9) 被打哑的防空炮阵地；南边的狭窄巷道
  "uuuuu.uuuuu.uuuu", // 10
];
// u 钢筋混凝土的废墟；. 空地；R 狭窄巷道；C 地堡；K 坑道口；A 被打哑的防空炮阵地；X 炸塌的弹药库；T 掩体
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", R: "road", C: "city", K: "ruins", A: "ruins", X: "ruins", T: "ruins" };
const LABELS: Record<string, string> = { K: "坑道口", A: "被打哑的防空炮阵地", X: "被钻地弹点着的弹药库", T: "蜿蜒的掩体" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({
  col, row, terrain: TERRAIN[ch],
  ...(LABELS[ch] ? { label: LABELS[ch] } : {}),
  ...(ch === "T" ? { structure: { kind: "trench" as const, faction: "torch" as const } } : {}),
})));

const DEEP = ax(1, 5);
const NORTH_BUNKER = ax(2, 2);
const SOUTH_BUNKER = ax(2, 8);
const FOYER = ax(5, 5);
const TO_VAULT = ax(15, 5);
// 一营的空降场：开阔地，炮艇机的钻地弹一落一个准
const PLAZA = MAP.flatMap((line, row) => (row >= 3 && row <= 7 ? [...line].flatMap((ch, col) => (col >= 6 && col <= 10 && ch === "." ? [ax(col, row)] : [])) : []));
// 骑士团来的方向：东边的巷子和掩体。机械化步兵连从身后杀到，火箭巢覆盖的就是这一片侧翼
const FLANK = MAP.flatMap((line, row) => (row >= 2 && row <= 8 ? [...line].flatMap((_ch, col) => (col >= 11 && col <= 14 ? [ax(col, row)] : [])) : []));
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const bunker = { structure: { kind: "bunker" as const, faction: "allies" as const } };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(1, 5, "地堡深处（博鲁多·炎洞坐镇）", "allies", true), ...noIncome, ...bunker },
  { ...site(2, 2, "炎洞氏族的碉堡（北）", "allies"), ...noIncome, ...bunker },
  { ...site(2, 8, "炎洞氏族的碉堡（南）", "allies"), ...noIncome, ...bunker },
  // 一营从正门攻进来的地方：地堡的前厅已经落进一营手里（792）
  { ...site(5, 5, "地堡前厅（第一道防线）", "alliance"), ...noIncome },
  { col: 5, row: 3, terrain: "ruins", label: "地堡第一道防线（北段）" },
  { col: 5, row: 7, terrain: "ruins", label: "地堡第一道防线（南段）" },
  { col: 8, row: 5, terrain: "plains", label: "一营的空降场" },
  { col: 15, row: 5, terrain: "road", label: "往20号避难所入口（战前制药公司大楼）" },
];
// 西边是炎洞氏族的阵地；第一道防线和空降场已经落进一营手里；东边是骑士团沿着掩体压过来的巷子
const startOwner = (col: number) => (col <= 4 ? "allies" as const : col <= 10 ? "alliance" as const : "torch" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });

// ---------- “圣光”骑士团（玩家）：驻守 20 号入口的近卫部队，编制像学院的阿尔法特遣队（792） ----------
const knight = (uid: string, col: number, row: number) => u(uid, "inquisitor_executioner", "torch", col, row, undefined, 1, 2);
const lancer = (uid: string, col: number, row: number) => u(uid, "torch_exo_raider", "torch", col, row, undefined, 1, 2);
const KNIGHTS = ["hl-knight-1", "hl-knight-2", "hl-knight-3", "hl-knight-4"];
const EXOS = ["hl-exo-1", "hl-exo-2", "hl-exo-3", "hl-exo-4"];
const order = [
  knight(KNIGHTS[0], 12, 4), knight(KNIGHTS[1], 12, 5), knight(KNIGHTS[2], 12, 6), knight(KNIGHTS[3], 13, 5),
  lancer(EXOS[0], 13, 3), lancer(EXOS[1], 13, 7), lancer(EXOS[2], 14, 4), lancer(EXOS[3], 14, 6),
];
const ORDER = [...KNIGHTS, ...EXOS];

// ---------- 炎洞氏族（友军）：挨过炮艇和攻击机的轰炸，守着地堡 ----------
const clan = (uid: string, defId: string, col: number, row: number, hp: number, radius: number) =>
  hold(u(uid, defId, "allies", col, row, undefined, hp, 2), radius);
const NORTH_GUARD = "hl-yd-north";
const yandong = [
  clan("hl-yd-deep", "mutant_cyborg", 1, 5, 1, 0),
  clan("hl-yd-deep-2", "mutant_gunner", 2, 5, 0.8, 1),
  clan(NORTH_GUARD, "mutant_gunner", 2, 2, 0.7, 1),
  clan("hl-yd-south", "mutant_gunner", 2, 8, 0.7, 1),
  clan("hl-yd-front", "mutant_gunner", 3, 5, 0.6, 1),
  clan("hl-yd-rpg", "mutant_recoilless", 3, 7, 0.8, 1),
  clan("hl-yd-goblin", "mutant_goblin", 4, 3, 0.6, 2),
];
// 792：钻地弹打光之后，更多的大只佬、“勇士”乃至“冠军”杀到战场
const CHAMPIONS = [clan("hl-yd-warrior-1", "mutant_cyborg", 1, 4, 1, 2), clan("hl-yd-warrior-2", "mutant_cyborg", 1, 6, 1, 2)];
// 794：变种人的吼声，一群绿皮拎着大口径步枪围了上来
const ROARING = [clan("hl-yd-roar-1", "mutant_gunner", 0, 3, 1, 3), clan("hl-yd-roar-2", "mutant_gunner", 0, 7, 1, 3)];

// ---------- 燃烧兵团一营（敌方）：三人一组的外骨骼小队（792） ----------
const squad = (uid: string, col: number, row: number, hp = 1) => u(uid, "exo_infantry", "alliance", col, row, undefined, hp, 2);
// 攻进地堡第一道防线的小队守着前厅，和绿皮绞在一起
const FIRST_LINE = [
  hold(squad("hl-bn-foyer", 5, 5, 0.85), 1, FOYER),
  hold(squad("hl-bn-north", 5, 3, 0.85), 2, FOYER),
  hold(squad("hl-bn-south", 5, 7, 0.85), 2, FOYER),
  hold(squad("hl-bn-gate", 4, 5, 0.85), 1, FOYER),
  hold(u("hl-bn-heavy", "burning_assault", "alliance", 6, 4, undefined, 0.9, 2), 2, FOYER),
];
// 还在空降场上的小队
const DROP = [squad("hl-bn-drop-1", 8, 4), squad("hl-bn-drop-2", 9, 6)];
// 792：越来越多的玩家攻进了地堡
const FOLLOW_UP = [squad("hl-bn-follow-1", 7, 3), squad("hl-bn-follow-2", 8, 7)];
// 老玩家、硬核：一营多几支小队（也是要打垮的目标）
const VET_START = [hold(squad("hl-bn-v-1", 6, 6, 0.85), 2, FOYER)];
const HC_START = [squad("hl-bn-h-1", 9, 4)];
const VET_FOLLOW = [squad("hl-bn-v-2", 7, 5)];
const HC_FOLLOW = [squad("hl-bn-h-2", 9, 7)];
// 只在老玩家档：空降场东头多一支（硬核靠更厚的血和另外两支拉开）
const VET_ONLY = [squad("hl-bn-vo-1", 10, 5)];
const BATTALION = [...FIRST_LINE, ...DROP, ...FOLLOW_UP, ...VET_START, ...VET_ONLY, ...HC_START, ...VET_FOLLOW, ...HC_FOLLOW].map((x) => x.uid);

// 794~795：老白拿下 20 号之后，带燃烧兵团最精锐的“机械化步兵连”从骑士团身后杀来
const LAOBAI = "hl-laobai";
const COMPANY = [
  { ...u(LAOBAI, "power_armor", "alliance", 15, 5, "laobai", 1, 3), morale: "high" as const },
  u("hl-mech-1", "burning_assault", "alliance", 15, 4, undefined, 1, 2),
  u("hl-mech-2", "burning_assault", "alliance", 15, 6, undefined, 1, 2),
  u("hl-mech-dawn", "power_armor", "alliance", 15, 3, undefined, 1, 2),
];

export const HOLYLIGHT_UIDS = {
  KNIGHTS, EXOS, ORDER, NORTH_GUARD, BATTALION, LAOBAI,
  YANDONG: yandong.map((x) => x.uid), CHAMPIONS: CHAMPIONS.map((x) => x.uid), ROARING: ROARING.map((x) => x.uid),
  FIRST_LINE: FIRST_LINE.map((x) => x.uid), DROP: DROP.map((x) => x.uid), FOLLOW_UP: FOLLOW_UP.map((x) => x.uid),
  VET_START: VET_START.map((x) => x.uid), VET_ONLY: VET_ONLY.map((x) => x.uid), HC_START: HC_START.map((x) => x.uid),
  VET_FOLLOW: VET_FOLLOW.map((x) => x.uid), HC_FOLLOW: HC_FOLLOW.map((x) => x.uid),
  COMPANY: COMPANY.map((x) => x.uid),
};
export const HOLYLIGHT_COORDS = { DEEP, NORTH_BUNKER, SOUTH_BUNKER, FOYER, TO_VAULT, PLAZA, FLANK };

const STAGE_ADV_HOLYLIGHT_213_BASE: ScenarioDef = {
  ...blueprint212("adv-213-holylight"), playerFaction: "torch", width: 16, height: 11,
  // 和主线死亡海岸、军团线天堂之战同一片海涯行省
  mapArtOrder: 21,
  hostileFactions: ["alliance"],
  alliesLabel: "炎洞氏族",
  factionLabels: { torch: "火炬“圣光”骑士团", alliance: "燃烧兵团一营与机械化步兵连" },
  // 驻守 20 号入口的近卫部队就这些人：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: [],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "torch", "alliance", brushes, startOwner),
  units: [...order, ...yandong, ...FIRST_LINE, ...DROP],
  difficultyUnits: { veteran: VET_START, veteranOnly: VET_ONLY, hardcore: HC_START },
  objectives: [
    { id: "obj-hl-battalion", type: "eliminate", text: "八个回合之内、赶在机械化步兵连杀进来之前，打垮冲进地堡群的燃烧兵团一营",
      targetUnitUids: BATTALION },
    { id: "obj-hl-order", type: "protect", text: "稳扎稳打，别像原著那样拿命去填：骑士团八支部队至少保住五支",
      targetUnitUids: ORDER, minCount: 5 },
    { id: "obj-hl-foyer", type: "capture", text: "夺回地堡前厅，把第一道防线还给炎洞氏族", targetCoords: [FOYER], optional: true },
    { id: "obj-hl-deep", type: "survive", text: "别让一营杀进博鲁多·炎洞坐镇的地堡深处", targetCoords: [DEEP], wholeBattle: true, optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从火炬“圣光”骑士团那一边打，结局不照原著。"),
    say("旁白", "213年11月中旬，联盟已经在死亡海岸登陆。海涯行省西南部，一片城市废墟。"),
    say("旁白", "兽王战败之后，炎洞氏族撤到了20号避难所附近，在钢筋混凝土的废墟里修地堡。"),
    say("旁白", "那一夜，“霸王”炮艇机的155毫米炮砸向阵地，攻击机打哑了藏在废墟里的防空炮。"),
    say("旁白", "燃烧兵团一营四百多人跳伞落在阵地头顶，地堡的第一道防线很快被攻破。"),
    say("旁白", "四米高、披着重型盔甲的博鲁多·炎洞在地堡深处直起了身子。"),
    say("博鲁多·炎洞", "拦住他们！不惜一切代价！"),
    say("旁白", "火炬的指挥官派出了驻扎在20号避难所入口的近卫部队——“圣光”骑士团。"),
    say("旁白", "原著里，圣子离开之后，骑士团疯了似的冲锋，被老白的机械化步兵连切成两段。"),
    say("旁白", "这一次，照原来的稳扎稳打推进，赶在机械化步兵连杀进来之前打垮一营。"),
  ],
  victoryDialogues: [
    say("旁白", "冲进地堡群的一营小队被打垮了。炎洞氏族的地堡守住了。"),
    say("旁白", "可20号避难所已经落进了联盟手里。推演到此为止。"),
    say("旁白", "原著里，圣子离开之后，骑士团朝一营发起了近乎自杀式的突袭。"),
    say("旁白", "一营伤亡大半，却等来了老白的机械化步兵连和云蜓的火箭巢。"),
    say("旁白", "在拼尽了最后一名圣骑士之后，圣光骑士团很快全军覆没。"),
    say("旁白", "博鲁多最后一次咆哮着冲出了掩体。"),
    say("博鲁多·炎洞", "炎洞绝不投降！绝不！"),
    say("旁白", "一营原本满编400人，打完只剩下50多个，而且多半带伤。"),
  ],
  events: [
    // 792：行动代号“流沙”，一营继续往地堡里压；骑士团已经摸到了他们身边
    {
      id: "evt-hl-quicksand", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "一营的频道里在吼：“本次行动代号‘流沙’！目标是肃清敌方全部有生力量！”"),
        say("杀人之匕", "继续进攻！不要给敌人任何喘息的机会！"),
        say("旁白", "此时此刻，杀人之匕还不知道，危险已经逼近了他的身旁。"),
      ],
    },
    // 792：钻地弹打光之后，大只佬、“勇士”乃至“冠军”杀到战场
    {
      id: "evt-hl-champions", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "炮艇的钻地弹打光了。更多的大只佬、“勇士”乃至“冠军”杀到了战场。"),
        say("旁白", "北岛重工给它们造的突击步枪和火箭筒，把它们的力气发挥到了极致。"),
      ],
      spawnUnits: CHAMPIONS,
    },
    // 792：越来越多的玩家攻进了地堡；杀人之匕喊着要弹药
    {
      id: "evt-hl-followup", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "越来越多的联盟士兵攻进了地堡。一营后面的小队从空降场压了上来。"),
        say("杀人之匕", "前线的变种人比我们想象中的要多，我们需要弹药！再扔点过来！"),
      ],
      spawnUnits: FOLLOW_UP,
      difficultySpawns: { veteran: VET_FOLLOW, hardcore: HC_FOLLOW },
    },
    // 792：补给和“霸王”炮艇机一起回来了，钻地弹又砸进了地堡
    {
      id: "evt-hl-gunship", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "补给和“霸王”炮艇机一起回来了。一发钻地弹砸穿了北边碉堡的混凝土穹顶。"),
        say("旁白", "炮艇在头顶盘旋。冲到空降场开阔地上的人，就是钻地弹的靶子。"),
      ],
      bombard: { coords: [], damage: 60, targetUnitUids: [NORTH_GUARD] },
    },
    // 794：圣子离开了。原著里骑士团就是从这一刻开始疯了似的冲锋，迎面挨了 155mm 钻地弹
    {
      id: "evt-hl-shengzi", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "20号避难所深处，圣子留在地上的身体轰然炸裂。他的意识早已上传。"),
        say("旁白", "原著里，骑士团似乎感知到了圣子的离去，忽然就像是疯了似的。"),
        say("旁白", "一名圣骑士吼着“圣子万岁！！”冲出掩体，最后被一发155毫米钻地弹吞没。"),
        say("旁白", "这一次，骑士团没有冲出掩体，照原来的稳扎稳打推进。"),
        say("旁白", "炮击信标落在空降场上，钻地弹跟着砸了下来。"),
      ],
      bombard: { coords: PLAZA, damage: 60, targetFactions: ["torch", "allies"] },
    },
    // 794：变种人的吼声，炎洞氏族的绿皮重新围了上来；炮艇的钻地弹还在砸空降场
    {
      id: "evt-hl-roar", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "远处又是一声嘹亮的吼声。是变种人的吼声！"),
        say("旁白", "一群绿皮拎着大口径步枪围了上来，像是在宣誓炎洞氏族对这片废墟的主权。"),
        say("旁白", "炮艇的钻地弹还在往空降场的开阔地上砸。"),
      ],
      spawnUnits: ROARING,
      bombard: { coords: PLAZA, damage: 60, targetFactions: ["torch", "allies"] },
    },
    // 794~795：老白拿下 20 号，带机械化步兵连从骑士团身后杀来
    {
      id: "evt-hl-laobai", trigger: "turn", turn: 7,
      dialogues: [
        say("laobai", "……这里是老白，20号避难所已经控制。"),
        say("laobai", "对不住了，一营的兄弟们，让你们久等了！"),
        say("旁白", "燃烧兵团中最精锐的“机械化步兵连”，从骑士团身后的巷子里杀了过来。"),
      ],
      spawnUnits: COMPANY,
    },
    // 795：云蜓扑翼机在地面火力指引下打空了火箭巢，骑士团的侧翼化作一片火海
    {
      id: "evt-hl-rockets", trigger: "turn", turn: 8,
      dialogues: [
        say("旁白", "埋伏在城区附近的云蜓扑翼机，在地面部队的火力指引下打空了火箭巢。"),
        say("旁白", "骑士团身后的巷子和掩体化作一片火海。"),
        say("旁白", "圣光骑士团的团长把仇恨的目光投向那台拎着短斧的“龙骑兵”，从牙缝里挤出来一句话。"),
        say("圣光骑士团团长", "……天国万岁！"),
      ],
      bombard: { coords: FLANK, damage: 50, targetFactions: ["torch", "allies"] },
    },
    // 逆转推演：骑士团夺回了地堡前厅
    {
      id: "evt-hl-foyer", trigger: "capture", coord: FOYER,
      dialogues: [say("旁白", "地堡前厅夺回来了。绿皮们又涌回了第一道防线。")],
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_ADV_HOLYLIGHT_213: ScenarioDef = dressUnits(STAGE_ADV_HOLYLIGHT_213_BASE, [
  { uids: ["hl-mech-dawn"], art: "xiaguang_power_armor", label: "“霞光”动力装甲" },
  { uids: KNIGHTS, art: "torch_paladin", label: "圣骑士" },
  { defId: "mutant_cyborg", art: "yandong_warrior", label: "炎洞勇士" },
  { defId: "mutant_recoilless", art: "mutant_rocketeer", label: "火箭筒绿皮" },
]);
