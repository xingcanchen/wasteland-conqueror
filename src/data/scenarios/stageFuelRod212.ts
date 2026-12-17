import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 第 297~299 章：212 年春，Beta0.2 上线第四天。殷方在一处推进器装配厂的地下仓库找到了避难所能用的
// 燃料棒（剩余能量 67%），有了它 401 号避难所才能重新运转（297）。全员换上“五式”轻骑兵外骨骼的
// 牛马小队（老白、方长、夜十、狂风，加上新人戒烟）背着它穿过清泉市东区的丛林街道，离安全区还剩两公里，
// 夜十忽然察觉到“杀意”（297）。火炬教会的外骨骼小队早埋伏在这里，要抢回殷方带走的黑箱：
// 空爆的信号干扰弹让 VM 和无人机全部失灵，街对面的窗口喷出机枪火舌，迪米特的四人小队从侧翼包上来；
// 方长子弹时间一箭射穿拉文的左肺，再一发爆裂箭逼退迪米特；老白绕到六百米外的小区花坛，
// 那里一台重型外骨骼正双臂撑地连发迫击炮。楚光看见五个绿点从地图上消失，派蚊子的木头飞机赶来，
// 两挺 10mm 机枪把泰德连人带甲打成筛子；乌伦打出信号弹，火炬的人撤进了废墟（298）。
// 吕北带近卫兵团赶到时只剩一台烧焦的外骨骼（299）。
// 西边是牛马小队藏燃料棒的临街楼房，东北六百米外是迫击炮阵地，南边的小巷是迪米特包抄的路。
const MAP = [
  "uFuu.uFFuuF.uuFu", // 0
  "u.uFuu.uFu.uuF.u", // 1
  "uCu.uFuu.uFu.uFu", // 2 二十层的高楼(1,2)
  "u.uFu.uuFu.uCuF.", // 3 小区花坛(12,3)
  ".uFuCu.uFuu.uuFu", // 4 藏燃料棒的楼(4,4)
  "RRRRRRRRRRRRRRRR", // 5 东区的街道
  "u.uFu.uCuFu.uFuu", // 6 街对面开火的窗口(7,6)
  ".uFuu.uFuu.uFu.u", // 7
  "u.u.uFu.uFuu.uFu", // 8 侧翼的小巷
  "uFu.u.uuFu.uFuu.", // 9
  "u.uuFu.uFuu.uu.u", // 10
];
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", F: "forest", C: "city", R: "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const CRATE = ax(4, 4);
const HIGH_RISE = ax(1, 2);
const MG_HOUSE = ax(7, 6);
const GARDEN = ax(12, 3);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 老白一脚踢开半掩的房门，把装燃料棒的长方体箱子放在楼里安全的地方（298）
  { ...site(4, 4, "藏燃料棒的临街楼房", "alliance", true), ...noIncome },
  // 夜十往高处移动，二十层的楼顶能看到整条街（298）
  { ...site(1, 2, "二十层的高楼", "alliance"), ...noIncome },
  // 街道正对面的窗口忽然喷出粗长的火舌（298）
  { ...site(7, 6, "街对面开火的窗口", "torch"), ...noIncome },
  // 六百米外的小区花坛：重型外骨骼双臂撑地，背上的炮管每打一发，地上都震起一片尘土（298）
  { ...site(12, 3, "小区花坛（迫击炮阵地）", "torch", true), ...noIncome },
];
// 西半条街是牛马小队散开控制的地方；街对面和东北的小区在火炬手里
const startOwner = (col: number, row: number) => (col >= 6 && row >= 5) || col >= 9 ? "torch" : "alliance";

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const torch = (uid: string, col: number, row: number, vet: 0 | 1 | 2 = 1, hp = 1) => u(uid, "torch_exo_raider", "torch", col, row, undefined, hp, vet);

