import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 573~584 章：希望镇一战后，方长带着十名玩家扮成吴文周商队的佣兵混进松果木农庄，要控制农场主赵天干，
// 查清火炬教会的“圣域”；落羽要把杨河六岁的女儿杨小羊接出赵府（573~576）。庄园卫队的军官罗飞辉用马车把他们送进庄园，
// 主楼的大门被小羽的子实体撞开：罗飞辉挂在吊灯下面，死人堆里坐着歌利亚，看台上的赵天干只是主教罗乾的傀儡（576~577）。
// 狂风的导弹炸倒了歌利亚，无人机随即被劫持；整个聚居地被心灵干涉装置控制，上万人朝主楼涌来（577、580）。
// 老白的蝰蛇顶着防空火力把方长他们从顶楼接走，墙角老六用身体挡下了行刑者的火箭弹（580）。
// 夜十在别馆地下室找到了心灵干涉装置和“03号方案”，裁判庭的行刑者小队围攻别馆；蝰蛇降进别馆的天井把他接走（579~582）。
// 西为赵府主楼和中庭花园，东为仆人宿舍边上的别馆，北边是北门前的草地，东边是庄园外的树林，南边是农庄的民居。
const MAP = [
  "FF.u.u..u...R.FF", // 0  北门(12,0)
  "F..........R..FF", // 1  北门前的草地(11,1)
  "..u.u..u...R..FF", // 2
  "...u..u..u..u.FF", // 3
  "u...C.......C.FF", // 4  赵府主楼(4,4)、赵府别馆(12,4)；庄园东边的树林(15,4)
  "..u.R...u.....FF", // 5  主楼正门(4,5)
  "u.......u.u...FF", // 6  中庭花园(5,6)、仆人宿舍(10,6)、别馆前花园的喷泉(12,6)
  "..u..u.......u.F", // 7
  "RRRRR.u..u......", // 8  庄园府邸的大门(0,8)，门里是两处架着机枪的岗哨
  "..u..u..u..u..u.", // 9  农庄的民居
  ".u..u..u..u..u..", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", R: "road", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const MANSION = ax(4, 4);
const ANNEX = ax(12, 4);
const LAWN = ax(11, 1);
const WOODS = ax(15, 4);
const MANOR_GATE = ax(0, 8);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 576：远远望去，那就像一座屹立在花园中的城堡；蝰蛇最后在顶楼的窗外接人（580）
  { ...site(4, 4, "赵府主楼（花园里的城堡）", "torch", true), ...noIncome },
  { col: 4, row: 5, terrain: "road", label: "主楼正门" },
  { col: 5, row: 6, terrain: "plains", label: "中庭花园" },
  // 578：“回”字形的别馆，中间是天井；府上的贵客和心腹的家属住在这里
  { ...site(12, 4, "赵府别馆（回字形）", "alliance", true), ...noIncome },
  { col: 10, row: 6, terrain: "ruins", label: "仆人宿舍" },
  { col: 12, row: 6, terrain: "plains", label: "别馆前花园的喷泉" },
  // 580：行刑者小队藏在庄园围墙边的树林里，从正东方向朝蝰蛇打了一发火箭弹；队长李捷守在北门前的草地上
  { col: 15, row: 4, terrain: "forest", label: "庄园东边的树林" },
  { col: 11, row: 1, terrain: "plains", label: "北门前的草地" },
  // 576：马车穿过庄园府邸的大门，经过两个架着机枪的岗哨
  { ...site(0, 8, "庄园府邸的大门", "torch"), ...noIncome },
];
// 开局只有两处在联盟手里：主楼门口的花园，和夜十进了的别馆
const startOwner = (col: number, row: number) =>
  ((col >= 3 && col <= 6 && row >= 5 && row <= 7) || (col >= 11 && col <= 13 && row >= 3 && row <= 5) ? "alliance" : "torch");

const toward = (target: { q: number; r: number }) => <T extends object>(v: T) => ({ ...v, aiOrder: { kind: "attack" as const, target } });
const toMansion = toward(MANSION);
const toAnnex = toward(ANNEX);

// 主楼这边：方长带着 C 组贴近正门，落羽带着穿 K-10“铁壁”的小羽子实体，A 组绕到楼后，B 组在中庭花园（576）
const FANGCHANG = "tc-fangchang";
const LUOYU = "tc-luoyu";
const XIAOYU = ["tc-x1", "tc-x2"];
const SQUADS = ["tc-a", "tc-b"];
const raidParty = [
  u(FANGCHANG, "exo_infantry", "alliance", 4, 5, "fangchang"),
  u(LUOYU, "exo_infantry", "alliance", 3, 5, "luoyu"),
  u(XIAOYU[0], "k10_heavy_infantry", "alliance", 5, 5), u(XIAOYU[1], "k10_heavy_infantry", "alliance", 4, 6),
  u(SQUADS[0], "exo_infantry", "alliance", 4, 3), u(SQUADS[1], "exo_infantry", "alliance", 6, 6),
];
// 579：夜十没下车，跟着马车去了别馆，找到了躲在地下室的杨小羊；刚和摸进来的行刑者吴辙拼过刀，带着伤
const YESHI = "tc-yeshi";

