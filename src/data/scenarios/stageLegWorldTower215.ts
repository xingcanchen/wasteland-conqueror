import type { ScenarioDef, TerrainType, UnitInstance } from "../../engine/types";
import { hexDistance } from "../../engine/hexMath";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 军团线最后一关，南方军团视角（第 965~966 章，结局到 967 章）：215 年 2 月，联军拿下了亚文特城的南入口（964），
// 鲍德温（原第 37 万人队）的本土防卫军第 200 万人队向死亡兵团反攻，不到一小时就被骷髅兵团的穿插打断（965）。
// 世界之塔里出事了：猩红色的肉块吞没了大厦，沿着街道蔓延；怪物一声吼叫，前线的南方军团士兵停了火（965~966）。
// 一辆“奇美拉”用 37 毫米炮逼退了触须，各单位暂时休战、调转枪口；鲍德温放联盟的飞机过去，打电话劝飞艇停火，
// 两艘飞艇调转炮口轰击“母巢”，怪物暴走、飞艇转移（966）。最后“鱼叉”号的导弹在大厦腰部开了个洞，老白跳进第 68 层（966），
// 提尔死了，触须枯萎，鲍德温投降（967）。
// 原著里军团输了；胜利条件是鲍德温真做到的事：停火、顶住触须，守住指挥所直到怪物被消灭，他自己不能倒下。
// 停火用倒戈表现：第 4 回合联盟在场的部队整体转为友军，之后打不了它们；联盟原来的阵地一并归友军
// （老玩家、硬核多出来的联盟部队停火后退出交火）。
// 地图沿用主线“亚文特合围”（南入口、反扑集合点、内城通路口、两片内城区、暗堡和壕沟都在原处）；
// 主线那一关里世界之塔在图外正北，这里把它画进最北边一格 (8,0)；西北角加一处后勤营地 (2,1)。
// 世界之塔的失控体借“火炬”阵营（生物学动力装甲是火炬教会的遗产）：塔身上那团肉块沿用缝合巨兽的数值，
// 粗的触须沿用“暴君”的数值，细的触须沿用“啃食者 / 爬行者异种潮”的数值，都换了自己的兵牌；孢子雾、触须横扫和导弹都用打击表现。
// 鲍德温的指挥车沿用“鬣狗”装甲车的数值、换了自己的兵牌（同阿卡勒一关）；两艘调转炮口的钢铁飞艇用浮空战列舰兵牌；
// 联盟的空中力量用“雷霆”战机兵牌。平民不做兵牌，只在旁白里出现。
// 鲍德温用自己的立绘说原话；提尔、奥古斯、喇叭里喊话的人都没有立绘，戒烟这一关没有原话，都只在旁白里出现；奥古斯一家、马丁和研究员的事不入关；
// 老白在第 68 层和提尔的一对一不演，只当第 8 回合的计时事件。
const MAP = [
  ".......RC.......", // 0 (8,0) 世界之塔：南方军团的大本营，亚文特城的地标
  "..C..C..C..C....", // 1 后勤营地(2,1)、西内城区(5,1)、内城通路口(8,1)、东内城区(11,1)
  "...UUUU.CUUUU...", // 2 城内废墟；反扑集合点(8,2)：鲍德温的指挥所
  "....R...R....R..", // 3 第二道防线：暗堡(5,3)/(10,3)
  "........C.......", // 4 南入口(8,4)：已经丢了
  "......U.R.U.....", // 5 第200万人队原来的第一道壕(5,5)/(8,5)/(11,5)
  "........R.......", // 6
  "................", // 7 联军五天挖好的围城壕(4,7)/(7,7)/(10,7)/(13,7)
  "........R.......", // 8
  "........C.......", // 9 工程物资点(8,9)
  "........C.......", // 10 临时补给点(8,10)
];
const TERRAIN: Record<string, TerrainType> = { R: "road", ".": "plains", C: "city", U: "ruins" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const TOWER = ax(8, 0);
const INNER = ax(8, 1);
const HQ = ax(8, 2);
const GATE = ax(8, 4);
const WEST = ax(5, 1);
const EAST = ax(11, 1);
const CAMP = ax(2, 1);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 0, "世界之塔", "legion"), ...noIncome },
  { ...site(2, 1, "第200万人队后勤营地", "legion"), ...noIncome },
  { ...site(5, 1, "西内城区", "legion"), ...noIncome },
  { ...site(8, 1, "内城通路口", "legion"), ...noIncome },
  { ...site(11, 1, "东内城区", "legion"), ...noIncome },
  { ...site(8, 2, "反扑集合点", "legion", true), ...noIncome },
  { ...site(8, 4, "南入口", "alliance"), ...noIncome },
  { ...site(8, 9, "工程物资点", "alliance"), ...noIncome },
  { ...site(8, 10, "临时补给点", "alliance"), ...noIncome },
  // 南门前的混凝土暗堡（第 200 万人队）和原来的第一道壕
  ...[[5, 3], [10, 3]].map(([col, row]): GridBrush => ({ col, row, terrain: "plains", structure: { kind: "bunker", faction: "legion" } })),
  ...[[5, 5], [8, 5], [11, 5]].map(([col, row]): GridBrush => ({ col, row, terrain: TERRAIN[MAP[row][col]], supplyRoad: MAP[row][col] === "R", structure: { kind: "trench", faction: "legion" } })),
  // 联军机械五天挖好的围城壕
  ...[[4, 7], [7, 7], [10, 7], [13, 7]].map(([col, row]): GridBrush => ({ col, row, terrain: "plains", structure: { kind: "trench", faction: "alliance" } })),
];
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { 世界之塔: 3, 西内城区: 3, 东内城区: 3, 南入口: 2 };
// 南入口已经丢了：第 4 行往南是联军的，往北还在第 200 万人队手里
const startOwner = (_col: number, row: number) => (row >= 4 ? "alliance" as const : "legion" as const);
const ALLIANCE_GROUND = MAP.flatMap((line, row) => (row >= 4 ? [...line].map((_ch, col) => ax(col, row)) : []));

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const mine = (uid: string, defId: string, col: number, row: number, vet: 0 | 1 | 2 = 2) => u(uid, defId, "legion", col, row, undefined, 1, vet);
const foe = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "alliance", col, row, undefined, 1, 2);
const flesh = (uid: string, defId: string, col: number, row: number, hp = 1) => u(uid, defId, "torch", col, row, undefined, hp, 2);
const ring = (min: number, max: number) => MAP.flatMap((line, row) => [...line].flatMap((_ch, col) => {
  const d = hexDistance(TOWER, ax(col, row));
  return d >= min && d <= max ? [ax(col, row)] : [];
}));

