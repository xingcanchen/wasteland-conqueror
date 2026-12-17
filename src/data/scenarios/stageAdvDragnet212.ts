import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 狂潮线，嚼骨部落牙氏族视角的逆转推演（第 314~318 章）：212 年 4 月，熊牙在松林峪南坡碰了钉子、后撤五公里。
// 金牙说“派坦克上吧”，参谋迪隆（前军团第 21 万人队的万夫长）劝他先解决防空：把四挺 12mm 重机枪串成一组焊上卡车；
// 夜间巡逻的范围也照他的意思，从四新区周边扩大到了整个市区（314~315）。
// 当天深夜，二十五架飞机飞到西洲市上空，燃烧兵团分批跳伞到四新区以北的城区；墙角老六没开伞，砸在灰狗那支巡逻队面前，
// 迷路萌新一梭子扫过去，绿色信号弹招来了两公里外营地坐卡车的百人队；楚光下令半小时后第二轮空投（315）。
// 316：老白在半坍塌的公寓楼顶架好电台，戒烟在第四医院的后墙看见四新区小学体育馆里开出一辆四联装防空卡车，报了坐标；
// 地精兵团的飞机不到一小时带着二十四枚 100 公斤航弹回来，把改装工厂炸平。本帐里金牙骂“这群卑鄙无耻的地鼠”，
// 迪隆看出是伞兵，火炬教会的使徒乌伦出门：“帮你们把那群蓝地鼠从老鼠洞里揪出来。”
// 318：一个星期里乌伦击毙了至少十一个伞兵，可三天前杀掉的人今天又见着了。某天深夜，白给带狙三人在城北拿 RPG 轰哨所，
// 老白、方长、夜十摸进电视台旧址（风吼百夫长的营地）炸了西侧楼地下的弹药库；狂风在小巷里遥控蚊子扔下的“弹簧刀”，
// 钻进地下车库炸掉检修中的征服者十号和旁边两辆防空卡车。金牙派出五支千人队搜城，伞兵大半脱身。
// 逆转推演：假如迪隆和乌伦抢在前头——赶在坐标报出去之前端掉楼顶的电台、或者搜出医院里盯着工厂的人，
// 赶在无人机起飞之前冲进操控它的那条小巷呢？
// 只打仗：撑到第 12 回合结束，防空车工厂、电视台弹药库、地下车库三处至少保住两处，并消灭至少八支伞兵小组。
// 地图沿用主线“勇士行动”：地形、地名和坐标照搬，只多画了电视台的三处和一条小巷。原著里电视台在城南，
// 地图压缩，放在巡逻队那条街的东头（主线里这条街东头通“两公里外的营地”，原著里那座营地就是电视台旧址）。
// 一个星期压成十二个回合：第 1~4 回合是伞兵落地的那一夜，第 5 回合天亮，第 6~8 回合是之后几天，第 9~12 回合是炸电视台那一夜。
// 迪隆、乌伦、戒烟、强人所难、白给带狙用自己的立绘说原话；迷路萌新、灰狗没有立绘，道具带师这一关没有原话，由旁白转述；乌伦是火炬的将领，这一关他的外骨骼小队记在牙氏族名下，不由他带兵；迪隆是将领，玩家可以委派。
// 乌伦和他的外骨骼小队用火炬外骨骼渗透兵兵牌（同狂潮线死守西洲的写法，阵营记在牙氏族名下）。
// 牙氏族焊了四挺 12mm 重机枪的防空卡车沿用“撕裂者”四联装防空卡车的数值、第二夜换上 LD-47 的伞兵沿用灰外套
// 步兵的数值，都换了自己的兵牌和名字。
const MAP = [
  "u..u.R.u.u.R..u.", // 0 废弃小区
  ".uC..R..C..R.u.u", // 1 (2,1) 空投箱；(8,1) 半坍塌的公寓楼，伞兵的电台
  "u...uRu....R..C.", // 2 (14,2) 空投箱
  "RRRRRRRRRRRRRRRR", // 3 东西向的大街
  ".u.u.R..u.u.RCCu", // 4 (13,4) 电视台西侧楼 · 地下弹药库；(14,4) 主楼 · 营房
  "u.u..R.u...uR..C", // 5 (15,5) 最东侧的地下车库
  "..u.uRu.C..uR.u.", // 6 (8,6) 商业广场：C 集合点
  "RRRRRRRRRRRRRRRR", // 7 巡逻队走的那条街；东头就是电视台旧址
  "u.u.C.u..u.C..C.", // 8 (4,8) 西洲市第四医院；(11,8) 四新区小学；(14,8) 电视台南边的小巷
  ".u..u..u..u.uu..", // 9
  "WWWWWWuWWWWWWWWW", // 10 四新区：湖水倒灌的街道，牙氏族的本帐在水那边
];
const TERRAIN: Record<string, TerrainType> = { ".": "plains", u: "ruins", C: "city", R: "road", W: "river" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const CRATE_A = ax(2, 1);
const RADIO = ax(8, 1);
const CRATE_B = ax(14, 2);
const PLAZA = ax(8, 6);
const HOSPITAL = ax(4, 8);
const FACTORY = ax(11, 8);
const DEPOT = ax(13, 4);
const BARRACKS = ax(14, 4);
const GARAGE = ax(15, 5);
const ALLEY = ax(14, 8);
const CRATES = [CRATE_A, CRATE_B, PLAZA];
const TARGETS = [FACTORY, DEPOT, GARAGE];
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const bunker = { structure: { kind: "bunker" as const, faction: "raiders" as const } };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 315：伞兵的装备装在空投箱里先扔了下去，箱子里放着定位器
  { ...site(2, 1, "空投箱 · 三十支LD-47", "alliance"), ...noIncome },
  { ...site(14, 2, "空投箱 · 火箭筒和弹药", "alliance"), ...noIncome },
  { ...site(8, 6, "商业广场 · C集合点的空投箱", "alliance"), ...noIncome },
  // 316：老白把电台藏在天台的废弃水箱和墙壁之间，只留一根近两米长的天线
  { ...site(8, 1, "半坍塌的公寓楼 · 楼顶架电台", "alliance"), ...noIncome },
  { ...site(4, 8, "西洲市第四医院", "raiders"), ...noIncome },
  // 316：墙头一圈铁丝网，门卫室、墙角和教学楼顶都修着土炮楼，体育馆里是改装防空卡车的生产线
  { ...site(11, 8, "四新区小学 · 体育馆里的改装工厂", "raiders", true), ...noIncome, ...bunker },
  // 318：电视台旧址三栋楼加一座双层地下车库，驻着两三百名掠夺者，归百夫长风吼统领
  { ...site(13, 4, "电视台西侧楼 · 地下弹药库", "raiders", true), ...noIncome },
  { ...site(14, 4, "电视台主楼 · 营房", "raiders"), ...noIncome, ...bunker },
  { ...site(15, 5, "地下车库 · 检修中的征服者十号", "raiders", true), ...noIncome },
  // 318：老白一行从这条小巷出发；狂风戴着耳机坐在小巷里，遥控弹簧刀
  { ...site(14, 8, "电视台南边的小巷", "raiders"), ...noIncome },
];
// 牙氏族的地盘：大街以南都是他们的；大街以北的废弃小区夜里没人守，伞兵就落在那一片，空投箱和电台也在那边
const startOwner = (_col: number, row: number) => (row <= 2 ? "alliance" as const : "raiders" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const tough = <T extends object>(v: T) => ({ ...v, morale: "high" as const });

// ---------- 西洲守军（玩家） ----------
const mob = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, vet);
// 315：夜间巡逻扩大到整个市区。灰狗那支十人巡逻队刚坐木筏出了四新区
const PATROLS = ["dn-patrol-1", "dn-patrol-2", "dn-patrol-3"];
// 各条公路口的检查站和岗哨（318）；(14,6) 是电视台门口的岗哨
const POSTS = ["dn-post-1", "dn-post-2", "dn-post-3"];
// 316：小学里“八成住着一个百人队”，空地上停着刚改装好的防空卡车
const FACTORY_UNITS = ["dn-fac-1", "dn-fac-2", "dn-fac-3", "dn-fac-aa"];
// 318：电视台旧址驻着两三百名掠夺者
const STATION_UNITS = ["dn-tv-depot", "dn-tv-barracks", "dn-tv-garage"];
const garrison = [
  mob(PATROLS[0], 9, 7), mob(PATROLS[1], 12, 7), mob(PATROLS[2], 2, 7),
  mob(POSTS[0], 5, 3), mob(POSTS[1], 10, 4), mob(POSTS[2], 14, 6),
  tough(mob(FACTORY_UNITS[0], 11, 8, 2)), mob(FACTORY_UNITS[1], 10, 9), mob(FACTORY_UNITS[2], 12, 9),
  u(FACTORY_UNITS[3], "aa_quad_truck", "raiders", 12, 8),
  tough(mob(STATION_UNITS[0], 13, 4, 2)), mob(STATION_UNITS[1], 14, 4), mob(STATION_UNITS[2], 15, 5),
];
// 315：两公里外的营地看见信号弹，派卡车送来一支扛着长枪短炮的百人队
const TRUCKS = ["dn-truck", "dn-cent-1", "dn-cent-2"];
const trucks = [
  u(TRUCKS[0], "armed_pickup", "raiders", 15, 6), mob(TRUCKS[1], 15, 7), mob(TRUCKS[2], 14, 7),
];
// 316：乌伦和他的外骨骼小队从本帐出门
const UREN = "dn-uren";
const EXO = "dn-exo";
const uren = [
  tough(u(UREN, "torch_exo_raider", "raiders", 6, 10, undefined, 1, 3)),
  tough(u(EXO, "torch_exo_raider", "raiders", 6, 9, undefined, 1, 2)),
];
// 318：两辆改装过的防空卡车，白天刚开进地下车库
const AA = ["dn-aa-1", "dn-aa-2"];
const aaTrucks = [u(AA[0], "aa_quad_truck", "raiders", 15, 4), u(AA[1], "aa_quad_truck", "raiders", 14, 5)];