// 298：五人配合默契地散开在楼的周围；老白和戒烟在前排，方长、狂风在街的另一侧，夜十往高处走
const LAOBAI = "fr-laobai";
const FANGCHANG = "fr-fangchang";
const YESHI = "fr-yeshi";
const KUANGFENG = "fr-kuangfeng";
const JIEYAN = "fr-jieyan";
const ox = [
  u(LAOBAI, "exo_infantry", "alliance", 5, 4, "laobai"),
  u(JIEYAN, "exo_infantry", "alliance", 4, 5, undefined, 1, 1),
  u(FANGCHANG, "exo_infantry", "alliance", 3, 6, "fangchang"),
  u(KUANGFENG, "exo_infantry", "alliance", 2, 6, "kuangfeng"),
  u(YESHI, "exo_infantry", "alliance", 2, 3, "yeshi"),
];

// 火炬的外骨骼小队：街对面的机枪组、迪米特的侧翼小队、乌伦守着泰德的迫击炮阵地（298）
const MG = ["fr-mg-1", "fr-mg-2"];
const mg = [hold(torch(MG[0], 7, 6, 2), 1, MG_HOUSE), hold(torch(MG[1], 8, 6), 1, MG_HOUSE)];
const DIMITRI = "fr-dimitri";
const RAVEN = "fr-raven";
const D_SQUAD = [DIMITRI, RAVEN, "fr-medic", "fr-d-4"];
const ALLEY = ax(4, 8);
const dSquad = [hold(torch(DIMITRI, 4, 8, 2), 2, ALLEY), hold(torch(RAVEN, 5, 8), 2, ALLEY),
  hold(torch(D_SQUAD[2], 3, 8), 2, ALLEY), hold(torch(D_SQUAD[3], 5, 9), 2, ALLEY)];
const TED = "fr-ted";
const ULUN = "fr-ulun";
const U_SQUAD = [ULUN, "fr-u-2", "fr-u-3"];
const mortar = [hold(u(TED, "torch_mortar_exo", "torch", 12, 3, undefined, 1, 2), 0),
  hold(torch(ULUN, 11, 3, 2), 1, GARDEN), hold(torch(U_SQUAD[1], 12, 2), 1, GARDEN), hold(torch(U_SQUAD[2], 13, 4), 1, GARDEN)];
const TORCH = [...MG, ...D_SQUAD, TED, ...U_SQUAD];
// 乌伦打信号弹是为了“提醒前面的队友”（298）：老玩家、硬核档把这些人放到花坛周围
const AHEAD_VETERAN = [hold(torch("fr-ahead-1", 13, 2), 1, GARDEN)];
const AHEAD_HARDCORE = [hold(torch("fr-ahead-2", 11, 2), 1, GARDEN)];
const AHEAD = [...AHEAD_VETERAN, ...AHEAD_HARDCORE].map(x => x.uid);

// 298：蚊子的木头飞机（机头画着鲨齿，两挺 10mm 机枪）第 4 回合赶到，交给玩家用两个回合；
// 299：它在长久农庄外颠了几个来回才停稳，所以第 6 回合开始时飞回去。沿用“蚊式”改装轰炸机的数值，换了自己的兵牌
const PLANE = "fr-wenzi-plane";
const plane = u(PLANE, "mosquito_bomber", "alliance", 10, 3);

