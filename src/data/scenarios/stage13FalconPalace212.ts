import type { ScenarioDef } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 489~493章；坐标为压缩示意。号角堡与泉水的交通破袭均在图外。
const brushes: GridBrush[] = [
  ...Array.from({ length: 9 }, (_, i): GridBrush => ({ col: 5 + i, row: 5, terrain: "road", supplyRoad: true })),
  ...[3, 4, 6, 7, 8, 9].map((row): GridBrush => ({ col: 8, row, terrain: "road", supplyRoad: true })),
  { ...site(6, 3, "猎鹰王宫内廷", "falcon", true) },
  site(7, 4, "宫廷楼梯间", "falcon", false, "ruins"),
  site(7, 5, "王宫C号入口", "falcon", true),
  site(7, 3, "王宫通信塔楼", "falcon", true),
  site(5, 3, "王宫高炮塔楼（八炮缩编）", "falcon", false, "ruins"),
  site(5, 4, "王宫西侧塔楼", "falcon", false, "ruins"),
  site(8, 4, "王宫东侧塔楼", "falcon", false, "ruins"),
  { ...site(8, 6, "钟楼", "falcon") },
  site(5, 2, "王宫地牢", "falcon"),
  site(9, 6, "王宫前城区着陆点", "alliance", false, "ruins"),
  site(13, 8, "东南河堤防空段", "falcon", false, "ruins"),
  site(8, 10, "猎鹰城南门", "falcon"),
];
const guards = [
  u("midal13", "falcon_royal_guard", "falcon", 7, 4, "midar"),
  u("guard13-1", "falcon_royal_guard", "falcon", 6, 4),
  u("guard13-2", "falcon_royal_guard", "falcon", 6, 3),
  u("adam13", "falcon_royal_guard", "falcon", 7, 6),
  u("adam13-company", "falcon_royal_guard", "falcon", 8, 5),
  u("gate-sapper13-1", "falcon_royal_guard", "falcon", 7, 5),
  u("gate-sapper13-2", "falcon_royal_guard", "falcon", 6, 5),
  ...[[5, 3], [7, 3], [5, 4], [8, 4], [12, 8], [13, 8], [14, 8], [8, 10]]
    .map(([c, r], i) => u(`city13-${i}`, "falcon_infantry", "falcon", c, r)),
].map(v => ({ ...v, anchor: { q: v.q, r: v.r, radius: v.uid.startsWith("adam") ? 2 : 0 } }));
// 高难只增加已经在城中的守军。全部UID纳入同一次全国受降。
const veteran: ScenarioDef["units"] = [
      { ...u("v13-0", "falcon_royal_guard", "falcon", 6, 2), anchor: { ...ax(6, 2), radius: 1 } },
      { ...u("v13-1", "falcon_royal_guard", "falcon", 4, 3), anchor: { ...ax(4, 3), radius: 1 } },
      { ...u("v13-2", "falcon_royal_guard", "falcon", 4, 4, undefined, 1, 3), anchor: { ...ax(4, 4), radius: 0 }, morale: "high" },
      { ...u("v13-3", "falcon_royal_guard", "falcon", 5, 5), anchor: { ...ax(5, 5), radius: 1 } },
      { ...u("v13-4", "falcon_royal_guard", "falcon", 7, 2), anchor: { ...ax(7, 2), radius: 1 } },
      { ...u("v13-5", "falcon_royal_guard", "falcon", 8, 3), anchor: { ...ax(8, 3), radius: 1 } },
      { ...u("v13-6", "falcon_royal_guard", "falcon", 4, 2), anchor: { ...ax(4, 2), radius: 1 } },
      { ...u("v13-7", "falcon_royal_guard", "falcon", 6, 1), anchor: { ...ax(6, 1), radius: 1 } },
      { ...u("v13-8", "falcon_royal_guard", "falcon", 8, 2), anchor: { ...ax(8, 2), radius: 1 } },
    ];
const hardcore: ScenarioDef["units"] = [];

