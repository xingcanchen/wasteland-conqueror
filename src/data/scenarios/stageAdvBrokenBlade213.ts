import type { AxialCoord, ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 狂潮线，兽王与岩斧氏族视角的逆转推演（第 733~740 章）：213 年夏，十峰山的第三座山头断刃山。
// 兽王来过欧隆的洞窟，说给它带来了好消息（733）。企业佣兵两天一夜攻了三轮没拿下（735~737）；
// 当天夜里十二点，军团想抢功，忠诚号先轰了一轮，第 31 万人队第二千人队一个小时拿下六处洞口、钻进坑道（737）。
// 兽王看穿了军团的算盘，将计就计让欧隆把威兰特人放进山洞，引得利乌姆把黑云山上的第一千人队也压了下来，
// 只留两支百人队守山；肃清小组后路被切，十支百人队都伤亡过半（738）。莫德林请求撤退，变种人追出洞口，
// 哥布林把机枪和短炮扛出来往山下打；兽王算着最多再给两个小时就能把两支千人队全歼在山脚下（738）。
// 这时六架企业的云蜓突然杀出，打掉半山腰的机枪阵地，两支千人队撤下山休整；风暴兵团从府山开过来，
// 白磷弹迎头砸下，追出来的绿皮退回洞里（738~739）。天亮前欧隆被击败，断刃山失守（739~740）。
// 逆转推演：兽王的计划本身没错，差的是没防住企业插手——这一次，提前布好防空和退路，天亮前杀上黑云山。
// 只打仗：欧隆洞窟里的骸骨、“饱餐一顿”和坑道深处关人的孵化室都不进关；白磷弹只用一句旁白带过。
// 地图沿用军团线“断刃山洞”（leg-05，和主线断刃山是同一片北坡）：地形、地名、坐标一格不动，
// 只是开局归属换了一边——北坡和三个洞口已经被第二千人队拿下，坑道深处还是岩斧氏族的。
// 哥布林从洞里扛出来的短炮沿用变种人无后坐力炮组的数值、换了自己的兵牌。第 31 万人队的士兵用灰外套突击班（军团常规步兵），
// 拎转轮机枪的重步兵和“肃清”小组用外骨骼突击队（军团陆战队）；云蜓攻击编队六架分成两队上场。
const MAP = [
  "MM..F...R..F..MM", // 0 北：来自马夫镇方向的山路
  "M..CRRRRRRC.F..M", // 1 府山前进营地(3,1) —— 黑云山阵地(10,1)
  "M.F..F.R.F...F.M", // 2
  "MMF.U..R...U.FMM", // 3 断刃山北坡：炮火烧过的林子
  "MM.U.M.R..MU..MM", // 4 北坡上的两道矮山梁
  "MM..U..RU..U..MM", // 5 半山腰
  "MMU..U.R.R.U.UMM", // 6
  "MM.SMM.USUMMS.MM", // 7 西洞口(3,7)、北坡主洞口(8,7)、东洞口(12,7)
  "MMU.UUURUUUU.UMM", // 8 坑道
  "MMMUUCURRUUCUMMM", // 9 弹药库(5,9)、铸造室(11,9)
  "MMMMMUUURUUMMMMM", // 10 更深的坑道
];
const TERRAIN: Record<string, TerrainType> = { M: "mountain", F: "forest", R: "road", U: "ruins", ".": "plains", S: "shelter", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const BLACK_CLOUD = ax(10, 1);
const FUSHAN = ax(3, 1);
const MAIN_CAVE = ax(8, 7);
const WEST_CAVE = ax(3, 7);
const EAST_CAVE = ax(12, 7);
const FORGE = ax(11, 9);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(10, 1, "黑云山阵地", "legion", true), ...noIncome, structure: { kind: "trench", faction: "legion" } },
  // 府山上驻着联盟的死亡兵团，风暴兵团从这里集结开过来（738）
  { ...site(3, 1, "府山前进营地", "alliance"), ...noIncome },
  { ...site(3, 7, "断刃山西洞口", "legion", false, "shelter"), ...noIncome },
  { ...site(8, 7, "断刃山北坡洞口的阵地", "legion", true), ...noIncome },
  { ...site(12, 7, "断刃山东洞口", "legion", false, "shelter"), ...noIncome },
  { ...site(5, 9, "弹药库", "mutants"), ...noIncome },
  { ...site(11, 9, "铸造室", "mutants"), ...noIncome },
];
// 北坡和三个洞口已经被第二千人队拿下；坑道是岩斧氏族自己挖的
const startOwner = (_col: number, row: number) => (row <= 7 ? "legion" as const : "mutants" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });

// 岩斧氏族：欧隆守在铸造室，大只佬、哥布林和丧变藏在坑道深处，把“肃清”小组围在了中间（738）
const OULONG = "a213b-oulong";
const mut = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "mutants", col, row, undefined, 1, 2);
const tribe = [
  { ...u(OULONG, "oulong_brute", "mutants", 11, 9, "oulong", 1, 3), morale: "high" as const },
  mut("a213b-gob-1", "mutant_goblin", 11, 8), mut("a213b-gob-2", "mutant_goblin", 10, 8),
  mut("a213b-gob-3", "mutant_goblin", 6, 9), mut("a213b-gob-4", "mutant_goblin", 4, 9),
  mut("a213b-zom-1", "zombie_mutant", 10, 10), mut("a213b-zom-2", "zombie_mutant", 3, 9),
  mut("a213b-gun-1", "mutant_gunner", 9, 9), mut("a213b-gun-2", "mutant_gunner", 8, 9),
  mut("a213b-gun-3", "mutant_gunner", 5, 9), mut("a213b-gun-4", "mutant_gunner", 8, 10),
  mut("a213b-gun-5", "mutant_gunner", 13, 8),
  mut("a213b-hunt-1", "mutant_hunter", 7, 9), mut("a213b-hunt-2", "mutant_hunter", 2, 8), mut("a213b-hunt-3", "mutant_hunter", 12, 9),
];
// 738：哥布林把藏在山洞里的机枪和短炮扛了出来
const GUNS = [mut("a213b-mg", "mutant_gunner", 6, 8), mut("a213b-shortgun", "mutant_recoilless", 9, 10)];

// 第 31 万人队第二千人队：拿下了三个洞口，钻进了坑道；肃清小组冲在最前面，被截断在铸造室门口（737~738）
const legionUnit = (uid: string, defId: string, col: number, row: number, hp = 1, vet: 1 | 2 | 3 = 2) => u(uid, defId, "legion", col, row, undefined, hp, vet);
const PURGE = "a213b-purge";
const CHILIARCH = "a213b-chiliarch";
const second = [
  legionUnit(CHILIARCH, "graycoat_infantry", 8, 6, 1, 3),
  legionUnit("a213b-heavy", "exo_infantry", 8, 7),
  legionUnit("a213b-2nd-1", "graycoat_infantry", 3, 7, 0.9),
  legionUnit("a213b-2nd-2", "graycoat_infantry", 12, 7, 0.9),
  legionUnit("a213b-2nd-3", "graycoat_infantry", 7, 8),
  legionUnit("a213b-2nd-4", "graycoat_infantry", 9, 8),
  legionUnit("a213b-2nd-5", "graycoat_infantry", 4, 8),
  legionUnit("a213b-2nd-6", "graycoat_infantry", 12, 8),
  legionUnit(PURGE, "exo_infantry", 10, 9, 0.8, 3),
];
// 738：利乌姆准许动用第一千人队，黑云山上的人涌下了山
const FIRST = [
  legionUnit("a213b-1st-1", "graycoat_infantry", 6, 3), legionUnit("a213b-1st-2", "graycoat_infantry", 7, 3),
  legionUnit("a213b-1st-3", "graycoat_infantry", 8, 3), legionUnit("a213b-1st-4", "graycoat_infantry", 9, 3),
  legionUnit("a213b-1st-5", "graycoat_infantry", 8, 2),
];
// 老玩家、硬核多出来的千人队部队（都算进“两个千人队”）
const SECOND_EXTRA = {
  veteran: [legionUnit("a213b-v-1", "graycoat_infantry", 7, 7), legionUnit("a213b-v-2", "graycoat_infantry", 9, 7)],
  hardcore: [legionUnit("a213b-h-1", "graycoat_infantry", 7, 6), legionUnit("a213b-h-2", "exo_infantry", 9, 6)],
};
const FIRST_EXTRA = {
  veteran: [legionUnit("a213b-v-3", "graycoat_infantry", 7, 2)],
  hardcore: [legionUnit("a213b-h-3", "graycoat_infantry", 6, 2)],
};
// 黑云山上只留两支百人队，莫德林在阵地上指挥（738）
const MODELIN = "a213b-modelin";
const garrison = [
  hold({ ...legionUnit(MODELIN, "graycoat_infantry", 11, 1, 1, 3), generalId: "modelin", morale: "high" as const }, 1, BLACK_CLOUD),
  hold(legionUnit("a213b-guard-1", "graycoat_infantry", 10, 1), 0),
  hold(legionUnit("a213b-guard-2", "graycoat_infantry", 9, 1), 1, BLACK_CLOUD),
];
// 两个千人队：冲进山里的第二千人队（连同肃清小组）和压下来的第一千人队；守山的两支百人队不算
const CHILIADS = [...second, ...FIRST, ...Object.values(SECOND_EXTRA).flat(), ...Object.values(FIRST_EXTRA).flat()].map((x) => x.uid);