// ---------- 燃烧兵团的伞兵（敌方） ----------
// 刚落地的人：只有一把 Pu-9 冲锋枪和两个弹夹（315）；落在哪儿就在哪儿附近打，不去抢据点
const jumper = (uid: string, col: number, row: number, hp: number, generalId?: string) =>
  hold(u(uid, "glider_airborne", "alliance", col, row, generalId, hp), 2);
// 之后几天专找落单的巡逻队和检查站下手的小组（318）：不拴在原地
const raider = (uid: string, col: number, row: number) => u(uid, "glider_airborne", "alliance", col, row);
const LAOBAI = "dn-laobai";
const YESHI = "dn-yeshi";
const FANGCHANG = "dn-fangchang";
const KUANGFENG = "dn-kuangfeng";
const NIGHT_LEADERS = [LAOBAI, YESHI, FANGCHANG, KUANGFENG];
const JIEYAN = "dn-jieyan";
const SQUADS = ["dn-squad-1", "dn-squad-2"];
// 第一批跳伞的 22 人，落地还在线上的只剩 14 个（315）
const firstWave = [
  jumper(YESHI, 3, 0, 0.7, "yeshi"),
  jumper(LAOBAI, 4, 2, 0.8, "laobai"),
  jumper(FANGCHANG, 12, 1, 0.8, "fangchang"),
  jumper(KUANGFENG, 13, 0, 0.7, "kuangfeng"),
  jumper(SQUADS[0], 7, 4, 0.6),
  // 两个倒霉蛋偏了航向，落在一座岗哨附近（315）
  jumper(SQUADS[1], 1, 5, 0.5),
];
// 316：戒烟和迷路萌新撞上巡逻队，一路往南逃，躲进了第四医院；两个人加起来就剩几颗子弹
const jieyan = hold(u(JIEYAN, "glider_airborne", "alliance", 4, 8, undefined, 0.5), 1);
// 316：第二轮空投，“很快又会有二十多个好兄弟加入他们。如果平安落地的话。”
const SECOND_WAVE = ["dn-w2-1", "dn-w2-2", "dn-w2-3"];
const secondWave = [jumper(SECOND_WAVE[0], 6, 1, 0.8), jumper(SECOND_WAVE[1], 10, 2, 0.8), jumper(SECOND_WAVE[2], 15, 1, 0.7)];
// 老玩家和硬核：落进城里的人多几队
const EXTRA_JUMPERS = ["dn-x-1", "dn-x-2", "dn-x-3"];
const extraJumpers = {
  veteran: [jumper(EXTRA_JUMPERS[0], 7, 0, 0.8)],
  hardcore: [jumper(EXTRA_JUMPERS[1], 0, 2, 0.8), jumper(EXTRA_JUMPERS[2], 9, 0, 0.8)],
};
// 回收了三十支 LD-47 的那只空投箱：就近的人换上装备，凑成一队（316）
const ARMED = "dn-armed";
const armed = hold(u(ARMED, "graycoat_infantry", "alliance", 1, 1, undefined, 1, 2), 2);
// 318：神出鬼没的蓝外套就像杀不完一样
const RAIDS = ["dn-raid-1", "dn-raid-2"];
const raids1 = [raider(RAIDS[0], 0, 0)];
const raids2 = [raider(RAIDS[1], 0, 4)];
const raidsVeteran1 = { veteran: [raider("dn-raid-v1", 0, 1)], hardcore: [raider("dn-raid-h1", 15, 0)] };
const raidsVeteran2 = { veteranOnly: [raider("dn-raid-v2", 8, 0)], hardcore: [raider("dn-raid-h2", 8, 0), raider("dn-raid-h3", 15, 2)] };
// 318：白给带狙、迷路萌新、道具带师三个人去城北搞事情
const NORTH = "dn-north";
const north = raider(NORTH, 4, 0);
// 318：老白、方长、夜十从南边的小巷出发摸向电视台；狂风戴着耳机坐在小巷深处遥控弹簧刀
const S_LAOBAI = "dn-s-laobai";
const S_FANGCHANG = "dn-s-fangchang";
const S_YESHI = "dn-s-yeshi";
const S_KUANGFENG = "dn-s-kuangfeng";
const STRIKE = [S_LAOBAI, S_FANGCHANG, S_YESHI, S_KUANGFENG];
const gray = (uid: string, col: number, row: number, generalId?: string) => u(uid, "graycoat_infantry", "alliance", col, row, generalId, 1, 2);
const strike = [
  gray(S_LAOBAI, 10, 5, "laobai"),
  gray(S_FANGCHANG, 10, 6, "fangchang"),
  // 夜十趴在楼顶，用装着简易消音器的半自动打哨兵：守在原地附近，不往里冲
  hold(gray(S_YESHI, 11, 6, "yeshi"), 1),
  hold(gray(S_KUANGFENG, 14, 9, "kuangfeng"), 0),
];
// 老玩家和硬核：另有人从北边的废弃小区摸过来接应
const strikeExtra = { veteran: [gray("dn-s-v1", 10, 1)], hardcore: [gray("dn-s-h1", 11, 2)] };
// 316：商业广场那只箱子里有迫击炮；伞兵把补给藏进了商场的地下室（316、318）
const MORTAR = "dn-s-mortar";
const mortar = u(MORTAR, "mortar_squad", "alliance", 15, 9);
// 要揪出来的伞兵小组：天亮后还留在城里的、之后几天冒出来的、炸电视台那一夜的（老玩家和硬核多出来的也算）。
// 领头的四个天亮前没了踪影，不算；换了装备的那队和迫击炮可能被空投箱提前搜掉，也不算。
// 原著里一个星期打死了十一个以上，伞兵还是大半脱身，所以不要求全歼：消灭至少八支就算达成
const HUNTED = [
  JIEYAN, ...SQUADS, ...SECOND_WAVE, ...EXTRA_JUMPERS,
  ...RAIDS, "dn-raid-v1", "dn-raid-h1", "dn-raid-v2", "dn-raid-h2", "dn-raid-h3",
  NORTH, ...STRIKE, "dn-s-v1", "dn-s-h1",
];
const HUNT_COUNT = 8;

