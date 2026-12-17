import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_LEG07_RAVINKA_214 as st, LEG07_COORDS, LEG07_UIDS } from "./stageLeg07Ravinka214";
import { STAGE_24_RAVINKA_214 } from "./stage24Ravinka214";
import { expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit } from "./stageTestKit";

// 卢比斯守拉文卡的这一个月和第 913~943 章的别处战事同时发生，944 章开头回顾；最后的突破是主线第 24 关
const CHAPTER_END = 944;
const { TURRETS, SECOND, RELIEF } = LEG07_UIDS;
const { HUB, PORT, REAR } = LEG07_COORDS;
const start = () => createInitialGameState(st);

describe("军团第7关 沙漠雄狮 · 死守拉文卡：地图和原著约定", () => {
  it("军团视角：卢比斯只有第111万人队一万人；地图和主线第24关是同一片工业区；不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["lubisi"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.legion, "leg-214-tiandu", st.id);
    expect(st).toMatchObject({ campaignLine: "legion", playerFaction: "legion", era: "214", hostileFactions: ["alliance"] });
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    const main = new Map(STAGE_24_RAVINKA_214.tiles.map(t => [key(t), t]));
    for (const t of st.tiles) expect(t.terrain, key(t)).toBe(main.get(key(t))!.terrain);
    for (const id of TURRETS) expect(unit(start(), id)?.defId).toBe("conqueror_turret");
    // 狼蛛、卢比斯自尽都不在本关
    expect(texts(start())).not.toMatch(/狼蛛|自尽/);
  });
});

describe("军团第7关：剧情和战局同步", () => {
  it("第2回合W-3炸工业区；第5回合第二轮进攻；难度越高进攻的人越多", () => {
    const s2 = through(start(), 2);
    const hurt = s2.units.filter(u => u.faction === "legion" && REAR.some(c => key(c) === key(u)) && st.units.some(v => v.uid === u.uid && v.hp > u.hp));
    expect(hurt.length).toBeGreaterThan(0);
    const s5 = through(s2, 5);
    expect(texts(s5)).toMatch(/第二轮进攻/);
    for (const id of SECOND) expect(unit(s5, id), id).toBeDefined();
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 5).units.filter(u => u.faction === "alliance").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("守住工业枢纽和深水港等到第8回合援军就赢；中途丢了工业枢纽判负", () => {
    let s = start();
    for (let i = 0; i < 8 && s.outcome === "ongoing"; i++) s = advanceTurnAndIncome(s);
    for (const id of RELIEF) expect(unit(s, id), id).toBeDefined();
    expect(s.outcome).toBe("victory");
    const s0 = start();
    const lost = { ...s0, tiles: s0.tiles.map(t => key(t) === key(HUB) ? { ...t, owner: "alliance" as const } : t) };
    expect(advanceTurnAndIncome(lost).outcome).toBe("defeat");
    expect(st.tiles.find(t => key(t) === key(PORT))?.isKeyObjective).toBe(true);
  });
});
