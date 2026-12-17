import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, attackUnit, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { GENERAL_DEFS } from "../roster";
import { STAGE_25_AVENT_215 as AVENT } from "./stage25Avent215";
import { STAGE_LEG_WORLDTOWER_215 as st, LEG_WORLDTOWER_COORDS, LEG_WORLDTOWER_UIDS } from "./stageLegWorldTower215";
import { allLines, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";
import { ax } from "./mapBuilder";

// 原著 965~966 章（世界之塔里出事、停火调转枪口、“鱼叉”导弹和老白跳进第 68 层），胜利对白到 967 章
const CHAPTER_END = 967;
const { BALDWIN, VETERANS, LOGISTICS, DEATH, SKULLS, MASS, CHIMERA, JETS, AIRSHIPS, ALLIANCE_ALL, ALLIANCE_EXTRA_UIDS, FLANKERS, REGROUPED, TENDRILS } = LEG_WORLDTOWER_UIDS;
const { TOWER, INNER, HQ, GATE, EAST, CAMP, ALLIANCE_GROUND } = LEG_WORLDTOWER_COORDS;
const start = () => createInitialGameState(st);
const tile = (s: GameState, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const lose = (s: GameState, c: { q: number; r: number }) => ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner: "torch" as const } : t) });
const progress = (s: GameState, id: string) =>
  objectiveProgress(st.objectives.find(o => o.id === id)!, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);

describe("军团线 亚文特 · 世界之塔下的停火：地图和原著约定", () => {
  it("军团线最后一关：鲍德温的第200万人队守城，开局敌人是攻进南入口的死亡兵团和骷髅兵团；不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["baodewen"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.legion, "leg-09-batoya-215", st.id);
    expect(STAGE_ORDER.legion.at(-1)).toBe(st.id);
    expect(st).toMatchObject({ campaignLine: "legion", playerFaction: "legion", era: "215", maxTurns: 8, hostileFactions: ["alliance", "torch"] });
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.allowedGeneralIds).toEqual(["baodewen"]);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(unit(start(), BALDWIN)).toMatchObject({ faction: "legion", defId: "hyena_apc", ...HQ });
    // 开局世界之塔还没出事：图上没有失控的血肉
    expect(start().units.some(u => u.faction === "torch")).toBe(false);
  });

  it("沿用主线“亚文特合围”的地图：南入口、反扑集合点、内城通路口、两片内城区、暗堡和壕沟都在原处", () => {
    expect(st.mapArtOrder).toBe(25);
    const avent = new Map(AVENT.tiles.map(t => [key(t), t]));
    for (const [col, row] of [[8, 1], [5, 1], [11, 1], [8, 2], [8, 4], [8, 9], [8, 10]]) {
      const here = tile(start(), ax(col, row)), there = avent.get(key(ax(col, row)))!;
      expect(here.label, `${col},${row}`).toBe(there.label);
      expect(here.terrain).toBe(there.terrain);
    }
    for (const [col, row] of [[5, 3], [10, 3]]) expect(tile(start(), ax(col, row)).structure).toMatchObject({ kind: "bunker", faction: "legion" });
    for (const [col, row] of [[5, 5], [8, 5], [11, 5]]) expect(tile(start(), ax(col, row)).structure).toMatchObject({ kind: "trench", faction: "legion" });
    for (const [col, row] of [[4, 7], [7, 7], [10, 7], [13, 7]]) expect(tile(start(), ax(col, row)).structure).toMatchObject({ kind: "trench", faction: "alliance" });
    expect(tile(start(), TOWER)).toMatchObject({ label: "世界之塔", owner: "legion" });
    expect(tile(start(), HQ)).toMatchObject({ label: "反扑集合点", owner: "legion", isKeyObjective: true });
    expect(tile(start(), GATE).owner).toBe("alliance");
    expect(tile(start(), CAMP)).toMatchObject({ label: "第200万人队后勤营地", owner: "legion" });
  });

  it("提尔和喇叭里喊话的人没有立绘，只在旁白里出现；鲍德温用自己的立绘说原著里的话，另外开口的只有方长、老白、落羽", () => {
    const named = new Set(["旁白", "鲍德温", ...["fangchang", "laobai", "luoyu"].map(id => GENERAL_DEFS[id].name)]);
    for (const line of allLines(st)) expect(named.has(line.speaker), line.speaker).toBe(true);
    expect(allLines(st).filter(l => l.speaker === "鲍德温").length, "鲍德温").toBeGreaterThan(0);
    expect(allLines(st).filter(l => l.speaker === "鲍德温").every(l => l.portraitId === "baodewen"), "鲍德温").toBe(true);
    const all = allLines(st).map(l => l.text).join("\n");
    expect(all).toMatch(/他就在第68楼/);
    expect(all).not.toMatch(/奥古斯|马丁/);
  });
});

