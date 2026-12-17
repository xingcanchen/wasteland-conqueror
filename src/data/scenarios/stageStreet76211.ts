import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 130~132 章：211 年冬。楚光发了“突袭76号街变种人部落（限10人）”的任务，边缘划水带十个人去，
// 被一个拿猎弓的变种人打了个一死一伤（130）。方长在论坛上写了总结；第二天边缘划水小队再去，
// 蚊子扛了一只半人高的大箱子；牛马小队换上“对蛾装备”去下温室遗址，就在76号街入口，两伙人同路（131）。
// 76号街和高架桥残骸的连接处，边缘划水一行刚进街就中了伏击：最前面两人被射成刺猬，八人躲到掩体后。
// 牛马小队赶来支援，方长肚子中箭；鼹鼠的燃烧瓶、蚊子的“暴风雨0.5”火箭筒；边缘划水摘下 VM 让队友撤。
// 变种人往前推的时候，楚光带人从湿地公园杀了出来；一锤砸飞变种人精英。101 人参战，15 死 6 伤；
// 变种人 11 个全死，没有一个投降（132）。
// 西边是湿地公园的林子和东门，东边是76号街：北面是高架桥的残骸，街两边是变种人藏身的门面。
const MAP = [
  "FFF.uuuuuuuuu.uu", // 0 高架桥残骸
  "FF..u..uu..uu.u.", // 1
  "FF.....u..C.C..u", // 2 北侧门面
  "FF..u.....C.C.u.", // 3
  "F...u.u...C..C..", // 4 汽车残骸(6,4)
  "FCRRRRRCRRRRRRRC", // 5 湿地公园东门(1,5)、汽车残骸后的掩体(7,5)、76号街深处(15,5)
  "F...u.u...C..C..", // 6 汽车残骸(6,6)
  "FF.C......C.C.u.", // 7 温室遗址(3,7)
  "FF....u...C.C..u", // 8 南侧门面
  "FFF..uu..uu.uu..", // 9
  "FFFF.uuuuuuuu.uu", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const COVER = ax(7, 5);
const PARK_GATE = ax(1, 5);
const DEEP = ax(15, 5);
const NORTH_SHOPS = ax(11, 3);
const SOUTH_SHOPS = ax(11, 7);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 走在最前面的人没来得及喊一声就被射成了刺猬，其余八人躲到汽车残骸后面（132）
  { ...site(7, 5, "汽车残骸后的掩体", "alliance", true), ...noIncome },
  // 援军从湿地公园的丛林里杀出来（132）
  { ...site(1, 5, "湿地公园东门", "alliance"), ...noIncome },
  // 牛马小队要下的副本“温室遗址”就在76号街入口（131）
  { ...site(3, 7, "温室遗址", "alliance", false, "ruins"), ...noIncome },
  // 受伤的变种人被同伴拖进街道一侧的门面里（132）
  { ...site(11, 3, "北侧门面", "mutants", true), ...noIncome },
  { ...site(11, 7, "南侧门面", "mutants", true), ...noIncome },
  // 楚光望着街道尽头：那里是变种人的部落，至少三十人（132）
  { ...site(15, 5, "76号街深处", "mutants", false), ...noIncome },
];
// 街口往西是我们来的路，往东是变种人的地盘
const startOwner = (col: number) => (col <= 8 ? "alliance" : "mutants");

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const charge = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });
const militia = (uid: string, col: number, row: number, generalId?: string, hp = 1) => u(uid, "scavenger_militia", "alliance", col, row, generalId, hp);

// 边缘划水小队：十人倒了两个，剩下八人躲在汽车残骸后面；蚊子的箱子刚从队友尸体那捡回来（132）
const BIANYUAN = "s76-bianyuan";
const WENZI = "s76-wenzi";
const front = [
  militia(BIANYUAN, 7, 5, "bianyuan", 0.8),
  militia("s76-front-1", 7, 4, undefined, 0.6),
  militia(WENZI, 6, 6, "wenzi", 0.9),
];
// 牛马小队九人，带的都是“对蛾武器”，只有夜十带着枪；方长肚子上插着一支带钩子的箭（132）
const FANGCHANG = "s76-fangchang";
const MOLES = "s76-moles";
const ox = [
  militia(FANGCHANG, 4, 6, "fangchang", 0.5),
  militia("s76-laobai", 4, 4, "laobai"),
  militia("s76-yeshi", 5, 5, "yeshi"),
  militia(MOLES, 3, 5, "moles"),
];

