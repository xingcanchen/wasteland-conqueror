import type { ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 狂潮线第六关，嚼骨部落牙氏族视角的逆转推演（第 329~332 章）：松林峪丢了，二十七辆坦克和五支千人队全没了（329）。
// 新联盟兵临西洲城下却不进城，炮击了一整夜，又往城里空投劝降传单（330）。四新区泡在水里，
// 金牙的指挥部修在半坍塌的楼里；守西边的千夫长岩牙暗中投了新联盟，要在西侧防区打开缺口（331）。
// 夜里四十多支木筏、近四百号人顺着水道摸进四新区，冒充岩牙的部众“换防”；
// 新联盟的炮弹从指挥部墙上的洞钻了进去，金牙被炸死，牙氏族就此覆灭（331~332）。
// 逆转推演：假如狐牙早一步看出岩牙换防换得太勤，金牙也没待在那间屋子里呢？只打仗：守住指挥部，撑到天亮。
const MAP = [
  "uu.uuu.uu.uuu.uu", // 0 四新区北边的楼群
  "u..u..u..u..u..u", // 1
  "uu.uu.uuu.uu.uuu", // 2
  "~~~~~~b~~~b~~~~~", // 3 泡在水里的街道
  "u.u.u~u..u~u.u.u", // 4
  "C.u.ub.C.ub.u..u", // 5 (0,5) 岩牙的西侧防区；(7,5) 金牙的指挥部
  "u.u.u~u..u~u.u.u", // 6
  "~~~~~~b~~~b~~~~~", // 7
  "u.uu.u.uu.u.uu.u", // 8 南部城区：狐牙的千人队在这里打巷战
  "u..u..u..u..u..u", // 9
  "..R....R....R...", // 10 南郊：新联盟挖了战壕
];
const TERRAIN: Record<string, TerrainType> = { u: "ruins", ".": "plains", C: "city", R: "road", "~": "river", b: "bridge" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush => ({ col, row, terrain: TERRAIN[ch] })));

const COMMAND = ax(7, 5);
const WEST = ax(0, 5);
const noIncome = { incomeCoins: 0, incomeAlloy: 0 };
// 岩牙的西侧防区：第 4~6 行、第 0~4 列
const WEST_ZONE = MAP.flatMap((line, row) => row >= 4 && row <= 6 ? [...line].flatMap((ch, col) => (col <= 4 && ch !== "~" ? [ax(col, row)] : [])) : []);

const brushes: GridBrush[] = [
  ...terrainBrushes,
  { ...site(7, 5, "四新区 · 金牙的指挥部", "raiders", true), ...noIncome, structure: { kind: "bunker", faction: "raiders" } },
  { ...site(0, 5, "岩牙的西侧防区", "allies"), ...noIncome },
];
const startOwner = (col: number, row: number) =>
  row >= 10 ? "alliance" as const : col <= 4 && row >= 4 && row <= 6 ? "allies" as const : "raiders" as const;

const hold = <T extends { q: number; r: number }>(v: T, radius: number, at: { q: number; r: number } = v) =>
  ({ ...v, anchor: { q: at.q, r: at.r, radius } });
const charge = <T extends object>(v: T, target: { q: number; r: number }) => ({ ...v, aiOrder: { kind: "attack" as const, target } });