// 738：企业的一支云蜓攻击编队（六架），从黑云山西侧杀出来
const cloudwing = (uid: string, col: number, row: number) => u(uid, "cloudwing_gunship", "enterprise", col, row, undefined, 1, 2);
const CLOUDWINGS = [cloudwing("a213b-cloudwing-1", 4, 4), cloudwing("a213b-cloudwing-2", 6, 5)];
// 738：风暴兵团在府山集结好，分批开过来，一声招呼也不打，要从黑云山阵地上穿过去
const storm = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "alliance", col, row, undefined, 1, 2);
const STORM = [storm("a213b-storm-1", "storm_shield_squad", 4, 1), storm("a213b-storm-2", "storm_shield_squad", 4, 2), storm("a213b-storm-3", "exo_infantry", 3, 2)];
const STORM_EXTRA = {
  veteran: [storm("a213b-v-4", "storm_shield_squad", 3, 0)],
  hardcore: [storm("a213b-h-4", "exo_infantry", 2, 1)],
};
// 738：风暴兵团是分批从府山开过来的，后一批跟上
const STORM_MAIN = [storm("a213b-storm-4", "storm_shield_squad", 5, 1), storm("a213b-storm-5", "exo_infantry", 5, 0)];
const STORM_MAIN_EXTRA = {
  veteran: [storm("a213b-v-5", "storm_shield_squad", 6, 0)],
  hardcore: [storm("a213b-h-5", "storm_shield_squad", 7, 0)],
};

const ground = (rows: (row: number) => boolean): AxialCoord[] =>
  MAP.flatMap((line, row) => (rows(row) ? [...line].flatMap((ch, col) => (ch !== "M" ? [ax(col, row)] : [])) : []));
// 坑道：哥布林从狗洞里钻出来的地方
const TUNNELS = ground((row) => row >= 8);
// 往山下撤的威兰特人挨机枪和短炮的地方
const DOWNHILL = ground((row) => row >= 2 && row <= 6);
// 半山腰的机枪阵地：洞口和洞口外面两排
const HALFWAY = ground((row) => row >= 5 && row <= 7);
// 追出山洞的绿皮迎头挨白磷弹的北坡
const SLOPE = ground((row) => row >= 3 && row <= 6);

export const ADV_BROKENBLADE_UIDS = {
  OULONG, GUNS: GUNS.map((x) => x.uid), PURGE, CHILIARCH, SECOND: second.map((x) => x.uid), FIRST: FIRST.map((x) => x.uid), CHILIADS,
  MODELIN, GARRISON: garrison.map((x) => x.uid), CLOUDWINGS: CLOUDWINGS.map((x) => x.uid), STORM: STORM.map((x) => x.uid),
  STORM_MAIN: STORM_MAIN.map((x) => x.uid),
};
export const ADV_BROKENBLADE_COORDS = { BLACK_CLOUD, FUSHAN, MAIN_CAVE, WEST_CAVE, EAST_CAVE, FORGE, TUNNELS, DOWNHILL, HALFWAY, SLOPE };