// 第 200 万人队：老兵和训练不到半个月的新兵，“铁拳”火箭筒，南方的坦克早就耗尽了（966；主线那关同样只有轻甲）
const BALDWIN = "wt-baldwin";
const VETERANS = ["wt-gate", "wt-bunker-w", "wt-bunker-e", "wt-inner", "wt-west", "wt-east"];
const RECRUITS = ["wt-recruit-1", "wt-recruit-2", "wt-recruit-3", "wt-recruit-4"];
const LIGHT = ["wt-greyhound-1", "wt-greyhound-2"];
const MORTAR = "wt-mortar";
const LOGISTICS = "wt-logistics";
const the200th = [
  { ...mine(BALDWIN, "hyena_apc", 8, 2), generalId: "baodewen" },
  mine(VETERANS[0], "exo_infantry", 8, 3), mine(VETERANS[1], "exo_infantry", 5, 3), mine(VETERANS[2], "exo_infantry", 10, 3),
  mine(VETERANS[3], "exo_infantry", 8, 1), mine(VETERANS[4], "exo_infantry", 5, 1), mine(VETERANS[5], "exo_infantry", 11, 1),
  mine(RECRUITS[0], "graycoat_infantry", 7, 3, 0), mine(RECRUITS[1], "graycoat_infantry", 9, 3, 0),
  mine(RECRUITS[2], "graycoat_infantry", 3, 3, 0), mine(RECRUITS[3], "graycoat_infantry", 12, 3, 0),
  mine(LIGHT[0], "greyhound_recon", 9, 2), mine(LIGHT[1], "greyhound_recon", 4, 2),
  mine(MORTAR, "mortar_squad", 7, 2),
  mine(LOGISTICS, "graycoat_infantry", 2, 1, 0),
];

