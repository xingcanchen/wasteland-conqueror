import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { UNIT_DEFS } from "../roster";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_FUEL_ROD_212 as st, FUEL_ROD_COORDS, FUEL_ROD_UIDS } from "./stageFuelRod212";
import { allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, expectOrder } from "./stageTestKit";

// 原著 297 章（燃料棒、出发、夜十察觉杀意）到 299 章（蚊子降落、吕北赶到、楚光判断是火炬）
const CHAPTER_END = 299;
const { PLANE, LAOBAI, FANGCHANG, JIEYAN, MG, D_SQUAD, TED, U_SQUAD, TORCH, AHEAD } = FUEL_ROD_UIDS;
const { CRATE, HIGH_RISE, MG_HOUSE, GARDEN } = FUEL_ROD_COORDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const owning = (s: GameState, c: { q: number; r: number }, owner: "alliance" | "torch"): GameState =>
  ({ ...s, tiles: s.tiles.map(t => key(t) === key(c) ? { ...t, owner } : t) });
const start = () => createInitialGameState(st);
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;

describe("护送燃料棒：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits between the jungle fight and Qingshi county", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["laobai"] } });
    expect(st.era).toBe("212");
    expect(st.chapterRef).toMatch(/297~299/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-212-jungle", "all-212-fuelrod");
    expectOrder(line, "all-212-fuelrod", "all-212-qingshi");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(st, CHAPTER_END);
  });

  it("two new 212 units: the Torch exo infiltrator and Ted's one-off mortar exo", () => {
    expect(UNIT_DEFS.torch_exo_raider).toMatchObject({ category: "infantry", minEra: "212" });
    expect(UNIT_DEFS.torch_exo_raider.canonScope).toMatch(/火炬/);
    expect(UNIT_DEFS.torch_mortar_exo).toMatchObject({ category: "artillery", minEra: "212" });
    expect(UNIT_DEFS.torch_mortar_exo.canonScope).toMatch(/唯一/);
    // 训练有素：比掠夺者狂徒硬得多
    expect(UNIT_DEFS.torch_exo_raider.defense).toBeGreaterThan(UNIT_DEFS.raider_mob.defense * 1.5);
  });

  it("the street: the building with the fuel rod, the 20-floor high-rise, the window across the street, the garden 600 m away", () => {
    expect(tile(st, CRATE)).toMatchObject({ owner: "alliance", isKeyObjective: true, label: "藏燃料棒的临街楼房" });
    expect(tile(st, HIGH_RISE)).toMatchObject({ owner: "alliance", label: "二十层的高楼" });
    expect(tile(st, MG_HOUSE)).toMatchObject({ owner: "torch", label: "街对面开火的窗口" });
    expect(tile(st, GARDEN)).toMatchObject({ owner: "torch", isKeyObjective: true, label: "小区花坛（迫击炮阵地）" });
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const t of st.tiles) expect((t.incomeCoins ?? 0) + (t.incomeAlloy ?? 0), key(t)).toBe(0);
  });

  it("five in exoskeletons against the Torch squad: two at the window, Dimitri's four, Ulun's three and Ted", () => {
    const s = start();
    const ox = s.units.filter(u => u.faction === "alliance");
    expect(ox).toHaveLength(5);
    expect(ox.every(u => u.defId === "exo_infantry")).toBe(true);
    expect(unit(s, JIEYAN)!.generalId).toBeUndefined();
    const torch = st.units.filter(u => u.faction === "torch");
    expect(torch.map(u => u.uid).sort()).toEqual([...TORCH].sort());
    expect(torch.every(u => u.anchor)).toBe(true);
    expect(unit(s, TED)!.defId).toBe("torch_mortar_exo");
    // 难度只加敌人：乌伦“前面的队友”，老玩家在花坛周围多一人，硬核再多一人；三档能带的将领一样
    const count = (d: "rookie" | "veteran" | "hardcore") => createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "torch").length;
    expect([count("rookie"), count("veteran"), count("hardcore")]).toEqual([10, 11, 12]);
    expect(new Set(allUnits(st).filter(u => u.generalId && u.faction === "alliance").map(u => u.generalId))).toEqual(new Set(st.allowedGeneralIds));
  });
});

