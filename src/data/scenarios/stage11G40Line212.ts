import type { ScenarioDef } from "../../engine/types";
import { ax, buildScenarioGrid, type GridBrush } from "./mapBuilder";
import { blueprint212, say212 as say, site212 as site, unit212 as u } from "./scenario212Support";

const returns = [43, 45, 47, 49].map(n => `return${n}-11`);
const brushes: GridBrush[] = [
  // 467 章起：G40-1 号阵地和第 40 千人队指挥所已在上一关（G40 闪电突破）拿下
  site(3, 10, "G40突破集结区", "alliance", true), site(4, 9, "G40-1阵地", "alliance"),
  site(4, 7, "第40千人队指挥所", "alliance"),
  site(8, 3, "330高地", "legion", true),
  site(8, 0, "第四万人队师部", "legion", true),
  site(0, 8, "G39防区", "legion", false, "ruins"), site(9, 9, "G41防区", "legion", false, "ruins"),
  ...[[4, 6], [5, 5], [6, 4], [7, 4], [8, 4], [8, 2]].map(([col, row]): GridBrush => ({ col, row, terrain: "road", supplyRoad: true })),
  ...[[0, 0], [1, 0], [2, 0], [2, 2], [3, 2], [12, 2], [13, 2], [15, 0]].map(([col, row]): GridBrush => ({ col, row, terrain: "mountain" })),
];