// 联盟：补完弹药的死亡兵团往前推一段，配合骷髅兵团的坦克占领啃下来的阵地、搜索掩体后的残敌（965）；
// 近卫守着拿下的南入口（964 边缘划水用沙袋在那儿修了阵地），其余的不离开各自阵地一格
const DEATH = ["wt-death-guard", "wt-death-1", "wt-death-2", "wt-death-3"];
const SKULLS = ["wt-tank-1", "wt-tank-2", "wt-spg", "wt-mortar-a"];
const alliance = [
  hold(foe(DEATH[0], "death_corps_guard", 8, 4), 0), hold(foe(DEATH[1], "exo_infantry", 6, 4), 1), hold(foe(DEATH[2], "exo_infantry", 10, 4), 1),
  hold(foe(DEATH[3], "exo_infantry", 4, 5), 1),
  hold(foe(SKULLS[0], "alliance_tank_3", 7, 5), 1), hold(foe(SKULLS[1], "alliance_tank_3", 9, 5), 1), hold(foe(SKULLS[2], "spg_155", 6, 7), 1),
  hold(foe(SKULLS[3], "mortar_squad", 12, 5), 1),
];
// 965：骷髅兵团的机动部队向本土防卫军后方穿插
const FLANKERS = [foe("wt-chimera-w", "chimera_ifv", 1, 3), foe("wt-chimera-e", "chimera_ifv", 14, 3)];
const FLANK_EXTRA = { veteran: [foe("wt-flank-v", "exo_infantry", 2, 4)], hardcore: [foe("wt-flank-h", "exo_infantry", 13, 4)] };
// 硬核不再多加开局的联盟兵（硬核累加老玩家这两队），只在两翼多穿插一队
const ALLIANCE_EXTRA = {
  veteran: [foe("wt-v-1", "exo_infantry", 7, 6), foe("wt-v-2", "mortar_squad", 9, 7)],
};

// 世界之塔的失控体：塔身上那团肉块钉在原地；触须一圈圈从大厦往外蔓延（965~966）
const MASS = "wt-mass";
const TENDRILS_1 = [flesh("wt-t2-1", "crawler_swarm", 7, 0), flesh("wt-t2-2", "crawler_swarm", 9, 0)];
const TENDRILS_2 = [flesh("wt-t3-1", "mold_tyrant", 6, 0), flesh("wt-t3-2", "crawler_swarm", 10, 0), flesh("wt-t3-3", "crawler_swarm", 11, 0)];
const TENDRILS_CAMP = [flesh("wt-t5-1", "mold_tyrant", 1, 0), flesh("wt-t5-2", "crawler_swarm", 3, 0)];
const TENDRILS_EAST = [flesh("wt-t6-1", "mold_tyrant", 12, 0), flesh("wt-t6-2", "crawler_swarm", 13, 0)];
const TENDRILS_RAGE = [flesh("wt-t7-1", "mold_tyrant", 5, 0), flesh("wt-t7-2", "mold_tyrant", 10, 1), flesh("wt-t7-3", "crawler_swarm", 7, 1)];

// 966：一辆“奇美拉”从一旁杀出来，37 毫米炮逼退了触须
const CHIMERA = "wt-chimera-37";
// 966：散落在废墟中的百人队重整旗鼓
const REGROUPED = [mine("wt-regroup-1", "graycoat_infantry", 3, 2, 1), mine("wt-regroup-2", "graycoat_infantry", 12, 2, 1)];
// 966：联盟的空中力量向第 200 万人队的后方突进，直扑世界之塔
const JETS = ["wt-jet-1", "wt-jet-2"];
// 966：两艘在鲍德温的命令下调转炮口的钢铁飞艇
const AIRSHIPS = ["wt-airship-1", "wt-airship-2"];

// 停火时转为友军的联盟部队
const ALLIANCE_ALL = [...alliance, ...FLANKERS].map((x) => x.uid);
// 老玩家、硬核多出来的联盟部队：停火后退出交火（倒戈名单只能点开局就有的部队）
const ALLIANCE_EXTRA_UIDS = [...Object.values(FLANK_EXTRA).flat(), ...Object.values(ALLIANCE_EXTRA).flat()].map((x) => x.uid);

const allies = (uid: string, defId: string, col: number, row: number, order?: UnitInstance["aiOrder"]): UnitInstance =>
  ({ ...u(uid, defId, "allies", col, row, undefined, 1, 2), ...(order ? { aiOrder: order } : {}) });

