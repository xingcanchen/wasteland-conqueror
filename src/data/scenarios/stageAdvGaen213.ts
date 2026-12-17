import type { AxialCoord, ScenarioDef, ScenarioEventRule } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { onDeck } from "./stage16IronHeartNight213";
import { dressUnits } from "./unitDress";

// 狂潮线，奇部落族长伽恩视角的逆转推演（第 606~610 章）：213 年元月，锦河战役第四天夜里。
// 奇部落的地表巢穴丢了，残部退进地下（606）。大祭司戈摩给伽恩穿上了生物质装甲“噩梦”，
// 让他带着上万只蝠翼人去夺悬在锦河上空的钢铁之心号：这艘飞艇火力很猛，对近身的威胁却无计可施（606）。
// 半路上一个自称圣子的声音要他散开飞、贴着地面飞（607）。舰炮的近炸榴弹、五十架 W-2 和蚊子的氢气飞艇
// 把一万只削到不到四千（608），登舰的蝠翼人和吕北的近卫兵团在 400 毫米主炮与升降梯周围混战，
// 燃烧兵团坐蝰蛇赶回来（608~609）；伽恩在升降梯前撞上楚光，俯冲被偏导护盾带偏，被一锤砸死（609~610）。
// 逆转推演：这一次，蝠翼人一次压上、不分批送，先端掉 W-2 起降的跑道，赶在楚光出来之前占住舰桥或动力舱。
// 只打仗：蝠翼人只叫蝠翼人，不讲来历；圣子（阿尔祖）只由旁白转述；戈摩有立绘，只说原著里的话（606 章，与霍格一关一致）；单挑不演，结尾一句交代原著。
// 地图沿用主线“钢铁之心号甲板夜战”（all-16）：船体轮廓之外是舰外夜空（river），只有蝠翼人和飞机过得去。
// 只改三处：东北角那片废墟改成动力舱，左舷那段跑道头改成 W-2 起降跑道，都画成能占的据点。
// 兵牌：W-2 攻击机沿用“蜻蜓 / 蚊式”改装轰炸机的数值、换了自己的兵牌；近卫兵团的五式外骨骼暂用外骨骼突击队兵牌；
// 舰员和地勤沿用灰外套突击班的数值、换了自己的兵牌；企业第 26 突击队的动力装甲沿用开拓者号陆战队动力装甲的数值、换了自己的兵牌。
// 第 26 突击队原著是战斗结束才落到甲板北侧（610）；这里拖到第 9 回合他们就赶到，是推演里的设定。

const sky: GridBrush[] = [];
for (let row = 0; row < 11; row++) for (let col = 0; col < 16; col++) if (!onDeck(col, row)) sky.push({ col, row, terrain: "river" });
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const BRIDGE = ax(8, 7);
const POWER = ax(10, 2);
const RUNWAY = ax(2, 5);
const GUN = ax(7, 5);
const LIFT = ax(7, 3);
const brushes: GridBrush[] = [
  ...sky,
  ...Array.from({ length: 12 }, (_, i): GridBrush => ({ col: 2 + i, row: 5, terrain: "road", supplyRoad: true })),
  ...[1, 2, 3, 4, 6, 7, 8].map((row): GridBrush => ({ col: 7, row, terrain: "road", supplyRoad: true })),
  ...[[3, 3], [5, 2], [12, 3], [2, 7], [13, 7], [4, 8], [11, 8], [9, 3], [5, 7]]
    .map(([col, row]): GridBrush => ({ col, row, terrain: "ruins" })),
  { ...site(7, 1, "北端着陆区", "alliance"), ...noIncome },
  { ...site(7, 3, "弹药升降梯", "alliance", false, "ruins"), ...noIncome },
  { ...site(4, 4, "左舷防空炮位", "alliance", false, "ruins"), ...noIncome },
  { ...site(11, 4, "右舷防空炮位", "alliance", false, "ruins"), ...noIncome },
  { ...site(7, 5, "400毫米主炮", "alliance"), ...noIncome, structure: { kind: "bunker", faction: "alliance" } },
  { ...site(3, 6, "左舷接舷口", "alliance", false, "ruins"), ...noIncome },
  { ...site(12, 6, "右舷接舷口", "alliance", false, "ruins"), ...noIncome },
  { ...site(8, 7, "舰桥入口", "alliance", true), ...noIncome, structure: { kind: "bunker", faction: "alliance" } },
  { ...site(6, 8, "舰员阵地", "alliance", false, "ruins"), ...noIncome },
  // 推演新画的两处据点
  { ...site(10, 2, "动力舱", "alliance", true), ...noIncome },
  { ...site(2, 5, "W-2起降跑道", "alliance"), ...noIncome },
];
const CITY_LEVEL: Record<string, 1 | 2> = { 北端着陆区: 1, "400毫米主炮": 2, 舰桥入口: 1 };
// 甲板归守军，舰外夜空是蝠翼人的
const startOwner = (col: number, row: number) => (onDeck(col, row) ? "alliance" as const : "mutants" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });

// 伽恩穿着“噩梦”从左舷后方落上甲板（和主线那一关同一格）；十四队蝠翼人还在舰尾外的夜空里
const JIAEN = "a213-jiaen";
const bat = (uid: string, col: number, row: number) => u(uid, "batwing", "mutants", col, row, undefined, 1, 2);
const BAT_SPOTS = [[1, 10], [3, 10], [5, 10], [7, 10], [9, 10], [11, 10], [13, 10], [2, 9], [4, 9], [11, 9], [13, 9], [15, 9], [1, 8], [14, 8]];
const swarm = BAT_SPOTS.map(([col, row], i) => bat(`a213-bat-${i + 1}`, col, row));
const BATS = swarm.map((x) => x.uid);
const horde = [{ ...u(JIAEN, "nightmare_armor", "mutants", 4, 8, "jiaen", 1, 3), morale: "high" as const }, ...swarm];

// 守舰的是吕北带的近卫兵团（不过三百人）、两处防空炮位和舰员（608）
const LVBEI = "a213-lvbei";
const exo = (uid: string, col: number, row: number, generalId?: string, vet: 1 | 2 | 3 = 1) => u(uid, "exo_infantry", "alliance", col, row, generalId, 1, vet);
const gray = (uid: string, col: number, row: number) => u(uid, "graycoat_infantry", "alliance", col, row);
const aa = (uid: string, col: number, row: number) => u(uid, "aa_quad_truck", "alliance", col, row);
const AA = ["a213-aa-port", "a213-aa-starboard"];
const garrison = [
  hold(exo(LVBEI, 6, 5, "lvbei", 3), 2, GUN),
  hold(exo("a213-guard-1", 7, 4), 2, GUN),
  hold(exo("a213-guard-2", 8, 5), 2, BRIDGE),
  hold(exo("a213-guard-3", 6, 6), 2, BRIDGE),
  hold(exo("a213-guard-4", 9, 6), 2, BRIDGE),
  hold(aa(AA[0], 4, 4), 1), hold(aa(AA[1], 11, 4), 1),
  hold(gray("a213-crew", 6, 8), 1),
  // 炮组、舰桥值班的、轮机兵和跑道地勤守在原地不走
  hold(gray("a213-gun-crew", 7, 5), 0), hold(gray("a213-bridge-crew", 8, 7), 0),
  hold(gray("a213-power-crew", 10, 2), 0), hold(gray("a213-runway-crew", 2, 5), 0),
];
// 五十架 W-2 分成左右两个编队，已经从跑道上溜了出去（608）；落羽带队
const W2 = (uid: string, col: number, row: number, generalId?: string) => u(uid, "mosquito_bomber", "alliance", col, row, generalId, 1, 2);
const LUOYU = "a213-w2-luoyu";
const wings = [W2(LUOYU, 0, 4, "luoyu"), W2("a213-w2-left", 1, 2), W2("a213-w2-right", 15, 4)];
// 跑道没丢的话，打光了弹药的 W-2 落下来挂好弹再飞出去（推演）
const SORTIE_1 = [W2("a213-w2-s1", 1, 4), W2("a213-w2-s2", 1, 6)];
const SORTIE_2 = [W2("a213-w2-s3", 2, 4), W2("a213-w2-s4", 2, 6)];
// 燃烧兵团坐两架蝰蛇赶回来，悬停在甲板最北侧跳下来（608~609）
const LAOBAI = "a213-laobai";
const BURNING = [
  hold(u(LAOBAI, "power_armor", "alliance", 7, 1, "laobai", 1, 2), 3, POWER),
  hold(exo("a213-fangchang", 6, 1, "fangchang", 2), 3, POWER),
  hold(exo("a213-kuangfeng", 8, 1, "kuangfeng", 2), 3, POWER),
];
// 楚光从弹药升降梯的出口走上甲板（609）
const CHUGUANG = "a213-chuguang";
const chuguang = hold({ ...u(CHUGUANG, "power_armor", "alliance", 7, 3, "chuguang", 1, 3), morale: "high" as const }, 2, LIFT);
// 企业第 26 突击队坐两架虎鲸赶来（609 出发，原著 610 战斗结束才落地）
const COMMANDO = [
  u("a213-c26-armor", "pioneer_power_armor", "enterprise", 9, 1, undefined, 1, 2),
  u("a213-c26-exo", "exo_infantry", "enterprise", 5, 1, undefined, 1, 2),
];