// 316：二十四枚 100 公斤航弹落下的范围：体育馆、炮楼、路障、哨卡、停在墙边的卡车，连围墙一起
const AIRSTRIKE = [ax(11, 8), ax(10, 8), ax(12, 8), ax(10, 9), ax(11, 9), ax(12, 9), ax(10, 7), ax(11, 7), ax(12, 7)];
// 318：一发 RPG 轰在城北哨所的路障上
const RPG_ZONE = [ax(5, 3), ax(4, 3), ax(6, 3), ax(5, 2), ax(4, 2), ax(5, 4), ax(4, 4)];
// 318：坦克当场报废，旁边的防空卡车和赶来的巡逻队一并轰成碎渣，四分之一的车库塌了下去
const DRONE_ZONE = [GARAGE, ax(15, 4), ax(14, 5), ax(15, 6)];

export const ADV_DN_UIDS = {
  PATROLS, POSTS, FACTORY_UNITS, STATION_UNITS, TRUCKS, UREN, EXO, AA,
  LAOBAI, YESHI, FANGCHANG, KUANGFENG, NIGHT_LEADERS, JIEYAN, SQUADS, SECOND_WAVE, EXTRA_JUMPERS, HUNTED, HUNT_COUNT, ARMED,
  RAIDS, NORTH, STRIKE, S_LAOBAI, S_KUANGFENG, MORTAR,
};
export const ADV_DN_COORDS = {
  CRATE_A, RADIO, CRATE_B, PLAZA, HOSPITAL, FACTORY, DEPOT, BARRACKS, GARAGE, ALLEY, CRATES, TARGETS,
  AIRSTRIKE, RPG_ZONE, DRONE_ZONE, MAP,
};

