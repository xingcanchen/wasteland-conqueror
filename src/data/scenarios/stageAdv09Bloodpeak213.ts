import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 狂潮线第九关，兽王与血蹄氏族视角的逆转推演（第 743~745 章）：213 年，联军拿下断刃山之后，学院申请炮援进攻血山。
// 第 13 队先摸进山里，失败了；902mm 重炮覆盖之后，两百名阿尔法和两百架无人机顺着羊肠小道往上攻，
// 山里的暗红雾穿透了他们的三防（743）。正午学院撤回两个中队；打过预防针之后，上千名阿尔法再次进攻，
// 兽王随即发动了覆盖卫府荒原的“第四阶段”（744~745）。逆转推演：这一次，血蹄氏族守住祭坛。
// 只打仗：对面是学院的阿尔法特遣队。
const MAP = [
  "MMM....=....MMMM", // 0 往断刃山去的山路：学院从这里上来
  "MMM.uuu=uu..MMMM", // 1
  "MM...uuuu.u..MMM", // 2 (7,2)/(10,2) 两个洞口
  "MM..uuuuuuu...MM", // 3
  "M...uuu=uuu....M", // 4 (7,4) 洞里的岔路
  "M..uuuu=uuuu...M", // 5
  "MM..uuu=uuuuu.MM", // 6 (12,6) 索多的宫殿
  "MMM.uuu=uuu..MMM", // 7
  "MMM..uu=uuu..MMM", // 8 (8,8) 祭坛
  "MMMM..uu=uu.MMMM", // 9 祭坛后面的深坑
  "MMMMM........MMM", // 10
];
const TERRAIN: Record<string, TerrainType> = { M: "mountain", u: "ruins", ".": "plains", "=": "road" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const ALTAR = ax(8, 8);
const PALACE = ax(12, 6);
const CAVES = [ax(7, 2), ax(10, 2)];
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(8, 8, "血山祭坛", "mutants", true), ...noIncome },
  { ...site(12, 6, "索多的宫殿", "mutants"), ...noIncome },
  { ...site(7, 2, "西洞口阵地", "mutants"), ...noIncome },
  { ...site(10, 2, "东洞口阵地", "mutants"), ...noIncome },
];
// 山路在学院手里，山里是血蹄氏族的
const startOwner = (_col: number, row: number) => (row <= 1 ? "institute" as const : "mutants" as const);
// 洞口和山路：902mm 重炮落在这里（743）
const BARRAGE = [...CAVES, ax(6, 2), ax(8, 2), ax(9, 2), ax(5, 3), ax(7, 3), ax(9, 3), ax(11, 3)];
// 洞里：暗红雾最浓的地方
const FOG = MAP.flatMap((line, row) => (row >= 3 && row <= 6 ? [...line].flatMap((ch, col) => (ch !== "M" ? [ax(col, row)] : [])) : []));

// 血蹄氏族：先知索多、瘟疫僧、哥布林和丧尸变种人（743）
const SUODUO = "a9-suoduo";
const monk = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 2) => u(uid, "plague_monk", "mutants", col, row, undefined, 1, vet);
const goblin = (uid: string, col: number, row: number) => u(uid, "mutant_goblin", "mutants", col, row, undefined, 1, 2);
const zombie = (uid: string, col: number, row: number) => u(uid, "zombie_mutant", "mutants", col, row, undefined, 1, 2);
const bloodhoof = [
  { ...monk(SUODUO, 12, 6, 3), generalId: "suoduo", morale: "high" as const },
  monk("a9-monk-1", 7, 2), monk("a9-monk-2", 10, 2), monk("a9-monk-3", 6, 4), monk("a9-monk-4", 9, 4), monk("a9-monk-5", 8, 6),
  goblin("a9-gob-1", 5, 3), goblin("a9-gob-2", 11, 3), goblin("a9-gob-3", 4, 5), goblin("a9-gob-4", 11, 5),
  zombie("a9-zom-1", 7, 7), zombie("a9-zom-2", 9, 7), zombie("a9-zom-3", 10, 6),
];

