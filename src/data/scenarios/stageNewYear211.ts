import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, looksFromMap, withLooks, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 224~227 章：211 年最后一天夜里，嚼骨部落百夫长灰狼带一百五十人夜袭长久农庄（224）。
// 老警卫吉祥吹哨报警，警卫在北墙上挡不住，扳手下令退进北门后面盖到二层的宿舍楼死守；
// 北门被炸开，尾巴、斯斯从南边冲上来，存档点里九十多台休眠舱齐刷刷打开，泉水分两组反击（225）。
// 灰狼压上最后四个十人队、提前打出信号弹，蚊子他们的履带轻卡从东边缓坡用四联装机炮把北门外扫平；
// 南边楚光的卡车撞上王陀的伏兵，王陀当场投降；灰狼走到北门投降，供出远溪镇的千人队（226）。
// 227 的善后（伤亡、吕北和吉祥的哨子、元旦清晨的葬礼）写进胜利对白。
// 北面是灰狼来的雪原，南面是通往前哨基地的公路。
const MAP = [
  "F.F..F..R..F..FF", // 0 雪原，公路往北通向灰狼藏身的废弃城镇
  ".F......R....F..", // 1 被雪埋住的战壕
  "..F.....R.......", // 2 北墙根下；东边缓坡(14,2)
  "FF.uuuuuCuuuuu.F", // 3 北墙，北墙大门(8,3)，塔楼(11,3)
  "...u.uu.R....u..", // 4 门里的工地和砖垛
  "...u..u.C....u..", // 5 未完工的宿舍楼(8,5)
  "...u.......C.u..", // 6 警卫驻地(11,6)
  "...u..C......u.F", // 7 存档点(6,7)：一百台休眠舱
  "F..uuuuuCuuuuu..", // 8 南墙，南墙大门(8,8)
  "..F.....R..F....", // 9 南边公路
  "F.F..F..R....F.F", // 10 往南十公里是前哨基地
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

// 地图画面：农庄一圈混凝土围墙（北墙、南墙和东西两侧），北墙、南墙正中是铁门，北墙东段有一座塔楼
const LOOKS = {
  ...looksFromMap(MAP, "u", "wall", { rows: [3, 3], cols: [3, 13] }),
  ...looksFromMap(MAP, "u", "wall", { rows: [8, 8], cols: [3, 13] }),
  ...looksFromMap(MAP, "u", "wall", { rows: [4, 7], cols: [3, 3] }),
  ...looksFromMap(MAP, "u", "wall", { rows: [4, 7], cols: [13, 13] }),
  "8,3": "gate", "8,8": "gate", "11,3": "tower",
} as const;

const GATE = ax(8, 3);
const DORM = ax(8, 5);
const SAVE_POINT = ax(6, 7);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  // 三米高的混凝土北墙，正中是铁门（225）
  { ...site(8, 3, "北墙大门", "alliance", true), ...noIncome },
  // 北门里正对着工地，宿舍楼本来给流民住，因为暴雪才盖到第二层（225）
  { ...site(8, 5, "未完工的宿舍楼", "alliance", true), ...noIncome },
  // 离南门最近的一栋房子，放着一百台休眠舱，玩家平时在这里下线（224）
  { ...site(6, 7, "存档点", "alliance", true), ...noIncome },
  { ...site(11, 6, "长久农庄 · 警卫驻地", "alliance"), ...noIncome },
  { ...site(8, 8, "南墙大门", "alliance"), ...noIncome },
];
// 墙外北边是掠夺者摸上来的雪原；围墙以内和南边公路归我们
const startOwner = (_col: number, row: number) => (row <= 2 ? "raiders" : "alliance");
const CITY_LEVEL: Record<string, 1 | 2 | 3> = { "存档点": 2, "长久农庄 · 警卫驻地": 2 };

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });

// 驻地警卫三十七人，多是刚检阅完的新兵（用小镇卫兵）；扳手穿着“五式”外骨骼带人冲上围墙（225）
const SENTRY = "ny-sentry";
const LVBEI = "ny-lvbei";
const guards = [
  u("ny-banshou", "graycoat_infantry", "alliance", 9, 3, "banshou"),
  u("ny-guard-w", "town_guard", "alliance", 6, 3),
  // 塔楼上的哨兵：一轮交火就倒下两人
  u(SENTRY, "town_guard", "alliance", 11, 3, undefined, 0.6),
  // 吕北刚换岗下墙，去喝管理者送来的疙瘩汤
  u(LVBEI, "graycoat_infantry", "alliance", 8, 4, "lvbei"),
  u("ny-guard-c", "town_guard", "alliance", 10, 5),
  // 尾巴和斯斯开补给车刚到，听见哨声就往北跑（224）
  u("ny-weiba", "graycoat_infantry", "alliance", 9, 7, "weiba"),
  u("ny-sisi", "graycoat_infantry", "alliance", 10, 7, "sisi"),
];

// 打头阵的十支十人队：跟着狮牙一路从河谷行省中部杀过来，装备军团的武器和轻机枪（老兵）；
// 短发的十夫长拔出手枪冲在最前面（225）
const vet = (uid: string, col: number, row: number) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, 2);
const raiders = [
  vet("ny-shorthair", 8, 2),
  vet("ny-r1", 5, 2), vet("ny-r2", 6, 2), vet("ny-r3", 7, 1), vet("ny-r4", 9, 1), vet("ny-r5", 10, 2),
  vet("ny-r6", 11, 2), vet("ny-r7", 12, 1), vet("ny-r8", 4, 1), vet("ny-r9", 13, 1),
];

// 225：北门炸开，后面的人跟着涌进来
const BREACH = ["ny-g1", "ny-g2"];
const breach = [vet(BREACH[0], 7, 2), vet(BREACH[1], 9, 2)];

// 225：灰狼让心腹王陀（觉醒者）带一队人沿东侧绕到南门外埋伏，等守军从门里出来再打
const WANGTUO = "ny-wangtuo";
const WT_RPG = "ny-wt-rpg";
const ambush = [
  hold(u(WANGTUO, "raider_mob", "raiders", 11, 9, undefined, 1, 2), 1, ax(11, 10)),
  hold(u(WT_RPG, "raider_mob", "raiders", 12, 10), 1, ax(11, 10)),
];

// 225：存档点里九十多台休眠舱齐刷刷打开；泉水点出二十人编成两组
const PODS = ["ny-quanshui", "ny-zhandilao", "ny-guntong", "ny-players"];
const pods = [
  u(PODS[0], "graycoat_infantry", "alliance", 7, 7, "quanshui"),
  u(PODS[1], "graycoat_infantry", "alliance", 6, 6, "zhandilao"),
  u(PODS[2], "scavenger_militia", "alliance", 5, 7),
  u(PODS[3], "scavenger_militia", "alliance", 7, 6),
];

// 225：灰狼压上最后四个十人队，四十多人摸向北门
const FORTY = ["ny-f1", "ny-f2", "ny-f3"];
const forty = [
  u(FORTY[0], "raider_mob", "raiders", 7, 0),
  u(FORTY[1], "raider_mob", "raiders", 9, 0),
  u(FORTY[2], "raider_mob", "raiders", 10, 1),
];

// 225~226：套橡胶履带的轻卡从东边冲上缓坡，车厢上驮着四联装机炮；莱文开车，蚊子和厕索抢炮位。
// 边缘划水、工地少年与砖、负债大眼也在车上
const EAST = ["ny-wenzi", "ny-bianyuan", "ny-gongdi"];
const east = [
  u(EAST[0], "armed_pickup", "alliance", 14, 2, "wenzi"),
  u(EAST[1], "graycoat_infantry", "alliance", 15, 2, "bianyuan"),
  u(EAST[2], "graycoat_infantry", "alliance", 14, 3),
];

// 226：楚光坐卡车从南边公路赶来，撞上了王陀的伏兵
const SOUTH = ["ny-chuguang", "ny-cg-truck"];
const south = [
  u(SOUTH[0], "graycoat_infantry", "alliance", 8, 10, "chuguang"),
  u(SOUTH[1], "armed_pickup", "alliance", 8, 9),
];

// 机炮扫过的北门外雪地和门口
const KILL_ZONE = [ax(6, 2), ax(7, 2), ax(8, 2), ax(9, 2), ax(10, 2), ax(7, 1), ax(8, 1), ax(9, 1), ax(10, 1),
  ax(7, 0), ax(8, 0), ax(9, 0), ax(7, 3), ax(8, 3), ax(9, 3)];

