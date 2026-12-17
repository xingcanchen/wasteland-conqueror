import type { AxialCoord, ScenarioDef } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 606~610 章：钢铁之心号甲板夜战。地面主力在锦河，近卫团守舰；伽恩穿“噩梦”率蝠翼人登舰。
// 甲板画法：船体轮廓之外一律是 river，代表舰外夜空——地面部队过不去，蝠翼人（空军）能飞越。
// 研究所攻坚、霍格之死、核心爆破（611~612）是下一关 all-213-institute，新奇点城（613）写在那一关的胜利对白里；100 号避难所与清泉浪潮不在本关。
export const DECK_HULL: Record<number, [number, number]> = {
  1: [5, 10], 2: [3, 12], 3: [2, 13], 4: [1, 14], 5: [1, 14], 6: [1, 14], 7: [2, 13], 8: [3, 12], 9: [5, 10],
};
export const onDeck = (col: number, row: number) => {
  const span = DECK_HULL[row];
  return !!span && col >= span[0] && col <= span[1];
};

const sky: GridBrush[] = [];
for (let row = 0; row < 11; row++) for (let col = 0; col < 16; col++) if (!onDeck(col, row)) sky.push({ col, row, terrain: "river" });
const brushes: GridBrush[] = [
  ...sky,
  ...Array.from({ length: 12 }, (_, i): GridBrush => ({ col: 2 + i, row: 5, terrain: "road", supplyRoad: true })),
  ...[1, 2, 3, 4, 6, 7, 8].map((row): GridBrush => ({ col: 7, row, terrain: "road", supplyRoad: true })),
  ...[[3, 3], [5, 2], [10, 2], [12, 3], [2, 7], [13, 7], [4, 8], [11, 8], [9, 3], [5, 7]]
    .map(([col, row]): GridBrush => ({ col, row, terrain: "ruins" })),
  site(7, 1, "北端着陆区", "alliance"),
  site(7, 3, "弹药升降梯", "alliance", false, "ruins"),
  site(4, 4, "左舷防空炮位", "alliance", false, "ruins"),
  site(11, 4, "右舷防空炮位", "alliance", false, "ruins"),
  // 主炮炮塔与舰桥有装甲：开局就算掩体工事
  { ...site(7, 5, "400毫米主炮", "alliance", true), incomeCoins: 20, incomeAlloy: 4, structure: { kind: "bunker", faction: "alliance" } },
  site(3, 6, "左舷接舷口", "alliance", false, "ruins"),
  site(12, 6, "右舷接舷口", "alliance", false, "ruins"),
  { ...site(8, 7, "舰桥入口", "alliance", true), incomeCoins: 20, incomeAlloy: 4, structure: { kind: "bunker", faction: "alliance" } },
  site(6, 8, "舰员阵地", "alliance", false, "ruins"),
];
const CITY_LEVEL: Record<string, 1 | 2> = { 北端着陆区: 1, "400毫米主炮": 2, 舰桥入口: 1 };

// 近卫团约 300 人守舰（吕北），舰上防空炮位，舰员；楚光在舰桥。
const guards = [
  u("u16-chuguang", "power_armor", "alliance", 8, 6, "chuguang"),
  u("u16-lvbei", "exo_infantry", "alliance", 6, 5, "lvbei"),
  u("u16-guard-1", "exo_infantry", "alliance", 7, 4),
  u("u16-guard-2", "exo_infantry", "alliance", 8, 5),
  u("u16-guard-3", "exo_infantry", "alliance", 6, 6),
  u("u16-guard-4", "exo_infantry", "alliance", 9, 6),
  u("u16-aa-port", "aa_quad_truck", "alliance", 4, 4),
  u("u16-aa-starboard", "aa_quad_truck", "alliance", 11, 4),
  u("u16-crew", "graycoat_infantry", "alliance", 6, 8),
  // 地勤与炮组守在主炮炮塔和舰桥门口，不离岗（友军 AI 坚守）
  { ...u("u16-gun-crew", "graycoat_infantry", "allies", 7, 5), anchor: { ...ax(7, 5), radius: 0 } },
  { ...u("u16-bridge-crew", "graycoat_infantry", "allies", 8, 7), anchor: { ...ax(8, 7), radius: 0 } },
];
// 第一波登舰：蝠翼人从舰外夜空扑上甲板，伽恩从左舷后方（4,8）登舰。
const firstWave = [[1, 4], [1, 6], [3, 8], [5, 9], [10, 9], [12, 8], [14, 5], [13, 3]]
  .map(([c, r], i) => u(`u16-batwing-${i}`, "batwing", "torch", c, r));
