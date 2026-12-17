import type { AxialCoord, ScenarioDef, TerrainType } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

// 第 743~749 章：血山攻坚。学院阿尔法的前两轮强攻（743~745）、卫府荒原的天国与基地保卫战（745~751）只在对白里交代；
// 本图只有血山坑道一张（简报第 5 节“血山分图”）。北上西左，格位为压缩示意。
// 死亡兵团从断刃山方向的坑道进山；西、东两个洞口通两条坑道：西路经过瘟疫冠军沉眠的洞厅，东路经过索多的宫殿，中间一条窄道直通祭坛。
// 祭坛下面是母巢深坑。两侧和最南是山体（地面部队过不去）。
const MAP = [
  "MMMMMMUURUUMMMMM", // 0 北：来自断刃山的坑道
  "MMMMMUU.C..UMMMM", // 1 死亡兵团前进营地(8,1)
  "MMMMMMUSMMSUMMMM", // 2 西洞口(7,2)、东洞口(10,2)，洞口旁各有一条侧缝
  "MMMMMMUUMMUUMMMM", // 3 两条坑道
  "MM..UUURMMMUUMMM", // 4 西路岔口(7,4)
  "M.F.U.MUMMMU.FMM", // 5 冠军沉眠洞厅(4,5)；中路窄道(7,5)
  "MM.U.MMUUMM.C.MM", // 6 索多的宫殿(12,6)
  "MMM.UU.U.U.U.UMM", // 7 祭坛洞厅
  "MMMMMU.UCU.UMMMM", // 8 祭坛(8,8)
  "MMMMMMU.S.UMMMMM", // 9 母巢深坑(8,9)
  "MMMMMMMUUUMMMMMM", // 10 深处的菌巢坑道
];
// F 是坑道里的菌林（红雾里的肉质菌丝丛）：移动慢、好藏身
const TERRAIN: Record<string, TerrainType> = { M: "mountain", F: "forest", R: "road", U: "ruins", ".": "plains", S: "shelter", C: "city" };
const terrainBrushes: GridBrush[] = MAP.flatMap((line, row) => [...line].map((ch, col): GridBrush =>
  ({ col, row, terrain: TERRAIN[ch], ...(ch === "R" ? { supplyRoad: true } : {}) })));

const ALTAR = ax(8, 8);
const PIT = ax(8, 9);
const PALACE = ax(12, 6);

const brushes: GridBrush[] = [
  ...terrainBrushes,
  site(8, 1, "死亡兵团前进营地", "alliance"),
  site(7, 2, "血山西洞口", "mutants", false, "shelter"),
  site(10, 2, "血山东洞口", "mutants", false, "shelter"),
  site(4, 5, "冠军沉眠洞厅", "mutants", false, "ruins"),
  { ...site(12, 6, "索多的宫殿", "mutants"), incomeCoins: 40, incomeAlloy: 10 },
  // 瘟疫之主（血山母巢）不是能招募的将领，也不是可以炸掉的目标：祭坛与深坑是要攻占、要同化的地方
  { ...site(8, 8, "血山祭坛", "mutants", true), incomeCoins: 45, incomeAlloy: 12 },
  site(8, 9, "母巢深坑", "mutants", true, "shelter"),
];
// 索多在宫殿里守着熬原汤的大锅培育瘟疫僧（749）：宫殿是血蹄补兵的地方
const CITY_LEVEL: Record<string, 1 | 2> = { 死亡兵团前进营地: 1, 索多的宫殿: 2, 血山祭坛: 1 };

const hold = <T extends { q: number; r: number }>(v: T, radius: number) => ({ ...v, anchor: { q: v.q, r: v.r, radius } });

// 死亡兵团（边缘划水）：觉醒者近卫与外骨骼步兵；负债大眼带着小羽的二十只子实体（748）
const FRUIT = "u19-fuzhai-fruit";
const death = [
  u("u19-bianyuan", "death_corps_guard", "alliance", 8, 0, "bianyuan"),
  u("u19-death-2", "death_corps_guard", "alliance", 7, 1),
  u("u19-death-3", "exo_infantry", "alliance", 9, 1),
  u("u19-death-4", "exo_infantry", "alliance", 6, 1),
  u(FRUIT, "crawler_swarm", "alliance", 7, 0),
];

