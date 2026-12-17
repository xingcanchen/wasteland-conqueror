import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";
import { dressUnits } from "./unitDress";

// 军团线，东方军团视角（第 790 章）：213 年入冬，联军靠联盟研究所的“便携式消杀设备”恢复了海涯行省一半的土地。
// 军团的指挥官看出了火炬的颓势，为了在瓜分战利品时多拿筹码，东方军团的十支万人队一齐压向“天国领域”（790）。
// 一百二十辆征服者坦克打头，朝后方炮兵曲射火力的间隙倾泻火力；上万名克隆人抱着开膛者步枪上刺刀冲锋（790）。
// 被炸残的菌变体靠“大蘑菇”的孢子云爬起来回血；克隆人小队咬上去，大蘑菇裂开伸出触须，被刺刀放倒；
// 爬行者冲上来短兵相接，坦克炮支援，战线一步步往前推；背着 B 型菌株培养罐的消杀小组跟在后面清除 J 型菌株（790）。
// 原著里军团赢了：正常打赢。人皇只用自己的立绘吼原著里那一句；坦克上那名无名百夫长的喊话不用；利乌姆这一章没有台词，只在开场旁白里提一句。
// 消杀小组捡尸块放进培养罐只写一句旁白，不特写。
// “消杀单位踩过才算清除”没有现成机制：近似为消杀小组到场（第 5 回合）之后，拿下的菌丝地才算清除，且消杀小组不能倒下。
// 原著没写方位：军团是北线大部队的一部分，从北往南压进天国领域；东边图外是联盟的战线（790）。
// 行尸用丧尸变种人兵牌（和主线“卫府”的亡骸一样）；尸狗沿用“啃食者 / 爬行者异种潮”的数值、换了自己的兵牌，爬行者就是这张兵牌；
// “大蘑菇”沿用缝合巨兽的数值（天堂之战里的高阶变异体），人皇投射意识的进化体沿用“歌利亚”生物兵器的数值，都换了自己的兵牌；
// 消杀小组沿用外骨骼突击队的数值，兵牌是背着培养罐、穿重型防护服的小组。
const MAP = [
  "U..F.UC.U...F..U", // 0 北：东方军团的后方，曲射炮兵阵地(6,0)
  ".U.....U....U...", // 1
  "...U..U...U...U.", // 2 征服者矛头和克隆人从这里出发
  "U.U...U..U..U..U", // 3 炮火翻过的泥地，弹坑一个挨一个
  "..U.WW..U..U.W..", // 4 被炸得七零八落的菌变体；翡翠色的浓浆积成了泥塘
  ".U..U..U..U..U..", // 5
  "F..C..F.U..F.C.F", // 6 天国领域的菌丝地（西）(3,6)、（东）(13,6)
  ".F..U...U..FF.F.", // 7 (8,7) 放孢子的“大蘑菇”
  "F..F...UC..F...F", // 8 天国领域的菌丝地（中）(8,8)
  ".FF..F...F..CF.F", // 9 (12,9) 再往里的一块菌丝地
  "FF.FF..FF..FF.FF", // 10 天国领域腹地：墨绿色的菌丝从土里翻出来
];
// U 弹坑，F 翻出地表的墨绿色菌丝，W 翡翠色的浓浆（走不过去）
const TERRAIN: Record<string, TerrainType> = { U: "ruins", F: "forest", W: "river", ".": "plains", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const WEST = ax(3, 6);
const CENTER = ax(8, 8);
const EAST = ax(13, 6);
const DEEP = ax(12, 9);
const BATTERY = ax(6, 0);
const NODES = [WEST, CENTER, EAST];
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(3, 6, "天国领域的菌丝地（西）", "torch", true), ...noIncome },
  { ...site(8, 8, "天国领域的菌丝地（中）", "torch", true), ...noIncome },
  { ...site(13, 6, "天国领域的菌丝地（东）", "torch", true), ...noIncome },
  { ...site(12, 9, "再往里的一块菌丝地", "torch"), ...noIncome },
  { ...site(6, 0, "东方军团的曲射炮兵阵地", "legion"), ...noIncome },
];
// 北边三排是军团已经拿下的泥地，往南都是火炬的“天国领域”
const startOwner = (_col: number, row: number) => (row <= 2 ? "legion" as const : "torch" as const);

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });
const mine = (uid: string, defId: string, col: number, row: number) => u(uid, defId, "legion", col, row, undefined, 1, 2);
const foe = (uid: string, defId: string, col: number, row: number, hp = 1) => u(uid, defId, "torch", col, row, undefined, hp, 2);