// 学院的阿尔法特遣队：第一波两百人，第 13 队已经摸到了祭坛附近（743）
const alpha = (uid: string, col: number, row: number) => u(uid, "alpha_commando", "institute", col, row, undefined, 1, 2);
const TEAM13 = ["a9-t13-1", "a9-t13-2"];
const FIRST = ["a9-a-1", "a9-a-2", "a9-a-3", "a9-a-4", "a9-a-5", "a9-a-6"];
const firstWave = [
  alpha(FIRST[0], 4, 0), alpha(FIRST[1], 6, 0), alpha(FIRST[2], 8, 0), alpha(FIRST[3], 10, 0), alpha(FIRST[4], 5, 1), alpha(FIRST[5], 9, 1),
  // 第 13 队从西边的小道潜到了祭坛附近
  alpha(TEAM13[0], 4, 8), alpha(TEAM13[1], 5, 9),
];
// 744：正午学院撤回两个中队
const NOON = [FIRST[4], FIRST[5]];
// 745：打过预防针之后，上千名阿尔法再次进攻
const SECOND = [alpha("a9-b-1", 3, 0), alpha("a9-b-2", 5, 0), alpha("a9-b-3", 7, 0), alpha("a9-b-4", 9, 0), alpha("a9-b-5", 11, 0)];

export const ADV09_UIDS = { SUODUO, TEAM13, FIRST, NOON, SECOND: SECOND.map((x) => x.uid) };
export const ADV09_COORDS = { ALTAR, PALACE, CAVES, BARRAGE, FOG };

export const STAGE_ADV09_BLOODPEAK_213: ScenarioDef = {
  ...blueprint212("adv-09-bloodpeak-213"), playerFaction: "mutants", width: 16, height: 11,
  // 和主线血山是同一座山
  mapArtOrder: 19,
  hostileFactions: ["institute"],
  factionLabels: { mutants: "血蹄氏族", institute: "学院阿尔法特遣队" },
  // 山里的人就这么多：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["suoduo"],
  startingResources: { coins: 0, alloy: 0, tech: 10, respawnPoints: 0 }, maxTurns: 7,
  tiles: buildScenarioGrid(16, 11, "mutants", "institute", brushes, startOwner),
  units: [...bloodhoof, ...firstWave],
  difficultyUnits: {
    veteran: [alpha("a9-v-1", 7, 1)],
    hardcore: [alpha("a9-h-1", 4, 1), alpha("a9-h-2", 10, 1)],
  },
  objectives: [
    { id: "obj-a9-altar", type: "survive", text: "守住血山祭坛，别让学院的人摸到深坑边上", targetCoords: [ALTAR] },
    { id: "obj-a9-suoduo", type: "protect", text: "先知索多不能倒下", targetUnitUids: [SUODUO] },
    { id: "obj-a9-team13", type: "eliminate", text: "揪出摸到祭坛边上的第13队", targetUnitUids: TEAM13, optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从血蹄氏族那一边打，结局不照原著。"),
    say("旁白", "断刃山丢了。联军的下一个目标，是十峰山最高的血山。"),
    say("旁白", "上山只有两三条羊肠小道。山里飘着暗红色的雾，腐败的酸臭味散不开。"),
    say("shouwang", "学院的人要来了。祭坛和深坑，一步都不能让。"),
    say("suoduo", "瘟疫之主在看着我们。"),
  ],
  victoryDialogues: [
    say("旁白", "学院的阿尔法退下了山。祭坛还在血蹄氏族手里。"),
    say("shouwang", "很好。第四阶段可以开始了。"),
    say("旁白", "暗红色的雾顺着山路往下淌，一直淌向卫府荒原。"),
  ],
  events: [
    // 743：902mm 重炮覆盖洞口
    {
      id: "evt-a9-barrage", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "山下传来闷雷一样的炮声。902mm的炮弹砸在洞口，整座山都在抖。"),
        say("旁白", "炮声一停，两百名阿尔法和两百架无人机顺着山路往上爬。"),
      ],
      bombard: { coords: BARRAGE, damage: 40, targetFactions: ["mutants"] },
    },
    // 743：暗红雾穿透了阿尔法的三防
    {
      id: "evt-a9-fog", trigger: "turn", turn: 2,
      dialogues: [
        say("旁白", "暗红色的雾钻进了阿尔法的防护服。有人捂着面罩跪了下去。"),
        say("suoduo", "瘟疫之主收下了他们。"),
      ],
      bombard: { coords: FOG, damage: 30, targetFactions: ["institute"] },
    },
    // 744：正午学院撤回两个中队
    {
      id: "evt-a9-noon", trigger: "turn", turn: 3,
      dialogues: [say("旁白", "正午，学院撤回了两个中队。山路上暂时安静下来。")],
      withdrawUnitUids: NOON,
    },
    // 745：打过预防针之后，上千名阿尔法再次进攻
    {
      id: "evt-a9-second", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "学院给阿尔法打了预防针。上千名阿尔法再一次往山上攻。"),
        say("shouwang", "让他们上来。山里的雾，他们这次也撑不了多久。"),
      ],
      spawnUnits: SECOND,
      difficultySpawns: {
        veteran: [alpha("a9-v-2", 3, 1)],
        hardcore: [alpha("a9-h-3", 6, 1)],
      },
    },
  ],
};
