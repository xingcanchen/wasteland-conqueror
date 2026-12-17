import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 149~155 章：东方军团的瓦努斯千人队（约两千名克隆人轻步兵）在榆木区挖好两道防线，白天炮击行动营地，炸死五名居民。
// 当晚八点，开拓者号投下一枚战术核弹，卢扬的动力装甲从正面凿穿第一道防线，在第二道防线前被两翼包抄；
// 楚光带两百多名居民从东面绕进战场，打下军团第二道防线的东侧阵地，动力装甲随后夺下高地、把阵地凿穿。
// 瓦努斯坐在指挥所里倒了半杯酒，等着动力装甲来找他（155）。
// 128~148（贝特街法典、76 号街遭遇战、开拓者号到来与结盟、资料片“陆地行舟”）写进开场；154~155 的善后写进胜利对白。
// 北为军团后方、南为开拓者号来的方向；十公里的战场压缩成一张图。
const MAP = [
  "FFF.FFF.F.FF.FFF", // 0 军团后方林地
  "F.F..F..C..F.F.F", // 1 瓦努斯指挥所(8,1)
  "FF.F..F...F..F.F", // 2 指挥所前的林子
  "F..uu..u.u..uu.F", // 3 隆起的废墟带
  ".F.uuu.uuu.uuu.F", // 4 第二道防线：西侧阵地(4,4)、高地废墟(8,4)、东侧阵地(12,4)
  "F..F..F...F..F..", // 5 两道防线之间
  ".F..F........F..", // 6 核爆烧开的中路，动力装甲矛头停在这里
  "F.F.u.F...F.u.F.", // 7 第一道防线（中段已被凿穿）
  ".FF.F..F.F..F.F.", // 8 开拓者号来的方向
  "F..F.F.....F..F.", // 9
  "FF.F..F...F.F.FF", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const COMMAND = ax(8, 1);
const HIGH = ax(8, 4);
const EAST = ax(12, 4);

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 阵地都建在乡间别墅的残骸里（榆木区原是避暑的别墅区），按据点算，能占
  { ...site(8, 1, "瓦努斯指挥所", "legion", true), incomeCoins: 20, incomeAlloy: 4 },
  { ...site(8, 4, "高地废墟", "legion", true), incomeCoins: 0, incomeAlloy: 0 },
  { ...site(12, 4, "第二道防线东侧阵地", "legion", true), incomeCoins: 0, incomeAlloy: 0 },
  { ...site(4, 4, "第二道防线西侧阵地", "legion"), incomeCoins: 0, incomeAlloy: 0 },
  // 克隆人挖的战壕和散兵坑：第二道防线连成一片，第一道防线只剩两翼（中段被核弹和动力装甲凿穿）
  ...[[6, 4], [10, 4], [14, 4], [3, 7], [5, 7], [11, 7], [13, 7]].map(([col, row]): GridBrush =>
    ({ col, row, terrain: "plains", structure: { kind: "trench", faction: "legion" } })),
];
// 404 从东面绕进来，开拓者号从南面打进来；其余都是军团的防区
const startOwner = (col: number, row: number) => (row >= 8 || (col >= 13 && row >= 5) ? "alliance" : "legion");
// 指挥所是千人队的大本营，其余阵地是别墅残骸里的小据点
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { 瓦努斯指挥所: 2 };

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });

// 楚光带来的两百多名居民（都戴着 VM 的老玩家）：李德给了 20 支带红点的突击步枪，其余是栓动步枪、斧子和刺刀（153）
const CHUGUANG = "uy-chuguang";
const players = [
  u(CHUGUANG, "graycoat_infantry", "alliance", 14, 6, "chuguang"),
  u("uy-fangchang", "scavenger_militia", "alliance", 15, 6, "fangchang"),
  u("uy-laobai", "graycoat_infantry", "alliance", 14, 7, "laobai"),
  u("uy-yeshi", "scavenger_militia", "alliance", 15, 7, "yeshi"),
  u("uy-kuangfeng", "scavenger_militia", "alliance", 13, 8, "kuangfeng"),
  u("uy-wenzi", "scavenger_militia", "alliance", 14, 8, "wenzi"),
  u("uy-moles", "graycoat_infantry", "alliance", 15, 8, "moles"),
  u("uy-irena", "scavenger_militia", "alliance", 14, 9, "irena"),
  u("uy-squad", "scavenger_militia", "alliance", 15, 9),
];