describe("军团线 世界之塔下的停火：剧情和战局同步", () => {
  it("第1回合骷髅兵团往后方穿插；第2回合世界之塔被肉块吞没，塔下一圈挨打", () => {
    const s1 = through(start(), 1);
    for (const id of FLANKERS) expect(unit(s1, id), id).toMatchObject({ faction: "alliance" });
    const inner = unit(s1, VETERANS[3])!;
    expect(inner).toMatchObject(INNER);
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/世界之塔里出事了/);
    expect(tile(s2, TOWER).owner).toBe("torch");
    expect(unit(s2, MASS)).toMatchObject({ faction: "torch", defId: "stitched_behemoth", anchor: { ...TOWER, radius: 0 } });
    for (const id of TENDRILS[0]) expect(unit(s2, id)?.faction, id).toBe("torch");
    expect(unit(s2, VETERANS[3])!.hp).toBe(inner.hp - 40);
  });

  it("第3回合落羽撞机、怪物一声吼叫，触须横扫塔下三圈", () => {
    const s2 = through(start(), 2);
    const gate = unit(s2, VETERANS[0])!.hp;
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/拜托了，小羽/);
    expect(texts(s3)).toMatch(/停止了战斗/);
    for (const id of TENDRILS[1]) expect(unit(s3, id)?.faction, id).toBe("torch");
    expect(unit(s3, VETERANS[0])!.hp).toBe(gate - 30);
  });

  it("第4回合停火：在场的联盟部队全部转为友军、联盟的阵地归友军，奇美拉逼退触须，百人队重整", () => {
    const s3 = through(start(), 3);
    const tendril = unit(s3, TENDRILS[1][0])!.hp;
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/暂时休战/);
    for (const id of [...DEATH, ...SKULLS, ...FLANKERS]) expect(unit(s4, id), id).toMatchObject({ faction: "allies" });
    expect(s4.units.some(u => u.faction === "alliance")).toBe(false);
    for (const c of ALLIANCE_GROUND) expect(tile(s4, c).owner).toBe("allies");
    expect(unit(s4, CHIMERA)).toMatchObject({ faction: "allies", defId: "chimera_ifv" });
    for (const id of REGROUPED) expect(unit(s4, id), id).toMatchObject({ faction: "legion" });
    // 37 毫米炮逼退的是触须，塔身上那团肉块不挨
    expect(unit(s4, TENDRILS[1][0])!.hp).toBe(tendril - 40);
    expect(unit(s4, MASS)!.hp).toBe(unit(s3, MASS)!.hp);
    // 停火前打得了联盟，停火后打不了
    expect(attackUnit(through(start(), 1), VETERANS[0], DEATH[0]).dealt).toBeGreaterThan(0);
    const truce = attackUnit(s4, VETERANS[0], DEATH[0]);
    expect(truce.dealt).toBe(0);
    expect(truce.state).toBe(s4);
  });

  it("各难度多出来的联盟部队停火后退出交火，剩下的敌人只有世界之塔里的血肉", () => {
    for (const d of ["rookie", "veteran", "hardcore"] as const) {
      const s3 = through(createInitialGameState(applyDifficulty(st, d)), 3);
      const extra = s3.units.filter(u => ALLIANCE_EXTRA_UIDS.includes(u.uid)).map(u => u.uid);
      if (d !== "rookie") expect(extra.length, d).toBeGreaterThan(0);
      const s4 = through(s3, 4);
      expect(s4.units.some(u => u.faction === "alliance"), d).toBe(false);
      for (const u of s4.units.filter(x => ALLIANCE_ALL.includes(x.uid))) expect(u.faction, u.uid).toBe("allies");
      for (const uid of extra) expect(unit(s4, uid), uid).toBeUndefined();
      expect(s4.surrenderedUids).toEqual(expect.arrayContaining(extra));
    }
  });

  it("第5回合后勤部队遭到重创、鲍德温放联盟的飞机过去；第6回合两艘飞艇调转炮口", () => {
    const s4 = through(start(), 4);
    const logistics = unit(s4, LOGISTICS)!.hp, baldwin = unit(s4, BALDWIN)!.hp;
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/放他们过去/);
    expect(unit(s5, LOGISTICS)!.hp).toBe(logistics - 45);
    expect(unit(s5, BALDWIN)!.hp).toBe(baldwin);
    for (const id of TENDRILS[2]) expect(unit(s5, id)?.faction, id).toBe("torch");
    for (const id of JETS) expect(unit(s5, id), id).toMatchObject({ faction: "allies", defId: "thunder_fighter", aiOrder: { kind: "attack", target: TOWER } });
    const s6 = through(s5, 6);
    expect(texts(s6)).toMatch(/五艘打出了白旗/);
    for (const id of AIRSHIPS) expect(unit(s6, id), id).toMatchObject({ faction: "legion", defId: "iron_heart_airship" });
    for (const id of TENDRILS[3]) expect(unit(s6, id)?.faction, id).toBe("torch");
  });

  it("第7回合怪物暴走、飞艇挨打后收起锚链转移，孢子雾罩住塔下两圈", () => {
    const s6 = through(start(), 6);
    const baldwin = unit(s6, BALDWIN)!.hp;
    const s7 = through(s6, 7);
    expect(texts(s7)).toMatch(/彻底的暴走了/);
    expect(texts(s7)).toMatch(/收起锚链/);
    for (const id of AIRSHIPS) expect(unit(s7, id), id).toBeUndefined();
    for (const id of TENDRILS[4]) expect(unit(s7, id)?.faction, id).toBe("torch");
    // 指挥所在塔下第二圈
    expect(unit(s7, BALDWIN)!.hp).toBe(baldwin - 30);
  });

  it("难度越高，停火前压上来的联盟兵越多", () => {
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 3).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });
});