export const STAGE_11_G40LINE_212: ScenarioDef = {
  ...blueprint212("all-11-g40line-212"), width: 16, height: 11, maxTurns: 11,
  hostileFactions: ["legion", "falcon"],
  // 最后一回合赶到的复国军和雄狮部队由友军 AI 带，朝师部方向进攻
  alliesLabel: "蜜獾与雄狮联军",
  // 467—470：其他防区调兵的有限重整；全部在夜降师部前截止。
  enemyProduction: [{ faction: "legion", unitIds: ["legion_clone", "graycoat_infantry", "mortar_squad"], startingFunds: { coins: 160, alloy: 30 }, maxAlive: 24, maxProduced: 6, untilTurn: 5 }],
  unlockedUnitIds: ["alliance_tank_2", "exo_infantry", "armed_pickup"], unlockedEliteIds: ["death_corps_guard"],
  allowedGeneralIds: ["moles", "bianyuan", "laobai"],
  startingResources: { coins: 320, alloy: 120, tech: 100, respawnPoints: 10 },
  tiles: buildScenarioGrid(16, 11, "alliance", "legion", brushes, (col, row) => row >= 10 || (row >= 7 && col <= 7) ? "alliance" : "legion"),
  units: [
    // 骷髅兵团已经穿过 G40-1，在第 40 千人队指挥所一带集结
    u("moles-11", "alliance_tank_2", "alliance", 4, 7, "moles"),
    u("tank-11-2", "alliance_tank_2", "alliance", 5, 8), u("tank-11-b", "alliance_tank_2b", "alliance", 4, 8),
    u("capture-11-5", "conqueror_5", "alliance", 3, 8), u("capture-11-10", "conqueror_10", "alliance", 5, 7),
    u("grenadier-11-1", "exo_infantry", "alliance", 3, 7), u("grenadier-11-2", "exo_infantry", "alliance", 4, 6),
    u("truck-11", "armed_pickup", "alliance", 2, 8),
    u("g39-11", "legion_clone", "legion", 0, 8), u("g41-11", "legion_clone", "legion", 9, 9),
    ...[[7, 3], [9, 3], [7, 2], [9, 2]].map(([col, row], i) => ({ ...u(`330-aa-${i + 1}`, "legion_quad_aa", "legion", col, row), anchor: { ...ax(col, row), radius: 0 } })),
    u("330-mortar-11", "mortar_squad", "legion", 10, 3),
    { ...u("hq-soft", "graycoat_infantry", "legion", 8, 0, "soft"), anchor: { ...ax(8, 0), radius: 0 } },
    u("hq-guard-11", "graycoat_infantry", "legion", 9, 0),
  ],
  difficultyUnits: {
    veteran: [
      u("v-11-1", "graycoat_infantry", "legion", 8, 7),
      u("v-11-2", "legion_clone", "legion", 9, 8),
      u("v-11-3", "mortar_squad", "legion", 10, 4),
      { ...u("v-11-4", "legion_quad_aa", "legion", 8, 1, undefined, 1, 3), anchor: { ...ax(8, 1), radius: 0 }, morale: "high" },
      { ...u("v-11-6", "legion_quad_aa", "legion", 8, 4, undefined, 1, 3), anchor: { ...ax(8, 4), radius: 1 }, morale: "high" },
      { ...u("v-11-5", "graycoat_infantry", "legion", 9, 1, undefined, 1, 2), anchor: { ...ax(9, 1), radius: 1 } },
    ],
    hardcore: [
      u("h-11-1", "graycoat_infantry", "legion", 7, 0),
      u("h-11-2", "graycoat_infantry", "legion", 10, 0),
      { ...u("h-11-3", "mortar_squad", "legion", 8, 5, undefined, 1, 2), anchor: { ...ax(8, 5), radius: 1 } },
    ],
    // 只在老玩家档：师部两翼三支机动克隆兵，拖慢最后两个剧情目标（硬核另有更高血量、科技和造兵，不再叠加）
    veteranOnly: [
      u("v-11-vo-1", "legion_clone", "legion", 6, 2, undefined, 1, 3),
      u("v-11-vo-2", "legion_clone", "legion", 5, 1, undefined, 1, 3),
      u("v-11-vo-3", "legion_clone", "legion", 12, 1, undefined, 1, 3),
    ],
  },
  objectives: [
    // 467~470：330 由死亡兵团拿下、师部由燃烧夜降控制；装甲先到也要等这两步剧情。
    { id: "330-11", type: "capture", text: "死亡兵团抵达后夺取330高地", targetCoords: [ax(8, 3)], afterEventIds: ["evt-11-E2"] },
    { id: "hq-11", type: "capture", text: "燃烧夜降后控制第四万人队师部", targetCoords: [ax(8, 0)], afterEventIds: ["evt-11-E4"] },
    { id: "road-11", type: "capture", text: "保持盘山公路通行", targetCoords: [ax(8, 4)], optional: true },
  ],
  introDialogues: [say("旁白", "G40-1号阵地和第40千人队指挥所已经拿下。下一站是330高地，和高地后面的第四万人队师部。"), say("moles", "骷髅走盘山路啃正面！死亡兵团等会儿抄近道摸上330高地，燃烧的先待命，各走各的线别撞车！")],
  victoryDialogues: [say("chuguang", "第四万人队的指挥链已被彻底打瘫。俘虏交由雄狮友军接管，骷髅兵团不得停步，继续向北！"), say("bianyuan", "这波算打穿了！死亡兵团原地休整，等亚德的复国军接应汇合，下一站直接去收复蜜獾！")],
  events: [
    { id: "evt-11-E1", trigger: "turn", turn: 3,
      spawnUnits: [
        { ...u("330-simond-11", "graycoat_infantry", "legion", 8, 3, "ximengde", 1, 3), anchor: { ...ax(8, 3), radius: 1 } },
        u("330-simond-guard-11", "graycoat_infantry", "legion", 8, 2, undefined, 1, 3),
        ...returns.map((id, i) => u(id, "legion_clone", "legion", i % 2 ? 15 : 0, 4 + Math.floor(i / 2))),
      ],
      // 西蒙德直属千人队与回防千人队在高难度下更完整（468、474）。
      difficultySpawns: {
        veteran: [
          u("v-330-11", "graycoat_infantry", "legion", 10, 2, undefined, 1, 3),
          u("v-330-11-2", "graycoat_infantry", "legion", 7, 4, undefined, 1, 3),
          u("v-330-11-3", "graycoat_infantry", "legion", 9, 4, undefined, 1, 3),
          u("v-330-11-4", "graycoat_infantry", "legion", 6, 3, undefined, 1, 3),
          u("v-330-11-5", "mortar_squad", "legion", 11, 1, undefined, 1, 3),
          u("v-return-11-1", "graycoat_infantry", "legion", 0, 6, undefined, 1, 2),
          u("v-return-11-2", "graycoat_infantry", "legion", 15, 6, undefined, 1, 2),
          u("v-return-11-3", "graycoat_infantry", "legion", 1, 5, undefined, 1, 2),
          u("v-return-11-4", "graycoat_infantry", "legion", 14, 5, undefined, 1, 2),
          { ...u("rt11-0", "graycoat_infantry", "legion", 12, 3, undefined, 1, 3), anchor: { ...ax(12, 3), radius: 2 } },
        ],
        hardcore: [
          u("h-330-11", "graycoat_infantry", "legion", 11, 3, undefined, 1, 3),
          u("h-330-11-2", "graycoat_infantry", "legion", 9, 5, undefined, 1, 3),
          u("h-return-11-1", "graycoat_infantry", "legion", 1, 6, undefined, 1, 3),
          u("h-return-11-2", "graycoat_infantry", "legion", 15, 7, undefined, 1, 3),
          u("h-return-11-3", "graycoat_infantry", "legion", 1, 4, undefined, 1, 3),
          u("h-return-11-4", "graycoat_infantry", "legion", 14, 4, undefined, 1, 3),
          u("h-330-11-3", "graycoat_infantry", "legion", 11, 2, undefined, 1, 3),
        ],
      },
      dialogues: [say("旁白", "西蒙德的直属威兰特精锐乘卡车抵达330高地，四支回防千人队也正同步向内线收拢。") ] },
    { id: "evt-11-E2", trigger: "turn", turn: 5,
      spawnUnits: [u("bianyuan-11", "tamed_deathclaw", "alliance", 6, 5, "bianyuan"), u("death-rider-11", "tamed_deathclaw", "alliance", 5, 4), u("death-infantry-11", "death_corps_guard", "alliance", 7, 5), u("feint-11", "exo_infantry", "alliance", 10, 6)],
      dialogues: [say("bianyuan", "先头五百骑兵带五百步兵到位了！东南边的佯攻已经咬住敌军工兵，狼骑趁机从西南坡压上去！") ] },
    { id: "evt-11-E3", trigger: "turn", turn: 6,
      bombard: { coords: [], targetUnitUids: ["330-aa-1", "330-aa-2", "330-aa-3"], damage: 9999, targetFactions: ["legion"] },
      spawnUnits: [u("death-follow-11-1", "exo_infantry", "alliance", 4, 5), u("death-follow-11-2", "exo_infantry", "alliance", 3, 5)],
      dialogues: [say("负债大眼", "漂亮，自爆无人机炸废三座高炮！EMP把两边电子设备全震瞎了，别管仪器了，抄步枪直接冲！"), say("bianyuan", "就剩最后第四门高炮，步兵冲上去拔了它！狼骑大多还听号令，全队别停，后续两千人快跟上！") ] },
    // 469—470：用外骨骼步兵近似空降队，不解锁或量产动力甲。
    { id: "evt-11-E4", trigger: "turn", turn: 7,
      spawnUnits: [u("laobai-11", "exo_infantry", "alliance", 6, 0, "laobai"), u("yeshi-11", "exo_infantry", "alliance", 7, 1), u("burning-11", "exo_infantry", "alliance", 10, 1)],
      surrenderUnitUids: ["hq-soft", "hq-guard-11", "v-11-5", "h-11-1", "h-11-2"],
      dialogues: [say("laobai", "燃烧五百人夜降师部成功！各组先按住警卫抢文件，夜十带人立刻把索夫特给我搜出来！"),
        { ...say("yeshi", "索夫特活捉了，正缴械往外押！管住扳机，那些已经放下武器的后勤人员一个都别开枪。"), ifAlive: ["hq-soft"] },
        { ...say("yeshi", "索夫特已经战死了！目标改换，赶紧收缴全部指挥文件，把幸存的警卫统统缴械押走！"), ifDead: ["hq-soft"] } ] },
    { id: "evt-11-E5", trigger: "turn", turn: 8,
      bombard: { coords: [ax(6, 5)], damage: 25, targetFactions: ["alliance"] },
      dialogues: [say("wenzi", "不好，猎鹰的鹰式来援了，W-2打得很吃力！凌云快拖住佩刀，飞艇别停，继续往前压！") ] },
    { id: "evt-11-E6", trigger: "turn", turn: 9,
      bombard: { coords: [ax(7, 5), ax(9, 3)], damage: 20, targetFactions: ["alliance", "legion"] },
      dialogues: [say("旁白", "凌云成功击落佩刀，此后战场上未再出现佩刀空袭；落羽坠落失联，救援行动已另行展开。"), say("chuguang", "空中的运输机和鹰式是小羽在控制，并非猎鹰倒戈！前线各部注意识别敌我，严防发生误击。") ] },
    { id: "evt-11-E7", trigger: "turn", turn: 11, surrenderUnitUids: [...returns, ...[1, 2, 3, 4].flatMap(n => [`v-return-11-${n}`, `h-return-11-${n}`])],
      spawnUnits: [
        { ...u("yade-11", "honeybadger_restoration", "allies", 12, 0), aiOrder: { kind: "attack", target: ax(8, 0) } },
        { ...u("lion-11", "lion_regulars", "allies", 13, 0), aiOrder: { kind: "attack", target: ax(8, 0) } },
      ],
      dialogues: [say("旁白", "回防队残部陆续放下武器投降，由雄狮部队接管看押；与此同时，复国军也已抵达接应死亡兵团。") ] },
  ],
};