// 友军：学院阿尔法特遣机动队残部，在西路岔口和冠军缠斗（748）。阿六（阿尔法1006）替队伍和边缘说话、带路。
const ALIU = "u19-aliu";
const ALPHA = [ALIU, "u19-alpha-2", "u19-alpha-3"];
const alpha = [
  hold(u(ALIU, "alpha_commando", "allies", 6, 4, "aliu", 0.7), 1),
  hold(u("u19-alpha-2", "alpha_commando", "allies", 5, 4, undefined, 0.55), 1),
  hold(u("u19-alpha-3", "alpha_commando", "allies", 7, 4, undefined, 0.5), 1),
];

// 瘟疫冠军：747 唤醒的近五十名穿生物学动力装甲的精锐，本关三个兵牌。其中一具是兽王亲自附身的容器（749 被玩家击毁）。
const VESSEL = "u19-vessel";
const CHAMPIONS = [VESSEL, "u19-champion-2", "u19-champion-3"];
const champions = [
  hold(u(VESSEL, "plague_champion", "torch", 4, 5, "shouwang"), 2),
  u("u19-champion-2", "plague_champion", "torch", 3, 6),
  u("u19-champion-3", "plague_champion", "torch", 2, 6),
];

// 血蹄氏族：洞口与坑道里的瘟疫僧、哥布林；索多守着宫殿里熬原汤的大锅
const SUODUO = "u19-suoduo";
const bloodHoof = [
  hold(u("u19-west-mouth", "plague_monk", "mutants", 7, 2), 0),
  hold(u("u19-east-mouth", "mutant_goblin", "mutants", 10, 2), 0),
  u("u19-west-tunnel", "mutant_goblin", "mutants", 6, 3),
  u("u19-east-tunnel", "plague_monk", "mutants", 11, 3),
  u("u19-west-hall", "plague_monk", "mutants", 2, 5),
  u("u19-east-1", "plague_monk", "mutants", 12, 4),
  u("u19-east-2", "mutant_goblin", "mutants", 11, 5),
  hold(u(SUODUO, "plague_monk", "mutants", 12, 6, "suoduo"), 0),
  hold(u("u19-palace-guard", "plague_monk", "mutants", 13, 7), 1),
  hold(u("u19-altar-w", "mutant_goblin", "mutants", 7, 7), 1),
  hold(u("u19-altar-e", "mutant_goblin", "mutants", 9, 7), 1),
  hold(u("u19-altar", "mutant_goblin", "mutants", 8, 8), 0),
  hold(u("u19-pit", "mutant_goblin", "mutants", 7, 9), 1),
];

const coordsOf = (cells: [number, number][]): AxialCoord[] => cells.map(([c, r]) => ax(c, r));