export const LEG_WORLDTOWER_UIDS = {
  BALDWIN, VETERANS, RECRUITS, LIGHT, MORTAR, LOGISTICS, DEATH, SKULLS, MASS, CHIMERA, JETS, AIRSHIPS, ALLIANCE_ALL, ALLIANCE_EXTRA_UIDS,
  FLANKERS: FLANKERS.map((x) => x.uid), REGROUPED: REGROUPED.map((x) => x.uid),
  TENDRILS: [TENDRILS_1, TENDRILS_2, TENDRILS_CAMP, TENDRILS_EAST, TENDRILS_RAGE].map((g) => g.map((x) => x.uid)),
};
export const LEG_WORLDTOWER_COORDS = { TOWER, INNER, HQ, GATE, WEST, EAST, CAMP, ALLIANCE_GROUND };

const STAGE_LEG_WORLDTOWER_215_BASE: ScenarioDef = {
  ...blueprint212("leg-215-worldtower"), playerFaction: "legion", width: 16, height: 11,
  // 和主线“亚文特合围”是同一座城
  mapArtOrder: 25,
  hostileFactions: ["alliance", "torch"],
  factionLabels: { legion: "南方军团第200万人队（鲍德温）", alliance: "联盟死亡兵团、骷髅兵团", torch: "世界之塔里失控的血肉" },
  alliesLabel: "暂时休战的联盟部队",
  // 困守孤城：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["baodewen"],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "legion", "alliance", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...the200th, ...alliance],
  difficultyUnits: ALLIANCE_EXTRA,
  objectives: [
    { id: "obj-wt-hold", type: "survive", text: "守住反扑集合点上鲍德温的指挥所，撑到世界之塔里的怪物被消灭",
      targetCoords: [HQ], untilEventIds: ["evt-wt-harpoon"] },
    { id: "obj-wt-baldwin", type: "protect", text: "鲍德温的指挥车不能被打掉", targetUnitUids: [BALDWIN] },
    { id: "obj-wt-airships", type: "eliminate", text: "像原著里那样，让两艘飞艇调转100毫米炮口轰击世界之塔：打烂缠在塔身上的那团肉块",
      targetUnitUids: [MASS], afterEventIds: ["evt-wt-airships"], optional: true },
    { id: "obj-wt-camp", type: "survive", text: "后勤营地和东内城区不被触须吞没：撑到怪物被消灭时都还在手里",
      targetCoords: [CAMP, EAST], untilEventIds: ["evt-wt-harpoon"], optional: true },
  ],
  introDialogues: [
    say("旁白", "215年2月，亚文特城。联军的壕沟把城围死了，南入口也已经丢了。"),
    say("旁白", "从阿卡勒撤出来的鲍德温，如今是本土防卫军第200万人队的万夫长。"),
    say("旁白", "他手下有身经百战的老兵，也有只受过不到半个月训练的新兵。"),
    say("旁白", "本土防卫军第200万人队朝着死亡兵团的阵地发起了一轮反攻。"),
    say("旁白", "虽然南方军团的鲍德温万夫长还在率领部下做着英勇的抵抗，但任谁都能看得出来他们最后的结局。"),
  ],
  victoryDialogues: [
    say("旁白", "失去了驱动肉体的大脑，舞动在大厦周围的触须如枯树般折断了。"),
    say("旁白", "远处浓烟密布的城区渐渐平息了枪声与炮响，天边浮现了长夜将尽的曙光。"),
    say("laobai", "提尔已经死了，是我亲手干掉的。"),
    say("laobai", "战争，结束了。"),
    say("旁白", "随着鲍德温的投降和“世界之塔”的陷落，最后一支还在为南方军团战斗的部队也举起了双手。"),
    say("旁白", "联盟的旗帜飘荡在了亚文特城的最高处——“世界之塔”的楼顶。"),
    say("旁白", "胜负已经见分晓，而且来的比所有人预期之中的都要快。"),
  ],
  events: [
    // 965：反攻不到一个小时，骷髅兵团的机动部队就往第 200 万人队身后穿插；补完弹药的死亡兵团重新往前推
    {
      id: "evt-wt-flank", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "反攻持续了不到一个小时，骷髅兵团的机动部队就向本土防卫军的后方穿插。"),
        say("旁白", "补完弹药的死亡兵团重新开始向前推进。"),
      ],
      spawnUnits: FLANKERS,
      difficultySpawns: FLANK_EXTRA,
    },
    // 965：世界之塔里出事了；数小时之内，肉块吞没了整栋大厦，蔓延到临近的街道
    {
      id: "evt-wt-tower", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "世界之塔里出事了。“世界之塔”中枪声大作。"),
        say("旁白", "短短数小时，猩红色的肉块吞没了整栋大厦，蔓延到了临近的街道上。"),
        say("旁白", "联盟的蝰蛇运输机上，老白看着地面上的惨状，脸上写满了错愕。"),
        say("laobai", "不知道……但说实话，这玩意儿有点像变种黏菌的母巢。"),
        say("laobai", "落羽！交给你了！"),
        say("luoyu", "啥玩意儿？又就交给我了？！"),
      ],
      seizeTiles: { coords: [TOWER], faction: "torch" },
      spawnUnits: [hold(flesh(MASS, "stitched_behemoth", 8, 0, 0.7), 0), ...TENDRILS_1],
      bombard: { coords: ring(1, 1), damage: 40, targetFactions: ["legion", "alliance"] },
    },
    // 966：落羽的雷霆战机先用机炮扫了一遍，再弹射出去，让满载子实体的战机撞上去；然后是那一声吼叫
    {
      id: "evt-wt-roar", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "落羽的雷霆战机掉过头来，上千发20毫米航空机炮瞬间倾泻一空！"),
        say("旁白", "他拉起拉环弹射出了座舱，战机依旧势头不减地撞向那团肉块。"),
        say("luoyu", "拜托了，小羽！"),
        say("旁白", "那架战机被缠绕着的触须揉碎成了一团。"),
        say("旁白", "低沉而悠长的吼声震碎了乌云，就如同深海巨鲸发出的低吟。"),
        say("旁白", "听到那震耳欲聋的声音，正在前线作战的南方军团士兵都不约而同地停止了战斗。"),
        say("旁白", "那一根根纠缠在一起的触须就如横灌的瀑布从街上滚过，无差别地收割着每一条生命。"),
      ],
      spawnUnits: TENDRILS_2,
      // 触须横扫不分敌我：塔下三圈之内的南方军团士兵和联盟士兵都挨了
      bombard: { coords: ring(1, 3), damage: 30, targetFactions: ["legion", "alliance"] },
    },
    // 966：“奇美拉”的 37 毫米炮逼退触须，喇叭里的喊话；各单位暂时休战，调转枪口
    {
      id: "evt-wt-ceasefire", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "就在那浪潮即将席卷到掩体旁边时，一辆“奇美拉”装甲车从一旁杀了出来。"),
        say("旁白", "一道道粗长的曳光射向那席卷而来的触须，竟是逼退了那汹涌的浪潮。"),
        say("旁白", "扬声器里有人吼道：“这玩意儿屠杀的是你们的同胞！难道还要你们的对手来教你们怎么开枪吗！”"),
        say("旁白", "那家伙以威兰特人的血肉为食！"),
        say("旁白", "“各单位注意！暂时休战！将你们的枪口对准那个怪物！”"),
        say("旁白", "散落在废墟中的百人队重新恢复了士气，原本都被打散编制的他们又重整了旗鼓。"),
        say("旁白", "虽然南方军团与联盟的战斗还未结束，但一些部队已经调转了枪口，默契的先对付共同的敌人……"),
      ],
      defectUnitUids: ALLIANCE_ALL, defectToFaction: "allies",
      withdrawUnitUids: ALLIANCE_EXTRA_UIDS, withdrawLog: "{n} 支联盟部队停火，退出了交火",
      seizeTiles: { coords: ALLIANCE_GROUND, faction: "allies" },
      spawnUnits: [allies(CHIMERA, "chimera_ifv", 9, 4), ...REGROUPED],
      bombard: { coords: ring(1, 4), damage: 40, targetFactions: ["torch"] },
    },
    // 966：后勤部队遭到重创；联盟的空中力量往后方突进，鲍德温放他们过去
    {
      id: "evt-wt-letpass", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "电话中不断传来后方的汇报：驻扎在亚文特城附近的后勤部队遭到重创！"),
        say("旁白", "副官满头大汗地汇报：“长官，联盟的空中力量正在向着我们的后方突进！”"),
        say("旁白", "鲍德温的眼中闪过一丝挣扎，过了两秒，最终还是下定了决心。"),
        say("鲍德温", "放他们过去！"),
        say("旁白", "副官诧异地看着他。鲍德温死死盯着他的眼睛。"),
        say("鲍德温", "按我说的做！"),
      ],
      spawnUnits: [...TENDRILS_CAMP, allies(JETS[0], "thunder_fighter", 6, 9, { kind: "attack", target: TOWER }),
        allies(JETS[1], "thunder_fighter", 10, 9, { kind: "attack", target: TOWER })],
      // 遭到重创的是驻在营地的后勤部队
      bombard: { coords: [], damage: 45, targetUnitUids: [LOGISTICS] },
    },
    // 966：鲍德温给附近的飞艇艇长打电话；五艘打出白旗，两艘调转炮口对准“母巢”
    {
      id: "evt-wt-airships", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "已经输了……至少，他必须阻止那头不断膨胀的怪物。"),
        say("旁白", "鲍德温给附近的飞艇艇长挨个打去了电话。"),
        say("鲍德温", "从世界之塔扩散的不明有机生命体正在无差别的攻击我们的同胞！"),
        say("鲍德温", "包括我们的士兵，我们的平民！我们必须立刻停止交火！趁着一切还不晚！"),
        say("旁白", "一些人直接挂断了他的电话，一些人怒斥他是叛徒，但也有一些人听进去了。"),
        say("旁白", "仅剩下的八艘钢铁飞艇，有五艘打出了白旗。"),
        say("旁白", "其中两艘在鲍德温的命令下调转了炮口，将100毫米火炮对准了那不断肆虐扩散的“母巢”。"),
      ],
      spawnUnits: [mine(AIRSHIPS[0], "iron_heart_airship", 6, 1), mine(AIRSHIPS[1], "iron_heart_airship", 9, 1), ...TENDRILS_EAST],
    },
    // 966：怪物被彻底激怒，暴走起来连飞艇也打
    {
      id: "evt-wt-rage", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "这一行为彻底激怒了那个怪物，原本还算克制的它彻底的暴走了！"),
        say("旁白", "悬停在低空的飞艇也被它纳入了攻击范围。"),
      ],
      spawnUnits: TENDRILS_RAGE,
      // 悬停在低空的飞艇也被纳入了攻击范围
      bombard: { coords: [], damage: 80, targetUnitUids: AIRSHIPS },
    },
    // 966：两艘飞艇收起锚链转移；联盟的防空部队没有开火；鲍德温的情报交给了联盟
    {
      id: "evt-wt-anchors", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "两艘飞艇不得不收起锚链，朝着远离世界之塔的方向转移。"),
        say("旁白", "联盟的防空部队并没有向这几艘飞艇开火。当务之急是解决掉那个暴走的不明生命体！"),
        say("旁白", "灰黄色的雾向着周围扩散，就像突然间盛开的树冠。"),
        say("旁白", "鲍德温把世界之塔里的情报交给了联盟。"),
      ],
      withdrawUnitUids: AIRSHIPS, withdrawLog: "{n} 艘飞艇收起锚链，转移到远离世界之塔的地方",
      // 孢子雾：飞艇已经走了，留在塔下两圈之内的人挨
      bombard: { coords: ring(1, 2), damage: 30, targetFactions: ["legion", "allies"] },
    },
    // 966：“鱼叉”号的反舰巡航导弹命中世界之塔的腰部，老白跳进第 68 层
    {
      id: "evt-wt-harpoon", trigger: "turn", turn: 8,
      dialogues: [
        say("fangchang", "根据鲍德温万夫长提供的情报，提尔应该……不，他就在第68楼。"),
        say("旁白", "一道白色的烟柱横穿过亚文特城的上空，不偏不倚的命中了世界之塔的腰部！"),
        say("旁白", "那是从南海联盟的“鱼叉”号巡洋舰上发射的反舰巡航导弹！"),
        say("fangchang", "就是现在！快！"),
        say("旁白", "穿着“龙骑兵”动力装甲的老白，从蝰蛇运输机上跳进了第68层的破口。"),
        say("laobai", "嗯，谢了……接下来的就交给我好了，你们先撤吧。"),
      ],
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_LEG_WORLDTOWER_215: ScenarioDef = dressUnits(STAGE_LEG_WORLDTOWER_215_BASE, [
  { uids: [BALDWIN], art: "legion_command_car", label: "鲍德温的指挥车" },
  { uids: [MASS], art: "tower_fleshmass", label: "失控体" },
  { defId: "mold_tyrant", faction: "torch", art: "tower_tentacle_thick", label: "粗触须" },
  { defId: "crawler_swarm", faction: "torch", art: "tower_tentacle_thin", label: "细触须" },
]);