describe("护送燃料棒：剧情和战局同步", () => {
  it("turn 1: jamming airbursts kill the drones; the window opens fire", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/信号干扰弹/);
    expect(texts(s1)).toMatch(/找制高点/);
  });

  it("turn 2: Fangchang's bullet time and explosive arrow hit Dimitri's squad; turn 3: Yeshi's shot and the shouting match", () => {
    const s1 = start();
    const hp = unit(s1, D_SQUAD[0])!.hp;
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/子弹时间/);
    expect(texts(s2)).toMatch(/拉文快不行了/);
    expect(unit(s2, D_SQUAD[0])!.hp).toBeLessThanOrEqual(hp - 60);
    const g = unit(s2, U_SQUAD[1])!.hp;
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/你们已经被包围了/);
    expect(unit(s3, U_SQUAD[1])!.hp).toBeLessThan(g);
  });

  it("turn 4: Chuguang sends Wenzi's shark-mouthed plane and Ted's exo goes up in flames", () => {
    const s4 = through(start(), 4);
    expect(texts(s4)).toMatch(/信号从地图上消失/);
    expect(texts(s4)).toMatch(/啊哒哒哒/);
    expect(unit(s4, TED)).toBeUndefined();
  });

  it("Wenzi's wooden plane joins our side for turns 4 and 5, then flies home to Changjiu farm on turn 6", () => {
    expect(unit(through(start(), 3), PLANE)).toBeUndefined();
    const s4 = through(start(), 4);
    expect(unit(s4, PLANE)).toMatchObject({ faction: "alliance", art: "wenzi_wood_plane", label: "蚊子的木头飞机" });
    expect(UNIT_DEFS[unit(s4, PLANE)!.defId].category).toBe("air");
    expect(unit(through(s4, 5), PLANE)).toBeDefined();
    const s6 = through(s4, 6);
    expect(unit(s6, PLANE)).toBeUndefined();
    expect(texts(s6)).toMatch(/长久农庄/);
  });

  it("losing the fuel-rod building before the plane arrives is a defeat; after that the fight moves to the garden", () => {
    const s2 = through(start(), 2);
    expect(advanceTurnAndIncome(owning(s2, CRATE, "torch")).outcome).toBe("defeat");
    const s4 = through(start(), 4);
    expect(advanceTurnAndIncome(owning(s4, CRATE, "torch")).outcome).not.toBe("defeat");
  });

  it("taking the garden: Ulun fires a flare and the Torch squad withdraws — it wins, nobody surrenders", () => {
    expect(st.events!.some(e => e.surrenderFactions?.length || e.surrenderUnitUids?.length)).toBe(false);
    const s4 = through(start(), 4);
    const taken = capture(s4, ...colRow(GARDEN), s4.units.find(u => u.uid === LAOBAI)!);
    expect(texts(taken)).toMatch(/信号弹/);
    expect(taken.units.some(u => u.faction === "torch")).toBe(false);
    // 硬核档花坛周围多出来的人也一起撤走
    const hard = createInitialGameState(applyDifficulty(st, "hardcore"));
    expect(hard.units.filter(u => AHEAD.includes(u.uid))).toHaveLength(2);
    expect(advanceTurnAndIncome(taken).outcome).toBe("victory");
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-fr-mg", "obj-fr-dimitri"]);
    expect(st.objectives.find(o => o.id === "obj-fr-mg")!.targetUnitUids).toEqual(MG);
  });

  it("intro and victory follow the book", () => {
    const intro = (st.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/燃料棒/, /401号避难所/, /五式/, /两公里/, /立FLAG/, /杀意/]) expect(intro).toMatch(w);
    const victory = (st.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/七八枪/, /自信一点/, /火把/, /吕北/, /往北/, /火炬的人/]) expect(victory).toMatch(w);
    expect(unit(start(), FANGCHANG)!.generalId).toBe("fangchang");
  });
});
