import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 314~316 章：212 年四月。熊牙后撤五公里，死亡兵团接防松林峪南坡，燃烧兵团被调回曙光城（314）。
// 金牙决定派坦克，参谋迪隆要先把四挺 12mm 重机枪焊上卡车当防空车；81 号钢铁厂的 H-1“蜻蜓”还飞不了，
// 楚光说“虽然没有运输机，但滑翔机也是可以的”（314）。
// 勇士行动（315）：深夜，二十五架飞机飞到西洲市上空三千米，燃烧兵团的人绑在 W-2 滑翔机的座椅背后，
// 分批跳伞到四新区以北的城区；外骨骼带不了，每人一把 Pu-9 和两个弹夹，装备在先扔下去的空投箱里。
// 墙角老六没开伞，砸在灰狗那支巡逻队面前；迷路萌新一梭子扫过去，绿色信号弹招来了一支坐卡车的百人队。
// 316：戒烟带着迷路萌新逃到西洲市第四医院，隔着后墙看见四新区小学的体育馆里开出一辆四联装防空卡车；
// 老白在半坍塌的公寓楼顶架好电台，信号接入，戒烟报了坐标；蚊子带着二十四枚 100 公斤航弹回来，把改装工厂炸平。
// 这一关没有阵地：人是散着落地的，先回收空投箱、架电台，再把人送到医院看清工厂，然后守到航弹落下。
// 电台和医院都到手后的下一个回合报坐标，再隔一个回合（编队返航装弹）航弹才到：这两个回合要把两处都守住。
// 老玩家档：开局多两队岗哨，卡车多来三队（含一辆卡车），第 5 回合多三队追兵；硬核少带一名将领、敌军更耐打，卡车只多两队。
const MAP = [
  "u..u.R.u.u.R..u.", // 0 废弃小区：夜十落在别墅的车库顶上
  ".uC..R..C..R.u.u", // 1 (2,1) 空投箱；(8,1) 半坍塌的公寓楼
  "u...uRu....R..C.", // 2 (14,2) 空投箱
  "RRRRRRRRRRRRRRRR", // 3 东西向的大街
  ".u.u.R..u.u.Ru.u", // 4
  "u.u..R.u...uR...", // 5
  "..u.uRu.C..uR.u.", // 6 (8,6) 商业广场：C 集合点
  "RRRRRRRRRRRRRRRR", // 7 巡逻队走的那条街；东头通两公里外的营地
  "u.u.C.u..u.C..u.", // 8 (4,8) 西洲市第四医院；(11,8) 四新区小学
  ".u..u..u..u.uu..", // 9
  "WWWWWWuWWWWWWWWW", // 10 四新区：湖水倒灌的街道
];
const TERRAIN: Record<string, TerrainType> = { ".": "plains", u: "ruins", C: "city", R: "road", W: "river" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const CRATE_A = ax(2, 1);
const RADIO = ax(8, 1);
const CRATE_B = ax(14, 2);
const PLAZA = ax(8, 6);
const HOSPITAL = ax(4, 8);
const FACTORY = ax(11, 8);
const CRATES = [CRATE_A, CRATE_B, PLAZA];
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 315：装备装在空投箱里先扔了下去，箱子里放着从 VM 上拆下来的定位器
  { ...site(2, 1, "空投箱 · 三十支LD-47", "raiders"), ...noIncome },
  { ...site(14, 2, "空投箱 · 火箭筒和弹药", "raiders"), ...noIncome },
  { ...site(8, 6, "商业广场 · C集合点的空投箱", "raiders"), ...noIncome },
  // 316：老白把电台藏在天台的废弃水箱和墙壁之间，只留一根近两米长的天线
  { ...site(8, 1, "半坍塌的公寓楼 · 楼顶架电台", "raiders", true), ...noIncome },
  // 316：戒烟趴在医院后院的墙头，看见了斜对面的小学
  { ...site(4, 8, "西洲市第四医院", "raiders", true), ...noIncome },
  // 316：墙头一圈铁丝网，门卫室、墙角和教学楼顶都修着土炮楼，体育馆里是改装防空卡车的生产线
  { ...site(11, 8, "四新区小学 · 体育馆里的改装工厂", "raiders"), ...noIncome,
    structure: { kind: "bunker", faction: "raiders" } },
];
// 深入嚼骨部落的腹地：整片城区都是他们的
const startOwner = () => "raiders" as const;

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const march = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });
const mob = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, vet);
// 刚落地的人：只有一把 Pu-9 冲锋枪和两个弹夹（315）
const jumper = (uid: string, col: number, row: number, hp: number, generalId?: string) =>
  u(uid, "glider_airborne", "alliance", col, row, generalId, hp);

