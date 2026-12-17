import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 633~634、638 章：浪潮朝巨石城扑过来，乔伊动员民兵团五支千人队，把五千人的惩戒营调到巨壁外不到一公里的防线上（633）。
// 燃烧弹在孢子云里烧不起来，核武器又会加速黏菌进化；一支百人队守一条街，督战队的机枪顶在后脑勺上（633~634）。
// 母巢倒下后西娅发了狂，不到一小时五千人减员两成，两支百人队被打没了；比特抄起步枪带头往前冲（638）。
// 骷髅兵团的装甲车用 37mm 炮从侧面杀进来，巨石城民兵团的动力装甲跟着推进，反攻拆掉浪潮路线上的孵化室；
// 随后骷髅兵团沿主干道奔向撞上泰坦的死亡兵团（638）。
// 西边是巨壁，三条街道往东通向清泉市区，孵化室在浪潮来的方向。
const MAP = [
  "M..u..u...u..u..", // 0  骷髅兵团从北边的街口杀进来
  "M.u...u..u...C..", // 1  孵化室(13,1)
  "CRRRCRRRRRRRRRRR", // 2  一号街：巨壁炮位(0,2)、惩戒营1号阵地(4,2)
  "M..u..u.u...u..u", // 3
  "M.u...u...u..u..", // 4
  "CRRRCRRRRRRRRRCR", // 5  二号街：巨石城西门(0,5)、2号阵地(4,5)、孵化室(14,5)
  "M..u...u..u..u..", // 6
  "M.u..u...u...u..", // 7
  "CRRRCRRRRRRRRRRR", // 8  三号街：巨壁炮位(0,8)、3号阵地(4,8)
  "M..u..u..u...C..", // 9  孵化室(13,9)
  "M.u...u...u.....", // 10
];
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", R: "road", C: "city", M: "mountain" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const POSTS = [ax(4, 2), ax(4, 5), ax(4, 8)];
const HATCHERIES = [ax(13, 1), ax(14, 5), ax(13, 9)];
const GATE = ax(0, 5);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 634：如大坝一般耸立的巨壁上喷出一道道粗长的火舌
  { col: 0, row: 1, terrain: "mountain", label: "巨石城巨壁" },
  { ...site(0, 2, "巨壁炮位", "alliance"), ...noIncome },
  { ...site(0, 5, "巨石城西门", "alliance"), ...noIncome },
  { ...site(0, 8, "巨壁炮位", "alliance"), ...noIncome },
  // 634：一处阵地只有一百号人，每支百人队负责一条街道
  { ...site(4, 2, "惩戒营1号阵地", "alliance", true), ...noIncome },
  { ...site(4, 5, "惩戒营2号阵地", "alliance", true), ...noIncome },
  { ...site(4, 8, "惩戒营3号阵地", "alliance", true), ...noIncome },
  // 638：分散在浪潮行进路线上的孵化室，相当于黏菌的“兵营”
  site(13, 1, "孵化室", "mutants", true),
  site(14, 5, "孵化室", "mutants", true),
  site(13, 9, "孵化室", "mutants", true),
];
// 巨壁到防线这一段在惩戒营手里，再往东是浪潮的地盘
const startOwner = (col: number) => (col <= 6 ? "alliance" : "mutants");

const toPost = <T extends { q: number; r: number }>(v: T) => {
  const row = v.r;
  return { ...v, aiOrder: { kind: "attack" as const, target: POSTS[row <= 3 ? 0 : row <= 6 ? 1 : 2] } };
};

// 惩戒营：一支百人队守一条街，巨壁上是炮位（633~634）
const PENAL = ["wl-p1", "wl-p2", "wl-p3", "wl-p4", "wl-p5", "wl-p6"];
const FORWARD = ["wl-pf1", "wl-pf2"];
const GUNS = ["wl-g1", "wl-g2"];
const defenders = [
  u(PENAL[0], "penal_infantry", "alliance", 4, 2), u(PENAL[1], "penal_infantry", "alliance", 4, 5),
  u(PENAL[2], "penal_infantry", "alliance", 4, 8), u(PENAL[3], "penal_infantry", "alliance", 3, 3),
  u(PENAL[4], "penal_infantry", "alliance", 3, 6), u(PENAL[5], "penal_infantry", "alliance", 3, 9),
  // 638：顶在最前面的两支百人队，硬生生被打没了
  u(FORWARD[0], "penal_infantry", "alliance", 6, 2), u(FORWARD[1], "penal_infantry", "alliance", 6, 8),
  u(GUNS[0], "howitzer_100mm", "alliance", 0, 2), u(GUNS[1], "howitzer_100mm", "alliance", 0, 8),
];