const SKY: AxialCoord[] = sky.map((b) => ax(b.col, b.row));
// 蚊子的飞艇飘到钢铁之心号身前炸开：舰尾外那一片夜空
const BLAST: AxialCoord[] = sky.filter((b) => b.row >= 7).map((b) => ax(b.col, b.row));

// 占住舰桥入口或动力舱，连续守住两个回合：每回合开始时看一次还在不在手里。
// 守满两回合时把另一处也划给奇部落，主要目标（两处都在手里）随之达成；两处都打下来也算。
const holdChain = (tag: string, at: AxialCoord, other: AxialCoord, name: string, firstLine: string, lastLine: string): ScenarioEventRule[] => [
  { id: `evt-a213-${tag}-2t`, trigger: "turn", turn: 3, afterEventIds: [`evt-a213-${tag}-1h`], dialogues: [] },
  { id: `evt-a213-${tag}-1t`, trigger: "turn", turn: 2, afterEventIds: [`evt-a213-${tag}`], dialogues: [] },
  { id: `evt-a213-${tag}-1h`, trigger: "capture", coord: at, afterEventIds: [`evt-a213-${tag}-1t`],
    dialogues: [say("旁白", `${name}守住了一个回合，再撑一个回合。`)] },
  { id: `evt-a213-${tag}-2h`, trigger: "capture", coord: at, afterEventIds: [`evt-a213-${tag}-2t`],
    dialogues: [say("旁白", lastLine)], seizeTiles: { coords: [other], faction: "mutants" } },
  { id: `evt-a213-${tag}`, trigger: "capture", coord: at, dialogues: [say("旁白", firstLine)] },
];

export const ADV_GAEN_UIDS = { JIAEN, BATS, LVBEI, AA, LUOYU, W2: wings.map((x) => x.uid), SORTIE_1: SORTIE_1.map((x) => x.uid),
  SORTIE_2: SORTIE_2.map((x) => x.uid), BURNING: BURNING.map((x) => x.uid), LAOBAI, CHUGUANG, COMMANDO: COMMANDO.map((x) => x.uid) };
export const ADV_GAEN_COORDS = { BRIDGE, POWER, RUNWAY, GUN, LIFT, SKY, BLAST };

