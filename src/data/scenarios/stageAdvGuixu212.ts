import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 狂潮线，启蒙会视角的逆转推演（第 508~513 章）：212 年秋末，联军端掉黑石变种人部落之后，在 0 号避难所（工业大厦地下）外扎营。
// 营地病床上躺着从休眠舱里救出来的“易海”，楚光识破了他：那是启蒙会的归墟，一具远程操控的克隆身体（508）。
// 雷云风暴压下来，飞行器升不了空，信号传不远；部署在附近的相位炮打瘫了两艘飞艇。裁决者号朝黑石部落的方向坠落，
// 钢铁之心号撑开气囊、降落伞，滑到营地旁的开阔地上，搁浅之后还能当炮台用（508、510）。
// 几百人分成几十支小队从四面压向营地；死亡兵团的狼骑兵从钢铁之心号坠落的方向冲出来，前排一触即溃；
// 无人机编队被企业第26突击队的EMP火箭筒打下来；钢铁之心号的400mm主炮把后排的支援火力送走了（510~511）。
// 庄岚跟着探索队下到避难所，在X-13区被夜十识破、被消防系统的凝胶黏住（510）；X-13区休眠舱里的门徒和一名“引路人”
// 没能醒来，最后一起被俘（512）。联盟顺着中继信号塔找到一根通往远处的信号线，没找到指挥部（512~513）。
// 逆转推演：相位炮的压制撑不了太久（原著里科研船上的杨凯就是这么想的），八个回合之内攻下营地指挥所，
// 并接应庄岚带着X-13区修复好的数据撤出地图。“做对了”做成三个次要目标：抢在冲锋前打掉死亡之爪骑兵的集结点；
// 无人机别往东营房的EMP火箭跟前送；守住中继信号塔。
// 只打仗：庄岚在地下做的事（刺杀瓦力、冒用女研究员的身份、在反应堆附近放炸弹）都不写，也不做成目标；
// 主炮打在后排只写“阵地被掀翻”。克隆兵“心智如白纸”是原著设定，保留。
// 归墟是远程操控的身体，躺在营地的病床上，不上战场，只在开场说原话；阿德里亚、吴昌年用自己的立绘说原话；庄岚、引路人、杨凯有立绘，但这一关里没有能用的原话，由旁白交代。
// 兵牌：五式“轻骑兵”外骨骼的门徒小队用外骨骼突击队；十式“誓约”外骨骼沿用 K-10“铁壁”重型外骨骼步兵的数值、换了自己的兵牌；
// 遥控的速成克隆兵用军团克隆人轻步兵（原著里正是从威兰特人那里弄来的）；无人机编队沿用“蜻蜓 / 蚊式”改装轰炸机的数值、换了自己的兵牌
// （212 年没有无人机兵牌，十字蛛 / 狼蛛机群要到 213 年）；电磁弹射的迫击炮暂用迫击炮支援组；
// 庄岚（光学迷彩、轻型外骨骼的三阶段觉醒者特工）沿用火炬外骨骼渗透兵的数值、换了自己的兵牌，引路人用外骨骼突击队。
// 对面：死亡兵团的狼骑兵用驯化死亡之爪；第26突击队的动力装甲沿用开拓者号陆战队动力装甲的数值、换了自己的兵牌（和外传黑石部落那一关一样），
// 扛EMP火箭筒的士兵用外骨骼突击队（单兵火箭筒）；钢铁之心号搁浅在地上，不归地面指挥，它的主炮按回合由剧情打。
// 相位炮部署在场外，只做开局的剧情打击。
const MAP = [
  "u....u.....u...u", // 0 北面废墟：启蒙会的几支小队和无人机编队从这里摸过来
  ".u.......u......", // 1 (13,1) 搁浅的钢铁之心号
  "...u..u.....C..u", // 2 (12,2) 死亡之爪骑兵的集结点（钢铁之心号旁边）
  ".u.....u......u.", // 3
  "..u....u.u......", // 4 营房(7,4)、军团代表的驻地(9,4)
  "...RRRRRCu...u.u", // 5 往营地西门的路，(8,5) 营地指挥所，(9,5) 半坍塌的营房；(15,5) 裁决者号坠落的方向
  "..u....u..C.u...", // 6 营房(7,6)、东营房(10,6) 第26突击队的EMP火箭筒；(12,6) 抛锚的学院科研船
  ".u........R...u.", // 7 营地往工业大厦的路
  "..C.u......R....", // 8 (2,8) 中继信号塔；(0,8)~(0,10) 撤离点
  "...u......uCu...", // 9 (11,9) 工业大厦 · 0号避难所入口
  "..u.....u..u....", // 10 (8,10) 工业大厦西侧的货梯口
];
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", R: "road", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const HQ = ax(8, 5);
const RALLY = ax(12, 2);
const EMP_SITE = ax(10, 6);
const RELAY = ax(2, 8);
const VAULT = ax(11, 9);
const EXITS = [ax(0, 8), ax(0, 9), ax(0, 10)];
// EMP火箭筒的射程：东营房和它东、南两侧（紧挨指挥所的两格不算，攻指挥所不会被顺带打到）
const EMP_ZONE = [ax(10, 6), ax(10, 5), ax(11, 6), ax(9, 7), ax(10, 7)];
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 5, "联军营地 · 指挥所", "alliance", true), ...noIncome },
  { ...site(12, 2, "死亡之爪骑兵的集结点", "alliance"), ...noIncome },
  { ...site(10, 6, "东营房 · 第26突击队的EMP火箭筒", "enterprise"), ...noIncome },
  { ...site(11, 9, "工业大厦 · 0号避难所入口", "enterprise"), ...noIncome },
  // 营地旁边的废墟里，挂着混凝土色伪装网的信号塔（513）
  { ...site(2, 8, "中继信号塔", "celestials"), ...noIncome },
  { col: 13, row: 1, terrain: "plains", label: "搁浅的钢铁之心号" },
  { col: 7, row: 4, terrain: "ruins", label: "营房" },
  { col: 7, row: 6, terrain: "ruins", label: "营房" },
  { col: 9, row: 4, terrain: "ruins", label: "军团代表的驻地" },
  { col: 9, row: 5, terrain: "ruins", label: "半坍塌的营房（“易海”的病床）" },
  { col: 12, row: 6, terrain: "ruins", label: "抛锚的学院科研船" },
  { col: 15, row: 5, terrain: "ruins", label: "裁决者号坠落的方向" },
  { col: 8, row: 10, terrain: "ruins", label: "工业大厦西侧的货梯口" },
  ...EXITS.map(({ q, r }, i): GridBrush => ({ col: q + (r - (r & 1)) / 2, row: r, terrain: "plains", owner: "celestials",
    label: i === 1 ? "撤离点 · 顺着信号线撤出雷云风暴" : "撤离点", isKeyObjective: true })),
];
// 西边、北面和西南是启蒙会摸上来的方向；中间和东边是联军的营地
const startOwner = (col: number, row: number) =>
  (col <= 3 || (row <= 1 && col <= 10) || (row >= 9 && col <= 6) ? "celestials" as const : "alliance" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });

// ---------- 启蒙会（玩家）：几十个小队、几百人，大多穿外骨骼，加上遥控的克隆兵和无人机（510、513） ----------
const mine = (uid: string, defId: string, col: number, row: number, vet: 1 | 2 | 3 = 2) => u(uid, defId, "celestials", col, row, undefined, 1, vet);
const EXOS = ["gx-exo-1", "gx-exo-2", "gx-exo-3", "gx-exo-4", "gx-exo-5", "gx-exo-6", "gx-exo-7"];
const OATHS = ["gx-oath-1", "gx-oath-2", "gx-oath-3"];
const CLONES = ["gx-clone-1", "gx-clone-2", "gx-clone-3", "gx-clone-4"];
const DRONES = ["gx-drone-1", "gx-drone-2"];
const MORTARS = ["gx-mortar-1", "gx-mortar-2"];
const disciples = [
  // 西面的主力：顺着往营地西门的路压上去
  mine(EXOS[0], "exo_infantry", 1, 4), mine(EXOS[1], "exo_infantry", 1, 6), mine(OATHS[0], "k10_heavy_infantry", 2, 5),
  mine(EXOS[5], "exo_infantry", 3, 4), mine(EXOS[6], "exo_infantry", 3, 6), mine(OATHS[2], "k10_heavy_infantry", 1, 5),
  mine(CLONES[0], "legion_clone", 2, 3, 1), mine(CLONES[1], "legion_clone", 2, 7, 1),
  // 后排的支援火力：几门电磁弹射的迫击炮（511）
  mine(MORTARS[0], "mortar_squad", 0, 3), mine(MORTARS[1], "mortar_squad", 0, 6),
  // 北面的小队和无人机编队
  mine(EXOS[2], "exo_infantry", 9, 0), mine(OATHS[1], "k10_heavy_infantry", 10, 0),
  mine(DRONES[0], "mosquito_bomber", 8, 0), mine(DRONES[1], "mosquito_bomber", 7, 1),
  mine(CLONES[2], "legion_clone", 6, 1, 1),
  // 西南面的小队，离中继信号塔最近
  mine(EXOS[3], "exo_infantry", 3, 9), mine(EXOS[4], "exo_infantry", 5, 10), mine(CLONES[3], "legion_clone", 4, 8, 1),
];