// 变种人伏击队：身高两米的绿皮，拿猎弓放带钩子的冷箭，躲在街两边的门面和废墟里（132）
const hunter = (uid: string, col: number, row: number, vet: 0 | 1 | 2 = 0, hp = 1) => u(uid, "mutant_hunter", "mutants", col, row, undefined, hp, vet);
const HUNTERS = ["s76-h-1", "s76-h-2", "s76-h-3", "s76-h-4", "s76-h-5", "s76-h-6", "s76-h-7"];
// 伏击队先躲在门面和废墟里放冷箭，不出来硬拼
const ambushers = [
  hold(hunter(HUNTERS[0], 10, 4), 1, ax(11, 4)), // 鼹鼠的燃烧瓶落在他脚下（132）
  hold(hunter(HUNTERS[1], 10, 6), 1, ax(11, 6)), // 蚊子的火箭弹卷起的火把他吞了进去（132）
  hold(hunter(HUNTERS[2], 11, 3, 1), 1, NORTH_SHOPS),
  hold(hunter(HUNTERS[3], 11, 7, 1), 1, SOUTH_SHOPS),
  hold(hunter(HUNTERS[4], 12, 2), 1, NORTH_SHOPS),
  hold(hunter(HUNTERS[5], 12, 8), 1, SOUTH_SHOPS),
  hold(hunter(HUNTERS[6], 13, 5), 1),
];
// 132：感觉到猎物的火力弱了下来，变种人蠢蠢欲动地往前推进
const PUSHERS = ["s76-p-1", "s76-p-2", "s76-p-3"];
const pushers = [charge(hunter(PUSHERS[0], 13, 3), COVER), charge(hunter(PUSHERS[1], 13, 7), COVER), charge(hunter(PUSHERS[2], 14, 5), COVER)];
// 132：一个身形明显比其他变种人更魁梧的“精英”，抡着棍棒把冲上来的玩家像打棒球一样甩飞
const ELITE = "s76-elite";
// 132：楚光带着援军从湿地公园杀出来；参战玩家前后一共 101 人，带着枪、长矛、斧头和标枪
const CHUGUANG = "s76-chuguang";
const RELIEF = ["s76-relief-1", "s76-relief-2", "s76-relief-3", "s76-relief-4", "s76-relief-5", "s76-relief-6", "s76-relief-7", "s76-relief-8"];

// 难度不加兵：老玩家、硬核的变种人更耐打（难度倍率），三档上的将领一样（原著伏击队就是十一个）
const ALL_MUTANTS = [...HUNTERS, ...PUSHERS, ELITE];