// 金牙和他的亲卫；狐牙的千人队在南部城区
const JINYA = "a6-jinya";
const mob = (uid: string, col: number, row: number, vet: 1 | 2 | 3 = 2) => u(uid, "raider_mob", "raiders", col, row, undefined, 1, vet);
const GUARDS = ["a6-guard-1", "a6-guard-2", "a6-guard-3", "a6-guard-4"];
const clan = [
  // 火炬教会给金牙送来了外骨骼，也派来了几个使徒（332）
  { ...u(JINYA, "torch_exo_raider", "raiders", 7, 5, "jinya", 1, 3), morale: "high" as const },
  u("a6-apostle", "torch_exo_raider", "raiders", 8, 5, undefined, 1, 2),
  mob(GUARDS[0], 6, 4, 3), mob(GUARDS[1], 8, 4, 3), mob(GUARDS[2], 6, 6, 3), mob(GUARDS[3], 8, 6, 3),
  mob("a6-fox-1", 3, 8), mob("a6-fox-2", 7, 8), mob("a6-fox-3", 11, 8),
  u("a6-gunmen-1", "slum_gang_gunmen", "raiders", 5, 9, undefined, 1, 2), u("a6-gunmen-2", "slum_gang_gunmen", "raiders", 9, 9, undefined, 1, 2),
  mob("a6-north-1", 7, 1), mob("a6-north-2", 3, 1),
];
// 岩牙的西侧防区：表面上还是自己人
const YANYA = ["a6-yanya-1", "a6-yanya-2", "a6-yanya-3"];
const yanya = [
  hold(u(YANYA[0], "raider_mob", "allies", 1, 4, undefined, 1, 2), 1),
  hold(u(YANYA[1], "raider_mob", "allies", 2, 5, undefined, 1, 2), 1),
  hold(u(YANYA[2], "raider_mob", "allies", 1, 6, undefined, 1, 2), 1),
];

// 新联盟：南郊挖了战壕，炮击了一整夜
const gray = (uid: string, col: number, row: number) => u(uid, "graycoat_infantry", "alliance", col, row);
const front = [
  gray("a6-front-1", 3, 10), gray("a6-front-2", 8, 10), gray("a6-front-3", 13, 10),
  charge(u("a6-front-exo", "exo_infantry", "alliance", 10, 10), COMMAND),
];
// 331：四十多支木筏、近四百号人，燃烧兵团打头
const RAFT = ["a6-raft-1", "a6-raft-2", "a6-raft-3", "a6-raft-4"];
// 木筏在四新区外沿靠岸，再往指挥部摸
const rafts = [
  charge(u(RAFT[0], "burning_assault", "alliance", 2, 2), COMMAND),
  charge(u(RAFT[1], "exo_infantry", "alliance", 13, 2), COMMAND),
  charge(u(RAFT[2], "exo_infantry", "alliance", 14, 4), COMMAND),
  charge(u(RAFT[3], "exo_infantry", "alliance", 15, 6), COMMAND),
];
// 天快亮的时候，南郊的新联盟压了上来
const dawn = [charge(gray("a6-dawn-1", 6, 10), COMMAND), charge(gray("a6-dawn-2", 11, 10), COMMAND), charge(u("a6-dawn-exo", "exo_infantry", "alliance", 1, 10), COMMAND)];

// 南部城区：一整夜的炮击落在这里
const SOUTH = MAP.flatMap((line, row) => row === 8 || row === 9 ? [...line].flatMap((ch, col) => (ch !== "~" ? [ax(col, row)] : [])) : []);

export const ADV06_UIDS = { JINYA, GUARDS, YANYA, RAFT, DAWN: dawn.map((x) => x.uid) };
export const ADV06_COORDS = { COMMAND, WEST, WEST_ZONE };