// 开拓者号能出动的全部地面武装：10 台动力装甲、15 名外骨骼轻步兵、5 条背着无人机蜂房的机械狗（152）
const LUYANG = "uy-luyang";
const SPEARHEAD = [LUYANG, "uy-pa-2", "uy-pa-3", "uy-exo-1", "uy-exo-2"];
const pioneers = [
  { ...u(LUYANG, "pioneer_power_armor", "allies", 8, 6, "luyang", 0.85), aiOrder: { kind: "attack" as const, target: HIGH } },
  { ...u(SPEARHEAD[1], "pioneer_power_armor", "allies", 7, 6, undefined, 0.8), aiOrder: { kind: "attack" as const, target: HIGH } },
  { ...u(SPEARHEAD[2], "pioneer_power_armor", "allies", 9, 6, undefined, 0.8), aiOrder: { kind: "attack" as const, target: HIGH } },
  { ...u(SPEARHEAD[3], "pioneer_exo", "allies", 7, 8, undefined, 0.85), aiOrder: { kind: "attack" as const, target: ax(6, 4) } },
  { ...u(SPEARHEAD[4], "pioneer_exo", "allies", 9, 8, undefined, 0.85), aiOrder: { kind: "attack" as const, target: ax(10, 4) } },
];

// 瓦努斯千人队：克隆人轻步兵在前，十夫长带火箭筒、掷弹筒压阵（150、153）；核弹烧过的第一道防线只剩残兵
const NUKED = 0.55;
const legion = [
  // 指挥所：瓦努斯不跑，卫队守在门口（155）；后备的克隆人从指挥所补上来
  hold(u("uy-guard", "legion_decurion", "legion", 8, 2), 0),
  hold(u("uy-cp-w", "legion_clone", "legion", 7, 2), 1),
  hold(u("uy-cp-e", "legion_clone", "legion", 9, 2), 1),
  hold(u("uy-rear-w", "legion_clone", "legion", 5, 2), 1),
  hold(u("uy-rear-e", "legion_clone", "legion", 11, 2), 1),
  // 第二道防线：建筑残骸最密集、地势隆起的一段，十夫长把反装甲武器都撤到了这里（153）
  hold(u("uy-west", "legion_decurion", "legion", 4, 4), 0),
  hold(u("uy-2nd-1", "legion_clone", "legion", 6, 4), 1),
  hold(u("uy-2nd-2", "legion_clone", "legion", 7, 4), 1),
  hold(u("uy-high", "legion_decurion", "legion", 8, 4), 0),
  hold(u("uy-2nd-3", "legion_clone", "legion", 9, 4), 1),
  hold(u("uy-2nd-4", "legion_clone", "legion", 10, 4), 1),
  hold(u("uy-east", "legion_decurion", "legion", 12, 4), 0),
  hold(u("uy-2nd-5", "legion_clone", "legion", 13, 4), 1),
  hold(u("uy-2nd-6", "legion_clone", "legion", 14, 4), 1),
  // 第一道防线两翼的残兵（挨过核弹）
  hold(u("uy-1st-1", "legion_clone", "legion", 3, 7, undefined, NUKED), 1),
  hold(u("uy-1st-2", "legion_clone", "legion", 5, 7, undefined, NUKED), 1),
  hold(u("uy-1st-3", "legion_clone", "legion", 11, 7, undefined, NUKED), 1),
  // 东面挡在 404 前面的散兵坑，开战时挨了无人机的两枚高爆弹
  hold(u("uy-east-pit-1", "legion_clone", "legion", 13, 5), 1),
  hold(u("uy-east-pit-2", "legion_clone", "legion", 12, 6), 1),
];
const EAST_PITS = ["uy-east-pit-1", "uy-east-pit-2"];

// 153：大量克隆人从两侧包抄动力装甲，想把凿开的口子重新封上
const FLANK = ["uy-flank-1", "uy-flank-2", "uy-flank-3", "uy-flank-4"];
const flank = [
  u(FLANK[0], "legion_clone", "legion", 6, 7),
  u(FLANK[1], "legion_clone", "legion", 10, 7),
  u(FLANK[2], "legion_decurion", "legion", 5, 6),
  u(FLANK[3], "legion_clone", "legion", 11, 6),
];