// 火炬教会：坐在死人堆里的歌利亚；庄园里被“福音”控制的仆人和卫兵（577、580）
const GOLIATH = "tc-goliath";
const POSTS = ["tc-p1", "tc-p2"];
const SERVANTS = ["tc-s1", "tc-s2", "tc-s3"];
const ANNEX_STAFF = ["tc-h1", "tc-h2"];
const manor = [
  u(GOLIATH, "goliath_bioweapon", "torch", 4, 4),
  // 576：门里的两个机枪岗哨
  u(POSTS[0], "nago_zealot", "torch", 2, 8), u(POSTS[1], "nago_zealot", "torch", 7, 8),
  toMansion(u(SERVANTS[0], "nago_zealot", "torch", 1, 6)), toMansion(u(SERVANTS[1], "nago_zealot", "torch", 7, 3)),
  toMansion(u(SERVANTS[2], "nago_zealot", "torch", 8, 5)),
  // 579：别馆里守着的佣人，感知到夜十就扑了上来
  toAnnex(u(ANNEX_STAFF[0], "nago_zealot", "torch", 10, 5)), toAnnex(u(ANNEX_STAFF[1], "nago_zealot", "torch", 13, 6)),
];
// 老玩家、硬核：涌向主楼的人更多，别馆那边也多一个守着的佣人
const veteranExtra = [toMansion(u("tc-mv1", "nago_zealot", "torch", 0, 5)), toMansion(u("tc-mv2", "nago_zealot", "torch", 8, 9))];
const annexExtra = [toAnnex(u("tc-mv3", "nago_zealot", "torch", 9, 3))];
const hardcoreExtra = [toMansion(u("tc-mh1", "nago_zealot", "torch", 2, 2)), toAnnex(u("tc-mh2", "nago_zealot", "torch", 9, 3))];

// 577、580：整个聚居地的脑袋都在朝主楼涌过来，会开枪，会换弹夹，甚至会操作防空炮
const WAVE1 = ["tc-w1", "tc-w2", "tc-w3", "tc-w4"];
const wave1 = [
  toMansion(u(WAVE1[0], "nago_zealot", "torch", 0, 4)), toMansion(u(WAVE1[1], "nago_zealot", "torch", 0, 9)),
  toMansion(u(WAVE1[2], "nago_zealot", "torch", 3, 10)), toMansion(u(WAVE1[3], "nago_zealot", "torch", 7, 10)),
];
const WAVE2 = ["tc-w5", "tc-w6", "tc-w7"];
const wave2 = [
  toMansion(u(WAVE2[0], "nago_zealot", "torch", 0, 2)), toMansion(u(WAVE2[1], "nago_zealot", "torch", 1, 10)),
  toMansion(u(WAVE2[2], "nago_zealot", "torch", 5, 10)),
];
// 580：裁判庭的行刑者藏在东边的树林里，扛着便携式火箭筒
const RPG = ["tc-rpg1", "tc-rpg2"];
const rpgTeam = [toAnnex(u(RPG[0], "inquisitor_executioner", "torch", 15, 4)), toAnnex(u(RPG[1], "inquisitor_executioner", "torch", 15, 5))];

// 581~582：队长李捷带着行刑者从北门前的草地朝别馆压过去
const LIJIE = "tc-lijie";
const EXECS = ["tc-e1", "tc-e2", "tc-e3"];
const squad = [
  toAnnex(u(LIJIE, "inquisitor_executioner", "torch", 11, 1, undefined, 1, 2)),
  toAnnex(u(EXECS[0], "inquisitor_executioner", "torch", 12, 1)), toAnnex(u(EXECS[1], "inquisitor_executioner", "torch", 13, 1)),
  toAnnex(u(EXECS[2], "inquisitor_executioner", "torch", 10, 2)),
];
// 老玩家、硬核：跟着李捷摸过来的行刑者更多（原著“十来个”）
const squadExtra = {
  veteran: [toAnnex(u("tc-ev1", "inquisitor_executioner", "torch", 12, 0))],
  hardcore: [toAnnex(u("tc-eh1", "inquisitor_executioner", "torch", 13, 0)), toAnnex(u("tc-eh2", "inquisitor_executioner", "torch", 9, 1))],
};
// 582：蝰蛇一头扎进别馆的天井，老白和扶着舱门机枪的好狗
const LAOBAI = "tc-laobai";
const HAOGOU = "tc-haogou";
const landing = [u(LAOBAI, "power_armor", "alliance", 12, 3, "laobai"), u(HAOGOU, "exo_infantry", "alliance", 13, 4)];