const STAGE_ADV_BROKENBLADE_213_BASE: ScenarioDef = {
  ...blueprint212("adv-213-brokenblade"), playerFaction: "mutants", width: 16, height: 11,
  // 和军团线断刃山洞、主线断刃山是同一片北坡
  mapArtOrder: 18,
  hostileFactions: ["legion", "enterprise", "alliance"],
  factionLabels: { mutants: "岩斧氏族", legion: "东方军团第31万人队", enterprise: "企业的云蜓攻击编队", alliance: "联盟风暴兵团" },
  // 山里的人就这么多：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["oulong"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "mutants", "legion", brushes, startOwner),
  units: [...tribe, ...second, ...garrison],
  difficultyUnits: SECOND_EXTRA,
  objectives: [
    { id: "obj-a213b-hill", type: "capture", text: "第12回合结束前杀上黑云山：占下黑云山阵地，身后的北坡洞口这条退路也要在手里",
      targetCoords: [BLACK_CLOUD, MAIN_CAVE] },
    { id: "obj-a213b-oulong", type: "protect", text: "欧隆不能倒下", targetUnitUids: [OULONG] },
    { id: "obj-a213b-annihilate", type: "eliminate", text: "云蜓赶到之前，把冲进山里的两个千人队全歼在断刃山下（撤下山的就算跑了）",
      targetUnitUids: CHILIADS, optional: true },
    { id: "obj-a213b-aa", type: "eliminate", text: "布好防空：云蜓打光弹药返航之前，至少打下一队",
      targetUnitUids: CLOUDWINGS.map((x) => x.uid), minCount: 1, optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从岩斧氏族那一边打，结局不照原著。"),
    say("旁白", "断刃山的洞窟里，十几米高的欧隆打着盹儿，只醒了半个脑袋。披白袍的兽王站在洞口。"),
    say("oulong", "什么事儿？"),
    say("shouwang", "给你带来了个好消息。"),
    say("oulong", "那我可真是期待。"),
    say("旁白", "企业的佣兵两天一夜攻了三轮，没能把旗子插上断刃山。"),
    say("旁白", "这天夜里十二点，忠诚号朝断刃山打了十枚火箭。第31万人队的第二千人队冲了上来。"),
    say("旁白", "兽王看穿了军团抢功的心思，将计就计，让欧隆把威兰特人放进了山洞。"),
    say("旁白", "这一次，还要防着企业插手：布好防空，给追出山洞的弟兄留好退路。"),
  ],
  victoryDialogues: [
    say("旁白", "天亮之前，岩斧氏族的绿皮杀上了黑云山，身后的北坡洞口还在手里。"),
    say("shouwang", "我脚下这片山脉便是他们的终点。"),
    say("旁白", "原著里，风暴兵团天亮前打进铸造室，欧隆被击败，断刃山失守。"),
  ],
  events: [
    // 738：第二千人队久攻不下，利乌姆准许动用黑云山上的第一千人队
    {
      id: "evt-a213b-first", trigger: "turn", turn: 2,
      dialogues: [
        say("liumu", "莫德林那家伙在磨蹭什么！"),
        say("liumu", "通知莫德林将军！必要时可动用黑云山上的第一千人队！"),
        say("旁白", "黑云山上的第一千人队涌下了山，阵地上只留下两支百人队。"),
        say("旁白", "这正是兽王要的。"),
      ],
      spawnUnits: FIRST,
      difficultySpawns: FIRST_EXTRA,
    },
    // 738：坑道像迷宫，记号只有绿皮自己看得懂；哥布林从狗洞里钻出来
    {
      id: "evt-a213b-maze", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "坑道像迷宫，上面的记号只有绿皮自己看得懂。哥布林从狗洞里钻出来捅人。"),
        { ...say("旁白", "“肃清”小组在争夺坑道时被截断了后路。"), ifAlive: [PURGE] },
      ],
      bombard: { coords: TUNNELS, damage: 25, targetFactions: ["legion"] },
    },
    // 738：楚光看出了变种人在故意示弱，请企业派云蜓到黑云山西侧待命
    {
      id: "evt-a213b-call", trigger: "turn", turn: 3,
      dialogues: [
        say("chuguang", "我需要你们派一支云蜓攻击编队绕到黑云山的西侧待命。"),
        say("林尚文", "我知道了，云蜓攻击编队会在半小时内出发。"),
      ],
    },
    // 738：莫德林请求撤退；变种人追出坑道，哥布林把机枪和短炮扛出来往山下打
    {
      id: "evt-a213b-retreat", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "坑道里打不下去了。莫德林请求撤退，利乌姆咬着牙下了令。"),
        say("旁白", "绿皮咬着两支千人队的屁股，从洞口追了出来。"),
        say("旁白", "哥布林把藏在山洞里的机枪和短炮扛了出来，朝山下一股脑地招呼。"),
      ],
      // 两个千人队掉头往黑云山撤（老玩家、硬核多出来的几支还缠在山下，等云蜓杀到时一起撤）
      defectUnitUids: [...second, ...FIRST].map((x) => x.uid), defectToFaction: "legion", defectAnchor: { ...BLACK_CLOUD, radius: 2 },
      spawnUnits: GUNS,
      bombard: { coords: DOWNHILL, damage: 15, targetFactions: ["legion"] },
    },
    // 738：兽王的算盘
    {
      id: "evt-a213b-twohours", trigger: "turn", turn: 5,
      dialogues: [say("旁白", "兽王算过：不出意外，最多再给两个小时，两支千人队就会全歼在山脚下。")],
    },
    // 738：六架云蜓忽然从夜幕里杀出来，打掉半山腰的机枪阵地；两支千人队得以撤下山休整
    {
      id: "evt-a213b-cloudwing", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "六架云蜓扑翼机忽然从夜幕里杀了出来，火箭弹扫向半山腰的机枪阵地。"),
        say("shouwang", "……是那家伙来了吗。"),
      ],
      spawnUnits: CLOUDWINGS,
      bombard: { coords: HALFWAY, damage: 30, targetFactions: ["mutants"] },
      withdrawUnitUids: CHILIADS,
      withdrawLog: "{n} 支军团部队趁机撤下山休整",
    },
    // 738：风暴兵团从府山开过来，从黑云山阵地上穿过去
    {
      id: "evt-a213b-storm", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "府山上集结好的外骨骼士兵分批开了过来，一声招呼也不打，要从黑云山阵地上穿过去。"),
        { ...say("modelin", "你们是哪支部队的？"), ifAlive: [MODELIN] },
        say("旁白", "有人回了一句：“风暴兵团！”"),
      ],
      spawnUnits: STORM,
      difficultySpawns: STORM_EXTRA,
    },
    // 739：白磷弹迎头砸下；欧隆亲自上了前线
    {
      id: "evt-a213b-phosphorus", trigger: "turn", turn: 8,
      dialogues: [
        say("旁白", "风暴兵团的白磷弹迎头砸了下来，追出山洞的绿皮被揍得晕头转向。"),
        { ...say("oulong", "去死吧！"), ifAlive: [OULONG] },
        { ...say("oulong", "都给欧隆去死——！"), ifAlive: [OULONG] },
      ],
      bombard: { coords: SLOPE, damage: 25, targetFactions: ["mutants"] },
    },
    // 739：云蜓打光了弹药，往后方的军事基地撤
    {
      id: "evt-a213b-cloudwing-out", trigger: "turn", turn: 9,
      dialogues: [say("旁白", "云蜓打光了弹药，剩下的掉头往后方的军事基地飞了回去。")],
      withdrawUnitUids: CLOUDWINGS.map((x) => x.uid),
      withdrawLog: "{n} 队云蜓打光弹药返航",
    },
    // 738：风暴兵团是分批从府山开过来的，后一批跟上
    {
      id: "evt-a213b-storm-main", trigger: "turn", turn: 10,
      dialogues: [say("旁白", "风暴兵团的后一批人马也从府山开了过来。天快亮了。")],
      spawnUnits: STORM_MAIN,
      difficultySpawns: STORM_MAIN_EXTRA,
    },
    // 北坡洞口拿回来：退路有了
    {
      id: "evt-a213b-cave", trigger: "capture", coord: MAIN_CAVE,
      dialogues: [say("旁白", "北坡洞口又回到了岩斧氏族手里。往山上冲的弟兄，退路有了。")],
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_ADV_BROKENBLADE_213: ScenarioDef = dressUnits(STAGE_ADV_BROKENBLADE_213_BASE, [
  { uids: ["a213b-shortgun"], art: "goblin_shortgun", label: "哥布林短炮" },
]);
