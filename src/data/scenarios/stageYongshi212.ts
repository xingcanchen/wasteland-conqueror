import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 393~394 章：拿到血清两天后的雾晨，白熊骑士团按收音机的指示去街口交货。
// 等在那里的是一只被咬断四肢的小死爪——永氏拿它试毒；它挨了一针就死了（393）。
// 两层楼高、挂着铁链的永氏从雾里走出来，要她们替它注射、再去杀 79 号避难所里的管理者，报酬是“进化”。
// 芝麻糊把两枚手榴弹扔进它嘴里，炸烂的下巴转眼长了回去（393）。
// 斯斯在一公里外用 37mm 重骑枪打中它；战地佬呼叫的三发 100mm 炮弹落下，血清炸碎，打掉它半管血（393~394）。
// 永氏唤出十几个孩子；死亡兵团二百七十人从雾里冲出来，一小时血战（394）。
// 永氏被铁链拴在街心，斯斯用斧头砍下它的头，留给战地佬回去换百夫长；斯斯拿到了它的那部分权限（394）。
const MAP = [
  "u.uF.uu.Ru.uuF.u", // 0
  ".uu.R..uR.uu..u.", // 1
  "uu..RuuuRuu.uCu.", // 2  死爪的巢穴(13,2)
  ".u.uR...R..uu.uu", // 3
  "u..uRuu.Ruu..u..", // 4
  "RCRRRRRRCRRRRRRR", // 5  香菱镇图书馆(1,5)　约定的街口(8,5)
  "u..uRuu.Ruu.u..u", // 6
  ".uu.R...R.uu.uu.", // 7
  "uu..Ru.uRu..u..u", // 8
  ".u.uR.uuR.uu.u.F", // 9
  "u.uu.Ru.Ru..uF.u", // 10
];
const TERRAIN: Record<string, TerrainType> = { F: "forest", ".": "plains", u: "ruins", C: "city", R: "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const LIBRARY = ax(1, 5);
const MEET = ax(8, 5);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(1, 5, "香菱镇 · 市立图书馆", "alliance", true), ...noIncome },
  { ...site(8, 5, "约定的街口", "mutants"), ...noIncome },
  { ...site(13, 2, "死亡之爪的巢穴", "mutants"), ...noIncome },
];
// 图书馆周围是香菱镇的地盘，再往东都是那头死爪的领地
const startOwner = (col: number) => (col <= 3 ? "alliance" : "mutants");

const claw = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 1) => u(uid, "wild_deathclaw", "mutants", col, row, undefined, 1, vet);

// 赴约的白熊骑士团：骑着肉肉的尾巴，和提着血清箱的芝麻糊（393）
const WEIBA = "yz-weiba";
const ZHIMAHU = "yz-zhimahu";
const bears = [
  u(WEIBA, "exo_infantry", "alliance", 6, 5, "weiba"),
  u(ZHIMAHU, "graycoat_infantry", "alliance", 7, 5),
];
// 永氏拿来试毒的那只小死爪：四肢和半截尾巴被咬断，双眼被戳瞎（393）
const JUVENILE = "yz-juvenile";
const juvenile = { ...u(JUVENILE, "wild_deathclaw", "mutants", 8, 5, undefined, 0.1), anchor: { ...MEET, radius: 0 } };
// 永氏：两层楼高，身上挂满铁链（393）
const YONGSHI = "yz-yongshi";
const yongshi = u(YONGSHI, "deathclaw_matriarch", "mutants", 10, 5, undefined, 1, 3);
// 它的孩子：个头比垃圾君稍大。战后图书馆天井里摆了十七只（394）
const BROOD = ["yz-brood-1", "yz-brood-2", "yz-brood-3", "yz-brood-4", "yz-brood-5", "yz-brood-6"];
const brood = [
  claw(BROOD[0], 11, 4), claw(BROOD[1], 11, 6), claw(BROOD[2], 12, 5), claw(BROOD[3], 10, 3),
  claw(BROOD[4], 10, 7), claw(BROOD[5], 13, 5),
];
// 死亡兵团二百七十人：先一步出发，埋伏在街口四周的雾里（394）
const BIANYUAN = "yz-bianyuan";
const SISI = "yz-sisi";
const DEATH = [BIANYUAN, "yz-death-1", "yz-death-2", "yz-death-3", "yz-death-4", "yz-death-5", "yz-death-6", "yz-death-7", "yz-death-8", "yz-kv-1", "yz-kv-2", "yz-death-9", "yz-death-10"];
const death = [
  u(BIANYUAN, "graycoat_infantry", "alliance", 5, 5, "bianyuan"),
  u(DEATH[1], "graycoat_infantry", "alliance", 5, 4),
  u(DEATH[2], "graycoat_infantry", "alliance", 5, 6),
  u(DEATH[3], "graycoat_infantry", "alliance", 6, 3),
  u(DEATH[4], "graycoat_infantry", "alliance", 6, 7),
  u(DEATH[5], "graycoat_infantry", "alliance", 7, 2),
  u(DEATH[6], "graycoat_infantry", "alliance", 7, 8),
  u(DEATH[7], "graycoat_infantry", "alliance", 4, 3),
  u(DEATH[8], "graycoat_infantry", "alliance", 4, 7),
  u(DEATH[9], "exo_infantry", "alliance", 6, 4),
  u(DEATH[10], "exo_infantry", "alliance", 6, 6),
  u(DEATH[11], "graycoat_infantry", "alliance", 4, 4),
  u(DEATH[12], "graycoat_infantry", "alliance", 4, 6),
];
// 斯斯：跳伞后赶了二十多公里，在一公里外的高楼上架起 37mm 重骑枪（393~394）
const sisi = u(SISI, "exo_infantry", "alliance", 3, 8, "sisi");