// 152~153：蚊子改进了锅炉，垃圾君背着 40 公斤重甲和一锅开水冲进了第二道防线
const LAJIJUN = "uy-lajijun";
const lajijun = [u(LAJIJUN, "graycoat_infantry", "alliance", 15, 5, "lajijun")];

export const STAGE_YUMU_211: ScenarioDef = {
  ...blueprint212("all-211-yumu"), width: 16, height: 11,
  // 榆木区和第 3 关同属清泉西北的雪原林地
  mapArtOrder: 3,
  hostileFactions: ["legion"],
  factionLabels: { legion: "东方军团瓦努斯千人队" },
  alliesLabel: "开拓者号陆战队",
  // 两千人的千人队还有后备，从指挥所往前补克隆人；没有援军从外面来
  enemyProduction: [{ faction: "legion", unitIds: ["legion_clone"], startingFunds: { coins: 160, alloy: 20 },
    maxAlive: 24, maxProduced: 4, fromTurn: 3, untilTurn: 9 }],
  // 资料片的“bug”：在开拓者号这边阵亡的居民暂时不能复活。
  // 适度开放征兵：跟楚光来的两百多名居民压成了几队，打下的阵地上能再补几队民兵；只有开局这点银币，敌方不变
  unlockedUnitIds: ["scavenger_militia"], unlockedEliteIds: [],
  allowedGeneralIds: ["chuguang", "fangchang", "laobai", "yeshi", "kuangfeng", "wenzi", "moles", "irena", "lajijun"],
  startingResources: { coins: 100, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 14,
  tiles: buildScenarioGrid(16, 11, "alliance", "legion", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...players, ...pioneers, ...legion],
  difficultyUnits: {
    veteranOnly: [hold(u("vy-1", "legion_clone", "legion", 11, 4), 1), hold(u("vy-2", "legion_clone", "legion", 12, 3), 1),
      hold(u("vy-3", "legion_decurion", "legion", 13, 3), 1)],
    hardcore: [hold(u("hy-1", "legion_decurion", "legion", 11, 4), 1), hold(u("hy-2", "legion_clone", "legion", 12, 3), 1),
      hold(u("hy-3", "legion_clone", "legion", 9, 3), 1)],
  },
  objectives: [
    { id: "obj-yumu-line", type: "capture", text: "从东面打下军团第二道防线的东侧阵地和高地废墟，再拿下瓦努斯的指挥所",
      targetCoords: [EAST, HIGH, COMMAND] },
    { id: "obj-yumu-pocket", type: "eliminate", text: "拿下瓦努斯的指挥所之前，打掉包抄动力装甲的克隆人，别让口袋合上", targetUnitUids: FLANK, optional: true },
  ],
  introDialogues: [
    say("旁白", "211年冬。理想城企业的移动堡垒开拓者号停在清泉北郊，要往西去找0号避难所。"),
    say("旁白", "404和它结了盟，居民靠替它捡垃圾、卖包子，换回企业的钞票。"),
    say("旁白", "这天中午，西北的榆木区开了炮，两门榴弹炮的炮弹砸进开拓者号旁的行动营地。"),
    say("旁白", "在营地干活的404居民两人当场死亡，三个重伤的也没能救回来。"),
    say("luyang", "是东方军团。约两千名戴电击项圈的克隆人轻步兵，挖了两道防线，冲着开拓者号来的。"),
    say("luyang", "今晚八点我们第一开拓兵团正面强攻。404先往南撤，别被卷进来。"),
    say("chuguang", "他们不宣而战。404不撤，同胞的血不会白流。"),
    say("旁白", "两百多名404居民回避难所拿上枪，趁夜绕到了战场东面。"),
    say("旁白", "八点，开拓者号投下一枚战术核弹，陆战队穿着动力装甲从正面凿穿了第一道防线。"),
    say("chuguang", "吃下抗辐剂，肩挂绿色发光条辨认敌我。陆战队正面打高地，我们从东面突击第二道防线。"),
  ],
  victoryDialogues: [
    say("旁白", "第二道防线被攻破，困在战壕里的克隆人扔下枪投了降。"),
    say("旁白", "此战两千多名克隆人战死，404阵亡一百一十七人。"),
    say("旁白", "最先打破沉默的，居然是平时最爱吐槽蓝外套的后勤科科长李德。"),
    say("李德", "请允许我向他们献上最崇高敬意，他们是一群真正的勇士。"),
    say("李德", "他们心怀大义，不畏牺牲，不惧强敌，在危难中向我们伸出了援手。"),
    say("旁白", "他还用个人信用担保，为404申请“企业永久战略合作伙伴”。"),
    say("luyang", "从今天起，404是开拓者号永远的朋友。"),
    say("旁白", "瓦努斯和下级军官成了俘虏，现场缴获五辆轻型卡车。"),
    say("旁白", "巨石城听见核爆，派人前来调停。"),
  ],
  events: [
    // 153：开拓者号的无人机在 404 前方八百米扔下两枚高爆弹，帮盟友打开缺口
    {
      id: "evt-yumu-drone", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "卢扬得知404已到侧翼，派无人机在404前方扔下两枚高爆弹。"),
        say("wenzi", "卧槽，这火力才叫艺术！刚攒的那筐土手雷瞬间不香了。"),
        { ...say("chuguang", "盟友在给我们开路。吹哨，冲锋！"), ifAlive: [CHUGUANG] },
      ],
      bombard: { coords: [], damage: 60, targetUnitUids: EAST_PITS },
    },
    // 153：十夫长丢掉第一道防线，克隆人从两侧包抄动力装甲，想把口子重新封上
    {
      id: "evt-yumu-pocket", trigger: "turn", turn: 2, unlessEventIds: ["evt-yumu-vanus"],
      dialogues: [
        say("旁白", "穿深蓝外套的军团十夫长丢了第一道防线，克隆人在第二道防线前从两翼包抄上来。"),
        { ...say("luyang", "他们想把口袋扎上。顶住，我们必须拿下那片高地！"), ifAlive: [LUYANG] },
      ],
      spawnUnits: flank,
    },
    // 152~153：垃圾君背着锅炉、用胸前的钢板接下机枪火力，撞进了第二道防线的废墟
    {
      id: "evt-yumu-lajijun", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "一个背着蚊子改进锅炉的巨大身影撞开雪雾，用胸前钢板硬扛机枪，冲进第二道防线。"),
        say("lajijun", "哈哈哈哈！老子重新回到战场了！"),
        say("旁白", "开拓者号的人看呆了：这只蜥蜴人肩上也挂着绿色发光条，应该算友军吧。"),
      ],
      spawnUnits: lajijun,
    },
    // 153：404 打下东侧阵地，卢扬让动力装甲离开战壕往前推，背后交给盟友
    {
      id: "evt-yumu-east", trigger: "capture", coord: EAST,
      dialogues: [
        { ...say("luyang", "友军拿下了第二道防线东侧！所有动力装甲往前推，背后交给他们！"), ifAlive: [LUYANG] },
        { ...say("旁白", "开拓者号的陆战队冲出战壕，往高地压了上去。"), ifDead: [LUYANG] },
        say("旁白", "军团的通讯里一片混乱：那些穿毛皮的家伙是谁？还有一只蜥蜴！"),
      ],
    },
    // 153：高地丢了，阵地被凿穿，战场被一刀劈成两半
    {
      id: "evt-yumu-high", trigger: "capture", coord: HIGH,
      dialogues: [
        say("旁白", "高地易手。动力装甲把军团阵地凿了个对穿，战场被一刀劈成两半。"),
        say("旁白", "404的居民跳进战壕补刀，开始清理残敌。"),
      ],
      endProductionFactions: ["legion"],
    },
    // 155：瓦努斯没有跑，坐在指挥所里倒了半杯葡萄酒，等着来人
    {
      id: "evt-yumu-vanus", trigger: "capture", coord: COMMAND,
      dialogues: [
        say("旁白", "军团指挥所里，千夫长瓦努斯给自己倒了半杯浑浊的葡萄酒。"),
        say("瓦努斯", "要不要一起喝一杯？……我投降。"),
      ],
      surrenderFactions: ["legion"],
    },
  ],
};

export const STAGE_YUMU_FLANK = FLANK;
export const STAGE_YUMU_SPEARHEAD = SPEARHEAD;