export const STAGE_ADV06_WESTZHOU_212: ScenarioDef = {
  ...blueprint212("adv-06-westzhou-212"), playerFaction: "raiders", width: 16, height: 11,
  // 和主线“西洲城”是同一座城
  mapArtOrder: 7,
  hostileFactions: ["alliance"],
  factionLabels: { alliance: "新联盟 · 燃烧兵团与攻城部队" },
  alliesLabel: "岩牙的西侧防区",
  // 城里剩下的就是全部：不征兵、不复活
  unlockedUnitIds: [], unlockedEliteIds: [],
  allowedGeneralIds: ["jinya"],
  startingResources: { coins: 0, alloy: 0, tech: 30, respawnPoints: 0 }, maxTurns: 8,
  tiles: buildScenarioGrid(16, 11, "raiders", "alliance", brushes, startOwner),
  units: [...clan, ...yanya, ...front],
  difficultyUnits: {
    veteran: [gray("a6-v-1", 5, 10)],
    hardcore: [gray("a6-h-1", 9, 10), charge(u("a6-h-2", "exo_infantry", "alliance", 14, 10), COMMAND)],
  },
  objectives: [
    { id: "obj-a6-command", type: "survive", text: "守住四新区的指挥部，撑到天亮", targetCoords: [COMMAND] },
    { id: "obj-a6-jinya", type: "protect", text: "金牙不能死", targetUnitUids: [JINYA] },
    { id: "obj-a6-west", type: "capture", text: "岩牙反了：夺回西侧防区，把缺口堵上", targetCoords: [WEST], afterEventIds: ["evt-a6-yanya"], optional: true },
    { id: "obj-a6-rafts", type: "eliminate", text: "把顺着水道摸进来的木筏队打回去", targetUnitUids: RAFT, optional: true },
  ],
  introDialogues: [
    say("旁白", "逆转推演：这一关从嚼骨部落牙氏族那边打，结局不照原著。"),
    say("旁白", "212年5月，西洲市。松林峪丢了，二十七辆坦克和五支千人队全没了。"),
    say("旁白", "新联盟兵临城下却不进城。炮弹砸了一整夜，天上飘下来的是劝降的传单。"),
    say("jinya", "这些肮脏的地鼠……竟然用这种卑鄙下作的手段！"),
    say("旁白", "狐牙低声说：“头儿，西边岩牙的人，这两天换防换得太勤了。”"),
    say("旁白", "原著里，没有人把这句话说出口。"),
  ],
  victoryDialogues: [
    say("旁白", "天亮了。四新区的指挥部还在牙氏族手里，金牙也还活着。"),
    say("jinya", "嚼骨部落，不存在投降这两个字。"),
    say("旁白", "推演到此为止。原著里，斩首行动那一夜，碎颅者·金牙死在了指挥部里。"),
  ],
  events: [
    // 330：炮击了一整夜
    {
      id: "evt-a6-shelling", trigger: "turn", turn: 1,
      dialogues: [
        say("旁白", "炮声又响了。南部城区的废墟里，狐牙的人缩在墙根下，等着这一轮过去。"),
      ],
      bombard: { coords: SOUTH, damage: 20, targetFactions: ["raiders"] },
    },
    // 331：岩牙在西侧防区打开缺口
    {
      id: "evt-a6-yanya", trigger: "turn", turn: 3,
      dialogues: [
        say("旁白", "西侧防区的枪口忽然调转了方向。岩牙的人，放新联盟进来了。"),
        say("jinya", "岩牙！！我早该把你的脑袋拧下来！"),
        say("旁白", "狐牙按住他：“头儿，先把缺口堵上，账以后再算。”"),
      ],
      defectToFaction: "alliance", defectUnitUids: YANYA,
      seizeTiles: { coords: WEST_ZONE, faction: "alliance" },
    },
    // 331：四十多支木筏顺着水道摸进四新区
    {
      id: "evt-a6-rafts", trigger: "turn", turn: 4,
      dialogues: [
        say("旁白", "水道上漂过来一片黑影：四十多支木筏，近四百号人，燃烧兵团打头。"),
        say("旁白", "“我们是岩牙大人的部众，奉命前来换防！”这一回，岗哨上的亲卫没有放他们过去。"),
      ],
      spawnUnits: rafts,
    },
    // 331：狐牙觉得那间屋子不对劲
    {
      id: "evt-a6-warning", trigger: "turn", turn: 5,
      dialogues: [
        say("旁白", "狐牙盯着指挥部墙上那个被炸开的洞：“头儿，别待在那屋里，他们的炮瞄得见。”"),
      ],
    },
    // 332：新联盟的炮弹从墙上的洞钻了进去
    {
      id: "evt-a6-shell", trigger: "turn", turn: 6,
      dialogues: [
        say("旁白", "一发炮弹从指挥部墙上的洞钻了进去，屋里传来一声闷响。"),
      ],
      bombard: { coords: [COMMAND], damage: 150, targetFactions: ["raiders"] },
    },
    // 天快亮了：南郊的新联盟压上来
    {
      id: "evt-a6-dawn", trigger: "turn", turn: 7,
      dialogues: [
        say("chuguang", "指挥部还没拿下？所有人，压上去！"),
        say("旁白", "东边的天色发白了。南郊的新联盟一齐压了上来。"),
      ],
      spawnUnits: dawn,
      difficultySpawns: {
        veteran: [charge(gray("a6-v-2", 4, 10), COMMAND)],
        hardcore: [charge(gray("a6-h-3", 15, 10), COMMAND)],
      },
    },
  ],
};