// 509~510、512：庄岚唤醒 X-13 区休眠的同胞，带着修复好的数据从工业大厦的货梯口出来
const ZHUANGLAN = "gx-zhuanglan";
const GUIDE = "gx-guide";
const X13 = [
  { ...mine(ZHUANGLAN, "torch_exo_raider", 8, 10, 3), generalId: "zhuanglan", morale: "high" as const },
  { ...mine(GUIDE, "exo_infantry", 7, 10, 3), morale: "high" as const },
  mine("gx-sleeper", "exo_infantry", 9, 10),
];

// ---------- 联军营地（敌方） ----------
const ally = (uid: string, defId: string, col: number, row: number, generalId?: string) => u(uid, defId, "alliance", col, row, generalId, 1, 2);
const corp = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "enterprise", col, row, undefined, 1, 2);
// 钢铁之心号搁浅在营地旁的开阔地上，不归地面指挥（510）
const AIRSHIP = "gx-ironheart";
const LVBEI = "gx-lvbei";
const EMP_TEAM = "gx-emp";
const RALLY_GUARD = "gx-rally-claw";
const camp = [
  { ...ally(AIRSHIP, "iron_heart_airship", 13, 1), dormant: true, dormantNote: "搁浅在营地旁 · 不归地面指挥" },
  // 楚光的亲卫队长吕北守着指挥所（512~513）
  hold(ally(LVBEI, "exo_infantry", 8, 5, "lvbei"), 0),
  ally("gx-camp-1", "graycoat_infantry", 7, 4),
  ally("gx-camp-2", "exo_infantry", 7, 6),
  // 阿德里亚和麦克伦带着几名航空陆战队员留在营地里（504、510）
  hold(u("gx-legion", "exo_infantry", "legion", 9, 4, undefined, 1, 2), 1),
  // 几名第26突击队的士兵把吴昌年拉到营房后面，展开移动掩体（510）
  hold(corp("gx-corp-camp", "exo_infantry", 9, 5), 1),
  hold(corp(EMP_TEAM, "exo_infantry", 10, 6), 0),
  // 钢铁之心号旁边，死亡兵团的骑手正往集结点聚
  hold(ally(RALLY_GUARD, "tamed_deathclaw", 12, 2), 1),
  hold(ally("gx-rally-inf", "exo_infantry", 13, 3), 1),
  // 第26突击队大多去了工业大厦（510）
  hold(corp("gx-vault-armor", "pioneer_power_armor", 11, 9), 1),
  hold(corp("gx-vault-exo", "exo_infantry", 12, 8), 1),
];

// 510：营地进入战斗状态，联盟、企业和威兰特人的部队完成集结
const MUSTER = [ally("gx-muster-1", "exo_infantry", 8, 3), ally("gx-muster-2", "graycoat_infantry", 8, 7)];
// 510：楚光骑上妮蔻，死亡兵团的狼骑兵从钢铁之心号坠落的方向冲出来
const CHUGUANG = "gx-chuguang";
const rider = (uid: string, col: number, row: number) => ally(uid, "tamed_deathclaw", col, row);
const CHARGE = [rider("gx-rider-1", 11, 2), rider("gx-rider-2", 13, 2), rider("gx-rider-3", 12, 3)];
// 逆转推演：集结点被打掉了，只聚起来一骑
const SCATTERED = [rider("gx-rider-late", 14, 2)];
// 511：没有坐骑的步兵和燃烧兵团的精锐跟着冲锋
const BURNING = [ally("gx-burning", "burning_assault", 14, 4), ally("gx-burning-exo", "exo_infantry", 13, 4)];
// 511：狼骑兵散开，搜索击落飞艇的相位炮和信号源
const HUNTERS = [rider("gx-hunter-1", 7, 8)];
// 老玩家、硬核：营地里多一队守指挥所的近卫、多一骑搜索的狼骑兵；硬核再多一台守工业大厦的动力装甲
const VETERAN_CAMP = [ally("gx-vet-guard", "exo_infantry", 8, 4)];
const HARDCORE_CAMP = [corp("gx-hc-armor", "pioneer_power_armor", 11, 7)];
const VETERAN_HUNTERS = [rider("gx-hunter-2", 8, 9)];

