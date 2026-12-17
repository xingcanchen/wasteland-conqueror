import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, looksFromMap, withLooks, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 439 章：猎鹰王国第 2 万人队修完工事，立刻从西面和北面强攻丰饶之都；
// 温特亲王带圣甲虫万人队和民兵死守那道金属铸的河堤。猎鹰的“鹰式”飞机一轮轮俯冲，
// 直到不专业反馒带着二十五架联盟战机从东边的太阳里钻出来；
// 亚德带着在 530 号营地缴获的约五十辆征服者十号从西北杀到，猎鹰的前线指挥官下令撤退。
// 第 442 章：钢铁之心号的 400mm 主炮把换防上来的第 1 万人队第 7 千人队阵地抹掉一角，
// 地精兵团的 W-2 轮番扫射，三十架“鹰式”被飞艇的防空炮全歼；
// 温特亲王从河堤西门杀出，在复国军协助下击溃断后的防线。格里芬的主力前一夜已经撤走。
const MAP = [
  "....u....uuuu...", // 0  猎鹰北线工事(9~12,0)
  "..u.............", // 1
  "...u....MMuCuMMM", // 2  M＝河堤（金属铸的大坝，翻不过去）；河堤北闸(11,2)和两侧炮位
  "...u....M..R....", // 3  猎鹰西线战壕(3,3~8)
  ".u.u....M..R..u.", // 4
  "...u....u..R....", // 5
  ".C.CRRRRCRRCRRC.", // 6  猎鹰炮兵阵地(1,6) 西线工事(3,6) 河堤西门(8,6) 指挥所(11,6) 粮仓(14,6)
  "...u....u.......", // 7
  ".u.u....M...u...", // 8
  "........M.......", // 9
  "....u...M..u....", // 10
];
const TERRAIN: Record<string, TerrainType> = { ".": "plains", u: "ruins", C: "city", R: "road", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

// 地图画面：金属铸的河堤（山地格）连成一道，北闸是闸门、西门是堤上的门，两侧废墟格是堤上的炮位；河堤外（西边）的平地是麦田
const LOOKS = {
  ...looksFromMap(MAP, ".", "wheat", { cols: [0, 7] }),
  ...looksFromMap(MAP, "M", "levee"),
  "10,2": "battery", "12,2": "battery", "8,5": "battery", "8,7": "battery",
  "11,2": "sluice", "8,6": "gate",
} as const;

const WEST_GATE = ax(8, 6);
const NORTH_GATE = ax(11, 2);
const FALCON_WEST = ax(3, 6);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const dikeGun = (col: number, row: number): GridBrush =>
  ({ col, row, terrain: "ruins", owner: "alliance", structure: { kind: "trench", faction: "alliance" } });
const falconTrench = (col: number, row: number): GridBrush =>
  ({ col, row, terrain: "ruins", owner: "falcon", structure: { kind: "trench", faction: "falcon" } });

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 河堤上能站人的只有两座门和门两侧的炮位
  dikeGun(8, 5), dikeGun(8, 7), dikeGun(10, 2), dikeGun(12, 2),
  ...[3, 4, 5, 7, 8].map((row) => falconTrench(3, row)),
  ...[9, 10, 11, 12].map((col) => falconTrench(col, 0)),
  { ...site(8, 6, "河堤西门", "alliance", true), ...noIncome, structure: { kind: "bunker", faction: "alliance" } },
  { ...site(11, 2, "河堤北闸", "alliance", true), ...noIncome, structure: { kind: "bunker", faction: "alliance" } },
  { ...site(11, 6, "温特亲王的指挥所", "alliance"), ...noIncome },
  { ...site(14, 6, "丰饶之都粮仓", "alliance"), ...noIncome },
  { ...site(3, 6, "猎鹰西线工事", "falcon", true), ...noIncome, structure: { kind: "trench", faction: "falcon" } },
  { ...site(1, 6, "猎鹰炮兵阵地", "falcon"), ...noIncome },
];
// 河堤以内是丰饶之都，河堤外的麦田都在猎鹰人手里
const startOwner = (col: number, row: number) => (col >= 8 && row >= 2 ? "alliance" : "falcon");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const lion = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "lion_regulars", "alliance", col, row, undefined, 1, vet);
const falcon = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "falcon_infantry", "falcon", col, row, undefined, 1, vet);