// 东方军团的一段战线：征服者坦克做矛头，克隆人步兵上刺刀冲锋，后方是曲射炮兵（790）
const TANKS = ["hv-tank-1", "hv-tank-2", "hv-tank-3", "hv-tank-4"];
const CLONES = ["hv-clone-1", "hv-clone-2", "hv-clone-3", "hv-clone-4", "hv-clone-5", "hv-clone-6"];
const GUNS = ["hv-gun-1", "hv-gun-2"];
const legion = [
  mine(TANKS[0], "conqueror_5", 2, 2), mine(TANKS[1], "conqueror_5", 5, 2), mine(TANKS[2], "conqueror_5", 9, 2), mine(TANKS[3], "conqueror_5", 13, 2),
  mine(CLONES[0], "legion_clone", 3, 2), mine(CLONES[1], "legion_clone", 6, 2), mine(CLONES[2], "legion_clone", 10, 2), mine(CLONES[3], "legion_clone", 14, 2),
  mine(CLONES[4], "legion_clone", 4, 1), mine(CLONES[5], "legion_clone", 11, 1),
  mine(GUNS[0], "howitzer_100mm", 5, 0), mine(GUNS[1], "howitzer_100mm", 7, 0),
];
// 790：消杀小组背着培养罐，跟在冲锋的人后面缓慢推进
const PURGE = "hv-purge";
const purge = [mine(PURGE, "exo_infantry", 8, 1)];

// 火炬的菌变体：前面一排被重炮弹片刮得遍体鳞伤（790）
const WALKERS = ["hv-walker-1", "hv-walker-2", "hv-walker-3"];
const HOUNDS = ["hv-hound-1", "hv-hound-2", "hv-hound-3", "hv-hound-4"];
const SHROOM = "hv-shroom";
const GUARDS = ["hv-guard-west", "hv-guard-center", "hv-guard-east"];
const torch = [
  foe(WALKERS[0], "zombie_mutant", 2, 4, 0.5), foe(WALKERS[1], "zombie_mutant", 8, 4, 0.5), foe(WALKERS[2], "zombie_mutant", 11, 4, 0.5),
  foe(HOUNDS[0], "crawler_swarm", 6, 4, 0.7), foe(HOUNDS[1], "crawler_swarm", 4, 5, 0.7),
  foe(HOUNDS[2], "crawler_swarm", 10, 5, 0.7), foe(HOUNDS[3], "crawler_swarm", 13, 5, 0.7),
  // 放治疗孢子的“大蘑菇”，也挨了重炮的弹片
  hold(foe(SHROOM, "stitched_behemoth", 8, 7, 0.7), 1),
  // 菌丝地上守着的尸狗；中段那一处是一只挨过炮的行尸
  hold(foe(GUARDS[0], "crawler_swarm", 3, 6), 0), hold(foe(GUARDS[1], "zombie_mutant", 8, 8, 0.6), 0), hold(foe(GUARDS[2], "crawler_swarm", 13, 6), 0),
  hold(foe("hv-guard-center-2", "crawler_swarm", 7, 8), 1),
  hold(foe("hv-guard-deep", "crawler_swarm", 12, 9), 0),
];
// 790：吸了孢子的行尸和尸狗，挣扎着从弹坑里爬了起来
const RISEN = [
  foe("hv-risen-1", "zombie_mutant", 7, 6, 0.5),
  foe("hv-risen-2", "crawler_swarm", 6, 5, 0.8), foe("hv-risen-3", "crawler_swarm", 9, 5, 0.8),
];
// 790：爬行者冲了上来（打头那只被坦克炮弹轰成碎片，只在旁白里）
const CRAWLERS = [
  foe("hv-crawler-1", "crawler_swarm", 0, 7), foe("hv-crawler-2", "crawler_swarm", 15, 7), foe("hv-crawler-3", "crawler_swarm", 2, 8),
];
// 790：人皇不断把意识投射到前线的进化体身上，亲临前线厮杀
const EVOLVED = "hv-evolved";
const evolved = [foe(EVOLVED, "goliath_bioweapon", 9, 10)];

// 第 1 回合：后方炮兵的曲射火力落在前面一排菌变体头上
const BARRAGE = MAP.flatMap((line, row) => (row === 4 || row === 5 ? [...line].map((_ch, col) => ax(col, row)) : []));

export const LEG_HEAVEN_UIDS = {
  TANKS, CLONES, GUNS, PURGE, WALKERS, HOUNDS, SHROOM, GUARDS, EVOLVED,
  RISEN: RISEN.map((x) => x.uid), CRAWLERS: CRAWLERS.map((x) => x.uid),
};
export const LEG_HEAVEN_COORDS = { WEST, CENTER, EAST, DEEP, BATTERY, NODES, BARRAGE };