export const GUIXU_UIDS = {
  EXOS, OATHS, CLONES, DRONES, MORTARS, ZHUANGLAN, GUIDE, AIRSHIP, LVBEI, EMP_TEAM, RALLY_GUARD, CHUGUANG,
  MUSTER: MUSTER.map((x) => x.uid), CHARGE: CHARGE.map((x) => x.uid), SCATTERED: SCATTERED.map((x) => x.uid),
  BURNING: BURNING.map((x) => x.uid), HUNTERS: HUNTERS.map((x) => x.uid), X13: X13.map((x) => x.uid),
  VETERAN_CAMP: VETERAN_CAMP.map((x) => x.uid), HARDCORE_CAMP: HARDCORE_CAMP.map((x) => x.uid), VETERAN_HUNTERS: VETERAN_HUNTERS.map((x) => x.uid),
};
export const GUIXU_COORDS = { HQ, RALLY, EMP_SITE, RELAY, VAULT, EXITS, EMP_ZONE };

const STAGE_ADV_GUIXU_212_BASE: ScenarioDef = {
  ...blueprint212("adv-212-guixu"), playerFaction: "celestials", width: 16, height: 11,
  // 和外传“黑石部落之战”是同一片大荒漠（营地离黑石部落约一公里），沿用那一关的画面
  mapArtOrder: 13,
  hostileFactions: ["alliance", "enterprise", "legion"],
  factionLabels: {
    celestials: "启蒙会（归墟远程指挥）",
    alliance: "联盟（死亡兵团、燃烧兵团、近卫）",
    enterprise: "企业第26突击队",
    legion: "军团裁决者号的航空陆战队",
  },
  // 埋伏在附近的就这些人：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["zhuanglan"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "celestials", "alliance", brushes, startOwner),
  units: [...disciples, ...camp],
  difficultyUnits: { veteran: VETERAN_CAMP, hardcore: HARDCORE_CAMP },
  objectives: [
    { id: "obj-gx-hq", type: "capture", text: "相位炮的压制撑不了太久：八个回合之内，攻下营地指挥所", targetCoords: [HQ] },
    { id: "obj-gx-zhuanglan", type: "evacuate", text: "接应庄岚：她带着X-13区修复好的数据，从西南边撤出雷云风暴", targetUnitUids: [ZHUANGLAN], targetCoords: EXITS, afterEventIds: ["evt-gx-x13"] },
    { id: "obj-gx-rally", type: "capture", text: "抢在狼骑兵冲锋之前，打掉钢铁之心号旁边的死亡之爪集结点", targetCoords: [RALLY], afterEventIds: ["evt-gx-rally"], optional: true },
    { id: "obj-gx-drones", type: "protect", text: "无人机别往东营房的EMP火箭筒跟前送：两个编队都要保住", targetUnitUids: DRONES, optional: true },
    { id: "obj-gx-relay", type: "survive", text: "守住营地旁废墟里的中继信号塔：战场上的无线电全靠它转", targetCoords: [RELAY], wholeBattle: true, optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从启蒙会那一边打，结局不照原著。"),
    say("旁白", "212年秋末，大荒漠。联军端掉黑石部落，在0号避难所外扎了营。"),
    say("旁白", "启蒙会一直在旁边盯着他们：联军扎营，他们就在旁边埋伏。"),
    say("旁白", "营地的病床上躺着从休眠舱里救出来的“易海”。楚光识破了他。"),
    say("guixu", "聪明，我越来越欣赏你了……没错，我就是启蒙会的人。"),
    say("guixu", "称呼我为归墟！"),
    say("旁白", "庄岚跟着探索队下到了避难所里。原著里，她被夜十识破，黏在了地上。"),
    say("旁白", "这一次，她直接去X-13区，唤醒休眠的同胞，取回修复好的数据。"),
    say("旁白", "原著里，狼骑兵一个冲锋就冲垮了前锋，无人机被EMP火箭打了下来。"),
    say("旁白", "这一次：先打掉死亡之爪的集结点，无人机绕开EMP火箭，守住中继塔。"),
  ],
  victoryDialogues: [
    say("旁白", "营地指挥所落进了启蒙会手里。庄岚带着X-13的数据，撤出了雷云风暴。"),
    say("旁白", "推演到此为止。原著里，死亡兵团的骑兵一个冲锋就冲垮了前锋。"),
    say("旁白", "无人机被EMP火箭打了下来，后排的支援火力被钢铁之心号的主炮掀翻。"),
    say("旁白", "庄岚和引路人被俘。联盟顺着中继塔，只找到一根通往远处的信号线。"),
    say("旁白", "原著里打完这一仗，学院的郑昊这样评价联盟的士兵。"),
    say("zhenghao", "想要击败他们，必须速战速决。"),
  ],
  events: [
    // 508、510：相位炮打瘫两艘飞艇；钢铁之心号撑开气囊滑到营地旁边
    {
      id: "evt-gx-phase", trigger: "turn", turn: 1,
      dialogues: [
        say("guixu", "雷云风暴应该已经抵达了这一带……现在开始，任何消息都从这儿传不出去。"),
        say("旁白", "雷云风暴已经形成。飞行器升不了空，信号的传输距离被削弱到了极点。"),
        say("chuguang", "想要我的命，那就来试试吧。"),
        say("guixu", "那就试试吧。"),
        say("guixu", "不过在此之前，我建议你留意下头顶。"),
        say("旁白", "部署在附近的相位炮开火了。两艘飞艇的偏导护盾和反重力同时失效。"),
        say("旁白", "裁决者号朝着黑石部落的方向砸了下去。"),
        say("旁白", "钢铁之心号撑开一顶顶气囊，向营地旁边的开阔地带缓缓滑翔。"),
        say("guixu", "这是……什么玩意儿？！"),
        say("chuguang", "感到荣幸吧，这本来是为裁决者号准备的。"),
        say("guixu", "呵呵……雕虫小技。"),
      ],
    },
    // 510：几十支小队同时开火；营地完成集结，学院的科研船想走没走成
    {
      id: "evt-gx-muster", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "数百人分成几十支小队，几乎同时朝着营地内倾泻出轻重火力。"),
        say("吴昌年", "这群家伙疯了吗？！"),
        say("旁白", "阿德里亚朝麾下的军官大声吼了起来。"),
        say("阿德里亚", "特娘的，准备战斗！"),
        say("旁白", "学院的科研船想撤离，还没离开地面多远，便抛锚摔了下来。"),
      ],
      spawnUnits: MUSTER,
    },
    // 510：楚光骑上妮蔻（集结点有没有被打掉，他都会冲出来）
    {
      id: "evt-gx-chuguang", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "一台湛蓝色的动力装甲翻身骑上了一只死亡之爪。"),
        say("mcclen", "就算给他们人手一把高斯步枪，外行也是外行。"),
      ],
      spawnUnits: [{ ...rider(CHUGUANG, 12, 1), generalId: "chuguang" }],
    },
    // 510~511：狼骑兵从钢铁之心号坠落的方向冲出来。集结点先被打掉就聚不起来
    {
      id: "evt-gx-charge", trigger: "turn", turn: 3, unlessEventIds: ["evt-gx-rally"],
      dialogues: [
        say("旁白", "身披重甲的死亡之爪踏着滚滚尘埃，从钢铁之心号坠落的方向冲了过来。"),
        say("旁白", "千人规模的作战，他们确实是头一回。不少活人不自觉地往后挪了脚步。"),
        say("chuguang", "碾碎他们！"),
      ],
      spawnUnits: CHARGE,
    },
    // 逆转推演：集结点丢了，骑兵没能聚成一股
    {
      id: "evt-gx-scattered", trigger: "turn", turn: 3, afterEventIds: ["evt-gx-rally"], unlessEventIds: ["evt-gx-charge"],
      dialogues: [
        say("旁白", "集结点已经丢了。楚光身后只跟上来零零散散的几骑。"),
        say("chuguang", "碾碎他们！"),
      ],
      spawnUnits: SCATTERED,
    },
    // 逆转推演：北面的小队抢先打掉了集结点
    {
      id: "evt-gx-rally", trigger: "capture", coord: RALLY, unlessEventIds: ["evt-gx-charge"],
      dialogues: [say("旁白", "钢铁之心号旁边的集结点被打掉了。死亡之爪的骑手没能聚成一股。")],
    },
    // 509、512：庄岚唤醒 X-13 区休眠舱里的门徒和引路人，带着修复好的数据从货梯口出来
    {
      id: "evt-gx-x13", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "工业大厦西侧的货梯口，庄岚带着X-13区醒过来的同胞摸了出来。"),
        say("旁白", "其中还有一名“引路人”：在启蒙会里，介于长老和门徒之间。"),
        say("旁白", "修复好的X-13数据就在庄岚身上。把她送出雷云风暴。"),
      ],
      spawnUnits: X13,
    },
    // 511：前锋压进营地，配合收割的无人机被第26突击队的EMP火箭筒打了下来。东营房先丢了就打不出来
    {
      id: "evt-gx-emp-1", trigger: "turn", turn: 3, unlessEventIds: ["evt-gx-emp-site"],
      dialogues: [
        say("旁白", "第26突击队的士兵扛起EMP火箭筒，朝东营房一带轰了一轮。"),
        say("旁白", "飞进那一片的无人机，会像下饺子一样落在地上。"),
      ],
      bombard: { coords: EMP_ZONE, damage: 90, targetFactions: ["celestials"] },
    },
    {
      id: "evt-gx-emp-2", trigger: "turn", turn: 5, unlessEventIds: ["evt-gx-emp-site"],
      dialogues: [say("旁白", "东营房的EMP火箭筒又打了一轮，电弧在营房上空炸开。")],
      bombard: { coords: EMP_ZONE, damage: 90, targetFactions: ["celestials"] },
    },
    {
      id: "evt-gx-emp-site", trigger: "capture", coord: EMP_SITE,
      dialogues: [say("旁白", "东营房拿下了。第26突击队的EMP火箭筒哑了。")],
    },
    // 511：钢铁之心号的 400mm 主炮反制，后排的支援火力几乎刚开火就被掀翻
    {
      id: "evt-gx-400mm", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "从那么高的地方掉下来，钢铁之心号竟然还没有完全失去战斗力。"),
        say("旁白", "一发400mm重炮砸在后排的迫击炮阵地上。弹坑截断了往后撤的路。"),
      ],
      bombard: { coords: [], damage: 70, targetUnitUids: MORTARS },
    },
    // 511：没有坐骑的步兵和燃烧兵团的精锐也冲了上来
    {
      id: "evt-gx-burning", trigger: "turn", turn: 4,
      dialogues: [say("旁白", "冲锋的不只是狼骑兵。没有坐骑的步兵和燃烧兵团的精锐也压了上来。")],
      spawnUnits: BURNING,
    },
    // 511：狼骑兵散开，搜索击落飞艇的相位炮和信号源
    {
      id: "evt-gx-hunt", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "楚光让死亡兵团的狼骑兵散开，去搜击落飞艇的相位炮和附近的残敌。"),
        say("旁白", "死亡之爪是废土上最优秀的猎手之一。中继信号塔就在营地旁边的废墟里。"),
      ],
      spawnUnits: HUNTERS,
      difficultySpawns: { veteran: VETERAN_HUNTERS },
    },
    // 511：雷云往南移；相位炮对引力场的扰动持续时间有限
    {
      id: "evt-gx-storm", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "滚动着雷霆的黑云，正在向着南方的天空缓缓移动。"),
        say("旁白", "科研船里的杨凯并不着急：相位炮对引力场的扰动持续时间有限。"),
      ],
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_ADV_GUIXU_212: ScenarioDef = dressUnits(STAGE_ADV_GUIXU_212_BASE, [
  { uids: [ZHUANGLAN], art: "zhuanglan", label: "庄岚" },
  { uids: OATHS, art: "oath_exo", label: "十式“誓约”外骨骼" },
  { uids: DRONES, art: "drone_swarm", label: "无人机编队" },
  { defId: "pioneer_power_armor", art: "e26_power_armor", label: "第26突击队动力装甲" },
]);