// 浪潮：啃食者打头，屠夫、暴君夹在里面，还有三层楼高的巨兽（633）
const TIDE = ["wl-t1", "wl-t2", "wl-t3", "wl-t4", "wl-t5", "wl-t6", "wl-t7", "wl-t8"];
const BUTCHERS = ["wl-b1", "wl-b2"];
const BEHEMOTH = "wl-behemoth";
const tide = [
  toPost(u(TIDE[0], "crawler_swarm", "mutants", 9, 1)), toPost(u(TIDE[1], "crawler_swarm", "mutants", 10, 3)),
  toPost(u(TIDE[2], "crawler_swarm", "mutants", 9, 5)), toPost(u(TIDE[3], "crawler_swarm", "mutants", 10, 6)),
  toPost(u(TIDE[4], "crawler_swarm", "mutants", 9, 8)), toPost(u(TIDE[5], "crawler_swarm", "mutants", 10, 9)),
  toPost(u(TIDE[6], "crawler_swarm", "mutants", 11, 4)), toPost(u(TIDE[7], "crawler_swarm", "mutants", 11, 7)),
  toPost(u(BUTCHERS[0], "mold_tyrant", "mutants", 12, 3)), toPost(u(BUTCHERS[1], "mold_tyrant", "mutants", 12, 7)),
  toPost(u(BEHEMOTH, "stitched_behemoth", "mutants", 12, 5)),
];
// 638：西娅发了狂，浪潮又压上来一波
const RAGE = ["wl-r1", "wl-r2", "wl-r3"];
const rage = [
  toPost(u(RAGE[0], "crawler_swarm", "mutants", 12, 2)), toPost(u(RAGE[1], "crawler_swarm", "mutants", 13, 6)),
  toPost(u(RAGE[2], "crawler_swarm", "mutants", 12, 8)),
];

// 638：骷髅兵团的装甲车从侧面杀入，民兵团的外骨骼跟着动力装甲推进
const MOLES = "wl-moles";
const CHIMERAS = ["wl-c1", "wl-c2"];
const MILITIA = ["wl-pa", "wl-m1", "wl-m2"];
const relief = [
  u(MOLES, "skeleton_panzer", "alliance", 7, 0, "moles"),
  u(CHIMERAS[0], "chimera_ifv", "alliance", 8, 0), u(CHIMERAS[1], "chimera_ifv", "alliance", 6, 0),
  u(MILITIA[0], "power_armor", "alliance", 5, 0),
  u(MILITIA[1], "boulder_exo_militia", "alliance", 4, 0), u(MILITIA[2], "boulder_exo_militia", "alliance", 9, 0),
];

// 老玩家、硬核：浪潮更厚
const veteranExtra = [toPost(u("wl-mv1", "crawler_swarm", "mutants", 10, 2)), toPost(u("wl-mv2", "crawler_swarm", "mutants", 10, 8))];
const hardcoreExtra = [toPost(u("wl-mh1", "mold_tyrant", "mutants", 11, 5)), toPost(u("wl-mh2", "crawler_swarm", "mutants", 11, 1))];