const STAGE_ADV_DRAGNET_212_BASE: ScenarioDef = {
  ...blueprint212("adv-212-dragnet"), playerFaction: "raiders", width: 16, height: 11,
  // 和主线“勇士行动”是同一片城区
  mapArtOrder: 7,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "新联盟燃烧兵团的伞兵（地精兵团的飞机）" },
  // 城里的守军就这些人：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["dilong"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 12,
  tiles: buildScenarioGrid(16, 11, "raiders", "alliance", brushes, startOwner),
  units: [...garrison, ...firstWave],
  objectives: [
    { id: "obj-dn-targets", type: "survive", text: "撑到第12回合结束：工厂、弹药库、地下车库至少保住两处", targetCoords: TARGETS, minCount: 2 },
    { id: "obj-dn-hunt", type: "eliminate", text: "把城里的伞兵小组揪出来，至少消灭八支", targetUnitUids: HUNTED, minCount: HUNT_COUNT },
    { id: "obj-dn-hospital", type: "capture", text: "搜出躲进第四医院、盯着工厂的伞兵", targetCoords: [HOSPITAL], optional: true,
      afterEventIds: ["evt-dn-hospital"] },
    { id: "obj-dn-alley", type: "capture", text: "抢在无人机起飞之前，冲进伞兵藏身的南边小巷", targetCoords: [ALLEY], optional: true,
      afterEventIds: ["evt-dn-strike"] },
    { id: "obj-dn-crates", type: "capture", text: "抢在伞兵前头，把三只空投箱都搜出来", targetCoords: CRATES, optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从嚼骨部落牙氏族那边打，结局不照原著。"),
    say("旁白", "212年4月，熊牙在松林峪南坡碰了钉子，带着千人队后撤了五公里。西洲，牙氏族本帐。"),
    say("jinya", "派坦克上吧。"),
    say("迪隆", "新联盟有飞机，这么急着把坦克开上去不是个好主意。"),
    say("迪隆", "咱先弄几辆卡车，把四挺12mm重机枪串成一组焊上去，将就着用下应该没问题。"),
    say("jinya", "就按你说的做！"),
    say("旁白", "夜间巡逻的范围也照迪隆的意思，从四新区周边扩大到了整个市区。"),
    say("旁白", "四新区小学的体育馆改成了改装工厂，电视台旧址的地下室是弹药库，车库里停着坦克。"),
    say("旁白", "原著里，新联盟的伞兵从天而降，一个星期里把这三处全炸了，自己大半脱身。"),
    say("旁白", "这一次：抢在伞兵报出工厂的坐标之前，端掉他们的电台，或者搜出盯着工厂的人。"),
    say("旁白", "再把城里的伞兵小组揪出来，至少消灭八支。三处至少保住两处，撑到第12回合结束。"),
  ],
  victoryDialogues: [
    say("旁白", "推演到此为止。原著里，工厂、弹药库和车库里的坦克一处也没保住。"),
    say("旁白", "暴跳如雷的金牙派出了整整五支千人队，巡逻队从十人队变成了百人队，逐楼逐栋地搜。"),
    say("旁白", "牙氏族往松林峪增派了士兵、卡车和防空卡车，在五公里外的山坳里挖起了防炮洞。"),
    say("瓦努斯", "很像是第21万人队的作战风格……指挥官八成是迪隆。"),
    say("chuguang", "我们会在松林峪阻击牙氏族的装甲部队。"),
    say("chuguang", "那里就是他们的坟墓！"),
  ],
  events: [
    // 315：二十五架飞机飞到西洲市上空；墙角老六没开伞，迷路萌新一梭子扫过去，绿色信号弹升了起来
    {
      id: "evt-dn-drop", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "当天深夜，二十五架飞机飞到了西洲市上空三千米。"),
        say("wenzi", "这里是地精兵团航空队，货已送到目标区域上空，随时可以开始行动！"),
        say("旁白", "灰狗那支十人巡逻队刚坐木筏出了四新区。一个人从天上砸在了他们面前的路上。"),
        say("旁白", "对面小巷里的迷路萌新以为暴露了，一梭子扫了过来，整条街的火药桶都被点燃了。"),
        say("旁白", "“是Pu-9的声音！那些人不是游击队！”灰狗朝天上打了一发绿色信号弹。"),
      ],
      difficultySpawns: extraJumpers,
    },
    // 315：两公里外的营地派卡车送来一支百人队
    {
      id: "evt-dn-trucks", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "电视台旧址的营地看见了信号弹，卡车拉着一支扛着长枪短炮的百人队开了出来。"),
      ],
      spawnUnits: trucks,
    },
    // 316：戒烟拉着迷路萌新一路逃，躲进了第四医院
    {
      id: "evt-dn-hospital", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "撞上巡逻队的两个伞兵七拐八拐甩脱了追兵，躲进了四新区边上的西洲市第四医院。"),
      ],
      spawnUnits: [jieyan],
      seizeTiles: { coords: [HOSPITAL], faction: "alliance" },
    },
    // 315：曙光城北的机场
    {
      id: "evt-dn-airfield", trigger: "turn", turn: 2,
      dialogues: [
        say("chuguang", "八成是打起来了。"),
        say("chuguang", "让地勤人员和第二梯队的空降兵准备一下，半小时后开始第二轮空投！"),
        say("banshou", "是！"),
      ],
    },
    // 316：第二轮空投
    {
      id: "evt-dn-second", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "第二轮空投开始了，又有二十多个伞兵从夜空里落进了城里。"),
      ],
      spawnUnits: secondWave,
    },
    // 316：电台架好，戒烟报出工厂的坐标。电台抢先被端掉、或者医院先被搜到，坐标就报不出去
    {
      id: "evt-dn-radio", trigger: "turn", turn: 4,
      unlessEventIds: ["evt-dn-radio-found", "evt-dn-hospital-found"],
      dialogues: [
        say("旁白", "半坍塌的公寓楼顶，伞兵的电台架起来了，方圆十公里恢复了通信。"),
        { ...say("laobai", "……所有队员注意，电台已经架设完毕，各单位确认安全之后，请立刻前往C集合点！"), ifAlive: [LAOBAI] },
        say("旁白", "戒烟趴在第四医院的后墙上，看见小学的体育馆里开出一辆扛着四联装机枪的卡车。"),
        say("戒烟", "我们这儿发现了一座掠夺者的工厂！"),
        { ...say("laobai", "坐标给我！"), ifAlive: [LAOBAI] },
        say("旁白", "工厂的坐标报了出去。下一个回合，飞机就会带着航弹回来。"),
      ],
    },
    // 回收了三十支 LD-47 的空投箱：落单的人换上装备，凑成一队。箱子先被搜走就没有这一队
    {
      id: "evt-dn-armed", trigger: "turn", turn: 3,
      unlessEventIds: ["evt-dn-crate-a"],
      dialogues: [
        say("旁白", "城北的空投箱被伞兵找到了。落单的人扔下Pu-9，换上LD-47，又凑成了一队。"),
      ],
      spawnUnits: [armed],
    },
    // 316：二十四枚 100 公斤航弹炸平了改装工厂
    {
      id: "evt-dn-bombs", trigger: "turn", turn: 5,
      afterEventIds: ["evt-dn-radio"],
      dialogues: [
        say("luoyu", "教练！下面太黑了我啥都看不见啊！"),
        say("wenzi", "不碍事儿！一会儿咱们排着队减速飞过去，听我枪声的命令，看到我开火就给我扔！"),
        say("旁白", "城里的掠夺者朝天上胡乱开火，枪口的火光反倒把工厂的方向暴露给了飞机。"),
        say("wenzi", "三、二、一——"),
        say("wenzi", "给老子砸！"),
        say("旁白", "二十四枚航弹砸进了四新区小学，体育馆里的生产线化作了一片废墟。"),
      ],
      bombard: { coords: AIRSTRIKE, damage: 90, targetFactions: ["raiders"] },
      seizeTiles: { coords: [FACTORY], faction: "alliance", raze: true },
    },
    // 逆转推演：电台先被端掉、或者医院先被搜到，坐标没报出去
    {
      id: "evt-dn-quiet", trigger: "turn", turn: 5,
      unlessEventIds: ["evt-dn-radio"],
      dialogues: [
        say("旁白", "这一次，工厂的坐标没能报出去。夜空里的螺旋桨声转了一圈，又远去了。"),
        say("旁白", "原著里，二十四枚航弹就是这时候砸在工厂上的。"),
      ],
    },
    // 316：天亮前伞兵回收了空投箱，大半的人没了踪影；本帐里迪隆看出了伞兵，乌伦出门
    {
      id: "evt-dn-dawn", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "天亮之前，领头的几个伞兵没了踪影，只留下几个小组还在城里转悠。"),
      ],
      withdrawUnitUids: NIGHT_LEADERS,
      withdrawLog: "{n} 支伞兵趁天亮前散进了废墟",
    },
    {
      id: "evt-dn-hall", trigger: "turn", turn: 5,
      dialogues: [
        say("jinya", "这群卑鄙无耻的地鼠！"),
        say("旁白", "从凌晨开始，各处岗哨和巡逻队接连报告遇袭，信号弹在天上乱飞。"),
        say("迪隆", "遭遇袭击的地点分散在城区内各处，而且几乎是同一时间……这些人绝对不是游击队。"),
        say("jinya", "这帮臭虫们是从哪儿冒出来的？"),
        say("迪隆", "八成是天上。"),
        say("迪隆", "伞兵……没想到他们连空降部队都准备了！"),
        say("旁白", "火炬教会的使徒乌伦放下抱在胸前的双臂，朝大厅的门走去。"),
        say("jinya", "你去干什么？"),
        say("乌伦", "帮你们把那群蓝地鼠从老鼠洞里揪出来。"),
      ],
      spawnUnits: uren,
    },
    // 318：伞兵专找落单的巡逻队和检查站下手，就像杀不完一样
    {
      id: "evt-dn-raids", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "接下来的几天，伞兵像幽灵一样在废墟里穿梭，专找落单的巡逻队和检查站下手。"),
        say("旁白", "偶尔也能打死一两个，可那些蓝外套就像杀不完一样。"),
      ],
      spawnUnits: raids1,
      difficultySpawns: raidsVeteran1,
    },
    // 318：三天前被乌伦杀掉的人，今天他又见着了
    {
      id: "evt-dn-twins", trigger: "turn", turn: 7,
      dialogues: [
        { ...say("旁白", "三天前被乌伦杀掉的人，今天他又见着了。"), ifAlive: [UREN] },
        { ...say("乌伦", "……是双胞胎吗？"), ifAlive: [UREN] },
        { ...say("旁白", "他让头盔里的作战AI黑进那人的腕载电脑，屏幕上弹出两行字："), ifAlive: [UREN] },
        { ...say("旁白", "【检测到非法接入，DNA信息验证失败。】【系统已删除。】"), ifAlive: [UREN] },
        { ...say("乌伦", "……这写的啥？"), ifAlive: [UREN] },
        say("旁白", "城里的伞兵还在冒出来。"),
      ],
      spawnUnits: raids2,
      difficultySpawns: raidsVeteran2,
    },
    // 318：两辆改装好的防空卡车白天开进了地下车库
    {
      id: "evt-dn-aa", trigger: "turn", turn: 8,
      dialogues: [
        say("旁白", "白天，两辆改装好的防空卡车开进了电视台的地下车库，停在检修中的坦克旁边。"),
      ],
      spawnUnits: aaTrucks,
    },
    // 318：白给带狙三个人去城北搞事情，牵制增援
    {
      id: "evt-dn-north", trigger: "turn", turn: 9,
      dialogues: [
        say("旁白", "深夜，白给带狙、迷路萌新和道具带师摸到了城北的一座哨所，要把北边搅乱。"),
      ],
      spawnUnits: [north],
    },
    {
      id: "evt-dn-rpg", trigger: "turn", turn: 9,
      unlessEventIds: ["evt-dn-crate-b"],
      dialogues: [
        say("旁白", "白给带狙取下背上的RPG火箭筒，一发轰在了路障上。"),
        say("白给带狙", "任务完成！"),
      ],
      bombard: { coords: RPG_ZONE, damage: 45, targetFactions: ["raiders"] },
    },
    // 318：老白一行摸到电视台旧址附近；强人所难钻进车库探过路
    {
      id: "evt-dn-strike", trigger: "turn", turn: 9,
      dialogues: [
        say("旁白", "同一个晚上，老白一行摸到了电视台旧址南边的一条小巷。"),
        say("旁白", "一只身长一米的肥老鼠从车库里钻出来，直起身子。那是玩家强人所难。"),
        say("强人所难", "我去确认过了！坦克还停在地下车库的东北角，位置没有变！"),
        say("旁白", "这一次，得赶在无人机起飞之前冲进那条小巷，别让里面的人连上无人机。"),
      ],
      spawnUnits: strike,
      difficultySpawns: strikeExtra,
      seizeTiles: { coords: [ALLEY], faction: "alliance" },
    },
    {
      id: "evt-dn-mortar", trigger: "turn", turn: 9,
      unlessEventIds: ["evt-dn-crate-c"],
      dialogues: [
        say("旁白", "伞兵从商业广场的地下室里，搬出了空投下来的一门迫击炮。"),
      ],
      spawnUnits: [mortar],
    },
    // 318：蚊子扔下弹簧刀，狂风接手
    {
      id: "evt-dn-handoff", trigger: "turn", turn: 10,
      unlessEventIds: ["evt-dn-alley"],
      dialogues: [
        { ...say("laobai", "准备行动！"), ifAlive: [S_LAOBAI] },
        say("wenzi", "喂喂喂，这里是蚊子，收到请回答！"),
        say("wenzi", "……无人机正在上线，控制权移交完毕，祝你们玩的开心！"),
        { ...say("kuangfeng", "……连上了。"), ifAlive: [S_KUANGFENG] },
        say("旁白", "一架旋翼折叠的无人机脱离了飞机，朝着电视台无声地滑翔过来。"),
      ],
    },
    // 318：弹簧刀钻进地下车库，炸掉检修中的征服者十号
    {
      id: "evt-dn-drone", trigger: "turn", turn: 11,
      afterEventIds: ["evt-dn-handoff"], unlessEventIds: ["evt-dn-alley"],
      dialogues: [
        say("旁白", "六旋翼的嗡鸣冲进了地下车库，无人机一头钻进了坦克的底盘下面。"),
        say("旁白", "坦克当场报废，四分之一的车库塌了下去，旁边的人和车都被掀翻了。"),
      ],
      bombard: { coords: DRONE_ZONE, damage: 170, targetFactions: ["raiders"] },
      seizeTiles: { coords: [GARAGE], faction: "alliance", raze: true },
    },
    // 逆转推演：小巷先被端掉，无人机没人接手
    {
      id: "evt-dn-nodrone", trigger: "turn", turn: 10,
      afterEventIds: ["evt-dn-alley"], unlessEventIds: ["evt-dn-drone"],
      dialogues: [
        say("旁白", "这一次，小巷里没人接手，那架无人机一头栽进了废墟。原著里，它飞进了地下车库。"),
      ],
    },
    // 抢在伞兵前头的几处
    {
      id: "evt-dn-radio-found", trigger: "capture", coord: RADIO,
      dialogues: [
        say("旁白", "公寓楼顶的废弃水箱后面，藏着伞兵的电台和一根两米长的天线。电台被砸了。"),
      ],
    },
    {
      id: "evt-dn-hospital-found", trigger: "capture", coord: HOSPITAL, afterEventIds: ["evt-dn-hospital"],
      dialogues: [
        say("旁白", "巡逻队搜进了第四医院。后墙外的小巷斜对面，就是小学的体育馆。"),
      ],
    },
    {
      id: "evt-dn-crate-a", trigger: "capture", coord: CRATE_A,
      dialogues: [
        say("旁白", "空投箱里是三十支LD-47和八千发子弹，全被搬回了本帐。"),
      ],
    },
    {
      id: "evt-dn-crate-b", trigger: "capture", coord: CRATE_B,
      dialogues: [
        say("旁白", "这只空投箱里是步枪和RPG火箭筒，全被搬回了本帐。"),
      ],
    },
    {
      id: "evt-dn-crate-c", trigger: "capture", coord: PLAZA,
      dialogues: [
        say("旁白", "商业广场的空投箱里有迫击炮和炮弹，全被搬回了本帐。"),
      ],
    },
    {
      id: "evt-dn-alley", trigger: "capture", coord: ALLEY, afterEventIds: ["evt-dn-strike"],
      dialogues: [
        say("旁白", "守军冲进了小巷，伞兵没法再躲在里面操控无人机了。"),
      ],
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_ADV_DRAGNET_212: ScenarioDef = dressUnits(STAGE_ADV_DRAGNET_212_BASE, [
  { defId: "aa_quad_truck", faction: "raiders", art: "fang_aa_truck", label: "牙氏族防空卡车" },
  { defId: "graycoat_infantry", faction: "alliance", art: "ld47_paratrooper", label: "LD-47 伞兵" },
]);