// 圣甲虫万人队：以千人为单位一队一队填上河堤（439）
const WEST_WALL = ["hv-lion-w1", "hv-lion-w2", "hv-lion-w3"];
const NORTH_WALL = ["hv-lion-n1", "hv-lion-n2", "hv-lion-n3"];
const garrison = [
  lion(WEST_WALL[0], 8, 5), lion(WEST_WALL[1], 8, 6), lion(WEST_WALL[2], 8, 7),
  lion(NORTH_WALL[0], 10, 2), lion(NORTH_WALL[1], 11, 2), lion(NORTH_WALL[2], 12, 2),
  lion("hv-lion-r1", 9, 5), lion("hv-lion-r2", 9, 6), lion("hv-lion-r3", 11, 3),
  lion("hv-lion-r4", 12, 3), lion("hv-lion-r5", 10, 5),
  lion("hv-lion-guard", 11, 6, 2),
  // 铸铁大炮、老式臼炮、东拼西凑的榴弹炮，全拉上了前线（439）
  u("hv-gun-1", "mortar_squad", "alliance", 9, 7), u("hv-gun-2", "mortar_squad", "alliance", 10, 3),
  u("hv-gun-3", "howitzer_100mm", "alliance", 10, 6),
];
// 猎鹰第 2 万人队：从西面和北面同时强攻（439）
const WEST_ASSAULT = ["hv-fw-1", "hv-fw-2", "hv-fw-3", "hv-fw-4", "hv-fw-5", "hv-fw-6"];
const NORTH_ASSAULT = ["hv-fn-1", "hv-fn-2", "hv-fn-3", "hv-fn-4"];
const assault = [
  falcon(WEST_ASSAULT[0], 5, 5), falcon(WEST_ASSAULT[1], 5, 6), falcon(WEST_ASSAULT[2], 5, 7),
  falcon(WEST_ASSAULT[3], 6, 4), falcon(WEST_ASSAULT[4], 6, 8), falcon(WEST_ASSAULT[5], 6, 6),
  falcon(NORTH_ASSAULT[0], 10, 1), falcon(NORTH_ASSAULT[1], 12, 1), falcon(NORTH_ASSAULT[2], 11, 0), falcon(NORTH_ASSAULT[3], 9, 0),
];
// 西线战壕里的人不出来：第 442 章换防上来的第 1 万人队，格里芬留下断后的弃子
const TRENCH = ["hv-tr-1", "hv-tr-2", "hv-tr-3", "hv-tr-4", "hv-tr-5"];
const SHELLED = [TRENCH[3], TRENCH[4]]; // 第 7 千人队的阵地：400mm 主炮落下的地方
const GUNS = ["hv-fgun-1", "hv-fgun-2"];
const trench = [
  hold(falcon(TRENCH[0], 3, 4), 0), hold(falcon(TRENCH[1], 3, 5), 0), hold(falcon(TRENCH[2], 3, 6), 0),
  hold(falcon(TRENCH[3], 3, 7), 0), hold(falcon(TRENCH[4], 3, 8), 0),
  hold(u(GUNS[0], "howitzer_100mm", "falcon", 1, 5), 0), hold(u(GUNS[1], "howitzer_100mm", "falcon", 1, 7), 0),
];
// 一轮被打光，再填一轮（439）
const WAVE2 = ["hv-w2-1", "hv-w2-2", "hv-w2-3"];
const WAVE3 = ["hv-w3-1", "hv-w3-2", "hv-w3-3", "hv-w3-4"];
const WAVE4 = ["hv-w4-1", "hv-w4-2", "hv-w4-3", "hv-w4-4"];
const wave2 = [falcon(WAVE2[0], 10, 0), falcon(WAVE2[1], 12, 0), falcon(WAVE2[2], 13, 1)];
const wave3 = [falcon(WAVE3[0], 4, 4), falcon(WAVE3[1], 5, 3), falcon(WAVE3[2], 5, 9), falcon(WAVE3[3], 4, 8)];
const wave4 = [falcon(WAVE4[0], 5, 4, 2), falcon(WAVE4[1], 5, 8, 2), falcon(WAVE4[2], 8, 0, 2), falcon(WAVE4[3], 13, 0, 2)];
const ATTACKERS = [...WEST_ASSAULT, ...NORTH_ASSAULT, ...WAVE2, ...WAVE3, ...WAVE4];
// 亚德：在 530 号营地缴获的约五十辆征服者十号，炮塔上打着蜜獾王室的纹章（439）
const YADE = "hv-yade";
const TANKS = [YADE, "hv-tank-1", "hv-tank-2", "hv-tank-3", "hv-tank-4"];
// 由友军 AI 带：先扑向北闸外进攻矛头的北侧，打完再去找剩下的敌人
const flank = <T extends object>(v: T) => ({ ...v, aiOrder: { kind: "attack" as const, target: ax(9, 1) } });
const tanks = [
  flank(u(YADE, "conqueror_10", "allies", 6, 1, "yade")),
  flank(u(TANKS[1], "conqueror_10", "allies", 6, 0)), flank(u(TANKS[2], "conqueror_10", "allies", 7, 0)),
  flank(u(TANKS[3], "conqueror_10", "allies", 5, 1)), flank(u(TANKS[4], "conqueror_10", "allies", 7, 1)),
];
// 钢铁之心号：楚光亲自带着它跟着战线往前推，不深入敌后（442）
const AIRSHIP = "hv-ironheart";
const airship = u(AIRSHIP, "iron_heart_airship", "alliance", 14, 4, "chuguang");
// 留下来断后、还在负隅顽抗的人（442）
const REARGUARD = ["hv-rg-1", "hv-rg-2", "hv-rg-3"];
const rearguard = [hold(falcon(REARGUARD[0], 2, 5), 1), hold(falcon(REARGUARD[1], 2, 7), 1), hold(falcon(REARGUARD[2], 2, 6), 1)];
// 温特亲王带圣甲虫万人队从河堤西门杀出（442）
const SORTIE = ["hv-sortie-1", "hv-sortie-2", "hv-sortie-3"];
const sortie = [lion(SORTIE[0], 9, 4, 2), lion(SORTIE[1], 9, 8, 2), lion(SORTIE[2], 10, 7, 2)];
// 老玩家、硬核：断后的人更多、更老练，顶在西线工事前面不退
const rearVeteran = [hold(falcon("hv-rg-v1", 4, 6, 2), 0), hold(falcon("hv-rg-v2", 2, 4, 2), 1)];
const rearHardcore = [hold(falcon("hv-rg-h1", 2, 8, 3), 1)];