describe("军团线 世界之塔下的停火：胜负", () => {
  it("第8回合“鱼叉”导弹命中、老白跳进第68层，指挥所还在手里就过关", () => {
    const s8 = through(start(), 8);
    expect(s8.outcome).toBe("victory");
    expect(s8.heldObjectiveIds).toContain("obj-wt-hold");
    expect(texts(s8)).toMatch(/鱼叉/);
    expect(texts(s8)).toMatch(/接下来的就交给我好了/);
    expect(through(start(), 7).outcome).toBe("ongoing");
  });

  it("鲍德温倒下判负；导弹打来之前丢了指挥所判负", () => {
    expect(advanceTurnAndIncome(without(start(), BALDWIN)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(through(start(), 6), BALDWIN)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(lose(through(start(), 3), HQ)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(lose(through(start(), 7), HQ)).outcome).toBe("defeat");
  });

  it("次要目标：飞艇到场后打烂塔上的肉块；后勤营地和东内城区撑到导弹打来", () => {
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-wt-airships", "obj-wt-camp"]);
    expect(progress(without(through(start(), 5), MASS), "obj-wt-airships").done).toBe(false);
    expect(progress(without(through(start(), 6), MASS), "obj-wt-airships").done).toBe(true);
    expect(progress(through(start(), 6), "obj-wt-airships").done).toBe(false);
    expect(through(start(), 8).heldObjectiveIds).toContain("obj-wt-camp");
    for (const c of [CAMP, EAST]) {
      const lost = through(lose(through(start(), 7), c), 8);
      expect(lost.outcome).toBe("victory");
      expect(lost.heldObjectiveIds).not.toContain("obj-wt-camp");
    }
  });

  it("开场和胜利对白对上原著", () => {
    const intro = st.introDialogues!.map(l => l.text).join("\n");
    for (const w of [/215年2月/, /第200万人队/, /不到半个月/]) expect(intro).toMatch(w);
    const victory = st.victoryDialogues!.map(l => l.text).join("\n");
    for (const w of [/如枯树般折断/, /战争，结束了/, /鲍德温的投降/, /楼顶/]) expect(victory).toMatch(w);
  });
});