const jiaen = u("u16-jiaen", "nightmare_armor", "mutants", 4, 8, "jiaen");

const allDeck: AxialCoord[] = [];
for (let row = 0; row < 11; row++) for (let col = 0; col < 16; col++) if (onDeck(col, row)) allDeck.push(ax(col, row));
const westDeck = allDeck.filter((_, i, arr) => arr[i].q + arr[i].r / 2 < 7.5);

export const STAGE_16_IRONHEART_NIGHT_213: ScenarioDef = {
  ...blueprint212("all-16-singularity-213"), width: 16, height: 11,
  hostileFactions: ["torch", "mutants"],
  factionLabels: { mutants: "奇部落（变种人）" },
  alliesLabel: "钢铁之心号地勤与炮组",
  // 敌人在甲板上没有兵工厂：只靠回合事件分波登舰（608~610），不造兵。
  unlockedUnitIds: ["exo_infantry"], unlockedEliteIds: [],
  allowedGeneralIds: ["chuguang", "lvbei", "laobai", "fangchang", "kuangfeng"],
  startingResources: { coins: 220, alloy: 70, tech: 90, respawnPoints: 6 }, maxTurns: 12,
  // 舰外夜空归敌方：蝠翼人的空域；甲板归我方
  tiles: buildScenarioGrid(16, 11, "alliance", "torch", brushes, (col, row) => (onDeck(col, row) ? "alliance" : "torch"))
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...guards, ...firstWave, jiaen],
  difficultyUnits: {
    // 高难度多出来的蝠翼人还在舰外夜空盘旋，下一步就扑上甲板
    veteran: [u("v16-0", "batwing", "torch", 1, 3), u("v16-1", "batwing", "torch", 13, 2)],
    // 只在老玩家档：再多六只从舰外四面扑来（硬核另有更厚的血，只多加一只）
    veteranOnly: [[3, 0], [12, 0], [0, 5], [15, 5], [4, 10], [11, 10]].map(([c, r], i) => u(`vo16-${i}`, "batwing", "torch", c, r)),
    hardcore: [u("h16-0", "batwing", "torch", 9, 10, undefined, 1, 3), u("h16-1", "batwing", "torch", 1, 7, undefined, 1, 3),
      u("h16-2", "batwing", "torch", 13, 0)],
  },
  objectives: [
    { id: "obj-16-hold", type: "survive", text: "守住400毫米主炮与舰桥入口，撑到第12回合结束",
      targetCoords: [ax(7, 5), ax(8, 7)], afterEventIds: ["evt-16-jiaen"] },
    { id: "obj-16-jiaen", type: "eliminate", text: "击倒穿着“噩梦”的伽恩", targetUnitUids: ["u16-jiaen"], optional: true },
  ],
  introDialogues: [
    say("旁白", "213年元月，锦河上空。钢铁之心号在夜色里低空悬停，主力兵团都在地面作战。"),
    say("lvbei", "雷达上全是信号，从灰雾里贴着地面飞过来的！近卫团全员上甲板！"),
    say("chuguang", "舰炮打落了大半，漏网的会扑上来。守住主炮和舰桥，舰不能丢。"),
    say("jiaen", "这身“噩梦”，就是为你们这艘铁鸟准备的。孩子们，撕开它！"),
  ],
  victoryDialogues: [
    say("lvbei", "甲板清干净了！近卫团还站着的，原地报数！"),
    say("旁白", "天亮后，企业云松率部赶到，帮忙回收了坠落的蝰蛇。夜十伤得很重，但还活着。"),
    say("旁白", "天亮之后，地面部队要在舰炮掩护下攻打冠军研究所。"),
    say("chuguang", "教会还会再来。伤员先送下去，修好甲板，下一仗在南边。"),
  ],
  events: [
    { id: "evt-16-w2", trigger: "turn", turn: 2,
      bombard: { coords: allDeck, damage: 35, targetFactions: ["torch"] },
      dialogues: [say("luoyu", "W-2编队到！五十架全部咬住飞艇周围的蝙蝠，别让它们再靠近！"),
        say("lvbei", "天上压力小多了！近卫团，把甲板上这些蝙蝠也全清掉！")] },
    { id: "evt-16-wave2", trigger: "turn", turn: 3,
      spawnUnits: [[1, 5], [14, 4], [3, 2], [10, 1]].map(([c, r], i) => u(`u16-batwing-w2-${i}`, "batwing", "torch", c, r)),
      difficultySpawns: { veteran: [u("v16-w2", "batwing", "torch", 14, 7)], hardcore: [u("h16-w2", "batwing", "torch", 0, 4, undefined, 1, 3)] },
      dialogues: [say("lvbei", "第二波从两舷上来了！防空炮位别停，给我打！")] },
    { id: "evt-16-wenzi", trigger: "turn", turn: 4,
      bombard: { coords: westDeck, damage: 60, targetFactions: ["torch"] },
      dialogues: [say("wenzi", "氢气飞艇就是最大的炸弹！兄弟们闪开，我送它们一程！"),
        say("旁白", "蚊子的氢气飞艇在左舷外炸成火球，数百只蝠翼人随之坠落，蚊子当场下线。")] },
    { id: "evt-16-viper", trigger: "turn", turn: 5,
      spawnUnits: [u("u16-burning-laobai", "power_armor", "alliance", 7, 2, "laobai"),
        u("u16-burning-fang", "exo_infantry", "alliance", 8, 2, "fangchang"),
        ...[[2, 6], [13, 4], [6, 9]].map(([c, r], i) => u(`u16-batwing-w3-${i}`, "batwing", "torch", c, r))],
      difficultySpawns: { hardcore: [u("h16-w3", "batwing", "torch", 15, 6, undefined, 1, 3), u("h16-w3b", "batwing", "torch", 0, 6, undefined, 1, 3)] },
      dialogues: [say("laobai", "一种长翅膀的畜生而已。燃烧兵团，北端落地，准备上了！"),
        say("fangchang", "爆裂箭上弦了！这帮蝙蝠飞得再溜，也躲不开咱们的燃烧箭！")] },
    { id: "evt-16-yeshi", trigger: "turn", turn: 6,
      dialogues: [say("旁白", "一架蝰蛇被蝠翼人缠住坠向舰尾，夜十跳过去把飞行员拖了出来，自己重伤昏迷。")] },
    { id: "evt-16-jiaen", trigger: "turn", turn: 9,
      bombard: { coords: [], targetUnitUids: ["u16-jiaen"], damage: 999, targetFactions: ["mutants"] },
      dialogues: [
        { ...say("jiaen", "楚光！我先拿你的脑袋祭天国！"), ifAlive: ["u16-jiaen"] },
        { ...say("chuguang", "偏导护盾，开。——你冲歪了。"), ifAlive: ["u16-jiaen", "u16-chuguang"] },
        { ...say("旁白", "伽恩俯冲被护盾带偏，楚光一锤砸碎了“噩梦”的头盔。伽恩当场毙命。"), ifAlive: ["u16-jiaen", "u16-chuguang"] },
        { ...say("lvbei", "伽恩扑向舰桥，被护盾带偏摔在甲板上，近卫一拥而上把他打死了！"), ifAlive: ["u16-jiaen"], ifDead: ["u16-chuguang"] },
        { ...say("chuguang", "伽恩已经倒下了。蝠翼人没了指挥，全线收网。"), ifDead: ["u16-jiaen"] },
        say("lvbei", "兄弟们跟上收尾！各队拉起交叉火力，一只蝙蝠也别放过！"),
      ] },
  ],
};