const STAGE_LEG_HEAVEN_213_BASE: ScenarioDef = {
  ...blueprint212("leg-213-heaven"), playerFaction: "legion", width: 16, height: 11,
  // 和主线死亡海岸、军团线广田同一片海涯行省
  mapArtOrder: 21,
  hostileFactions: ["torch"],
  factionLabels: { legion: "东方军团的十支万人队", torch: "火炬“天国领域”的菌变体" },
  // 总攻打的是手上这些人：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: [],
  startingResources: { coins: 0, alloy: 0, tech: 20, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "legion", "torch", brushes, startOwner),
  units: [...legion, ...torch],
  difficultyUnits: {
    veteran: [foe("hv-v-1", "zombie_mutant", 5, 5, 0.5), foe("hv-v-2", "crawler_swarm", 12, 5), hold(foe("hv-v-3", "crawler_swarm", 7, 7), 1)],
    veteranOnly: [hold(foe("hv-vo-1", "zombie_mutant", 4, 7, 0.5), 1), hold(foe("hv-vo-2", "crawler_swarm", 11, 6), 1)],
    hardcore: [foe("hv-h-1", "zombie_mutant", 2, 6, 0.5), foe("hv-h-2", "crawler_swarm", 14, 6), hold(foe("hv-h-3", "crawler_swarm", 10, 8), 1)],
  },
  objectives: [
    { id: "obj-hv-nodes", type: "capture", text: "把战线推进天国领域，拿下三处菌丝翻出地表的地方（消杀小组跟上来才算清除）",
      targetCoords: NODES, afterEventIds: ["evt-hv-purge"] },
    { id: "obj-hv-purge", type: "protect", text: "消杀小组不能倒下：清除J型菌株全靠他们背上的培养罐", targetUnitUids: [PURGE] },
    { id: "obj-hv-shroom", type: "eliminate", text: "像原著里那样，用刺刀放倒放治疗孢子的“大蘑菇”", targetUnitUids: [SHROOM], optional: true },
    { id: "obj-hv-more", type: "capture", text: "为了在瓜分战利品时拿到更多的筹码，再往里多抢一块地盘", targetCoords: [DEEP], optional: true },
  ],
  introDialogues: [
    say("旁白", "十峰山之后，联军打进了海涯行省。翡翠色的浓浆浸泡着被炮火耕耘过的土地。"),
    say("旁白", "靠着联盟的“便携式消杀设备”，联军已经恢复了海涯行省一半的土地。"),
    say("旁白", "东方军团在这里的指挥官，是飞艇指挥官利乌姆万夫长。"),
    say("旁白", "能看出来火炬颓势的不只是联盟，军团的指挥官同样能看得出来。"),
    say("旁白", "为了在瓜分战利品的时候拿到更多的筹码，他们必须控制更多的地盘！"),
  ],
  victoryDialogues: [
    say("旁白", "各路人马在前线各显神通，只有火炬在疲于奔命中挨揍。"),
    say("旁白", "俯瞰着支离破碎的前线，立在虚空之中的人皇双目圆瞪，切齿欲碎。"),
    say("人皇", "死吧……都给我去死！"),
    say("旁白", "然而却无人能听见他的吼声。"),
    say("旁白", "快的话一个星期，慢的话最多也就半个月，登陆部队就能完成与北线大部队的会师。"),
  ],
  events: [
    // 790：征服者矛头和上万名克隆人，追着后方炮兵的曲射火力往前冲
    {
      id: "evt-hv-barrage", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "远处的炮声还在轰鸣着，燃烧的钢铁不断从空中坠落，就好像一场下不完的雨。"),
        say("旁白", "一百二十辆“征服者”坦克组成了进攻的矛头，朝着后方炮兵曲射火力的间隙倾泻着凶猛的火力。"),
        say("旁白", "上万名克隆人步兵抱着开膛者步枪，追着那漫天飞舞的曳光咆哮着冲锋。"),
      ],
      bombard: { coords: BARRAGE, damage: 40, targetFactions: ["torch"] },
    },
    // 790：大蘑菇挤出墨绿色的孢子云，被炸残的行尸和尸狗爬起来回血，它自己瘪了一圈
    {
      id: "evt-hv-spores", trigger: "turn", turn: 2,
      dialogues: [
        { ...say("旁白", "遍体鳞伤的“大蘑菇”肥硕的身躯如同伞一样鼓动，挤出一团团墨绿色的孢子云雾。"), ifAlive: [SHROOM] },
        say("旁白", "与孢子接触的菌变体踉跄着从弹坑里爬起，被炸残了的肢体以肉眼可见的速度愈合着。"),
        say("旁白", "尤其是“行尸”和“尸狗”！仅仅是吸了一口，便挣扎着扭曲的身子活了过来。"),
        { ...say("旁白", "那个释放出孢子的“大蘑菇”，却像是枯萎了似的瘪了一圈。"), ifAlive: [SHROOM] },
      ],
      spawnUnits: RISEN,
      difficultySpawns: {
        veteran: [foe("hv-risen-v", "crawler_swarm", 5, 6, 0.8)],
        hardcore: [foe("hv-risen-h1", "zombie_mutant", 10, 6, 0.5), foe("hv-risen-h2", "crawler_swarm", 7, 5, 0.8)],
      },
      bombard: { coords: [], damage: 60, targetUnitUids: [SHROOM], targetFactions: ["torch"] },
    },
    // 790：克隆人小队咬了上去，大蘑菇中了数枪、奄奄一息，身子裂开伸出触须
    {
      id: "evt-hv-bayonet", trigger: "turn", turn: 3,
      dialogues: [
        { ...say("旁白", "正在冲锋的克隆人小队立刻咬了上来，那大蘑菇身上中了数枪，奄奄一息。"), ifAlive: [SHROOM] },
        { ...say("旁白", "它的身子猛地向外裂开了一道近一米宽的裂口！十数根触须迅猛地钻出裂口！"), ifAlive: [SHROOM] },
        { ...say("旁白", "那只能释放治疗孢子的大蘑菇已经倒在了地上，旁边的行尸和尸狗也纷纷被按倒在地。"), ifDead: [SHROOM] },
      ],
      bombard: { coords: [], damage: 90, targetUnitUids: [SHROOM], targetFactions: ["torch"] },
    },
    // 790：爬行者冲上来，短兵相接；坦克炮支援，战线一步步往前推
    {
      id: "evt-hv-crawlers", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "一名爬行者冲了上来，但很快便被一发迎面飞来的坦克炮弹轰成了碎片。"),
        say("旁白", "双方展开了短兵相接的厮杀。"),
        say("旁白", "他们跨越上万公里的荒漠来到这片陌生的土地，只为这最后一刻的燃烧。"),
        say("旁白", "他们不断的倒下，却没有人后退。"),
      ],
      spawnUnits: CRAWLERS,
      difficultySpawns: {
        veteran: [foe("hv-crawler-v", "crawler_swarm", 4, 8)],
        hardcore: [foe("hv-crawler-h1", "crawler_swarm", 11, 8), foe("hv-crawler-h2", "crawler_swarm", 6, 9)],
      },
    },
    // 790：消杀小组跟了上来；培养罐里的子实体合成 B 型菌株，灭杀 J 型菌株
    {
      id: "evt-hv-purge", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "在他们的身后，穿着重型防护服的士兵背着圆柱形的金属罐子，手持消杀喷头，缓慢地向前推进着。"),
        say("旁白", "时不时会有人停下脚步，从地上捡一些尸块扔进身后的罐子里。"),
        say("旁白", "每一只培养罐中都储存有一只“子实体”，可以源源不断地合成B型菌株。"),
        say("旁白", "完成灭杀J型菌株的使命之后，B型菌株便会自然的消失。"),
      ],
      spawnUnits: purge,
    },
    // 790：无人机的镜头拉远——压上来的是东方军团整整十支万人队；东边是联盟的战线
    {
      id: "evt-hv-ten", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "无人机的镜头随着弹烟和孢子云逐渐拉远，密密麻麻的人影遍布了整片旷野。"),
        say("旁白", "正在发起进攻的不只是一支万人队，而是来自东方军团的整整十支万人队！"),
        say("旁白", "而就在军团战线的东边，联盟控制的战线上厮杀更为激烈。"),
      ],
    },
    // 790：人皇把意识投射到前线的进化体身上，想扭转败局
    {
      id: "evt-hv-emperor", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "敌人太多了！人皇才刚完成东边的部署，西边冒出来好几万人。"),
        say("旁白", "他不断将意识投射到前线的进化体身上，亲临前线厮杀，试图扭转败局。"),
      ],
      spawnUnits: evolved,
    },
  ],
};

// 借用别的兵种数值的部队换上自己的兵牌和名字
export const STAGE_LEG_HEAVEN_213: ScenarioDef = dressUnits(STAGE_LEG_HEAVEN_213_BASE, [
  { uids: [PURGE], art: "purge_team", label: "消杀小组" },
  { uids: HOUNDS, art: "corpse_hound", label: "尸狗" },
  { uids: [SHROOM], art: "big_mushroom", label: "“大蘑菇”" },
  { uids: [EVOLVED], art: "renhuang_evolved", label: "人皇的进化体" },
]);