export const STAGE_YONGSHI_212: ScenarioDef = {
  ...blueprint212("all-212-yongshi"), width: 16, height: 11,
  mapArtOrder: 8,
  hostileFactions: ["mutants"],
  factionLabels: { mutants: "永氏和它的孩子们" },
  // 香菱镇不是我们的据点：不能征兵。阵亡的玩家三天后在曙光城复活，这一仗里回不来
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["weiba", "bianyuan", "sisi"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 10,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, startOwner)
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: 2 as const } : t)),
  units: [...bears, juvenile],
  objectives: [
    { id: "obj-yz-library", type: "survive", text: "别让死爪冲进香菱镇的图书馆（失守即失败）",
      targetCoords: [LIBRARY], wholeBattle: true },
    { id: "obj-yz-yongshi", type: "eliminate", text: "赶在雾散之前放倒永氏",
      targetUnitUids: [YONGSHI], afterEventIds: ["evt-yz-fog"] },
    { id: "obj-yz-brood", type: "eliminate", text: "一个孩子也别放跑", targetUnitUids: BROOD, afterEventIds: ["evt-yz-charge"], optional: true },
  ],
  introDialogues: [
    say("旁白", "两天后的清晨，瑞谷市起了大雾，能见度不到百米。白熊骑士团带着那箱血清去了约定的街口。"),
    say("旁白", "等在那里的不是人，是一只刚过幼年期的死亡之爪。四肢被咬断，双眼被戳瞎，只剩半条命。"),
    say("旁白", "收音机里的声音不再掩饰兴奋：“别担心，那家伙是无害的……它已经没有力气咬你们了。”"),
    say("旁白", "“带着箱子走过去，取出左上角的那支血清，给那头畜生打一针就好。”它在拿这只小的试毒。"),
    say("旁白", "论坛上早把它的底细扒了个干净。死亡兵团二百七十人先一步出发，埋伏在街口四周的雾里。"),
    say("旁白", "升任十夫长的战地气氛组带着狩猎队也在附近。飞艇许诺给狩猎队的增援，只有三发100mm炮弹。"),
  ],
  victoryDialogues: [
    say("旁白", "一小时后，街道重归寂静。永氏趴在街心，铁链挂住了废车和路灯，伤口不再愈合。"),
    say("旁白", "“放过我，我可以帮你们变强……难道你们不渴望拥有更强的力量吗？”"),
    say("sisi", "强大有很多种……我们对于强大的理解不同罢了。"),
    say("旁白", "“你不是死了吗？！”三天前，它亲眼看着这个女人读完最后一篇日志，对着太阳穴扣了扳机。"),
    say("sisi", "让你失望了，不过你也不需要想那些麻烦的事情了……结束了。"),
    say("weiba", "喔！交给你了斯！记得别把头弄坏了就行！我答应战地老兄了，把这家伙的狗头留给他！"),
    say("sisi", "放心……我会把它脑袋完整弄下来的。这把斧头可是专门为你准备的！"),
    say("负债大眼", "说起来……我都忘了问，那个B计划到底是什么？"),
    say("bianyuan", "B计划……就是没有计划。"),
    say("工地少年与砖", "没错了，要什么计划，干就是完了！"),
    say("zhandilao", "靠，你们死了多少人？……你们的战损还是一如既往的高啊……"),
    say("bianyuan", "咳，大家比较莽……不过不碍事儿，能赢就行。"),
    say("旁白", "战地气氛组把百来公斤的头颅拎上肩，走进了变薄的雾里。拿它回去，能换个百夫长当当。"),
    say("旁白", "图书馆的天井里摆着十七只死亡之爪，还有永氏没了脑袋的尸体。香菱街的镇长吴涛看了很久。"),
    say("sisi", "虽然不知道是什么情况，但我好像拿到了一部分属于那家伙的权限。"),
    say("旁白", "香菱镇的两三百人搬进了79号避难所腾空的大厦，等战争结束再回来。"),
  ],
  events: [
    // 393：给那只小死爪打了一针，它不到一分钟就死了
    {
      id: "evt-yz-inject", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "芝麻糊把针管扎进那半截肩膀。小死爪触电似的弹起又摔倒，不到一分钟就没了呼吸和心跳。"),
        say("旁白", "收音机里一阵低笑：“哈哈哈……没什么，很好！”然后那头没了声音。"),
      ],
      bombard: { coords: [], damage: 9999, targetFactions: ["mutants"], targetUnitUids: [JUVENILE] },
    },
    // 393：永氏现身，开价“进化”；芝麻糊的两枚手榴弹
    {
      id: "evt-yz-fog", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "晨雾里走出一头两层楼高的死亡之爪，身上挂满了铁链。它开口说了人话。"),
        say("旁白", "“并非所有的生灵都能承受进化的恩泽。那只小家伙被透支了全部的潜力，死掉很正常。”"),
        { ...say("weiba", "我giao……超大号垃圾君。"), ifAlive: [WEIBA] },
        say("芝麻糊", "你是……永氏？"),
        say("旁白", "它懒得再编借口了：“现在，帮我注射血清。”"),
        say("旁白", "“之后帮我弄死79号避难所里的那头畜生。报酬是……进化。你们将成为这颗星球上最强大的生物。”"),
        { ...say("weiba", "呃，抱歉……我还是觉得熊更可爱一点。"), ifAlive: [WEIBA] },
        { ...say("肉肉", "唔……我忽然觉得当一只熊也挺好。"), ifAlive: [WEIBA] },
        say("旁白", "它压低头颅，张开了血盆大口。芝麻糊摸出两枚缩短了引信的手榴弹，扔了进去。"),
        say("旁白", "炸烂的下巴像爬满了蚯蚓，转眼就愈合了。“我给过你机会，而你却偏偏愚蠢地选择了拒绝……”"),
      ],
      spawnUnits: [yongshi],
    },
    // 393~394：斯斯的一枪，和战地佬呼叫的三发 100mm 炮弹
    {
      id: "evt-yz-shot", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "“永别了——”话没说完，浓雾里火光一闪。一枚37mm穿甲燃烧弹跨过一公里，打在了它的屁股上。"),
        { ...say("weiba", "喔！斯！干的漂亮！"), ifAlive: [WEIBA] },
        say("sisi", "B计划——快躲开！"),
        say("旁白", "钢铁之心号照着战地佬报上的坐标，打出三发100mm高爆弹。雾太大，炮手什么也看不见。"),
        say("旁白", "它的眼睛被弹片戳瞎，脊柱被打穿，那箱血清也炸得稀碎。伤口还在愈合，可它被彻底激怒了。"),
        say("旁白", "“我要撕碎你们！”十几道佝偻的身影从雾里现出身形。那都是它的孩子。"),
      ],
      bombard: { coords: [], damage: 260, targetFactions: ["mutants"], targetUnitUids: [YONGSHI] },
    },
    // 394：死亡兵团二百七十人穿过浓雾
    {
      id: "evt-yz-charge", trigger: "turn", turn: 2,
      dialogues: [
        { ...say("weiba", "别担心肉肉，我们也摇人了！"), ifAlive: [WEIBA] },
        say("旁白", "两三百道身影同时穿过浓雾。胸前挂着防毒面具，腰间别着工兵铲，步枪上了刺刀。"),
        say("旁白", "永氏喉咙里滚出低吼：二百七十人，半数以上都是觉醒者。“卑微的蝼蚁……给我撕碎他们！！”"),
        say("旁白", "尖锐的哨声刺破了浓雾。对死亡兵团来说，冲锋就是至高无上的战术。"),
        say("旁白", "“兄弟们！冲啊！”“德玛西亚！”“嗷嗷嗷——！”"),
      ],
      spawnUnits: [...brood, ...death, sisi],
    },
    {
      id: "evt-yz-mad", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "子弹打空了就用刺刀、用工兵铲，甚至用地上捡的石头和钢筋。没有一个人后退。"),
        say("旁白", "不久前它才随手收割了几条人命，军团的百人队就退了。可眼前这些人，根本是一群疯子。"),
      ],
    },
    {
      id: "evt-yz-limit", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "它的伤口愈合得越来越慢。恢复力是有极限的：不停地受伤，又吃不上东西，迟早要倒下。"),
        say("旁白", "身上的铁链是战地气氛组带着扈从军套上去的，这会儿挂住了废车和路灯。"),
      ],
    },
    {
      id: "evt-yz-dawn", trigger: "turn", turn: 8,
      dialogues: [
        say("旁白", "远处的晨辉升起来了，雾快散了。让飞艇看见满地玩家的尸体，战地佬编出花来也解释不清。"),
      ],
    },
  ],
};

export const YONGSHI_UIDS = { WEIBA, ZHIMAHU, JUVENILE, YONGSHI, BROOD, BIANYUAN, SISI, DEATH };
