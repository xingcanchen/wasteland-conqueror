import type { ScenarioDef, TerrainType, UnitInstance } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 1049~1050 章：拉格朗日点空间站（人联旧造船厂）的主控机房。舱内没有空气也没有重力，燃烧兵团两路进攻：
// 方长从正面一舱一舱推到机房门前，老白带精英绕到机房正上方，用拆下来的机器人电池熔穿穹顶，把病毒插进主控机架。
// 1049 的数日航行、假目标诱射、抛舱切壳写进开场；1051~1074（B测结束、404 真相、新纪元与远航）写进胜利对白。
// 舱室布局、上下两层压成一个平面都是改编；黑色格（river）是不纳入战场的密封舱体和舱外虚空，谁也走不进去。
const MAP = [
  "~~~~~~~~~~~~~~~~", // 0 舱外虚空
  "~~~~~~~~~.R...~~", // 1 上层服务通道：老白和两队精英从这里切进来
  "~~~~~~~~~.C..~~~", // 2 电池收集舱(10,2)
  "~~~~~~~~~.CU.~~~", // 3 机房正上方的突入点(10,3)，(11,3)是合金隔断
  "~~~~~~~~~RR...~~", // 4 机房上层
  "~~~~~..RC.RC..~~", // 5 服务器大厅：正面终端(8,5)、主控机架(11,5)
  "~~~~..UCU.~~~~~~", // 6 前机房(7,6)，两侧合金隔断
  "~~.RRCR..~~~~~~~", // 7 分区隔离终端(5,7)
  "~..R..~~~~~~~~~~", // 8 登陆后的集结区
  "~..C..~~~~~~~~~~", // 9 登陆补给舱(3,9)：后续分队和弹药从这里转运，不是培养舱
  "~~~~~~~~~~~~~~~~", // 10 舱外虚空
];
const TERRAIN: Record<string, TerrainType> = { "~": "river", R: "road", ".": "plains", C: "city", U: "ruins" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const PARTITION = ax(5, 7);
const FRONT_ROOM = ax(7, 6);
const TERMINAL = ax(8, 5);
const BATTERY = ax(10, 2);
const MELT = ax(10, 3);
const RACK = ax(11, 5);

const cabin = (col: number, row: number, label: string, owner: "alliance" | "celestials", coins: number, alloy: number, key = true): GridBrush =>
  ({ ...site(col, row, label, owner, key), incomeCoins: coins, incomeAlloy: alloy });
const brushes: GridBrush[] = [
  ...terrainBrushes,
  cabin(3, 9, "登陆补给舱", "alliance", 20, 6, false),
  cabin(5, 7, "分区隔离终端", "celestials", 10, 3),
  cabin(7, 6, "前机房", "celestials", 15, 5),
  cabin(8, 5, "正面终端", "celestials", 15, 5),
  cabin(10, 2, "电池收集舱", "celestials", 10, 3),
  cabin(10, 3, "机房顶突入点", "celestials", 10, 3),
  cabin(11, 5, "主控机架", "celestials", 20, 6),
];
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { 前机房: 2 };
// 登陆区和上层服务通道是燃烧兵团切进来的地方，其余舱室还在天人手里
const startOwner = (col: number, row: number) => (row >= 8 || row === 1 || (row === 7 && col <= 3) ? "alliance" : "celestials");

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const toward = <T extends object>(v: T, at: typeof RACK, radius: number) => ({ ...v, anchor: { ...at, radius } });

// 燃烧兵团全是“信天翁”突击队：老白在上层，方长在正面，狂风的分队第二回合从别的舱段赶来
const LAOBAI = "u27-laobai";
const FANGCHANG = "u27-fangchang";
const KUANGFENG = "u27-kuangfeng";
const shock = (uid: string, col: number, row: number, generalId?: string) => u(uid, "orbital_shock", "alliance", col, row, generalId);
const burning = [
  shock(LAOBAI, 11, 1, "laobai"), shock("u27-upper-1", 10, 1), shock("u27-upper-2", 12, 1),
  // 正面：墙角老六那几队打头，方长压阵
  shock("u27-vanguard", 2, 7), shock(FANGCHANG, 3, 8, "fangchang"),
  shock("u27-assault-1", 1, 8), shock("u27-assault-2", 4, 8), shock("u27-assault-3", 5, 8),
  shock("u27-reserve-1", 2, 9), shock("u27-reserve-2", 4, 9),
];

// 守军：军用仿生兵、一台台人形战斗装甲，外加解除了安全协议的民用机器人（锅铲、导购、废纸篓……），没有一架是天人自己。
// 原著没给守军总数，只说机械“一波接着一波”；战甲比简报建议的多，是按难度模拟调的
const android = (uid: string, col: number, row: number, radius: number, generalId?: string) =>
  hold(u(uid, "celestial_android", "celestials", col, row, generalId), radius);
const mech = (uid: string, col: number, row: number, radius: number) => hold(u(uid, "celestial_mech", "celestials", col, row), radius);
const drudge = (uid: string, col: number, row: number) => hold(u(uid, "celestial_android", "celestials", col, row, undefined, 0.6), 1);

const SHENGZI = "u27-shengzi";
const defenders: UnitInstance[] = [
  // 上层：电池收集舱旁的杂役机器人，机房顶上的守卫
  drudge("u27-drudge-1", 9, 2), drudge("u27-drudge-2", 12, 2),
  mech("u27-up-mech-0", 9, 3, 1), android("u27-up-2", 12, 3, 1), mech("u27-up-mech-1", 10, 4, 1), mech("u27-up-mech-2", 12, 4, 1),
  // 服务器大厅：圣子王奕的意识装在一具军用仿生壳里，端着步枪守在机房里
  mech("u27-hall-mech-0", 7, 5, 1), android(SHENGZI, 9, 5, 1, "shengzi"), android("u27-rack-hold", 11, 5, 0), mech("u27-hall-mech", 12, 5, 1),
  // 前机房
  mech("u27-fr-mech", 5, 6, 1), android("u27-fr-hold", 7, 6, 0), mech("u27-fr-mech-2", 9, 6, 1),
  // 分区隔离终端
  android("u27-pt-hold", 5, 7, 0), mech("u27-pt-mech-2", 7, 7, 1), mech("u27-pt-mech", 8, 7, 1),
];

const WEST = ["u27-west-1", "u27-west-2", "u27-west-3"];
const EAST = ["u27-east-1", "u27-east-2", "u27-east-3"];
const REAR = ["u27-rear-mech", "u27-rear-1", "u27-rear-2", "u27-rear-3"];

export const STAGE_27_PARADISE_215: ScenarioDef = {
  ...blueprint212("all-27-paradise-215"), width: 16, height: 11,
  hostileFactions: ["celestials"],
  factionLabels: { celestials: "天人空间站守备系统" },
  // 从库存里唤醒、从别的舱段调来的仿生兵；战斗装甲是精英，不自动造，只按剧情补后防
  enemyProduction: [{ faction: "celestials", unitIds: ["celestial_android"], startingFunds: { coins: 240, alloy: 80 },
    maxAlive: 24, maxProduced: 10, fromTurn: 2, untilTurn: 14 }],
  // 真空舱室里没有兵营也没有培养舱：不招兵、不复活，本战阵亡的人三天后在地面的培养舱醒来
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["laobai", "fangchang", "kuangfeng"],
  startingResources: { coins: 200, alloy: 60, tech: 150, respawnPoints: 0 }, maxTurns: 18,
  tiles: buildScenarioGrid(16, 11, "alliance", "celestials", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...burning, ...defenders],
  // 老玩家和硬核：前机房侧面的隔断后、分区终端西面各多一个仿生兵；再在分区终端东面和电池收集舱旁各多一个
  // （后两个老玩家、硬核各自一份，不叠加）
  difficultyUnits: {
    veteran: [android("v27-1", 6, 6, 1), android("v27-2", 4, 7, 1)],
    veteranOnly: [android("vo27-1", 6, 7, 1), android("vo27-2", 11, 2, 1)],
    hardcore: [android("h27-1", 6, 7, 1), android("h27-2", 11, 2, 1)],
  },
  objectives: [
    { id: "obj-27-station", type: "capture", text: "夺下分区终端、前机房和正面终端，备好电池熔穿机房顶，把病毒插进主控机架",
      targetCoords: [PARTITION, FRONT_ROOM, TERMINAL, BATTERY, MELT, RACK], afterEventIds: ["evt-27-format"] },
  ],
  introDialogues: [
    say("旁白", "地面上，13号避难所的仗已近尾声。拉格朗日点的决战才刚刚打响。"),
    say("旁白", "五百艘“信天翁”登陆艇载着燃烧兵团两千人，在深空里飞了好几天。"),
    say("旁白", "空间站的磁轨炮一轮齐射，弹雨却从艇阵里直穿过去——那是电子战造出的假目标。"),
    say("旁白", "真艇藏在假影像后面，贴近后抛出乘员舱，牢牢吸在空间站外壳上。"),
    say("laobai", "准备战斗！！！"),
    say("旁白", "老白用等离子焊枪在陶钢外壳上切开一个圆洞，带头钻了进去。里面没有空气。"),
    say("旁白", "天人唤醒了仿生兵和造船厂的机器人，连烹饪机器人、导购员都解除了安全协议。"),
    say("旁白", "主控服务器的机房在空间站最深处。把那台服务器格式化，天人就完了。"),
    say("fangchang", "我们已经到了机房附近，它们比想象中顽强……我们需要增援！"),
    say("laobai", "方长正面拖住它们，我带人绕到机房正上方，直接从头顶杀下去！"),
  ],
  victoryDialogues: [
    // 1051：B测结束，燃烧兵团留在星港
    say("旁白", "拉格朗日点空间站拿下了。登陆的两千名燃烧玩家，活下来一千人。"),
    say("旁白", "阵亡的人会在地面的培养舱里醒来。登陆艇没有返航功能，活着的人只能留在星港。"),
    say("fangchang", "猎户号修好之前，咱们哪儿也去不了。先去空间站外面合个影？"),
    // 1052~1053：归墟
    say("旁白", "地面上，归墟被押到楚光面前，想拿黑箱的位置换命。楚光没有再看他一眼。"),
    say("旁白", "归墟将受黏共体联合法庭的审判，在新纪元的前夕被吊死。"),
    // 1053~1057：404 号避难所的真相
    say("旁白", "404号避难所的B5层，楚光看完教授留下的影像，补上了最后一块拼图。"),
    say("chuguang", "我就是初代管理者。两百年里，我重新来过了777次。"),
    say("chuguang", "终结废土纪元、组建联盟，走到今天的每一步，都是我自己选的路。"),
    say("旁白", "另一个宇宙里，教授的延续讲完了404计划的幕后：两个世界都是真实的。"),
    // 1058~1064：新纪元
    say("旁白", "曙光城，大雪落在联盟广场的纪念碑上。新纪元开始了。"),
    say("旁白", "公元2345年1月1日，猎户号停靠星港，接回燃烧兵团，送去近五十万吨货物。"),
    say("旁白", "菈菈带回了基修的遗骨，家人为他办了葬礼。战地佬和潘妮、方长和多莉先后成婚。"),
    // 1070~1073
    say("旁白", "新纪元元年的最后一个月，“管理者”这个岗位从联盟大厦的编制里移除了。"),
    say("旁白", "另一个宇宙的2026年末，公测开放，新的玩家涌进了这个世界。"),
    say("小柒", "小柒可一直记着呢！您说过，以后不管去多远的地方，都会带着小柒的！"),
    // 1074：远航
    say("旁白", "新纪元3年五月，“真理”号载着99700名学院研究员，驶向银河深处。"),
    say("旁白", "猎户号带着生命之树的种子和3000多名船员，前往20光年外的天仓五。"),
    say("旁白", "夜十和辞去学院职务的蒋雪洲也在船上。每一段冒险都有终点，也都有下一段。"),
  ],
  events: [
    // 1049：狂风分队接到方长的增援请求，从别的舱段赶来
    {
      id: "evt-27-kuangfeng", trigger: "turn", turn: 2,
      dialogues: [
        say("kuangfeng", "方长那边需要增援，我们动作还得再快一点！"),
        say("旁白", "狂风的分队赶到登陆区。被章鱼机器人抽昏的刀下留人也重连回来了。"),
      ],
      spawnUnits: [shock(KUANGFENG, 1, 9, "kuangfeng")],
    },
    // 1050：天人组织反攻，想夺回前机房；占了分区终端或前机房，对应的后备就调不过来
    {
      id: "evt-27-counter-west", trigger: "turn", turn: 2, unlessEventIds: ["evt-27-partition", "evt-27-format"],
      dialogues: [say("旁白", "西侧舱段涌出三个仿生兵，朝前机房反扑。")],
      spawnUnits: [[5, 5], [6, 5], [4, 6]].map(([col, row], i) => toward(u(WEST[i], i === 2 ? "celestial_mech" : "celestial_android", "celestials", col, row), FRONT_ROOM, 2)),
    },
    {
      id: "evt-27-counter-east", trigger: "turn", turn: 4, unlessEventIds: ["evt-27-front-room", "evt-27-format"],
      dialogues: [say("旁白", "服务器大厅东头又调来三个仿生兵，压向正面终端。")],
      spawnUnits: [[13, 5], [13, 4], [11, 3]].map(([col, row], i) => toward(u(EAST[i], i === 0 ? "celestial_mech" : "celestial_android", "celestials", col, row), TERMINAL, 2)),
    },
    // 1050：每占一片舱室，先断它和主控的联接、植入科考团的病毒、关掉外侧的点防御
    {
      id: "evt-27-partition", trigger: "capture", coord: PARTITION,
      dialogues: [
        say("旁白", "分区终端拿下了。燃烧兵团切断这片舱室与主控的连接，植入了科考团的病毒。"),
        say("旁白", "这片舱室外侧的点防御停摆，西侧舱段的后备也调不过来了。"),
      ],
    },
    // 1050：前机房的交火；天人判断守不住，留下掩护，在机房门前重新布防
    {
      id: "evt-27-front-room", trigger: "capture", coord: FRONT_ROOM,
      dialogues: [
        say("墙角老六", "妈的，这帮铁疙瘩还怪难啃的！"),
        say("fangchang", "感觉如何？"),
        say("墙角老六", "哈哈，还行，够刺激，刚才差点儿就给我送走了。"),
        say("旁白", "天人放弃了前机房，不再往前增援，在机房门前和机架旁重新布了一道防线。"),
      ],
      spawnUnits: [
        toward(u(REAR[0], "celestial_mech", "celestials", 11, 4), RACK, 1),
        toward(u(REAR[1], "celestial_android", "celestials", 9, 4), TERMINAL, 1),
        toward(u(REAR[2], "celestial_android", "celestials", 10, 5), RACK, 1),
        toward(u(REAR[3], "celestial_android", "celestials", 8, 6), TERMINAL, 1),
      ],
    },
    // 1050：机器人身上的化学电池自带氧化剂，攒在一起能熔穿几米厚的钢板
    {
      id: "evt-27-battery", trigger: "capture", coord: BATTERY,
      dialogues: [
        say("旁白", "老白带人从没炸的机器人身上，把化学电池全拆了下来。"),
        say("旁白", "太空用的电池自带氧化剂，攒在一起就是一颗集束燃烧弹。"),
        say("laobai", "全堆到机房正上方去！等方长打到门口，咱们就从天花板下去！"),
      ],
    },
    // 1050：圣子王奕的仿生壳走进火线；他的数据还在服务器里
    {
      id: "evt-27-terminal", trigger: "capture", coord: TERMINAL, afterEventIds: ["evt-27-partition", "evt-27-front-room"],
      dialogues: [
        { ...say("shengzi", "……所以说，我们继续战斗下去的意义是什么？已经结束了……"), ifAlive: [SHENGZI] },
        { ...say("旁白", "天人说，战斗本身就是意义。圣子笑出了声，端着步枪走进了漆黑的走廊。"), ifAlive: [SHENGZI] },
        { ...say("旁白", "一片火光里，圣子的仿生壳被打成了筛子。他的数据还存在那台服务器上。"), ifAlive: [SHENGZI] },
        { ...say("旁白", "圣子的仿生壳早倒在了火线上。他的数据还存在那台服务器上。"), ifDead: [SHENGZI] },
        say("fangchang", "稳点打，别倒在黎明前。这应该是新纪元前的最后一场硬仗了。"),
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: [SHENGZI], targetFactions: ["celestials"] },
    },
    // 1050：电池在机房正上方集中引爆，熔穿穹顶；机器人怕打中机架，不敢开枪
    {
      id: "evt-27-melt", trigger: "capture", coord: MELT, afterEventIds: ["evt-27-battery", "evt-27-terminal"],
      dialogues: [
        say("旁白", "“轰！”机房的合金穹顶被烧穿一个大洞，燃烧的氧化物像瀑布一样泻下来。"),
        say("旁白", "燃烧兵团的精英跟着浓烟跳进火场，冲到了服务器机架旁边。"),
        say("旁白", "机器人一开枪就会打中机架。它们投鼠忌器，只瞄着不敢开火。"),
      ],
      bombard: { coords: [ax(10, 4), ax(11, 4), ax(12, 4), ax(10, 5), ax(11, 5), ax(12, 5)], damage: 160, targetFactions: ["celestials"] },
    },
    // 1050：101 号营地写的病毒格式化天人；求饶、许永生都没用，小柒接管空间站的安保
    {
      id: "evt-27-format", trigger: "capture", coord: RACK, afterEventIds: ["evt-27-melt"],
      dialogues: [
        { ...say("laobai", "结束了。"), ifAlive: [LAOBAI] },
        say("旁白", "移动硬盘插进了服务器。101号营地写的病毒开始扩散，读条一点点往前走。"),
        say("旁白", "频道里传来天人虚弱的声音：“等等……请等一下。我们一直想保护你们……”"),
        say("旁白", "天人急了：“永生！我能赐予你永生！你难道不想永远活着吗？”"),
        { ...say("laobai", "抱歉，我还真没想过。……再见了。"), ifAlive: [LAOBAI] },
        say("旁白", "格式化启动。战争机器一台台停下，重启了被删得千疮百孔的安全协议。"),
        say("小柒", "点防御、舱门、摄像头——搞定！空间站的安保系统，小柒全部接管啦！"),
      ],
      surrenderFactions: ["celestials"], surrenderLog: "{n} 台天人机械停机，重启安全协议",
      endProductionFactions: ["celestials"],
    },
  ],
};

export const STAGE_27_SHENGZI = SHENGZI;
export const STAGE_27_COUNTERS = { west: WEST, east: EAST, rear: REAR };