export const STAGE_TRIBUNAL_213: ScenarioDef = {
  ...blueprint212("all-213-tribunal"), width: 16, height: 11,
  // 松果木农庄：沿用锦河那一关的画面
  mapArtOrder: 15,
  hostileFactions: ["torch"],
  factionLabels: { torch: "火炬教会裁判庭和被“福音”控制的松果木农庄" },
  // 扮成商队佣兵混进来的十个人，进了庄园就只剩手里的枪
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["fangchang", "luoyu", "yeshi", "laobai"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "alliance", "torch", brushes, startOwner),
  units: [...raidParty, u(YESHI, "power_armor", "alliance", 12, 4, "yeshi", 0.8), ...manor],
  difficultyUnits: { veteran: veteranExtra, veteranOnly: annexExtra, hardcore: hardcoreExtra },
  objectives: [
    { id: "obj-tc-fangchang", type: "evacuate", text: "方长从主楼顶楼登上老白的蝰蛇", targetUnitUids: [FANGCHANG], targetCoords: [MANSION], afterEventIds: ["evt-tc-viper"] },
    { id: "obj-tc-annex", type: "survive", text: "夜十守住别馆，等蝰蛇降进天井", targetCoords: [ANNEX], untilEventIds: ["evt-tc-landing"] },
    { id: "obj-tc-lijie", type: "eliminate", text: "打死行刑者队长李捷", targetUnitUids: [LIJIE], optional: true },
    { id: "obj-tc-rpg", type: "eliminate", text: "端掉东边树林里扛火箭筒的行刑者", targetUnitUids: RPG, optional: true },
  ],
  introDialogues: [
    say("旁白", "希望镇一战后，方长带着十名玩家扮成吴文周商队的佣兵，混进了松果木农庄。"),
    say("旁白", "联盟要控制农场主赵天干，查清火炬教会的“圣域”；落羽要把杨河的女儿接出赵府。"),
    say("旁白", "庄园卫队的军官罗飞辉找上门来，用马车把他们送过了庄园的检查岗。"),
    say("旁白", "一行人分成四个小组横穿花园。一只穿着K-10的小羽子实体用肩膀撞开了主楼的大门。"),
    say("旁白", "罗飞辉的尸体挂在大厅的吊灯下面。死人堆里，坐着一座墨绿色的肉山。"),
    say("旁白", "二楼看台上站着一个中年男人：“你们不是在找我么？”"),
    say("fangchang", "……罗乾？"),
    say("旁白", "那人露出诡异的笑容：“呵呵……反应过来了吗？比我想象中的要快一些。”"),
    say("fangchang", "心灵干涉装置！"),
    say("旁白", "“歌利亚，杀了他们！”好狗两枪撂倒了看台上的男人，那坨肉山却站了起来。"),
    say("fangchang", "别放松警惕！那家伙只是个傀儡！"),
    say("fangchang", "开火！"),
    say("旁白", "夜十没有下车。他跟着马车去了别馆，要把杨河的女儿带出来。"),
  ],
  victoryDialogues: [
    say("旁白", "蝰蛇拉起机头，离开了别馆的天井。夜十带出了杨小羊，还有地下室里那份“03号方案”。"),
    say("laobai", "忘了跟你说，计划有变，管理者让我们找到藏在庄园中的心灵干涉装置。"),
    say("旁白", "天亮前，增援的航班赶到了。陈雨桐要给那台心灵干涉装置换一个波段。"),
    say("旁白", "洗脑解除了。醒过来的人们看着自己的双手，松果木农庄被痛哭和哀嚎填满。"),
    say("yeshi", "这儿的使徒呢？火炬教会的使徒，别给我装傻充楞说什么不知道。"),
    say("旁白", "教堂里只剩一个牧师。那四个使徒，早就不知去向。"),
    say("旁白", "同一个夜里，蚊子的飞机把库鲁的一两千变种人炸停在了来松果木农庄的路上。"),
  ],
  events: [
    // 577：C、D 小队撤出主楼，狂风的无人机朝歌利亚打了两发导弹
    {
      id: "evt-tc-missile", trigger: "turn", turn: 1,
      dialogues: [
        say("fangchang", "C、D小队撤出建筑！无人机组准备开火！"),
        say("fangchang", "老白！过来拉我们一把！"),
        say("laobai", "……你们坚持住！我们正在赶往途中，很快就到！"),
        say("旁白", "两道拖着尾焰的火光从天而降，精准地命中了那怪物。"),
      ],
      bombard: { coords: [], damage: 150, targetUnitUids: [GOLIATH] },
    },
    // 577：歌利亚的伤口长出肉条、开始后撤；狂风再来两发
    {
      id: "evt-tc-salvo", trigger: "turn", turn: 2,
      dialogues: [
        { ...say("旁白", "那庞然大物的伤口长出了一根根肉条，它的双腿已经修复，开始向后撤退。"), ifAlive: [GOLIATH] },
        { ...say("fangchang", "狂风！再来两发！"), ifAlive: [GOLIATH] },
        { ...say("kuangfeng", "收到。"), ifAlive: [GOLIATH] },
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: [GOLIATH] },
    },
    // 577：无人机被劫持，剩下的四枚飞弹拐了个弯扑回别墅；热成像上，整个聚居地都在朝主楼涌来
    {
      id: "evt-tc-hijack", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "热成像上，一串串白色的亮斑正朝着庄园聚过来，标志着士兵的亮斑也混在里面。"),
        say("fangchang", "狂风！快把备弹打光！"),
        say("旁白", "四枚飞弹射出之后，在空中拐了个弯，朝着主楼这边扑了回来。"),
        say("kuangfeng", "无人机被劫持……抱歉！"),
        say("fangchang", "这不怪你……对面有高手。"),
        say("laobai", "只上万恐怕还保守了些……整个聚居地的脑袋都在向你们靠近！"),
      ],
      spawnUnits: wave1,
      bombard: { coords: [ax(3, 5), ax(5, 5), ax(4, 6), ax(5, 6), ax(6, 6)], damage: 50, targetFactions: ["alliance"] },
    },
    // 580：蝰蛇顶着防空火力压到主楼顶楼的窗外；行刑者从东边的树林打了一发火箭弹
    {
      id: "evt-tc-viper", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "老白的蝰蛇顶着四联装防空炮的火力压低了高度，悬停在主楼顶楼的窗外。"),
        say("旁白", "东边的树林里，一名行刑者扛起了火箭筒。“RPG！！”"),
        say("旁白", "墙角老六从舱门扑了出去，用身体接下了那枚飞弹。"),
        say("laobai", "要不你以为下面这些鬼玩意儿是怎么来的？"),
        say("laobai", "开火！"),
        say("laobai", "快上来！"),
      ],
      spawnUnits: [...wave2, ...rpgTeam],
    },
    // 581：别馆地下室里的心灵干涉装置；北门前的草地上，行刑者小队朝别馆摸过来
    {
      id: "evt-tc-annex", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "别馆的地下室里，夜十找到了心灵干涉装置，还挖出了一份“03号方案”的残留数据。"),
        say("旁白", "北门前的草地上，十来个穿光学迷彩外骨骼的“行刑者”朝别馆摸了过来。"),
        say("旁白", "主教给队长李捷的命令是：把联盟的人全部留在这里。"),
        say("yeshi", "情况有变，得麻烦你在下面待一会儿……"),
      ],
      spawnUnits: squad,
      difficultySpawns: squadExtra,
    },
    // 582：冲在前面的行刑者踩到了夜十拉的风筝线；老白决定直接降进别馆的天井
    {
      id: "evt-tc-mines", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "离别馆还有几步，冲在前面的行刑者踩到了一根风筝线。"),
        say("旁白", "迫击炮砸出的烟墙一路逼近到了别馆的边上。"),
        say("laobai", "没错！别馆正中央的天井！我们直接降落到别馆里面！"),
      ],
      bombard: { coords: [], damage: 80, targetUnitUids: EXECS.slice(0, 2) },
    },
    // 582：蝰蛇一头扎进天井，好狗扶着舱门的机枪死命地抠着扳机
    {
      id: "evt-tc-landing", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "飞行员吓得失声大叫：“你疯了吗？！这是运输机不是坦克！”"),
        say("laobai", "相信我！"),
        say("旁白", "蝰蛇一头扎进了别馆正中央的天井。好狗扶着舱门的固定机枪，死命地抠着扳机。"),
      ],
      spawnUnits: landing,
    },
  ],
};

export const TRIBUNAL_UIDS = { FANGCHANG, LUOYU, XIAOYU, SQUADS, YESHI, GOLIATH, POSTS, SERVANTS, ANNEX_STAFF, WAVE1, WAVE2, RPG, LIJIE, EXECS, LAOBAI, HAOGOU, MANSION, ANNEX, LAWN, WOODS, MANOR_GATE };