const LAOBAI = "wo-laobai";
const YESHI = "wo-yeshi";
const FANGCHANG = "wo-fangchang";
const KUANGFENG = "wo-kuangfeng";
const JIEYAN = "wo-jieyan";
// 第一批跳伞的 22 人，落地还在线上的只剩 14 个（315）
const firstWave = [
  // 夜十落在一栋三层别墅旁的车库顶上，老白在地上等了他半天（315）
  jumper(YESHI, 3, 0, 0.7, "yeshi"),
  jumper(LAOBAI, 4, 2, 0.8, "laobai"),
  // “再去和方长他们汇合”（315）
  jumper(FANGCHANG, 12, 1, 0.8, "fangchang"),
  jumper(KUANGFENG, 13, 0, 0.7, "kuangfeng"),
  // 戒烟刚和迷路萌新碰头，就撞上了巡逻队；两个人加起来四个弹夹（315）
  jumper(JIEYAN, 10, 5, 0.5),
  jumper("wo-squad-1", 7, 4, 0.6),
  // 两个倒霉蛋偏了航向，落在城南一座岗哨旁边（315）
  jumper("wo-squad-2", 14, 5, 0.5),
];
// 316：第二轮空投，“很快又会有二十多个好兄弟加入他们。如果平安落地的话。”
const SECOND_WAVE = ["wo-w2-1", "wo-w2-2", "wo-w2-3"];
const secondWave = [jumper(SECOND_WAVE[0], 6, 1, 0.8), jumper(SECOND_WAVE[1], 10, 2, 0.8), jumper(SECOND_WAVE[2], 13, 4, 0.7)];
// 回收空投箱：就近的人换上 LD-47；商业广场那只箱子里是迫击炮（316：一百支步枪、十支火箭筒、三门迫击炮）
const ARMED = ["wo-armed-a", "wo-armed-b", "wo-mortar"];
const armedA = u(ARMED[0], "graycoat_infantry", "alliance", 1, 1, undefined, 1, 2);
const armedB = u(ARMED[1], "graycoat_infantry", "alliance", 15, 2, undefined, 1, 2);
const mortar = u(ARMED[2], "mortar_squad", "alliance", 8, 5);

// 315：灰狗坐木筏出来换岗的那支十人巡逻队；从今晚起夜间巡逻扩大到整个市区
const PATROL = "wo-patrol-1";
const patrols = [
  mob(PATROL, 9, 7),
  mob("wo-patrol-2", 12, 7),
  mob("wo-patrol-3", 2, 7),
];
// 各条公路口的岗哨
const posts = [
  hold(mob("wo-post-1", 5, 3), 1),
  hold(mob("wo-post-2", 10, 4), 1),
  hold(mob("wo-post-3", 14, 6), 1),
];
// 316：小学里“八成住着一个百人队”
const FACTORY_UNITS = ["wo-fac-1", "wo-fac-2", "wo-fac-3"];
const factoryGuards = [
  hold(mob(FACTORY_UNITS[0], 11, 8, 2), 0),
  hold(mob(FACTORY_UNITS[1], 10, 9), 0),
  hold(mob(FACTORY_UNITS[2], 12, 9), 0),
];
const extraPatrols = {
  veteranOnly: [hold(mob("wo-vo-1", 2, 5, 1), 2), hold(mob("wo-vo-2", 9, 2, 1), 1)],
  hardcore: [hold(mob("wo-h-1", 2, 5, 1), 2), hold(mob("wo-h-2", 9, 2, 1), 1)],
};