export const STAGE_13_FALCONPALACE_212: ScenarioDef = {
  ...blueprint212("all-13-griffin-212"), width: 16, height: 11,
  hostileFactions: ["falcon"],
  // 490~491：米达尔只能从别的城防区抽调有限人手；国王签字后整国投降、停止造兵（evt-13-E4）。
  enemyProduction: [{ faction: "falcon", unitIds: ["falcon_infantry"], startingFunds: { coins: 60, alloy: 10 }, maxAlive: 30, maxProduced: 2, untilTurn: 5 }],
  unlockedUnitIds: ["exo_infantry", "glider_airborne"], unlockedEliteIds: [],
  allowedGeneralIds: ["kuangfeng", "laobai", "yeshi"],
  startingResources: { coins: 320, alloy: 100, tech: 80, respawnPoints: 8 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "alliance", "falcon", brushes, (c, r) => c >= 9 || r >= 9 ? "alliance" : "falcon")
    .map(t => t.terrain === "city" ? { ...t, cityLevel: (t.label === "猎鹰王宫内廷" ? 4 : 1) as 1 | 4 } : t),
  units: [u("glider13-kuangfeng", "glider_airborne", "alliance", 9, 6, "kuangfeng"),
    u("glider13-laobai", "glider_airborne", "alliance", 10, 5, "laobai"),
    u("glider13-yeshi", "glider_airborne", "alliance", 9, 7, "yeshi"), ...guards],
  difficultyUnits: { veteran, hardcore },
  objectives: [
    { id: "obj-13-palace", type: "capture", text: "控制C口、内廷与通信塔楼，接受国王签字投降", targetCoords: [ax(7, 5), ax(6, 3), ax(7, 3)] },
    { id: "obj-13-south", type: "capture", text: "接收南门守军武器", targetCoords: [ax(8, 10)], optional: true },
  ],
  introDialogues: [
    say("kuangfeng", "安全区早就提前通告了，兄弟们放心干！五百燃烧精锐乘滑翔机入城，先遣队已在王宫前着陆！"),
    say("quanshui", "风暴兵团正在王都外围破袭工业和交通线。我离王宫还有二十公里，城里的硬仗交给你们了！"),
    say("midar", "河堤的气球钢索总算拦住飞艇了，可它依然在开炮！所有近卫立刻靠拢，死死守住王宫入口！"),
  ],
  victoryDialogues: [
    say("chuguang", "猎鹰王室依旧在位，我们出兵本就不是为了灭国。联盟部队将撤出王都，转回建设比斯特。"),
    say("moles", "号角堡到底没让兄弟们强攻硬啃！对面五万军团主力已经卸械北撤，停火协议总算落地了！"),
    say("旁白", "卡洛夫留下守护格里芬遗体，未与联盟发生交火。战俘按协议如期归还，落霞战事至此落幕。"),
  ],
  events: [
    { id: "evt-13-E1", trigger: "turn", turn: 1,
      bombard: { coords: [ax(12, 8), ax(13, 8), ax(14, 8)], damage: 65, targetFactions: ["falcon"] },
      dialogues: [say("kuangfeng", "钢铁之心增程弹和二十架W-2全压东南高炮！火力只压敌人炮位，突击队顺着缺口继续进城！")] },
    { id: "evt-13-E2", trigger: "turn", turn: 2,
      spawnUnits: [[10, 6], [10, 7], [11, 5], [11, 6], [11, 7], [9, 8], [10, 8]]
        .map(([c, r], i) => u(`glider13-${i}`, "glider_airborne", "alliance", c, r)),
      bombard: { coords: [ax(5, 3), ax(7, 3), ax(5, 4), ax(8, 4)], damage: 60, targetFactions: ["falcon"] },
      dialogues: [say("kuangfeng", "后续滑翔队落地了，五百人全员展开！弹簧刀压住宫廷高炮，运输机不参与交火，即刻退出空域！"),
        { ...say("laobai", "警醒点，阿德姆带着两百近卫进城找飞行员了！各队按命令死卡街口，缴了械的集中看起来！"), ifAlive: ["adam13"] },
        { ...say("laobai", "阿德姆已经当场毙命，冲出来的近卫彻底没了主心骨！各队迅速清干净街口，继续往宫廷推进！"), ifDead: ["adam13"] }] },
    { id: "evt-13-E3", trigger: "capture", coord: ax(8, 6),
      bombard: { coords: [], targetUnitUids: ["gate-sapper13-1", "gate-sapper13-2"], damage: 999, targetFactions: ["falcon"] },
      dialogues: [say("yeshi", "钟楼视野归我了！那些抱着炸药想靠近C口的近卫一个也别想过线，炸门路线由我来封死！")] },
    { id: "evt-13-E4", trigger: "capture", coord: ax(6, 3),
      surrenderFactions: ["falcon"], endProductionFactions: ["falcon"],
      dialogues: [
        { ...say("midar", "够了……陛下已经决定签字了。全体近卫即刻放下武器，停止一切抵抗，就地听候联盟受降。"), ifAlive: ["midal13"] },
        { ...say("kuangfeng", "近卫队长已经战死了！蒙哥特人还在内廷里，立刻冲进去逼他签署无条件投降书！"), ifDead: ["midal13"] },
        say("kuangfeng", "蒙哥特签完字了！小柒立刻接入宫廷通信系统，马上把受降影像向全国广播出去，这仗拿下了！"),
        say("旁白", "王都城防军与近卫随即卸械，前线威廉部八支万人队也弃械前往比斯特，城中工厂卫兵就地解散。"),
        say("旁白", "随后数日，骷髅兵团合围号角堡并切断水源。格里芬奉约瑟夫之命服毒自尽，穿山甲并未动手。"),
        say("旁白", "亚力克接权后升起白旗，五万主力全部卸械北撤；卡洛夫留守守护遗体，各方正式签署停火协议。"),
      ] },
    { id: "evt-13-E5", trigger: "capture", coord: ax(8, 10),
      surrenderUnitUids: ["city13-7"],
      dialogues: [say("kuangfeng", "南门已经解除武装，戒烟百人队留在这里接收武器。外围民兵就地解散，记住了，绝不追杀平民！")] },
    { id: "evt-13-E6", trigger: "capture", coord: ax(5, 2),
      dialogues: [say("laobai", "王宫地牢已经控住，王室成员全集中起来看护着！手底下都有分寸，别伤害俘虏，接着收缴武器！")] },
  ],
};
