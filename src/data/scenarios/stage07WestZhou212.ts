import type { ScenarioDef } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 328~335 章：攻进西洲城的最后几天（青石县、松林峪、空降城区、电视台几仗另有关卡）。
// 松林峪大捷后联盟把前线推到西洲市南郊挖壕（第 330 章），金牙派千人预备队出城被打垮；
// 午夜十几门炮轰南部城区佯攻，狐牙带千人精锐南下，燃烧兵团二十只木筏从岩牙防区的西大门漂进四新区（第 331 章），
// H-1 炮艇机盘旋支援，弹簧刀无人机钻进指挥部炸死金牙和火炬教会使徒乌伦；岩牙率部倒戈、猿牙投诚，狐牙退守商业中心（第 332~334 章）。
// 牙氏族的坦克在松林峪全军覆没、防空卡车工厂也已炸毁，本关敌军只有步兵。
const brushes: GridBrush[] = [
  site(9, 11, "南郊炮兵阵地", "alliance"),
  site(9, 9, "南郊战壕", "alliance", true),
  site(10, 10, "城南高架路桥 · 黎明城选址", "alliance", true, "ruins"),
  site(10, 7, "南部城区防线", "raiders"),
  site(6, 4, "四新区中央指挥部", "raiders", true),
  site(3, 4, "岩牙西侧防区", "raiders", false, "ruins"),
  site(8, 6, "废弃商业中心 · 地下车库弹药库", "raiders"),
  site(15, 5, "希望镇地下据点", "alliance"),
  site(14, 8, "城东废弃地铁站 · 临时战俘营", "alliance", false, "ruins"),
  ...Array.from({ length: 18 }, (_, col): GridBrush => ({ col, row: 0, terrain: "river", owner: "raiders", label: col === 8 ? "天水（我军无需横渡）" : undefined })),
  // 西洲湖：四新区西侧被淹没的浅滩
  ...Array.from({ length: 8 }, (_, i): GridBrush => ({ col: 0, row: i + 1, terrain: "river", owner: "raiders", label: i === 4 ? "西洲湖" : undefined })),
  // 四新区泡在水里（第 331 章“最浅的地方也能没过腰部”）：指挥部四面是水，
  // 只有西边岩牙防区那条水道（木筏走的栈道）通到栅栏门，东边一截栈道是死路
  ...[[5, 1], [5, 2], [5, 3], [4, 3], [5, 5], [7, 5], [8, 4], [6, 3], [7, 3], [6, 5], [4, 5]]
    .map(([col, row]): GridBrush => ({ col, row, terrain: "river", owner: "raiders" })),
  ...[[4, 4], [7, 4]]
    .map(([col, row]): GridBrush => ({ col, row, terrain: "bridge", supplyRoad: true, owner: "raiders" })),
  // 指挥部前最后两百米：木头栅栏门和改成炮楼的废墟
  site(5, 4, "指挥部栅栏门 · 炮楼", "raiders"),
  // 南部城区的路障和半塌的废墟
  ...[[6, 10], [7, 10], [11, 10], [12, 10], [6, 11], [12, 11], [7, 7], [11, 7], [8, 8], [11, 8]]
    .map(([col, row]): GridBrush => ({ col, row, terrain: "ruins" })),
  ...[5, 6, 7, 8, 10].map((row): GridBrush => ({ col: 9, row, terrain: "road", supplyRoad: true })),
  // 西洲湖东岸的沼泽芦苇荡
  ...[3, 5, 6, 7, 8].map((row): GridBrush => ({ col: 2, row, terrain: "forest", label: row === 6 ? "东岸沼泽" : undefined })),
];

const GATE = ax(5, 4);
const HQ = ax(6, 4);
const MALL = ax(8, 6);