export const STAGE_STREET76_211: ScenarioDef = {
  ...blueprint212("all-211-street76"), width: 16, height: 11,
  // 湿地公园东门外：和血手之乱是同一片林子
  mapArtOrder: 1,
  hostileFactions: ["mutants"],
  factionLabels: { mutants: "76号街变种人部落 · 伏击队" },
  // 街口的一场遭遇战：不征兵、不复活；变种人部落的老巢在街道尽头，不在图上
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["bianyuan", "wenzi", "fangchang", "laobai", "yeshi", "moles", "chuguang"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 16,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, startOwner),
  units: [...front, ...ox, ...ambushers],
  objectives: [
    { id: "obj-76-cover", type: "survive", text: "援军赶到之前，守住汽车残骸后的掩体（失守即失败）", targetCoords: [COVER],
      untilEventIds: ["evt-76-relief"] },
    // 变种人不会投降，也不会转身逃跑（132）
    { id: "obj-76-ambush", type: "eliminate", text: "打光76号街入口的变种人伏击队", targetUnitUids: ALL_MUTANTS },
    { id: "obj-76-shops", type: "capture", text: "冲进街边的门面，别让伤员缓过来", targetCoords: [NORTH_SHOPS, SOUTH_SHOPS], optional: true },
  ],
  introDialogues: [
    say("旁白", "211年冬，楚光发了个任务：突袭76号街的变种人部落，限十人。"),
    say("旁白", "边缘划水带队十人去了，结果被一个拿猎弓的变种人打了个一死一伤。"),
    say("fangchang", "变种人血厚防高、恢复力强，策划多半是想在新手村测试一下非对称战斗。"),
    say("旁白", "第二天，边缘划水小队又出发了。蚊子为了一雪前耻，扛上了一只半人高的大箱子。"),
    say("旁白", "牛马小队换上打蛾子的“对蛾装备”去下温室遗址，没带枪。副本就在76号街入口。"),
    say("小柒", "主人，您的玩家好像遇上麻烦了！"),
  ],
  victoryDialogues: [
    say("旁白", "76号街入口的遭遇战，以404号避难所的胜利告终。"),
    say("旁白", "玩家这边参战101人，15死6伤；变种人参战11人，11死，没有一个投降。"),
    say("旁白", "“101个人围攻11个，竟然比对面还多死4个！”“冲的还是太早了，应该射一会儿再冲。”"),
    say("旁白", "“我们围攻的这家伙，身上插了三支标枪，还在那儿挥着棒槌和我们打！”"),
    say("laobai", "管理者大人，我们要乘胜追击吗？"),
    say("chuguang", "你的伤势不轻，继续战斗很容易造成不可逆的损伤。"),
    say("chuguang", "带着你的队友，回培养舱里休息吧。"),
    say("旁白", "楚光没有追击：变种人在街口设伏却不进森林，谨慎又精通游击；此时不增援，多半是故意示弱。"),
    say("旁白", "楚光对游牧民首领吴铁斧说：76号街的变种人至少有三十人，让你的人离那边远点。"),
  ],
  events: [
    // 132：最前面两人被射成刺猬；牛马小队赶来，方长肚子中了一箭
    {
      id: "evt-76-ambush", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "76号街与高架桥残骸的连接处，边缘划水一行刚一进街，就遭了变种人的伏击。"),
        say("旁白", "最前面的两人被当场射成刺猬，其余八人散开退到掩体后，开枪还击。"),
        say("旁白", "牛马小队听到枪声赶来支援，几支冷箭立刻朝他们飞了过来。方长肚子上中了一箭。"),
        say("fangchang", "淦！要是老子把机械复合弓给带着，不射死这帮逼崽子！"),
        say("laobai", "那些箭都是带钩子的，你硬要拔，小心把肠子给带出来！"),
      ],
    },
    // 132：鼹鼠点燃燃烧瓶递给力量系玩家扔出去；离开掩体的变种人被集火打成大残，又被同伴拖进门面
    {
      id: "evt-76-molotov", trigger: "turn", turn: 2,
      dialogues: [
        { ...say("旁白", "鼹鼠点燃燃烧瓶递给身边的力量系玩家，由他扔出去，瓶子越过防线落在变种人阵地上。"), ifAlive: [MOLES] },
        { ...say("旁白", "力量系玩家点燃燃烧瓶扔了出去，燃烧的木焦油溅了变种人一身。"), ifDead: [MOLES] },
        say("旁白", "火把变种人逼出了掩体，前面的队友趁机集火，十几发子弹打在它们身上。"),
        say("旁白", "可只是打残根本没用：伤员很快被同伴拖进街边门面，变种人的恢复力强得离谱。"),
        { ...say("yeshi", "妈的！老子从来没打过这么恶心的对手！"), ifAlive: ["s76-yeshi"] },
      ],
      bombard: { coords: [], damage: 90, targetUnitUids: [HUNTERS[0]] },
    },
    // 132：燃烧瓶用光；蚊子扛起大腿粗的火箭筒，“废艾尔！”
    {
      id: "evt-76-rocket", trigger: "turn", turn: 3,
      dialogues: [
        { ...say("moles", "咱都没带枪，撤吧！"), ifAlive: [MOLES] },
        { ...say("bianyuan", "淦！你们别抛下我们啊！"), ifAlive: [BIANYUAN] },
        { ...say("moles", "蚊子呢？！你丫的还要准备多久！"), ifAlive: [MOLES] },
        { ...say("wenzi", "废艾尔！"), ifAlive: [WENZI] },
        { ...say("旁白", "有人从蚊子的大箱子里翻出火箭筒，点燃引信，扛上了肩。"), ifDead: [WENZI] },
        say("旁白", "箱子里的火箭筒射出一发燃烧弹头，虽未直击，卷起的火却把一名变种人吞了进去。"),
        { ...say("fangchang", "对面至少还有10个！"), ifAlive: [FANGCHANG] },
        { ...say("laobai", "我怎么感觉特么至少有20个！"), ifAlive: ["s76-laobai"] },
      ],
      bombard: { coords: [], damage: 400, targetUnitUids: [HUNTERS[1]] },
    },
    // 132：弹药快打光了，边缘划水摘下 VM 塞进挎包扔回来，给步枪装上刺刀
    {
      id: "evt-76-vm", trigger: "turn", turn: 4,
      dialogues: [
        { ...say("旁白", "弹药快打光了。边缘划水摘下手腕上的VM塞进挎包扔回来，给步枪装上了刺刀。"), ifAlive: [BIANYUAN] },
        { ...say("bianyuan", "把我的VM带回去！你们快撤！"), ifAlive: [BIANYUAN] },
        { ...say("yeshi", "卧槽，兄弟，你疯了？！和变种人拼刺刀？！"), ifAlive: ["s76-yeshi", BIANYUAN] },
        { ...say("yeshi", "不是，我的意思是你把枪也扔过来啊！"), ifAlive: ["s76-yeshi", BIANYUAN] },
        say("旁白", "似乎感觉到猎物火力减弱，变种人蠢蠢欲动，开始往前推进。"),
      ],
      spawnUnits: pushers,
    },
    // 132：援军从湿地公园的丛林里杀出来，扔掉 VM 冲锋；变种人不逃，反被激起了凶性
    {
      id: "evt-76-relief", trigger: "turn", turn: 4, afterEventIds: ["evt-76-vm"],
      dialogues: [
        say("旁白", "湿地公园的方向忽然传来动静。楚光带着援军，从丛林中杀了出来。"),
        { ...say("fangchang", "援军！我们的援军来了！"), ifAlive: [FANGCHANG] },
        say("旁白", "“杀啊！”“为了联盟！”“为了管理者陛下！”冲锋之前，他们扔掉了自己的VM。"),
        say("旁白", "变种人没有像掠夺者那样转身逃跑。在它们眼里，这群待宰的羔羊竟敢肉搏，反倒激起了凶性！"),
        say("旁白", "一个身形比同伴明显更魁梧的变种人精英，抡着棍棒把冲在前面的玩家像打棒球一样甩飞。"),
      ],
      spawnUnits: [
        u(CHUGUANG, "graycoat_infantry", "alliance", 1, 5, "chuguang"),
        ...[[2, 4], [2, 6], [1, 3], [1, 7], [3, 3], [3, 7], [0, 4], [0, 6]].map(([c, r], i) => u(RELIEF[i], "graycoat_infantry", "alliance", c, r)),
        charge({ ...hunter(ELITE, 14, 4, 2), morale: "high" as const }, COVER),
      ],
    },
    // 132：精英冲向那个武装成铁罐头的人（援军杀到的下一回合）；楚光一锤，氮气装甲爆开，精英摔在十几米外的垃圾桶旁
    {
      id: "evt-76-hammer", trigger: "turn", turn: 5, afterEventIds: ["evt-76-relief"],
      dialogues: [
        { ...say("旁白", "“来吧！你们这群蚂蚁！还有谁敢站在我的面前！”精英看见一个武装成铁罐头的人，迎面冲了上去。"), ifAlive: [CHUGUANG, ELITE] },
        { ...say("chuguang", "再见。"), ifAlive: [CHUGUANG, ELITE] },
        { ...say("旁白", "楚光一锤砸下，锤面上的氮气瞬间爆开。精英摔在十几米外的垃圾桶旁，胳膊和五脏六腑都碎了。"), ifAlive: [CHUGUANG, ELITE] },
        { ...say("旁白", "“管理者牛逼！”“冲啊！”“人头是我的啦！”"), ifAlive: [CHUGUANG, ELITE] },
        { ...say("旁白", "玩家们一拥而上，长矛和标枪把那个精英钉在了地上。"), ifAlive: [ELITE], ifDead: [CHUGUANG] },
      ],
      bombard: { coords: [], damage: 400, targetUnitUids: [ELITE] },
    },
  ],
};

export const STREET76_UIDS = { PUSHERS, BIANYUAN, WENZI, FANGCHANG, MOLES, HUNTERS, ELITE, CHUGUANG, RELIEF, ALL_MUTANTS };
export const STREET76_COORDS = { COVER, PARK_GATE, DEEP, NORTH_SHOPS, SOUTH_SHOPS };