const STAGE_FUEL_ROD_212_BASE: ScenarioDef = {
  ...blueprint212("all-212-fuelrod"), width: 16, height: 11,
  // 清泉市东区的丛林街道：借用丛林激战（第三生态保护园一带）的浓绿林地画面
  mapArtOrder: 8,
  hostileFactions: ["torch"],
  factionLabels: { torch: "火炬教会 · 乌伦的外骨骼小队" },
  // 一场护送途中的遭遇战：不征兵、不复活，敌人不造兵
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["laobai", "fangchang", "yeshi", "kuangfeng"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "alliance", "torch", brushes, startOwner),
  units: [...ox, ...mg, ...dSquad, ...mortar],
  difficultyUnits: { veteran: AHEAD_VETERAN, hardcore: AHEAD_HARDCORE },
  objectives: [
    { id: "obj-fr-crate", type: "survive", text: "守住藏燃料棒的楼，等蚊子的飞机赶到", targetCoords: [CRATE], untilEventIds: ["evt-fr-shark"] },
    { id: "obj-fr-garden", type: "capture", text: "绕到小区花坛，端掉那台“自行火炮”", targetCoords: [GARDEN] },
    { id: "obj-fr-mg", type: "eliminate", text: "端掉花坛那台“自行火炮”之前，打哑街对面窗口里的机枪", targetUnitUids: MG, optional: true },
    { id: "obj-fr-dimitri", type: "eliminate", text: "端掉花坛那台“自行火炮”之前，打垮迪米特包抄上来的小队", targetUnitUids: D_SQUAD, optional: true },
  ],
  introDialogues: [
    say("旁白", "212年春，殷方在推进器装配厂的地下仓库里找到一根燃料棒，401号避难所有救了。"),
    say("旁白", "换上“五式”轻骑兵外骨骼的牛马小队背着它穿过清泉市东区，离安全区还剩两公里。"),
    say("旁白", "带着新人“戒烟”，五个人走在丛林密布的街道上。"),
    say("kuangfeng", "一般来说抄近路是标准的立FLAG行为。"),
    say("fangchang", "那就稳一点好了。"),
    say("yeshi", "不用选了。杀意……很微弱……但我能感觉到它。"),
    say("laobai", "准备战斗！"),
  ],
  victoryDialogues: [
    say("旁白", "敌人已经退进废墟深处。VM的信号还没恢复，总不能把燃料棒丢在这儿去追。"),
    say("fangchang", "老白，你还好吧？"),
    say("laobai", "别太担心，也就中了七八枪。这要是现实里，我估计已经没了。"),
    say("kuangfeng", "不用估计了，自信一点。"),
    say("旁白", "方长从殉爆的外骨骼里拽出烧焦的尸体，领口挂着一块铁牌，上面刻着一支火把。"),
    say("fangchang", "火炬的标志……上面刻着他的名字，但我不认得这几个字。"),
    say("旁白", "吕北带着二十名近卫兵团的老兵赶到时，花坛中央只剩一台烧焦的外骨骼。"),
    say("旁白", "楚光的蜂鸟无人机追上撤离的敌兵，却被一把反无人机电磁枪打断连接——他们往北去了。"),
    say("chuguang", "他们是火炬的人。"),
  ],
  events: [
    // 298：头顶嗖的一声，炮弹在二十米外空爆，飘下蒲公英似的纤维——信号干扰弹，VM 和无人机全部失灵
    {
      id: "evt-fr-jam", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "头顶嗖的一声，炮弹在二十米外的半空炸开，飘下漫天蒲公英似的纤维。"),
        say("kuangfeng", "是信号干扰弹！VM失灵了！"),
        { ...say("yeshi", "靠！我就说无人机怎么动不了！"), ifAlive: [YESHI] },
        say("laobai", "夜十，找制高点，把观察手打掉！戒烟跟着我，想办法把迫击炮端了！"),
        say("旁白", "街道对面的窗口忽然喷出机枪火舌，侧翼小巷也响起了密集的枪声。"),
      ],
    },
    // 298：方长中了两枪，子弹时间里一记三棱箭射穿拉文的左肺；再一发爆裂箭，上百发钢珠横扫掩体
    {
      id: "evt-fr-arrow", trigger: "turn", turn: 2,
      dialogues: [
        { ...say("旁白", "方长胸口中了两枪，扔下打空的冲锋枪，架起破晓复合弓——子弹时间！"), ifAlive: [FANGCHANG] },
        { ...say("旁白", "蓄满力的三棱箭没入烟雾，一名黑甲士兵闷哼仰倒。医疗兵喊：“左肺被贯穿！拉文快不行了！”"), ifAlive: [FANGCHANG] },
        { ...say("旁白", "一发爆裂箭在掩体上空炸开，上百发钢珠横扫下来。"), ifAlive: [FANGCHANG] },
        { ...say("迪米特", "别小瞧了他们！那个人手中的弓有古怪！"), ifAlive: [FANGCHANG, DIMITRI] },
        { ...say("kuangfeng", "他们包过来了！"), ifAlive: [KUANGFENG] },
        { ...say("fangchang", "后撤！"), ifAlive: [FANGCHANG] },
      ],
      bombard: { coords: [], damage: 60, targetUnitUids: D_SQUAD },
    },
    // 298：夜十爬上高处，一枪打裂一名火炬士兵的防弹板；乌伦喊话要黑箱，老白学着原样喊回去
    {
      id: "evt-fr-shout", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "远处一声枪响，一名外骨骼士兵侧身中枪，防弹板开裂——夜十抢到制高点了。"),
        { ...say("乌伦", "投降吧！你已经被包围了！"), ifAlive: [ULUN] },
        { ...say("乌伦", "我们不会杀你，只要你们肯交出从我们手上偷来的黑箱！"), ifAlive: [ULUN] },
        { ...say("laobai", "投降！你们已经被包围了！"), ifAlive: [LAOBAI, ULUN] },
        { ...say("乌伦", "？？？"), ifAlive: [LAOBAI, ULUN] },
      ],
      bombard: { coords: [], damage: 70, targetUnitUids: [U_SQUAD[1]] },
    },
    // 298：楚光看见五个绿点从地图上消失，派蚊子的木头飞机；机头画着鲨齿，两挺 10mm 马克沁把泰德打成筛子
    {
      id: "evt-fr-shark", trigger: "turn", turn: 4,
      dialogues: [
        say("小柒", "主人，您的燃烧兵团信号从地图上消失了。"),
        say("chuguang", "让蚊子的飞机过去看看！"),
        say("wenzi", "兄弟萌！等我！"),
        say("旁白", "一架机头画着鲨齿的木头飞机呼啸着扑向花坛炮阵。"),
        { ...say("乌伦", "泰德！躲开！"), ifAlive: [ULUN] },
        say("旁白", "——已经来不及了。"),
        say("wenzi", "啊哒哒哒！去死吧！"),
        say("旁白", "两挺10mm机枪劈头盖脸一顿乱扫，泰德的重型外骨骼弹药箱和电池窜起半米高的火花。"),
      ],
      bombard: { coords: [], damage: 600, targetUnitUids: [TED] },
      spawnUnits: [plane],
    },
    // 299：飞机不能一直挂在天上，掉头飞回长久农庄
    {
      id: "evt-fr-plane-home", trigger: "turn", turn: 6,
      dialogues: [say("旁白", "蚊子的木头飞机掉头飞回了长久农庄。")],
      withdrawUnitUids: [PLANE],
      withdrawLog: "蚊子的木头飞机飞回了长久农庄",
    },
    // 298：对方有空中支援、增援“已经围上来了”；乌伦打出信号弹：“撤！”
    {
      id: "evt-fr-flare", trigger: "capture", coord: GARDEN,
      dialogues: [
        { ...say("旁白", "乌伦见对方有空中支援，这里又是人家的家门口，朝天打出一枚信号弹，提醒前面的队友。"), ifAlive: [ULUN] },
        { ...say("乌伦", "撤！"), ifAlive: [ULUN] },
        { ...say("旁白", "对方有空中支援，这里又是人家的家门口。黑甲小队里有人朝天打出了一枚信号弹。"), ifDead: [ULUN] },
        say("旁白", "黑甲小队带着伤员退进了废墟。"),
      ],
      withdrawUnitUids: [...TORCH, ...AHEAD],
      withdrawLog: "火炬小队打出信号弹，{n} 支部队撤进了废墟",
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_FUEL_ROD_212: ScenarioDef = dressUnits(STAGE_FUEL_ROD_212_BASE, [
  { uids: [PLANE], art: "wenzi_wood_plane", label: "蚊子的木头飞机" },
]);

export const FUEL_ROD_UIDS = { PLANE, LAOBAI, FANGCHANG, YESHI, KUANGFENG, JIEYAN, MG, DIMITRI, RAVEN, D_SQUAD, TED, ULUN, U_SQUAD, TORCH, AHEAD };
export const FUEL_ROD_COORDS = { CRATE, HIGH_RISE, MG_HOUSE, GARDEN, ALLEY };