export const STAGE_07_WESTZHOU_212: ScenarioDef = {
  ...blueprint212("all-07-westzhou-212"), width: 18, height: 12,
  // 第 2 版：按 328~335 章整关重做（地图、目标、事件编号都换了）；重做前的存档读档时接着按旧版打完
  contentRevision: 2,
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "嚼骨部落 · 牙氏族" },
  // 岩牙部、猿牙部倒戈后由友军 AI 带
  alliesLabel: "西洲倒戈部",
  // Ch.316,329: 20,000 clan members, tanks lost and AA factory destroyed; infantry replacements only.
  enemyProduction: [{ faction: "raiders", unitIds: ["raider_mob"],
    startingFunds: { coins: 420, alloy: 0 }, incomeMultiplier: 2.5, maxAlive: 64, maxProduced: 28 }],
  unlockedUnitIds: ["scavenger_militia", "graycoat_infantry", "exo_infantry", "armed_pickup", "aa_quad_truck", "mortar_squad", "goblin_rocket", "howitzer_100mm", "mosquito_bomber"],
  unlockedEliteIds: ["death_corps_guard"],
  allowedGeneralIds: ["chuguang", "quanshui", "bianyuan", "moles", "shaji", "wenzi", "irena", "laobai", "fangchang", "yeshi", "kuangfeng", "lajijun"],
  startingResources: { coins: 520, alloy: 170, tech: 120, respawnPoints: 14 }, maxTurns: 18,
  tiles: buildScenarioGrid(18, 12, "alliance", "raiders", brushes, (col, row) => row >= 9 || col >= 14 ? "alliance" : "raiders"),
  difficultyUnits: {
    veteran: [
      { ...u("u-07-v-1", "raider_mob", "raiders", 7, 6, undefined, 1, 3), morale: "high" },
      { ...u("u-07-v-2", "raider_mob", "raiders", 8, 5, undefined, 1, 3), morale: "high" },
      { ...u("u-07-v-3", "raider_mob", "raiders", 5, 6, undefined, 1, 3), morale: "high" },
      { ...u("u-07-v-4", "raider_mob", "raiders", 8, 2, undefined, 1, 3), morale: "high" },
      { ...u("u-07-v-5", "raider_mob", "raiders", 9, 6, undefined, 1, 3), morale: "high" },
      { ...u("u-07-v-6", "raider_mob", "raiders", 12, 7, undefined, 1, 3), morale: "high" },
      { ...u("u-07-v-7", "raider_mob", "raiders", 4, 2, undefined, 1, 3), morale: "high" },
      { ...u("u-07-v-8", "raider_mob", "raiders", 8, 3, undefined, 1, 3), morale: "high" },
      { ...u("u-07-v-9", "raider_mob", "raiders", 4, 6, undefined, 1, 3), morale: "high" },
      { ...u("u-07-v-10", "raider_mob", "raiders", 6, 6, undefined, 1, 3), morale: "high" },
      { ...u("u-07-v-11", "raider_mob", "raiders", 7, 2, undefined, 1, 3), morale: "high" },
      { ...u("u-07-v-12", "raider_mob", "raiders", 6, 2, undefined, 1, 3), morale: "high" },
      { ...u("u-07-v-13", "raider_mob", "raiders", 9, 3, undefined, 1, 3), morale: "high" },
      { ...u("u-07-v-14", "raider_mob", "raiders", 10, 5, undefined, 1, 3), morale: "high" },
    ],
    hardcore: [],
  },
  units: [
    u("u-07-chuguang", "exo_infantry", "alliance", 9, 11, "chuguang"),
    u("u-07-quanshui", "graycoat_infantry", "alliance", 8, 11, "quanshui"),
    u("u-07-bianyuan", "death_corps_guard", "alliance", 9, 9, "bianyuan"),
    u("u-07-shaji", "exo_infantry", "alliance", 8, 10, "shaji"),
    // 第 330 章：两辆四联装防空卡车藏在高架路桥废墟两侧放平炮口，后面的卡车驮着 88mm 炮
    u("u-07-moles", "aa_quad_truck", "alliance", 10, 10, "moles"),
    u("u-07-aa-2", "aa_quad_truck", "alliance", 11, 10),
    u("u-07-wenzi", "goblin_rocket", "alliance", 10, 11, "wenzi"),
    u("u-07-howitzer", "howitzer_100mm", "alliance", 11, 11),
    u("u-07-mortar", "mortar_squad", "alliance", 8, 9),
    u("u-07-hope", "scavenger_militia", "alliance", 15, 5),
    // 金牙抽调出城、去南郊阻止联盟挖壕的千人预备队
    u("u-07-reserve-1", "raider_mob", "raiders", 9, 8),
    u("u-07-reserve-2", "raider_mob", "raiders", 10, 8),
    u("u-07-reserve-3", "raider_mob", "raiders", 8, 8),
    u("u-07-reserve-4", "raider_mob", "raiders", 11, 8),
    u("u-07-south-1", "raider_mob", "raiders", 11, 7),
    u("u-07-south-2", "raider_mob", "raiders", 7, 7),
    // 金牙死守指挥部，乌伦贴身护卫：指挥部只能在击毙金牙后拿下
    { ...u("u-07-jinya", "raider_mob", "raiders", 6, 4, "jinya", 1, 3), anchor: { ...HQ, radius: 0 } },
    { ...u("u-07-wulun", "exo_infantry", "raiders", 7, 4), anchor: { ...HQ, radius: 1 } },
    // 岩牙早有二心：倒戈前按兵不动，双方互不攻击
    { ...u("u-07-yanya", "raider_mob", "raiders", 3, 4, "yanya"), dormant: true },
    { ...u("u-07-yanya-men", "raider_mob", "raiders", 3, 5), dormant: true },
    // 猿牙守南部城区前线
    u("u-07-yuanya", "raider_mob", "raiders", 10, 7),
    // 狐牙的千人精锐守着通往栅栏门的栈道，云牙守着栈道口；午夜狐牙被骗去城南，换金牙的亲卫守门
    u("u-07-fox", "raider_mob", "raiders", 4, 4, undefined, 1, 2),
    u("u-07-yunya", "raider_mob", "raiders", 3, 3),
    u("u-07-north", "raider_mob", "raiders", 11, 2),
  ],
  objectives: [
    { id: "obj-07-front", type: "survive", text: "守住南郊战壕和城南高架路桥，等到午夜的斩首行动", targetCoords: [ax(9, 9), ax(10, 10)], untilEventIds: ["evt-07-E5"] },
    { id: "obj-07-hq", type: "capture", text: "占领四新区中央指挥部", targetCoords: [HQ] },
    { id: "obj-07-jinya", type: "eliminate", text: "击毙金牙与火炬教会使徒乌伦", targetUnitUids: ["u-07-jinya", "u-07-wulun"] },
    { id: "obj-07-reserve", type: "eliminate", text: "趁他们还没投降，打垮金牙派出城的千人预备队", targetUnitUids: ["u-07-reserve-1", "u-07-reserve-2", "u-07-reserve-3", "u-07-reserve-4"], optional: true },
    { id: "obj-07-hope", type: "capture", text: "拿下废弃商业中心地下车库的弹药库", targetCoords: [MALL], optional: true },
  ],
  introDialogues: [
    say("旁白", "松林峪大捷，迪隆阵亡。新联盟把前线推进到西洲市南郊，就在牙氏族眼皮底下挖起了战壕。"),
    say("旁白", "金牙在南部城区堆满路障，又抽调一支千人预备队出城，要拦住联盟修工事。"),
  ],
  victoryDialogues: [
    say("旁白", "天边泛起了鱼肚白。听到广播的掠夺者陆续从掩体中走出，高举双手，成建制地投降。"),
    say("chuguang", "新的聚居地，就叫黎明城如何？或者你有没有更好的主意？"),
    say("旁白", "柳丁想了半天，奈何实在没什么文化，最后只憋出来一句好名字。楚光哈哈一笑，挥手让部队前进。"),
    say("旁白", "牙氏族覆灭，两万余掠夺者被俘，近万名奴隶获得解放。写着“黎明城”的木板挂上了南郊半坍塌的混凝土桥墩。"),
  ],
  events: [
    { id: "evt-07-E1", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "出城的千人队被督战的千夫长逼着，散开匍匐，朝南郊的阵地爬来。"),
        say("旁白", "峡谷在逃鼹鼠一直把那伙人放到四百米内，才下令两辆防空卡车放平炮口齐射，迫击炮弹随后落进了千人队的阵地。"),
      ] },
    // 第 330 章：千人队被压在掩体后面时，丛林兵团的一百五十名玩家杀进了战场
    { id: "evt-07-E2", trigger: "turn", turn: 3,
      spawnUnits: [u("u-07-irena", "graycoat_infantry", "alliance", 12, 9, "irena"), u("u-07-jungle", "graycoat_infantry", "alliance", 12, 8)],
      dialogues: [
        say("旁白", "丛林兵团的一百五十名玩家从侧翼杀进了战场。"),
      ] },
    // 第 329~330 章：联盟不进城，空投劝降传单、架起广播；守军里陆续有人拿着传单出来投诚
    { id: "evt-07-E3", trigger: "turn", turn: 4,
      surrenderUnitUids: ["u-07-south-2"],
      surrenderLog: "{n} 支掠夺者拿着传单出来投诚",
      dialogues: [
        say("旁白", "新联盟没有进城，而是向城里空投劝降传单，又在阵地前架起了广播。"),
        say("旁白", "广播里一遍遍放着：“你们的参谋长迪隆已经被击毙，熊牙等千夫长已经投降……这场战争的结局早已注定，投降是你们唯一的出路！”"),
      ] },
    { id: "evt-07-E4", trigger: "turn", turn: 6,
      dialogues: [
        say("马班", "还有最后一件事情，今天来投诚的俘虏中……有个人带来了一封口信。"),
        say("马班", "一个叫岩牙的千夫长，那个信使自称是岩牙的心腹，他们负责四新区西侧的防线。"),
      ] },
    // 第 331 章：午夜十几门炮一齐轰南部城区，金牙以为联盟要攻城，派狐牙带千人精锐南下；
    // 燃烧兵团的木筏同时穿过沼泽摸到岩牙防区，岩牙的百夫长带路，岩牙的部下跟着一起打进去
    { id: "evt-07-E5", trigger: "turn", turn: 8,
      bombard: { coords: [ax(9, 7), ax(10, 7), ax(11, 7), ax(9, 8), ax(10, 8)], damage: 60, targetFactions: ["raiders"] },
      defectToFaction: "allies", defectUnitUids: ["u-07-yanya-men"],
      defectAiOrder: { kind: "attack", target: HQ },
      spawnUnits: [
        u("u-07-laobai", "graycoat_infantry", "alliance", 2, 5, "laobai"),
        u("u-07-yeshi", "graycoat_infantry", "alliance", 2, 6, "yeshi"),
        u("u-07-fangchang", "graycoat_infantry", "alliance", 3, 6, "fangchang"),
        u("u-07-kuangfeng", "graycoat_infantry", "alliance", 1, 5, "kuangfeng"),
        u("u-07-lajijun", "tamed_deathclaw", "alliance", 2, 4, "lajijun"),
        // 狐牙走后，栅栏门由金牙的亲卫把守（第 331 章“在这儿执勤的都是金牙麾下的亲卫”）
        { ...u("u-07-guard-1", "raider_mob", "raiders", 5, 4, undefined, 1, 3), morale: "high", anchor: { ...GATE, radius: 0 } },
      ],
      difficultySpawns: {
        veteran: [{ ...u("u-07-v-guard-1", "raider_mob", "raiders", 1, 3, undefined, 1, 3), morale: "high", anchor: { ...ax(4, 4), radius: 1 } }],
        hardcore: [{ ...u("u-07-h-guard-1", "raider_mob", "raiders", 1, 4, undefined, 1, 3), morale: "high", anchor: { ...ax(4, 4), radius: 2 } }],
      },
      dialogues: [
        say("旁白", "午夜，十几门炮一齐轰向南部城区。"),
        { ...say("狐牙", "听着声音的方向和距离，他们怕是在轰炸南部城区……新联盟八成是打算趁着夜色攻城！"), ifAlive: ["u-07-fox"] },
        { ...say("jinya", "带着你的人立刻去城南！务必将新联盟挡在那里！"), ifAlive: ["u-07-fox"] },
        say("旁白", "与此同时，二十只木筏载着燃烧兵团穿过西洲湖东岸的沼泽，向被湖水淹没的四新区西侧飘去。"),
        say("yeshi", "你说那些掠夺者能信得过吗？万一他们突然改变主意了怎么办？"),
        say("laobai", "还能怎么办，等三天呗，一会儿盯紧点，就靠你的杀意感知了！"),
        say("kuangfeng", "正解，从他们停下脚步的那一刻开始，就已经输了。"),
        say("旁白", "芦苇荡里亮起一盏灯。来接头的是岩牙麾下的百夫长，胳膊上缠着白布，只求事成之后给他们一条活路。方长替大家应下了这个承诺。"),
      ] },
    // 狐牙带人南下增援城南（之后退守商业中心的弹药库）
    { id: "evt-07-E6", trigger: "turn", turn: 8, whileAlive: ["u-07-fox"],
      withdrawUnitUids: ["u-07-fox"], withdrawLog: "狐牙带千人精锐离开指挥部南下",
      spawnUnits: [{ ...u("u-07-fox-south", "raider_mob", "raiders", 8, 6, undefined, 1, 2), anchor: { ...MALL, radius: 0 } }],
      dialogues: [say("旁白", "狐牙带着一千多号全副武装的精锐，穿过湖水倒灌的街巷，朝炮声震天的城南进发。")] },
    // 第二夜：指挥部的信号弹升空，别的千夫长带人往指挥部赶
    { id: "evt-07-E7", trigger: "turn", turn: 9, unlessEventIds: ["evt-07-E10"],
      spawnUnits: [
        { ...u("u-07-relief-1", "raider_mob", "raiders", 2, 1, undefined, 1, 2), morale: "high" },
        { ...u("u-07-relief-2", "raider_mob", "raiders", 3, 1, undefined, 1, 2), morale: "high" },
      ],
      difficultySpawns: {
        veteran: [
          { ...u("u-07-v-relief-1", "raider_mob", "raiders", 1, 1, undefined, 1, 3), morale: "high" },
          { ...u("u-07-v-relief-2", "raider_mob", "raiders", 4, 1, undefined, 1, 3), morale: "high" },
          { ...u("u-07-v-relief-3", "raider_mob", "raiders", 6, 1, undefined, 1, 3), morale: "high" },
        ],
        hardcore: [
          { ...u("u-07-h-relief-1", "raider_mob", "raiders", 1, 2, undefined, 1, 3), morale: "high" },
          { ...u("u-07-h-relief-2", "raider_mob", "raiders", 2, 2, undefined, 1, 3), morale: "high" },
        ],
      },
      dialogues: [
        say("旁白", "指挥部的信号弹升上了夜空，别的千夫长正带着人朝这边赶来增援。"),
      ] },
    // 冲到指挥部的栅栏门：H-1 炮艇机进入盘旋，照红色烟雾弹的坐标轰指挥部周围的炮楼
    { id: "evt-07-E8", trigger: "capture", coord: GATE,
      bombard: { coords: [ax(7, 4), HQ], damage: 50, targetFactions: ["raiders"] },
      dialogues: [
        say("laobai", "兄弟们跟着我上！Boss就在前面！"),
        say("laobai", "能不能拿下MVP，就看这波团了！"),
        say("旁白", "一架改装了双联装37毫米炮的H-1炮艇机抵达四新区上空，进入盘旋状态。"),
      ] },
    // 下一回合开始金牙还活着：乌伦的外骨骼小队挡住了燃烧兵团，老白要来一架弹簧刀
    { id: "evt-07-E9", trigger: "turn", turn: 9, afterEventIds: ["evt-07-E8"], whileAlive: ["u-07-jinya"],
      bombard: { coords: [], damage: 999, targetFactions: ["raiders"], targetUnitUids: ["u-07-jinya", "u-07-wulun"] },
      dialogues: [
        { ...say("旁白", "身披外骨骼的乌伦挡住了攻进指挥部的玩家，金牙扭曲的脸上浮起欣喜，像见到了救星。"), ifAlive: ["u-07-wulun"] },
        { ...say("wulun", "真是废物……我们给了你们那么多帮助，你们却把这场稳赢的仗打成这副烂样。"), ifAlive: ["u-07-wulun"] },
        say("laobai", "……这里是燃烧兵团，我们遇到了一点麻烦，申请一把弹簧刀，清场用。"),
        say("旁白", "H-1炮艇机从机舱扔下一枚黑点，弹簧刀无人机张开六只旋翼，钻进了被炸开的混凝土墙。"),
        say("fangchang", "金牙已经击毙……请求下一步指示。"),
        say("chuguang", "你们做的很好。你们的英勇和忠诚令人印象深刻，这一刻将被载入联盟的史册。"),
        say("旁白", "【全服公告：资料片BOSS“碎颅者·金牙”已被“燃烧兵团”击杀！】"),
      ] },
    // 第 332 章：指挥部拿下，岩牙率部从西侧防区杀向指挥部，猿牙在城南带着一千余人投诚；
    // 金牙是被我军亲手击毙的、乌伦还活着时，乌伦同样死于弹簧刀
    { id: "evt-07-E10", trigger: "capture", coord: HQ,
      defectGeneralId: "yanya", defectFactionFrom: "raiders", defectToFaction: "allies",
      bombard: { coords: [], damage: 999, targetFactions: ["raiders"], targetUnitUids: ["u-07-wulun"] },
      surrenderUnitUids: ["u-07-reserve-1", "u-07-reserve-2", "u-07-reserve-3", "u-07-reserve-4", "u-07-south-1", "u-07-north"],
      dialogues: [
        { ...say("laobai", "……这里是燃烧兵团，我们遇到了一点麻烦，申请一把弹簧刀，清场用。"), ifAlive: ["u-07-wulun"] },
        { ...say("旁白", "弹簧刀无人机钻进指挥部的走廊，乌伦和他的外骨骼小队没能躲开。"), ifAlive: ["u-07-wulun"] },
        { ...say("旁白", "得知金牙的死讯，岩牙率麾下一千余部众从西侧防区杀向指挥部，在火光里撞上了昔日的同袍云牙。"), ifAlive: ["u-07-yunya"] },
        { ...say("yanya", "多说无益，如今一切都是那个蠢货咎由自取……投降吧！金牙已经死了！"), ifAlive: ["u-07-yunya"] },
        say("旁白", "广播响彻全城：“你们的指挥部已经被占领……我们不杀俘虏，但对负隅顽抗者，将予以毫不留情的铲除！”"),
        { ...say("旁白", "城南前线，军团来的参谋劝猿牙趁联盟进城之前，带着部下出去投诚。"), ifAlive: ["u-07-yuanya"] },
        { ...say("旁白", "狐牙不肯投降，带着残兵败将边打边退，撤进了废弃的商业中心。"), ifAlive: ["u-07-fox-south"] },
      ] },
    // 猿牙投诚后自请带部下冲地下车库打狐牙
    { id: "evt-07-E11", trigger: "capture", coord: HQ, whileAlive: ["u-07-yuanya"],
      defectUnitUids: ["u-07-yuanya"], defectToFaction: "allies",
      defectAiOrder: { kind: "attack", target: MALL },
      dialogues: [
        say("猿牙", "感谢您的信任！我保证将那个狐牙的脑袋提来见您！"),
      ] },
    { id: "evt-07-E12", trigger: "capture", coord: MALL,
      dialogues: [
        say("旁白", "地下车库里的巷战像滚动的绞肉机。负隅顽抗的掠夺者全部被击毙，商业中心的弹药库拿下了。"),
      ] },
  ],
};