// 315：两公里外的营地看见信号弹，派卡车送来一支扛着长枪短炮的百人队
const trucks = [
  march(u("wo-truck-1", "armed_pickup", "raiders", 15, 7), HOSPITAL),
  march(mob("wo-cent-1", 15, 6), PLAZA),
  march(mob("wo-cent-2", 15, 8), HOSPITAL),
];
const trucksVeteran = [march(mob("wo-cent-v1", 15, 5, 2), RADIO), march(mob("wo-cent-v2", 0, 7, 2), HOSPITAL), march(u("wo-truck-v3", "armed_pickup", "raiders", 15, 4), RADIO)];
const trucksHardcore = [march(mob("wo-cent-h1", 15, 5, 2), RADIO), march(mob("wo-cent-h2", 0, 7, 2), HOSPITAL)];
// 316：整个西洲市都没安静过，四五支百人队在城里到处追；有人从四新区坐木筏出来，有人沿大街摸向公寓楼
const hunters = [
  march(mob("wo-hunt-1", 6, 9), HOSPITAL),
  march(mob("wo-hunt-2", 15, 3), RADIO),
];
const huntersVeteran = [march(mob("wo-hunt-v1", 8, 9, 2), HOSPITAL), march(mob("wo-hunt-v2", 0, 3, 2), RADIO), march(mob("wo-hunt-v3", 3, 9, 2), HOSPITAL)];
const huntersHardcore = [march(mob("wo-hunt-h1", 8, 9, 2), HOSPITAL), march(mob("wo-hunt-h2", 0, 3, 2), RADIO), march(mob("wo-hunt-h3", 3, 9, 2), HOSPITAL)];

// 316：二十四枚 100 公斤航弹落下的范围：体育馆、炮楼、路障、哨卡、停在墙边的卡车，连围墙一起
const AIRSTRIKE = [ax(11, 8), ax(10, 8), ax(12, 8), ax(10, 9), ax(11, 9), ax(12, 9), ax(10, 7), ax(11, 7), ax(12, 7)];

