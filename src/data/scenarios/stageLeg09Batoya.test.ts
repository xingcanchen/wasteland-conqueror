import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_LEG09_BATOYA_215 as st, LEG09_COORDS, LEG09_UIDS } from "./stageLeg09Batoya215";
import { capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 964 章（第117万人队杀回巴托亚北岸）；965 章开头的幸存者写进可选目标
const CHAPTER_END = 965;
const { BAFFICA, COUNTER, SECOND_WAVE } = LEG09_UIDS;
const { BEACHHEAD, HQ, SURVIVORS, SHORE } = LEG09_COORDS;
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const start = () => createInitialGameState(st);

describe("军团第9关 杀回巴托亚 · 北岸登陆：地图和原著约定", () => {
  it("军团视角：第117万人队从海上登陆，敌人是穆尔的仆从军第10万人队；不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.legion, "leg-08-117th-214", st.id);
    expect(st).toMatchObject({ campaignLine: "legion", playerFaction: "legion", era: "215", hostileFactions: ["townguard"] });
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(start().units.filter(u => u.defId === "alligator_apc")).toHaveLength(2);
    // 开局第117万人队全在滩头一排
    for (const u of start().units.filter(x => x.faction === "legion")) expect(u.r, u.uid).toBe(1);
    expect(st.tiles.filter(t => t.r === 0).every(t => t.terrain === "river")).toBe(true);
  });
});

describe("军团第9关：剧情和战局同步", () => {
  it("第1回合舰炮轰滩头；第3回合第二批登陆艇；第4回合穆尔反扑，难度越高反扑的人越多", () => {
    const s1 = through(start(), 1);
    const hit = s1.units.filter(u => u.faction === "townguard" && SHORE.some(c => key(c) === key(u)) && st.units.some(v => v.uid === u.uid && v.hp > u.hp));
    expect(hit.length).toBeGreaterThan(0);
    const s3 = through(s1, 3);
    for (const id of SECOND_WAVE) expect(unit(s3, id)?.faction, id).toBe("legion");
    const s4 = through(s3, 4);
    for (const id of COUNTER) expect(unit(s4, id), id).toBeDefined();
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 4).units.filter(u => u.faction === "townguard").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("拿下滩头阵地和指挥部过关；幸存者营地分粮；柏菲卡倒下判负", () => {
    const s0 = start();
    const town = capture(s0, ...colRow(SURVIVORS), unit(s0, "l9-inf-1")!);
    expect(texts(town)).toMatch(/粮食分给幸存者/);
    const head = capture(s0, ...colRow(BEACHHEAD), unit(s0, "l9-exo-1")!);
    expect(texts(head)).toMatch(/曾经逃走的地方/);
    expect(head.outcome).toBe("ongoing");
    const won = capture(head, ...colRow(HQ), unit(head, "l9-exo-2")!);
    expect(won.outcome).toBe("victory");
    expect(advanceTurnAndIncome(without(start(), BAFFICA)).outcome).toBe("defeat");
  });
});