const STAGE_ADV_GAEN_213_BASE: ScenarioDef = {
  ...blueprint212("adv-213-gaen"), playerFaction: "mutants", width: 16, height: 11,
  // 和主线钢铁之心号甲板夜战是同一块甲板
  mapArtOrder: 16,
  hostileFactions: ["alliance", "enterprise"],
  factionLabels: { alliance: "钢铁之心号的守军（近卫兵团、地精兵团、燃烧兵团）", enterprise: "企业第26突击队" },
  // 蝠翼人一次放出去：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["jiaen"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "mutants", "alliance", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...horde, ...garrison, ...wings],
  difficultyUnits: {
    // 老玩家：舰桥后面多一班值守的舰员；硬核：动力舱门口多一队近卫，主炮前多一班舰员
    veteran: [hold(gray("a213-v-1", 9, 8), 1, BRIDGE)],
    hardcore: [hold(exo("a213-h-1", 10, 3), 2, POWER), hold(gray("a213-h-2", 5, 5), 1)],
  },
  objectives: [
    { id: "obj-a213-ship", type: "capture", text: "第10回合结束前，占住舰桥入口或动力舱，连续守满两个回合（两处都拿下也算）",
      targetCoords: [BRIDGE, POWER] },
    { id: "obj-a213-jiaen", type: "protect", text: "伽恩不能倒下", targetUnitUids: [JIAEN] },
    { id: "obj-a213-runway", type: "capture", text: "先端掉W-2起降的跑道，让它们落不下来、挂不上弹", targetCoords: [RUNWAY], optional: true },
    { id: "obj-a213-swarm", type: "protect", text: "一次压上、不分批送：十四队蝠翼人至少留下七队", targetUnitUids: BATS, minCount: 7, optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从奇部落那一边打，结局不照原著。"),
    say("旁白", "锦河战役第四天夜里，奇部落的地表巢穴丢了，残部退进了地下。"),
    say("jiaen", "你知道我要的不是那堆烧火棍儿，我要的是能把那个铁疙瘩弄下来的东西！"),
    say("旁白", "大祭司戈摩给伽恩穿上了生物质装甲“噩梦”，还把上万只蝠翼人交到伽恩手里。"),
    say("戈摩", "钢铁之心号的火力很猛……但对来自近距离的威胁却无计可施。"),
    say("jiaen", "……复仇时刻到了！"),
    say("旁白", "飞到半路，一个自称圣子的声音钻进伽恩脑子里：散开飞，离地别超过三十米。"),
    say("jiaen", "知道了，你能不能先从老子的脑袋里滚出去，我不喜欢和藏头露尾的家伙讲话！"),
  ],
  victoryDialogues: [
    say("旁白", "灰雾里，钢铁之心号的要害被蝠翼人死死占住，人类再也夺不回去。"),
    say("jiaen", "哈哈哈！死吧！都给我去死——"),
    say("旁白", "这一次，伽恩活着站在了钢铁之心号的甲板上。"),
    say("旁白", "原著里，伽恩俯冲时被偏导护盾带偏，被楚光一锤砸碎了脑袋。"),
  ],
  events: [
    // 607~608：雷达在正南方向发现一万零七十八个目标，155mm 近炸引信榴弹在雾里次第炸开
    {
      id: "evt-a213-flak-1", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "钢铁之心号的雷达在正南方向发现了一万零七十八个目标。"),
        say("旁白", "近炸引信的155mm榴弹在灰雾里次第炸开，还在天上的蝠翼人成片往下掉。"),
        say("jiaen", "散开！！"),
      ],
      bombard: { coords: SKY, damage: 45, targetFactions: ["mutants"] },
    },
    // 608：W-2 编队咬上来；舰炮还在往天上倾泻弹药
    {
      id: "evt-a213-flak-2", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "第二轮炮火又扫过夜空。已经扑上甲板的蝠翼人，舰炮打不着了。"),
        say("jiaen", "只敢躲在远处开炮的懦夫们，你们是没吃饱饭吗？"),
        { ...say("luoyu", "跟我上！不惜一切代价拖住它们！嗷嗷嗷！"), ifAlive: [LUOYU] },
      ],
      bombard: { coords: SKY, damage: 30, targetFactions: ["mutants"] },
    },
    // 608：蚊子开着灌满氢气、装满炸药的运输飞艇迎着蝠翼人撞上去，一下炸掉近五百只
    {
      id: "evt-a213-airship", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "一艘灰白色的运输飞艇从下方飘到钢铁之心号身前，迎着蝠翼人撞了过去。"),
        say("wenzi", "哈哈哈！丑东西们，你们蚊子爷爷来咯！"),
        say("wenzi", "别客气，大口的吃……不够再来尝尝这玩意儿！"),
        say("旁白", "上千公斤炸药连着上万立方米氢气一起炸开，扑在飞艇上的蝠翼人全被火球吞了。"),
        say("jiaen", "老子要杀了你们！！！"),
      ],
      bombard: { coords: BLAST, damage: 80, targetFactions: ["mutants"] },
    },
    // 608~609：燃烧兵团坐两架蝰蛇赶回来，悬停在甲板最北侧
    {
      id: "evt-a213-viper", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "两架蝰蛇载着燃烧兵团赶了回来，悬停在甲板最北侧。"),
        say("laobai", "一种长着翅膀的畜生，……准备上了。"),
      ],
      spawnUnits: BURNING,
    },
    // 推演：跑道还在人类手里，打光弹药的 W-2 就能落下来挂弹再飞
    {
      id: "evt-a213-sortie-1", trigger: "turn", turn: 4, unlessEventIds: ["evt-a213-runway"],
      dialogues: [say("旁白", "跑道上挂好了弹的W-2又滑了出去，咬住天上的蝠翼人。")],
      spawnUnits: SORTIE_1,
    },
    // 609：伽恩站在 400 毫米主炮旁，忽然把怒火全冲着戈摩去了
    {
      id: "evt-a213-gomo", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "打到这一步，伽恩忽然想通了一件事，满腔怒火全冲着大祭司戈摩去了。"),
        { ...say("jiaen", "戈摩！是你对不对！一定是你干的！"), ifAlive: [JIAEN] },
        { ...say("jiaen", "去吧！撕碎他们！撕碎你们看到的所有人！！！"), ifAlive: [JIAEN] },
      ],
    },
    // 609：升降梯出口站着一台湛蓝色的动力装甲，高斯步枪洞穿了伽恩
    {
      id: "evt-a213-chuguang", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "升降梯的出口站着一台湛蓝色的动力装甲，一枪高斯步枪洞穿了伽恩。"),
        { ...say("jiaen", "是你！！联盟的首领！哈哈哈！！！"), ifAlive: [JIAEN] },
        say("chuguang", "真是个扭曲的家伙。"),
        { ...say("chuguang", "看到我就这么让你兴奋么？"), ifAlive: [JIAEN] },
        { ...say("jiaen", "啊……我很兴奋，兴奋到肌肉都在颤抖！"), ifAlive: [JIAEN] },
      ],
      spawnUnits: [chuguang],
      bombard: { coords: [], damage: 40, targetUnitUids: [JIAEN], targetFactions: ["mutants"] },
    },
    {
      id: "evt-a213-sortie-2", trigger: "turn", turn: 7, unlessEventIds: ["evt-a213-runway"],
      dialogues: [say("旁白", "又一队W-2在跑道上挂好了弹，滑出去扑向甲板上空。")],
      spawnUnits: SORTIE_2,
    },
    // 609~610：企业派来的第 26 突击队坐两架虎鲸赶到（原著里到的时候仗已经打完了）
    {
      id: "evt-a213-orca", trigger: "turn", turn: 9,
      dialogues: [say("旁白", "两架虎鲸从夜空中飞来，悬停降落在甲板北侧，企业的第26突击队到了。")],
      spawnUnits: COMMANDO,
    },
    // 推演：先端掉跑道，W-2 就落不下来了
    {
      id: "evt-a213-runway", trigger: "capture", coord: RUNWAY,
      dialogues: [say("旁白", "跑道落进了奇部落手里。天上的W-2打光了弹药，再也落不下来。")],
    },
    ...holdChain("bridge", BRIDGE, POWER, "舰桥入口",
      "蝠翼人扑进了舰桥入口。再守满两个回合，这艘铁疙瘩就是奇部落的了。",
      "舰桥入口守满了两个回合，钢铁之心号的舰桥落进了奇部落手里。"),
    ...holdChain("power", POWER, BRIDGE, "动力舱",
      "蝠翼人钻进了动力舱。再守满两个回合，这艘铁疙瘩就是奇部落的了。",
      "动力舱守满了两个回合，钢铁之心号的心脏落进了奇部落手里。"),
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_ADV_GAEN_213: ScenarioDef = dressUnits(STAGE_ADV_GAEN_213_BASE, [
  { uids: ["a213-runway-crew"], art: "ship_crew", label: "跑道地勤" },
  { defId: "graycoat_infantry", faction: "alliance", art: "ship_crew", label: "钢铁之心号舰员" },
  { defId: "mosquito_bomber", faction: "alliance", art: "w2_attacker", label: "W-2 攻击机" },
  { defId: "pioneer_power_armor", art: "e26_power_armor", label: "第26突击队动力装甲" },
]);