const DIKE_POSTS = [ax(8, 5), ax(8, 6), ax(8, 7), ax(10, 2), ax(11, 2), ax(12, 2)];
const stillFighting = ["evt-hv-collapse"];

export const STAGE_HARVEST_212: ScenarioDef = {
  ...blueprint212("all-212-harvest"), width: 16, height: 11,
  mapArtOrder: 9,
  hostileFactions: ["falcon"],
  factionLabels: { falcon: "猎鹰王国第2、第1万人队" },
  alliesLabel: "蜜獾复国军",
  // 丰饶之都是雄狮王国的要塞：联盟在这里不能征兵，也没有复活点
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["chuguang"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 12,
  tiles: withLooks(buildScenarioGrid(16, 11, "alliance", "falcon", brushes, startOwner), LOOKS)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 2 as const } : t)),
  units: [...garrison, ...assault, ...trench],
  objectives: [
    { id: "obj-hv-dike", type: "survive", text: "守住河堤的西门和北闸（失守即失败），直到猎鹰人撤退",
      targetCoords: [WEST_GATE, NORTH_GATE], untilEventIds: ["evt-hv-retreat"] },
    { id: "obj-hv-counter", type: "capture", text: "反击：从西门杀出去，拿下猎鹰西线工事",
      targetCoords: [FALCON_WEST], afterEventIds: ["evt-hv-collapse"] },
    { id: "obj-hv-north", type: "eliminate", text: "在猎鹰人撤走之前，打垮北闸外的先头",
      targetUnitUids: NORTH_ASSAULT, optional: true },
  ],
  introDialogues: [
    say("旁白", "212年盛夏。军团丢了530号营地，猎鹰王国的第2万人队还是修完了丰饶之都外的工事。"),
    say("旁白", "丰饶之都是雄狮王国中部的粮仓，也是猎鹰人通往雄狮王都路上的最后一道关卡。"),
    say("旁白", "出乎所有人的意料，他们立刻从西面和北面同时强攻。温特亲王带圣甲虫万人队和民兵顶了上去。"),
    say("旁白", "铸铁大炮、老式臼炮、东拼西凑的榴弹炮，全被拉上了前线。哪怕只能拖住敌人两秒。"),
    say("旁白", "那道河堤是金属铸的大坝。守军以千人为单位一队一队往上填，河堤外的攻城部队也一样。"),
  ],
  victoryDialogues: [
    say("旁白", "联盟的侦察机前一夜就发现，至少三支万人队和两支炮兵中队已经向西北撤走。"),
    say("旁白", "留下断后的，都是军团的格里芬将军喂给联盟的弃子。攻不下的要塞，他说放就放。"),
    say("旁白", "楚光没有让飞艇深入敌后追击。联盟不会造一件自己对付不了的武器，军团多半也握着底牌。"),
    say("瓦努斯", "格里芬的坦克呢？从昨天开始我们一辆坦克都没看到。"),
    say("瓦努斯", "总不至于，所有的坦克都在530号营地吧？"),
    say("旁白", "四号绿洲以东的沙漠里，黄昏正在落下。军团的坦克披着伪装网半埋在沙里，炮口指着东方。"),
    say("旁白", "核弹没有送来丰饶之都。楚光更担心南边：它多半正在运往失落谷的机场。"),
  ],
  events: [
    // 439：河堤上的绞肉机，“鹰式”一轮轮俯冲
    {
      id: "evt-hv-assault", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "“以神的名义——”“为了陛下！”“为了王国！”“不惜一切代价守住！”浓烟盖住了河堤。"),
        say("旁白", "一名千夫长被炸断了双腿，还在挥着军刀嘶喊，催士兵去填那段血肉模糊的防线。"),
        say("旁白", "猎鹰的“鹰式”螺旋桨飞机一轮接一轮俯冲，10毫米机枪扫着河堤上的炮兵掩体。"),
      ],
      bombard: { coords: DIKE_POSTS, damage: 15, targetFactions: ["alliance"] },
    },
    {
      id: "evt-hv-strafe", trigger: "turn", turn: 2, unlessEventIds: stillFighting,
      dialogues: [
        say("旁白", "又是一轮俯冲。河堤上的守军倒下一批又顶上一批，炮声始终没有停。"),
        say("旁白", "猎鹰飞行员阿坎特望着机舱外大片的金黄。他的故乡守着一座快要干涸的河堤，没有这样的麦田。"),
      ],
      bombard: { coords: DIKE_POSTS, damage: 20, targetFactions: ["alliance"] },
      spawnUnits: wave2,
    },
    // 439：东边的太阳里钻出二十五架联盟战机
    {
      id: "evt-hv-planes", trigger: "turn", turn: 3, unlessEventIds: stillFighting,
      dialogues: [
        say("旁白", "东边的太阳里忽然钻出一串黑点：二十五架螺旋桨战机，机头画着鲨鱼、老虎和魔鬼。"),
        say("阿坎特", "敌机！"),
        say("旁白", "猎鹰人原以为附近没有敌方机场。三架“鹰式”当场被打成筛子，剩下的被咬住尾巴，又掉了三架。"),
        say("不专业反馒", "想跑？散开追击！每人一架，给我狠狠的打！"),
        say("旁白", "开飞机的是联盟的玩家。频道里嘻嘻哈哈：“好的馒头兄！”“收到！馒头兄！”"),
        say("不专业反馒", "淦！说了多少次，老子叫反馒！"),
        say("旁白", "河堤上炸开了欢呼：“是援军！联盟的援军！”“沙海之灵在上！我们有救了！”"),
      ],
      spawnUnits: wave3,
    },
    {
      id: "evt-hv-winter", trigger: "turn", turn: 4, unlessEventIds: stillFighting,
      dialogues: [
        say("旁白", "丢了空中支援，猎鹰人没有退，反而冲得更凶。圣甲虫万人队已经减员两成。"),
        say("旁白", "参谋说，再这样耗下去，就算守住了也要元气大伤。温特亲王握着望远镜，面无表情。"),
        say("旁白", "“既然他们对这座要塞志在必得，那就让他们在河堤上把血流干！”"),
      ],
      spawnUnits: wave4,
    },
    // 439：亚德的五十辆征服者十号从西北杀到
    {
      id: "evt-hv-yade", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "要塞西北忽然尘土滚滚。约五十辆征服者十号杀进战场，起初攻守两边都没反应过来。"),
        say("旁白", "直到它们朝进攻方开火。这批在530号营地缴获的坦克打出旗帜，画着蜜獾王室的纹章。"),
        say("旁白", "“是蜜獾王国的复国军！”“他们是来帮我们的！！！”被打残的千人队，打出了满编的火力。"),
      ],
      spawnUnits: tanks,
    },
    {
      id: "evt-hv-sky", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "空中也分出了胜负。除了几架往西逃掉的，猎鹰的整支飞行中队几乎全军覆没。"),
      ],
    },
    // 442：飞艇的防空炮全歼三十架“鹰式”，温特亲王从西门杀出。写在炮击那段前面，晚一回合才播
    {
      id: "evt-hv-flak", trigger: "turn", afterEventIds: ["evt-hv-shell"], unlessEventIds: stillFighting,
      dialogues: [
        say("旁白", "西北天边又来了一串黑点：三十架“鹰式”想挽回战局。"),
        { ...say("小柒", "主人，敌方飞机已经进入射界范围！"), ifAlive: [AIRSHIP] },
        { ...say("chuguang", "开火。"), ifAlive: [AIRSHIP] },
        { ...say("旁白", "漫天火雨一瞬间点亮了天空，万里晴空多了一片乌云。任何规避都没有意义。"), ifAlive: [AIRSHIP] },
        { ...say("小柒", "敌方空中单位已经全部歼灭！"), ifAlive: [AIRSHIP] },
        say("旁白", "温特亲王带着圣甲虫万人队从河堤西门杀了出去。地精兵团的W-2还在轮番俯冲。"),
      ],
      bombard: { coords: [ax(3, 4), ax(3, 5), ax(3, 6), ax(1, 5), ax(1, 7), ax(2, 5), ax(2, 6), ax(2, 7)], damage: 45, targetFactions: ["falcon"] },
      spawnUnits: sortie,
    },
    // 442：钢铁之心号的 400mm 主炮。写在撤退那段前面，撤退的下一回合才播
    {
      id: "evt-hv-shell", trigger: "turn", afterEventIds: ["evt-hv-retreat"], unlessEventIds: stillFighting,
      dialogues: [
        say("旁白", "又一个午后。一声巨响，战壕里的猎鹰士兵捂着耳朵探出头：那道令人绝望的河堤还立着。"),
        say("旁白", "他转过身。身后是一座百米宽的深坑，昨天才换防上来的第7千人队阵地，没有一声哀嚎。"),
        say("quanshui", "……这当量怕是不比战术核弹小了。"),
        say("旁白", "联盟从军团夺来的飞艇钢铁之心号，400mm主炮还在冒烟。地精兵团四十架W-2沿冲击波边缘扫射。"),
        say("旁白", "甲板上，风暴兵团的我最黑看向站在一旁的泉水。"),
        say("我最黑", "咱啥时候上？"),
        say("quanshui", "还没到咱们上的时候。飞艇才是这场战争的主角，冲锋陷阵就交给我们的盟友好了。"),
      ],
      bombard: { coords: [], damage: 9999, targetFactions: ["falcon"], targetUnitUids: SHELLED },
      spawnUnits: [airship, ...rearguard],
      difficultySpawns: { veteran: rearVeteran, hardcore: rearHardcore },
    },
    // 439：猎鹰的前线指挥官下令撤退；河堤开门，亚德进城
    {
      id: "evt-hv-retreat", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "大势已去。再恋战，整支万人队的编制都要打完，猎鹰的前线指挥官只能下令撤退。"),
        say("旁白", "三十公里外的猎鹰军营塞满伤员。威廉王子握紧拳头，质问军团的军官。"),
        say("威廉王子", "核弹呢？你们的核弹呢？"),
        say("旁白", "军官只说，永远不要揣测格里芬大人的想法。转头他对着电台报告：“大鱼已经咬钩。”"),
        { ...say("旁白", "河堤开了一道门，放坦克进来。温特亲王迎向亡了国的蜜獾王子亚德。"), ifAlive: [YADE] },
        { ...say("温特亲王", "你居然来了？"), ifAlive: [YADE] },
        { ...say("yade", "是的，我来了。……那些飞机是什么情况？"), ifAlive: [YADE] },
        { ...say("旁白", "亲王说：“是联盟的飞机，突然出现的。多亏了他们，否则我们根本坚持不到你们的到来。”"), ifAlive: [YADE] },
        { ...say("旁白", "“站在这里的每一个人都欠你一个人情。”可他身后有人嫌蜜獾人带来了战祸，感谢的面孔最多只占一半。"), ifAlive: [YADE] },
        { ...say("yade", "这种话就不必说了，咱们可是同一条战线上的盟友……"), ifAlive: [YADE] },
      ],
      withdrawUnitUids: ATTACKERS,
      withdrawLog: "{n} 支猎鹰部队丢下河堤撤走",
    },
    // 442：断后的防线瓦解
    {
      id: "evt-hv-collapse", trigger: "capture", coord: FALCON_WEST, afterEventIds: ["evt-hv-shell"],
      dialogues: [
        say("旁白", "四发400mm重弹压垮了猎鹰士兵的心理防线。放下武器举手投降的，远比被炸死的多。"),
        say("瓦努斯", "太快了。我甚至没看到一丁点儿有效的抵抗。"),
        say("chuguang", "这不好吗？"),
        say("瓦努斯", "倒没有不好，只是让我觉得有些奇怪……"),
      ],
      surrenderFactions: ["falcon"],
      surrenderLog: "{n} 支断后的猎鹰部队放下武器投降",
    },
  ],
};

export const HARVEST_UIDS = { WEST_WALL, NORTH_WALL, WEST_ASSAULT, NORTH_ASSAULT, TRENCH, SHELLED, GUNS, WAVE2, WAVE3, WAVE4, ATTACKERS, YADE, TANKS, AIRSHIP, REARGUARD, SORTIE };