export const STAGE_NEWYEAR_211: ScenarioDef = {
  ...blueprint212("all-211-newyear"), width: 16, height: 11,
  // 长久农庄在清泉北郊雪原，和冬柳营地、电池厂同一片地区
  mapArtOrder: 3,
  mapLight: "night",
  hostileFactions: ["raiders"],
  factionLabels: { raiders: "嚼骨部落 · 灰狼部" },
  // 掠夺者的人都写在剧情里：十支队打头阵，王陀绕后，最后四队压上来
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["banshou", "lvbei", "weiba", "sisi", "quanshui", "zhandilao", "wenzi", "bianyuan", "chuguang"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 12,
  tiles: withLooks(buildScenarioGrid(16, 11, "alliance", "raiders", brushes, startOwner), LOOKS)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...guards, ...raiders],
  difficultyUnits: {
    veteranOnly: [vet("ny-vb-1", 4, 2), vet("ny-vb-2", 13, 2), vet("ny-vb-3", 6, 1), vet("ny-vb-4", 3, 2)],
    hardcore: [vet("ny-hb-1", 4, 2), vet("ny-hb-2", 13, 2), vet("ny-hb-3", 6, 1), vet("ny-hb-4", 3, 2), vet("ny-hb-5", 14, 1),
      vet("ny-hb-6", 10, 0)],
  },
  objectives: [
    { id: "obj-ny-save", type: "survive", text: "守住存档点（失守即失败），直到击退入侵者",
      targetCoords: [SAVE_POINT], untilEventIds: ["evt-ny-wolf"] },
    { id: "obj-ny-gate", type: "capture", text: "援军赶到后夺回北墙大门，切断掠夺者的退路",
      targetCoords: [GATE], afterEventIds: ["evt-ny-aa"] },
    { id: "obj-ny-dorm", type: "survive", text: "最后宿舍楼还在警卫手里", targetCoords: [DORM],
      untilEventIds: ["evt-ny-wolf"], optional: true },
    { id: "obj-ny-forty", type: "eliminate", text: "夺回北墙大门之前，打垮灰狼最后压上来的四个十人队", targetUnitUids: FORTY, optional: true },
  ],
  introDialogues: [
    say("旁白", "211年最后一天，嚼骨部落百夫长灰狼带一百五十人，冒雪摸到了长久农庄北边。"),
    say("旁白", "斥候盯了一天炊烟，说围墙里最多七八十人。拿下这里，就敲开了清泉市北郊的门。"),
    say("旁白", "除夕夜，十公里外的前哨基地在庆新年。农庄只有三十多名警卫，年轻的吕北还在北墙站岗。"),
    say("旁白", "老警卫吉祥来换岗，让吕北下去喝管理者送来的疙瘩汤。他想烤烤手，却把墙垛上的油灯碰了下去。"),
    say("旁白", "他骂了声倒霉，忽然顿住，抓起望远镜——月光下的雪地上，一道道人影正在逼近。"),
    say("旁白", "吉祥抓起脖子上的哨子用尽全力吹响，朝墙外开了一枪：“敌袭！”"),
    say("旁白", "南边，玩家尾巴和斯斯刚把补给车开到农庄，北边就响起了密集的枪声。"),
    say("sisi", "听这枪声，对面至少五十人……不，也许有一百？尾巴，怎么说？"),
    say("weiba", "斯！冲！"),
    say("旁白", "玩家嗷嗷芝麻糊跑进南门边的存档点，躺进休眠舱下线，在论坛上发帖喊人。"),
    say("旁白", "全服公告：掠夺者袭击长久农庄。失败条件：存档点被摧毁。胜利条件：击退入侵者！"),
  ],
  victoryDialogues: [
    { ...say("旁白", "南门口，灰狼看见了抱头蹲着的王陀。两人四目相对，都尴尬地别开了脸。"), ifAlive: [WANGTUO] },
    say("旁白", "审讯得知：北面二十公里的远溪镇驻着千夫长狮牙的部队，约一千五百人。"),
    say("旁白", "东北面的黑蛇约一千多人，载具很多，可能还有一辆军团的坦克。"),
    say("瓦努斯", "您正北边的敌人，恐怕不是派来建桥头堡的先遣队。"),
    say("旁白", "战报：警卫三十七人，阵亡二十五人、重伤四人；参战玩家二百二十一人，阵亡四人；歼敌一百零七人。"),
    say("旁白", "扳手外骨骼的防弹板碎了。他低着头向楚光道歉，说把管理者配的装备弄坏了。"),
    say("chuguang", "把头抬起来，你已经做得很好了。装备坏了可以修、可以换，但命只有一条。"),
    say("旁白", "吕北肚子中了两枪，好友用治疗针救回了他。他在停尸的空地找到吉祥，把一只饭盒放在老人脸旁。"),
    say("旁白", "老人嘴里还咬着那只哨子。吕北轻轻把它取下，放进大衣唯一没破的兜里。"),
    say("lvbei", "谢谢。我会替你保管好的。"),
    say("旁白", "元旦清晨，全体警卫在北门口列队，朝天鸣了三枪。"),
  ],
  events: [
    // 225：墙上、塔楼上执勤的警卫不到四人，一轮交火就付出了两具尸体；燃烧瓶把围墙分成几段
    {
      id: "evt-ny-wall", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "掠夺者从雪里暴起扑向北墙。墙上执勤的警卫不到四人，一轮交火就倒下两个。"),
        say("旁白", "燃烧瓶砸上围墙，大火把防线截成几段。警卫队长扳手穿着外骨骼带人顶了上去，甩出手雷。"),
      ],
      bombard: { coords: [ax(11, 3)], damage: 40, targetFactions: ["alliance"] },
    },
    // 225：铁拳轰穿了铁门，掠夺者冲上来安放炸药；扳手下令后撤，把人放进来打
    {
      id: "evt-ny-charge", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "一发“铁拳”把北边铁门轰穿了个大洞，掠夺者趁势冲上来安放炸药。"),
        say("旁白", "负伤的警卫靠着墙垛大喊：“长官！他们在门口放炸药！他们的火力太猛了！”"),
        say("banshou", "所有人后撤！把这帮畜生放进来打！"),
        say("旁白", "北门里是一片工地，砖垛后面是盖到第二层的宿舍楼。用来当掩体，再合适不过。"),
      ],
      bombard: { coords: [GATE], damage: 30, targetFactions: ["alliance"] },
    },
    // 225：警卫刚从墙上撤下，北门整个被炸飞；灰狼觉得赢定了，派王陀去南门外埋伏
    {
      id: "evt-ny-gate", trigger: "turn", turn: 3, unlessEventIds: ["evt-ny-wolf"],
      dialogues: [
        say("旁白", "警卫刚撤下，轰隆一声，北门连着积雪一起被炸飞。掠夺者嚎叫着冲了进来。"),
        say("旁白", "一公里外，灰狼放下望远镜：“一群弱鸡。”"),
        say("旁白", "他派心腹觉醒者王陀带十人队沿东侧绕到南门外埋伏：“等他们从门里出来再打。”"),
      ],
      seizeTiles: { coords: [GATE], faction: "raiders" },
      bombard: { coords: [GATE], damage: 60, targetFactions: ["alliance"] },
      spawnUnits: [...breach, ...ambush],
    },
    // 225：掠夺者抢下宿舍楼侧面的楼梯往上扔手雷，尾巴从黑暗里杀出来
    {
      id: "evt-ny-stairs", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "掠夺者抢下宿舍楼侧面的楼梯，朝楼上甩进手雷。楼上的枪声一下停了。"),
        say("weiba", "啊哒哒哒哒哒——！"),
        say("旁白", "尾巴从暗处冲出来，边扫射边给子弹配音。楼下掠夺者以为援军到了，慌忙找掩体。"),
        say("weiba", "可恶！要是尾巴的熊在这里！"),
        say("sisi", "斯斯觉得，那样恐怕会更糟糕哦。……不过你看存档点那边，援军已经来了。"),
      ],
      bombard: { coords: [DORM], damage: 30, targetFactions: ["alliance"] },
    },
    // 225：存档点里九十多台休眠舱打开，泉水点出二十人：A组增援宿舍楼，B组贴东墙绕去北门
    {
      id: "evt-ny-pods", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "南边的存档点里，九十多台休眠舱齐刷刷打开了。"),
        say("滚筒洗头机", "MMP，老子正在吃午饭呢！策划是没有家人吗？？？"),
        say("zhandilao", "哈哈哈，我也在吃饭！家里包了饺子，刚吃一盘，群里就喊来活儿了！"),
        say("zhandilao", "泉水呢？狗曰的泉水赶紧带队！"),
        say("quanshui", "淦！你特么就这么跟你爹说话？"),
        say("quanshui", "A组跟着战地佬去前线刚枪，增援烂尾楼的NPC！"),
        say("quanshui", "B组跟着我，贴着东墙绕后，目标北门，切断他们的退路！"),
      ],
      spawnUnits: pods,
    },
    // 225：半小时还没打完，灰狼压上最后四个十人队，毙了两个逃兵，提前打出狮牙给的信号弹
    {
      id: "evt-ny-flare", trigger: "turn", turn: 6, unlessEventIds: ["evt-ny-wolf"],
      dialogues: [
        say("旁白", "半小时过去，农庄里的枪声非但没停，反而越来越密。灰狼看见逃兵从北门跑了出来。"),
        say("旁白", "他枪毙两个逃兵，让最后四个十夫长带四十多人压上去，提前打出狮牙给的求援信号弹。"),
      ],
      spawnUnits: forty,
    },
    // 225~226：履带轻卡冲上东边缓坡，四联装机炮把北门外扫平
    {
      id: "evt-ny-aa", trigger: "turn", turn: 7,
      dialogues: [
        say("旁白", "夜幕里亮起两盏车灯。一辆套着履带的轻卡冲上东边缓坡，车厢上驮着四联装机炮。"),
        say("旁白", "炮口放平。几十发高爆弹泼向北门外，刚压上来的四十多个掠夺者瞬间倒了一片。"),
        say("wenzi", "哈哈哈！牛逼！666！这机炮也太爽——不对，也太特么破坏平衡性了！不削一刀合理吗？"),
        say("亚儿我要上厕索", "滚蛋！你特么赶紧下来，该换老子上了！"),
        say("负债大眼", "男人不能说……不行！我有点晕车，好兄弟等一下，刚才吃太多——呕！"),
        say("bianyuan", "兄弟们冲！目标北门，速度抢点，咱们和前线的弟兄们来个前后夹攻！"),
      ],
      bombard: { coords: KILL_ZONE, damage: 55, targetFactions: ["raiders"], targetUnitUids: FORTY },
      spawnUnits: east,
    },
    // 226：楚光的卡车开上南边公路，车顶机枪打倒了扛筒子的人；王陀撞上楚光的动力装甲，当场投降
    {
      id: "evt-ny-south", trigger: "turn", turn: 7,
      dialogues: [
        { ...say("旁白", "南边公路上又亮起车灯。车顶机枪一阵扫射，打倒了王陀身边扛火箭筒的人。"), ifAlive: [WT_RPG] },
        { ...say("旁白", "王陀扛起火箭筒绕反斜坡猛冲，迎面撞上一台手握战锤的动力装甲。"), ifAlive: [WANGTUO] },
        { ...say("旁白", "他当场丢下火箭筒，双手举过头顶跪在雪里：“投降！我投降！”"), ifAlive: [WANGTUO] },
        { ...say("chuguang", "好家伙，都冲到这儿了……怎么就投了？"), ifAlive: [WANGTUO] },
        { ...say("旁白", "楚光的卡车开到了南门。路边埋伏的掠夺者，已经被收拾干净了。"), ifDead: [WANGTUO] },
      ],
      bombard: { coords: [], damage: 400, targetUnitUids: [WT_RPG] },
      surrenderUnitUids: [WANGTUO],
      spawnUnits: south,
    },
    // 226：北门夺回来，灰狼举着双手走过来投降；扳手让人带他去见管理者
    {
      id: "evt-ny-wolf", trigger: "capture", coord: GATE, afterEventIds: ["evt-ny-aa"],
      dialogues: [
        say("旁白", "北门外的雪被血浸红了。灰狼高举双手，迎着车灯一步步走了过来。"),
        say("旁白", "他站在灯下开口：“我投降。远溪镇驻着一支千人队，我只是个佣兵。给条生路，或许能帮你们赢。”"),
        say("banshou", "带他去见管理者大人。"),
      ],
      surrenderFactions: ["raiders"],
      surrenderLog: "{n} 支掠夺者扔下武器投降",
    },
  ],
};

export {
  BREACH as STAGE_NEWYEAR_BREACH, FORTY as STAGE_NEWYEAR_FORTY, PODS as STAGE_NEWYEAR_PODS,
  EAST as STAGE_NEWYEAR_EAST, SOUTH as STAGE_NEWYEAR_SOUTH,
};