export const STAGE_19_BLOODPEAK_213: ScenarioDef = {
  ...blueprint212("all-19-bloodpeak-213"), width: 16, height: 11,
  hostileFactions: ["mutants", "torch"],
  factionLabels: { mutants: "血蹄氏族（变种人）" },
  alliesLabel: "学院阿尔法特遣机动队",
  // 血蹄靠原汤和坑道深处补普通瘟疫僧与哥布林（743、748）；瘟疫冠军总数有限，不补。母巢被同化后断供。
  enemyProduction: [{ faction: "mutants", unitIds: ["plague_monk", "mutant_goblin"], startingFunds: { coins: 150, alloy: 30 },
    maxAlive: 20, maxProduced: 4, fromTurn: 2, untilTurn: 9 }],
  unlockedUnitIds: ["exo_infantry"], unlockedEliteIds: ["death_corps_guard"],
  allowedGeneralIds: ["bianyuan"],
  startingResources: { coins: 360, alloy: 110, tech: 90, respawnPoints: 6 }, maxTurns: 15,
  tiles: buildScenarioGrid(16, 11, "alliance", "mutants", brushes, (_c, r) => (r <= 1 ? "alliance" : "mutants"))
    .map((t) => (t.terrain === "city" ? { ...t, cityLevel: CITY_LEVEL[t.label ?? ""] ?? 1 } : t)),
  units: [...death, ...alpha, ...champions, ...bloodHoof],
  difficultyUnits: {
    veteran: [u("v19-0", "plague_monk", "mutants", 3, 4), u("v19-1", "mutant_goblin", "mutants", 13, 5)],
    // 只在老玩家档：祭坛洞厅多一层守卫（硬核另有更高血量与造兵，不叠加这一组）
    veteranOnly: [
      hold(u("vo19-1", "plague_monk", "mutants", 10, 8), 1),
      hold(u("vo19-2", "mutant_goblin", "mutants", 3, 7), 1),
    ],
    hardcore: [hold(u("h19-0", "plague_monk", "mutants", 11, 7), 1), hold(u("h19-1", "mutant_goblin", "mutants", 5, 7), 1)],
  },
  objectives: [
    { id: "obj-19-nest", type: "capture", text: "攻占血山祭坛与母巢深坑，让小羽同化母巢",
      targetCoords: [ALTAR, PIT], afterEventIds: ["evt-19-nest"] },
    { id: "obj-19-vessel", type: "eliminate", text: "击毁兽王附身的瘟疫冠军容器", targetUnitUids: [VESSEL] },
    { id: "obj-19-palace", type: "capture", text: "攻入索多的宫殿", targetCoords: [PALACE], optional: true },
  ],
  introDialogues: [
    say("旁白", "213年夏，血山。学院阿尔法两次强攻坑道，红雾穿透三防，几乎全军覆没。"),
    say("旁白", "兽王在卫府荒原展开了天国。血山深处，近五十名瘟疫冠军睁开了眼睛。"),
    say("bianyuan", "死亡兵团进山！大眼，盯紧那二十只子实体，得一路护到祭坛底下！"),
    say("负债大眼", "放心，一只都不带少的，谁敢碰它们我跟谁急！"),
    say("suoduo", "瘟疫之主在看着你们……踏进血山的血肉，都要下锅熬成原汤！"),
    say("shouwang", "人类的躯体还是太脆了。冠军们，把他们撕碎。"),
  ],
  victoryDialogues: [
    say("旁白", "祭坛下的红雾慢慢散开。小羽接管了母巢，新的子实体睁开了绿色的眼睛。"),
    say("bianyuan", "容器是碎了，可听那家伙刚才的口气……他压根没把命留在这儿！"),
    say("旁白", "血山的战役落下了帷幕。卫府荒原上的激战，却才刚刚进入白热化。"),
  ],
  events: [
    // 748：边缘在坑道里撞见四名阿尔法与冠军缠斗；阿六自报“阿尔法1006”，队伍共享思维
    { id: "evt-19-alpha", trigger: "turn", turn: 2,
      dialogues: [{ ...say("aliu", "阿尔法1006。我们的队长无处不在——你们是来增援的？"), ifAlive: [ALIU] },
        { ...say("bianyuan", "死亡兵团，边缘划水，来救场的！母巢在祭坛底下对吧？我们带了专治它的家伙！"), ifAlive: [ALIU] },
        { ...say("bianyuan", "岔口那边的阿尔法……没等到我们赶到。别停，往下杀去祭坛！"), ifDead: [ALIU] }] },
    // 747~748：死亡后续梯队进山
    { id: "evt-19-echelon", trigger: "turn", turn: 3,
      spawnUnits: [u("u19-death-5", "death_corps_guard", "alliance", 9, 0), u("u19-death-6", "death_corps_guard", "alliance", 6, 0),
        u("u19-death-7", "exo_infantry", "alliance", 10, 0)],
      dialogues: [say("旁白", "死亡兵团后续梯队进山。炎龙霰弹枪的火光把坑道照得通红。"),
        say("bianyuan", "三人一组，别落单！那些大家伙会拟态成盾牌和斧头。")] },
    // 748：J型菌株抑制剂——扎针那一片自愈效率大降，不是整只冠军瞬间失能；阿尔法随即向祭坛突进
    { id: "evt-19-inhibitor", trigger: "turn", turn: 4,
      bombard: { coords: [], targetUnitUids: CHAMPIONS, damage: 70, targetFactions: ["torch"] },
      defectUnitUids: ALPHA, defectToFaction: "allies", defectAiOrder: { kind: "attack", target: ALTAR },
      dialogues: [say("bianyuan", "针扎进去了！扎针那半边不长肉了，盯着那半边打！"),
        { ...say("aliu", "阿尔法转向祭坛。母巢在那下面，我们给你们带路。"), ifAlive: [ALIU] }] },
    // 749：卫府那边的战况，从无线电里传来（雷霆在基地上空迎战蝠翼人，不来血山）
    { id: "evt-19-weifu", trigger: "turn", turn: 6,
      dialogues: [say("落羽", "卫府这边四架雷霆全升空了，蝠翼人在冲机场。血山那边，抓紧！"),
        say("bianyuan", "收到。母巢一倒，荒原上的东西就没了根。")] },
    // 749：兽王察觉祭坛被摸到；他附身的冠军若已被击毁，意识早已离开
    { id: "evt-19-vessel", trigger: "turn", turn: 8,
      dialogues: [{ ...say("shouwang", "祭坛……瘟疫之主，回答我！"), ifAlive: [VESSEL] },
        { ...say("bianyuan", "那个会说话的大家伙还在！这群冠军全靠它指挥，先集火打它！"), ifAlive: [VESSEL] },
        { ...say("bianyuan", "会说话的那只已经碎了，剩下的冠军没了主心骨。压上去！"), ifDead: [VESSEL] }] },
    // 748：二十只子实体进坑仍不够；阿六与一百一十二名阿尔法残部投身母巢（死亡，不是投降，也不会变成子实体归队）
    { id: "evt-19-altar", trigger: "capture", coord: ALTAR,
      bombard: { coords: [], targetUnitUids: ALPHA, damage: 999, targetFactions: ["allies"] },
      dialogues: [
        { ...say("旁白", "负债大眼把二十只子实体推下深坑。母巢太大了，二十只远远不够。"), ifAlive: [FRUIT] },
        { ...say("旁白", "带下来的子实体折了大半，只剩几只爬进深坑。母巢太大了，远远不够。"), ifDead: [FRUIT] },
        { ...say("aliu", "不够的部分，阿尔法来补上。谢谢你们。"), ifAlive: [ALIU] },
        say("旁白", "一百一十二名阿尔法残部走进了深坑，再没有出来。"),
      ] },
    // 749：小羽同化母巢，血蹄失去了它们的神；新子实体从深坑爬出，血蹄不再有补充
    { id: "evt-19-nest", trigger: "capture", coord: PIT, afterEventIds: ["evt-19-altar"],
      endProductionFactions: ["mutants"],
      spawnUnits: [u("u19-xiaoyu-1", "crawler_swarm", "alliance", 7, 10), u("u19-xiaoyu-2", "crawler_swarm", "alliance", 8, 10),
        u("u19-xiaoyu-3", "crawler_swarm", "alliance", 9, 10)],
      bombard: { coords: coordsOf([[12, 6], [11, 6], [13, 6], [11, 7], [12, 7], [13, 7], [10, 7], [9, 7], [7, 7], [9, 8], [10, 8]]),
        damage: 40, targetFactions: ["mutants"] },
      dialogues: [say("旁白", "咿唔——深坑里传出小羽的声音。母巢不再回应血蹄的祈祷。"),
        { ...say("suoduo", "不……瘟疫之主，别丢下您的孩子们！"), ifAlive: [SUODUO] },
        say("bianyuan", "母巢是我们的了！剩下的僧侣没了靠山，清场！")] },
  ],
};