export const STAGE_WALL_213: ScenarioDef = {
  ...blueprint212("all-213-wall"), width: 16, height: 11,
  // 巨壁外的街区：沿用巨石城那一关的画面
  mapArtOrder: 14,
  hostileFactions: ["mutants"],
  factionLabels: { mutants: "朝巨石城扑来的浪潮" },
  // 633：乔伊把五千人的惩戒营调上了前线，可以从巨石城往前线补人；浪潮的强度不因此变化
  unlockedUnitIds: ["penal_infantry"], unlockedEliteIds: [],
  allowedGeneralIds: ["moles"],
  startingResources: { coins: 120, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 1 as const } : t)),
  units: [...defenders, ...tide],
  difficultyUnits: { veteran: veteranExtra, hardcore: hardcoreExtra },
  // 638：吃饱了的啃食者把营养物质带回孵化室，按比例重新转化成战斗单位
  enemyProduction: [{ faction: "mutants", unitIds: ["crawler_swarm"], startingFunds: { coins: 120, alloy: 0 }, incomeMultiplier: 1, maxAlive: 18, maxProduced: 6 }],
  objectives: [
    { id: "obj-wl-line", type: "survive", text: "守住惩戒营的三处街道阵地，撑到援军赶来", targetCoords: POSTS, untilEventIds: ["evt-wl-relief"] },
    { id: "obj-wl-hatch", type: "capture", text: "跟着骷髅兵团反攻，拆掉浪潮路线上的三座孵化室", targetCoords: HATCHERIES, afterEventIds: ["evt-wl-relief"] },
    { id: "obj-wl-behemoth", type: "eliminate", text: "放倒三层楼高的巨兽", targetUnitUids: [BEHEMOTH], optional: true },
    { id: "obj-wl-butchers", type: "eliminate", text: "解决夹在浪潮里的两只暴君", targetUnitUids: BUTCHERS, optional: true },
  ],
  introDialogues: [
    say("旁白", "巨石城之外，西三环边缘的阵地。穿着动力装甲的乔伊盯着无人机传回的画面。"),
    say("旁白", "数以百万计的子实体从二环线到三环线的地铁站入口和废墟中走了出来。"),
    say("旁白", "它们似乎完全忘了北边还有个曙光城，一股脑地朝巨石城扑了上来。"),
    say("旁白", "乔伊动员了民兵团的五支千人队，又把五千人的惩戒营调去了前线。"),
    say("旁白", "P-2“闪电”攻击机扔下的燃烧弹，火势却越来越弱——孢子云挡住了燃烧。"),
    say("旁白", "副官急了：“只能动用核武器了！”参谋立刻打断：“放射性物质会加速黏菌的进化！”"),
    say("旁白", "惩戒营的士兵都是年前严打落网的罪犯。一处阵地一百号人，每支百人队守一条街道。"),
    say("旁白", "“大角鹿神在上……”督战队的机枪，就顶在他们的后脑勺上。"),
  ],
  victoryDialogues: [
    say("旁白", "随着反攻的战役打响，巨石城附近战区的局势已经扭转。"),
    say("旁白", "孵化室一拆，那满地的尸体便只能作为提炼营养膏的原料。"),
    say("旁白", "人肉电台传来消息：死亡兵团撞上了第111轨道空降师的残部，还有一台六层楼高的泰坦！"),
    say("moles", "全速前进！"),
    say("moles", "咱们边缘老兄撞上了泰坦！可不能让那家伙吃了独食！"),
    say("旁白", "北线的06号防区，十个阵地都淹没在浪潮里，可抵抗的枪声一刻也没有停止过。"),
    say("旁白", "就在这时，涌向阵地的黏菌子实体忽然调头撤退了！"),
    say("quanshui", "追上去！"),
    say("旁白", "卡卡罗特扯开了嗓门。"),
    say("卡卡罗特", "兄弟们！浪潮正在撤退，反攻的时候到了！"),
  ],
  events: [
    // 634：西娅一声令下，浪潮朝防线奔袭；巨壁上的火炮把炮弹砸进街道
    {
      id: "evt-wl-tide", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "西娅发出了无声的呐喊：“将他们化作孕育生命的养料——吞噬他们！”"),
        say("旁白", "巨壁上喷出一道道粗长的火舌，炮弹在雾中划出一道道轨迹，落在残破的街道上。"),
      ],
      bombard: { coords: [], damage: 30, targetUnitUids: [TIDE[0], TIDE[2], TIDE[4]] },
    },
    // 638：不到一小时，五千人减员两成，两支百人队被打没了；督战队顶住了后退的脚步
    {
      id: "evt-wl-rout", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "枪炮声响起还不到一个小时，五千人便减员了两成。两支百人队硬生生被打没了！"),
        say("旁白", "督战队的吼声从后方传来：“坚守阵地！不准撤退！”"),
        say("旁白", "比特紧咬着牙关，抄起手中的步枪，硬着头皮叫喊着带头向前冲去。"),
      ],
      bombard: { coords: [], damage: 999, targetUnitUids: FORWARD },
      spawnUnits: rage,
    },
    // 638：骷髅兵团的装甲车和巨石城民兵团从侧面杀入战场
    {
      id: "evt-wl-relief", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "街道的另一侧忽然传来了砰砰砰的炮声——那是联盟的37毫米炮！"),
        say("旁白", "“是骷髅兵团！”“援军！我们的援军！”“他们没有放弃我们！”"),
        say("旁白", "不只是骷髅兵团！还有巨石城的民兵团！"),
      ],
      spawnUnits: relief,
      bombard: { coords: [ax(8, 2), ax(9, 3), ax(8, 4), ax(9, 5), ax(8, 6), ax(9, 7), ax(8, 8)], damage: 35, targetFactions: ["mutants"] },
    },
    {
      id: "evt-wl-praise", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "几个月前，他们还对联盟的坦克和装甲车恨之入骨。"),
        say("旁白", "劫后余生的囚犯们献上了发自内心的赞美：“赞美联盟！赞美伟大的管理者！”"),
      ],
    },
  ],
};

export const WALL_UIDS = { PENAL, FORWARD, GUNS, TIDE, BUTCHERS, BEHEMOTH, RAGE, MOLES, CHIMERAS, MILITIA, POSTS, HATCHERIES, GATE };