export const STAGE_WARRIOR_212: ScenarioDef = {
  ...blueprint212("all-212-warrior"), width: 16, height: 11,
  // 西洲市城区：和「西洲曙光」同一座城，用同一套画面
  mapArtOrder: 7,
  mapLight: "night",
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "嚼骨部落牙氏族 · 西洲市的巡逻队与百人队" },
  // 敌后空降：不能征兵。摔死和战死的玩家三天后才复活，这一夜回不来
  unlockedUnitIds: [], unlockedEliteIds: [],
  // 垃圾君没来：“你太胖了，爷的飞机坐不下！”（316）
  allowedGeneralIds: ["laobai", "yeshi", "fangchang", "kuangfeng"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "alliance", "raiders", brushes, startOwner),
  units: [...firstWave, ...patrols, ...posts, ...factoryGuards],
  difficultyUnits: extraPatrols,
  objectives: [
    { id: "obj-wo-radio", type: "capture", text: "在半坍塌的公寓楼顶架起电台，并守住它", targetCoords: [RADIO] },
    { id: "obj-wo-hospital", type: "capture", text: "把人带到西洲市第四医院，看清隔壁小学里藏着什么", targetCoords: [HOSPITAL] },
    { id: "obj-wo-factory", type: "eliminate", text: "电台和医院都在手里时报出坐标，守到航弹把改装工厂炸平", targetUnitUids: FACTORY_UNITS,
      afterEventIds: ["evt-wo-airstrike"] },
    { id: "obj-wo-crates", type: "capture", text: "天亮前把三只空投箱都回收了", targetCoords: CRATES, optional: true },
  ],
  introDialogues: [
    say("旁白", "212年四月。熊牙后撤五公里，又派人回北坡挖战壕。老白用刚送到的迫击炮，隔几十分钟轰他们一轮。"),
    say("旁白", "上午还没过完，调令到了：两小时后死亡兵团来换防，燃烧兵团撤回曙光城。"),
    say("laobai", "指挥部让我们先返回曙光城休整……说是等天黑了有难度更高、更刺激的任务等着我们。"),
    say("旁白", "西洲，金牙要派坦克上前线。可没有防空，坦克在飞机底下就是活靶子。"),
    say("迪隆", "新联盟有飞机，这么急着把坦克开上去不是个好主意。"),
    say("迪隆", "咱先弄几辆卡车，把四挺12mm重机枪串成一组焊上去，将就着用下应该没问题。"),
    say("旁白", "曙光城，81号钢铁厂造的运输机H-1“蜻蜓”还在试验阶段，最快也得半个月才能用。"),
    say("瓦努斯", "怎么样？那个运输机能用吗？"),
    say("chuguang", "虽然没有运输机，但滑翔机也是可以的。"),
    say("旁白", "行动代号“勇士”。燃烧兵团绑在地精兵团单座滑翔机的座椅背后，分批空降二十公里外的西洲市城区。"),
    say("旁白", "外骨骼带不了。每人一把Pu-9冲锋枪、两个弹夹，其余装备在空投箱里先扔下去。跳伞只培训了两小时。"),
    say("旁白", "任务：破坏敌方战略设施，为前线部队争取时间。落地后先找空投箱架电台，否则VM离线发不出情报。"),
    say("旁白", "深夜，三千米高空。二十五架飞机飞到了西洲市的正上方，地上没有一个人抬头。"),
    say("yeshi", "我就最后再问一个问题……这降落伞要是打不开咋整？"),
    say("wenzi", "没事儿，三天之后又是一条好汉！"),
    say("wenzi", "小鱼会为你们的平安祈祷，管理者大人会记住你们的忠诚，祝你们好运！"),
    say("wenzi", "现在，跳——！"),
  ],
  victoryDialogues: [
    { ...say("旁白", "四五百米外的居民楼里，戒烟举着望远镜，远远望着那一片狼藉的厂房。"), ifAlive: [JIEYAN] },
    { ...say("戒烟", "牛逼！"), ifAlive: [JIEYAN] },
    { ...say("旁白", "四五百米外的居民楼里，有人举着望远镜，压低嗓门喝了声彩：“牛逼！”"), ifDead: [JIEYAN] },
    say("旁白", "牙氏族本帐。金牙一拳捶在椅子扶手上，把那颅骨捶得粉碎。"),
    say("jinya", "这群卑鄙无耻的地鼠！"),
    say("旁白", "岗哨和巡逻队报上来的袭击者，前前后后加起来有一千人。信号弹满天乱飞，两支增援差点自己打起来。"),
    say("迪隆", "八成是天上。"),
    say("迪隆", "伞兵……没想到他们连空降部队都准备了！"),
    say("旁白", "火炬教会的使徒乌伦放下抱在胸前的手臂，朝门外走去。"),
    say("jinya", "你去干什么？"),
    say("乌伦", "帮你们把那群蓝地鼠从老鼠洞里揪出来。"),
    say("旁白", "天亮前，跳伞的82名玩家赶到集合点的不到五十人；十六只空投箱全部回收。"),
    say("旁白", "工厂一炸，没了防空卡车，坦克上前线只能当活靶子：进攻至少推迟两周，甚至一个月。论坛里一片热闹。"),
    say("lajijun", "我也是燃烧兵团的！为什么不带我！气！"),
    say("wenzi", "你太胖了，爷的飞机坐不下！"),
    say("墙角老六", "妈的！老子的降落伞是谁叠的！我特么绳子都快拉断了也没开伞！直接脑袋着地了！"),
    say("wenzi", "少吹牛！每一个伞包老子都检查过……你要信不过，下次自己叠！"),
    say("旁白", "城里，余下的三十多人分成两队，把补给藏进商业广场地下室和架电台的公寓楼。等天黑了，再干一票大的。"),
  ],
  events: [
    // 315：落地；墙角老六砸在巡逻队面前，迷路萌新一梭子扫了过去
    {
      id: "evt-wo-landing", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "人落得七零八落。夜十落在一栋三层别墅旁的车库顶上，再偏一点就挂墙上了。"),
        { ...say("yeshi", "安全着陆……妈的，吓死老子了。"), ifAlive: [YESHI] },
        { ...say("laobai", "走吧，空投箱就在附近，我们先去把装备和电台回收了，再去和方长他们汇合。"), ifAlive: [LAOBAI] },
        say("旁白", "几条街外，墙角老六的伞没有打开，砸在了一支巡逻队面前的路上。对面的电筒照了过来。"),
        say("旁白", "迷路萌新以为暴露了，一梭子扫了过去。戒烟一把将他拉了回来。"),
        say("戒烟", "你特么疯了！咱们加起来就四个弹夹！"),
        say("旁白", "“是Pu-9的声音！那些人不是游击队！”巡逻队里有人捡起信号枪，一发绿色信号弹窜上了夜空。"),
      ],
      bombard: { coords: [], damage: 30, targetUnitUids: [PATROL] },
    },
    // 315：信号弹招来了坐卡车的百人队
    {
      id: "evt-wo-trucks", trigger: "turn", turn: 2,
      dialogues: [
        { ...say("yeshi", "大概有二十个人左右……距离我们大约四百到五百米！"), ifAlive: [YESHI, LAOBAI] },
        { ...say("laobai", "是戒烟他们！八成是撞上巡逻队了！"), ifAlive: [LAOBAI] },
        { ...say("laobai", "先去空投箱，我们得在掠夺者的增援赶到之前将装备和电台回收！"), ifAlive: [LAOBAI] },
        say("旁白", "两公里外的营地看见了信号弹。卡车拉着一支扛着长枪短炮的百人队，赶往交火的街区。"),
      ],
      spawnUnits: trucks,
      difficultySpawns: { veteranOnly: trucksVeteran, hardcore: trucksHardcore },
    },
    // 315：曙光城北的机场
    {
      id: "evt-wo-airfield", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "曙光城北机场，楚光翻看玩家列表：第一批跳伞的22人，还在线上的只剩14个。"),
        say("chuguang", "八成是打起来了。"),
        say("chuguang", "让地勤人员和第二梯队的空降兵准备一下，半小时后开始第二轮空投！"),
        say("banshou", "是！"),
      ],
    },
    // 316：第二轮空投
    {
      id: "evt-wo-second", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "第二轮空投开始了。又有二十多个好兄弟从夜空里落下来——如果平安落地的话。"),
      ],
      spawnUnits: secondWave,
    },
    // 316：四五支百人队在城里乱成一团
    {
      id: "evt-wo-hunters", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "整个西洲市都醒了。掠夺者从泡在水里的四新区撑木筏出来，沿着大街一栋楼一栋楼地搜。"),
      ],
      spawnUnits: hunters,
      difficultySpawns: { veteranOnly: huntersVeteran, hardcore: huntersHardcore },
    },
    // 回收空投箱
    {
      id: "evt-wo-crate-a", trigger: "capture", coord: CRATE_A,
      dialogues: [
        say("旁白", "顺着定位器找到空投箱：三十支LD-47、八千发弹药和若干支援武器。落单的人换上装备，凑成一队。"),
        { ...say("laobai", "距离我五百米之内的队员立刻向我靠拢！"), ifAlive: [LAOBAI] },
      ],
      spawnUnits: [armedA],
    },
    {
      id: "evt-wo-crate-b", trigger: "capture", coord: CRATE_B,
      dialogues: [
        say("旁白", "这只空投箱里是步枪和火箭筒。附近的玩家扔下Pu-9，换好装备，又凑起一队人。"),
      ],
      spawnUnits: [armedB],
    },
    {
      id: "evt-wo-crate-c", trigger: "capture", coord: PLAZA,
      dialogues: [
        say("旁白", "商业广场，C集合点。箱子里是迫击炮和炮弹，赶到的玩家扛起家伙，凑成一队。"),
      ],
      spawnUnits: [mortar],
    },
    // 316：电台架设完毕
    {
      id: "evt-wo-radio", trigger: "capture", coord: RADIO,
      dialogues: [
        say("旁白", "公寓楼顶。磕松的电池接口修好了，电台启动，被藏进废弃水箱和墙壁之间，只露一根天线。"),
        { ...say("laobai", "所有队员注意，电台已经架设完毕，各单位确认安全之后，请立刻前往C集合点！"), ifAlive: [LAOBAI] },
        { ...say("laobai", "等换了装备，咱干他丫的！"), ifAlive: [LAOBAI] },
      ],
    },
    // 316：医院后墙外的小学
    {
      id: "evt-wo-spotted", trigger: "capture", coord: HOSPITAL,
      dialogues: [
        say("旁白", "第四医院后院的墙外就是四新区小学。墙头一圈铁丝网，楼顶修着土炮楼，架着焊了钢板的重机枪。"),
        say("旁白", "小学体育馆的门拉开，一辆卡车开了出来，车厢上赫然扛着一挺四联装的防空机枪。"),
        say("旁白", "趴在墙头的人对着它拍了几张照片。VM是离线的时候，照片只有自己看得见——得靠电台发出去。"),
      ],
    },
    // 316：二十四枚航弹。排在“报坐标”前面，保证报完坐标的下一个回合才落弹
    {
      id: "evt-wo-airstrike", trigger: "turn", afterEventIds: ["evt-wo-inbound"],
      dialogues: [
        say("旁白", "不到一小时，地精兵团的编队飞了回来。这次带的不是空降兵，是二十四枚100公斤航弹。"),
        say("落羽", "教练！下面太黑了我啥都看不见啊！"),
        say("wenzi", "不碍事儿！一会儿咱们排着队减速飞过去，听我枪声的命令，看到我开火就给我扔！"),
        say("wenzi", "三、二、一——给老子砸！"),
        say("旁白", "航弹下饺子似的砸向工厂。体育馆、炮楼、哨卡、停在墙边的卡车，连围墙一起被火光吞没。"),
      ],
      bombard: { coords: AIRSTRIKE, damage: 400, targetFactions: ["raiders"] },
    },
    // 316：第二轮空投结束之后，编队返航装弹
    {
      id: "evt-wo-inbound", trigger: "turn", afterEventIds: ["evt-wo-report"],
      dialogues: [
        say("旁白", "指挥部收到了坐标。地精兵团的编队扔完第二轮空降兵，掉头返航，回机场挂航弹。"),
      ],
    },
    // 316：信号接入，戒烟报坐标
    {
      id: "evt-wo-report", trigger: "turn", afterEventIds: ["evt-wo-radio", "evt-wo-spotted"],
      // 报坐标要电台和医院都还在手里；丢了就等夺回来
      whileHeld: [RADIO, HOSPITAL],
      dialogues: [
        { ...say("旁白", "VM的右上角跳出了【信号接入】。是戒烟的声音。"), ifAlive: [JIEYAN] },
        { ...say("戒烟", "我们这儿发现了一座掠夺者的工厂！"), ifAlive: [JIEYAN] },
        { ...say("旁白", "VM的右上角跳出了【信号接入】。医院里的人压低声音：“我们这儿发现了一座掠夺者的工厂！”"), ifDead: [JIEYAN] },
        { ...say("戒烟", "车厢后面扛着一挺四联装防空机枪，像是用12mm重机枪改的！这不炸他们一波？"), ifAlive: [JIEYAN] },
        { ...say("旁白", "“车厢后面扛着一挺四联装防空机枪，像是用12mm重机枪改的！这不炸他们一波？”"), ifDead: [JIEYAN] },
        { ...say("laobai", "坐标给我！"), ifAlive: [LAOBAI] },
        { ...say("laobai", "坐标已确认……你尽快赶往最近的集合点，我这边立刻呼叫空袭！"), ifAlive: [LAOBAI] },
        { ...say("旁白", "守电台的人把坐标报给了后方指挥部，在地图上打了个火力支援的记号。"), ifDead: [LAOBAI] },
        say("旁白", "夜间投弹的准头相当感人。剩下的，就是守住电台和医院，等飞机回来。"),
      ],
    },
  ],
};

export const WARRIOR_UIDS = { LAOBAI, YESHI, FANGCHANG, KUANGFENG, JIEYAN, SECOND_WAVE, ARMED, PATROL, FACTORY_UNITS };
export const WARRIOR_COORDS = { CRATE_A, CRATE_B, PLAZA, RADIO, HOSPITAL, FACTORY, AIRSTRIKE };
