import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { UNIT_DEFS } from "../roster";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_GARDEN_STREET_211 as st, GARDEN_STREET_COORDS, GARDEN_STREET_UIDS } from "./stageGardenStreet211";
import { allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, expectOrder } from "./stageTestKit";

// 原著 180 章（黑蛇偷袭）到 183 章（普里特投降、供出白鲨）
const CHAPTER_END = 183;
const { KARL, LAMBERT, JERRY, C_SQUAD, B_SQUAD, CHUGUANG, WENZI, MERCS, LATECOMERS } = GARDEN_STREET_UIDS;
const { SNIPER_NEST, HIGH_RISE, ENTRANCE, CAR, TUNNEL_COVER } = GARDEN_STREET_COORDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const start = () => createInitialGameState(st);
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const take = (s: GameState, c: { q: number; r: number }) => capture(s, ...colRow(c));

describe("花园街红名悬赏：地图和原著约定", () => {
  it("matches its blueprint and deployment; it sits between the Yumu snow night and Operation Broken Sword", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["fangchang"] } });
    expect(st.era).toBe("211");
    expect(st.chapterRef).toMatch(/180~183/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-211-yumu", "all-211-gardenstreet");
    expectOrder(line, "all-211-gardenstreet", "all-03-brokensword-211");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(st, CHAPTER_END);
  });

  it("a new 211 unit: the Black Snake mercenary from the Boulder City", () => {
    expect(UNIT_DEFS.black_snake_merc).toMatchObject({ category: "infantry", minEra: "211" });
    expect(UNIT_DEFS.black_snake_merc.canonScope).toMatch(/黑蛇/);
    // 装备精良：比掠夺者狂徒攻防都高
    expect(UNIT_DEFS.black_snake_merc.attack).toBeGreaterThan(UNIT_DEFS.raider_mob.attack);
    expect(UNIT_DEFS.black_snake_merc.defense).toBeGreaterThan(UNIT_DEFS.raider_mob.defense);
  });

  it("the map: Karl's half-collapsed building, the 19-floor high-rise, the station entrance, the train car, the stairs in the tunnel", () => {
    expect(tile(st, SNIPER_NEST)).toMatchObject({ owner: "raiders", isKeyObjective: true, label: "半坍塌的沿街楼房" });
    expect(tile(st, HIGH_RISE)).toMatchObject({ owner: "alliance", label: "十九层的高楼" });
    expect(tile(st, ENTRANCE)).toMatchObject({ owner: "raiders", isKeyObjective: true, label: "花园街地铁站入口" });
    expect(tile(st, CAR)).toMatchObject({ owner: "alliance", label: "站台旁的废弃车厢" });
    expect(tile(st, TUNNEL_COVER)).toMatchObject({ owner: "raiders", isKeyObjective: true, label: "隧道旁的楼梯" });
    // 一场悬赏围剿：不征兵、不复活，敌人不造兵
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.enemyProduction ?? []).toHaveLength(0);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    for (const t of st.tiles) expect((t.incomeCoins ?? 0) + (t.incomeAlloy ?? 0), key(t)).toBe(0);
  });

  it("thirteen mercs in the book: Karl, four in C squad, seven at the stairs, Pritt alone inside the vault", () => {
    expect(MERCS).toHaveLength(12);
    expect(C_SQUAD).toHaveLength(4);
    expect(B_SQUAD).toHaveLength(7);
    const raiders = st.units.filter(u => u.faction === "raiders");
    expect(raiders.map(u => u.uid).sort()).toEqual([...MERCS].sort());
    expect(raiders.every(u => u.defId === "black_snake_merc" && u.anchor)).toBe(true);
    // 卡尔故意留着邻近楼层的啃食者
    expect(st.units.filter(u => u.faction === "mutants").every(u => u.defId === "crawler_swarm")).toBe(true);
    // 难度不加兵：老玩家和硬核只是更耐打
    expect(st.difficultyUnits).toBeUndefined();
    const count = (d: "rookie" | "veteran" | "hardcore") => createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "raiders").length;
    expect([count("rookie"), count("veteran"), count("hardcore")]).toEqual([12, 12, 12]);
    // 蚊子和鼹鼠躲在车厢里；楚光要等拿下入口才登场
    expect(unit(start(), WENZI)).toMatchObject({ q: CAR.q, r: CAR.r, generalId: "wenzi" });
    expect(st.units.some(u => u.uid === CHUGUANG)).toBe(false);
    expect(new Set(allUnits(st).filter(u => u.generalId && u.faction === "alliance").map(u => u.generalId))).toEqual(new Set(st.allowedGeneralIds));
  });
});

describe("花园街红名悬赏：剧情和战局同步", () => {
  it("turn 2: smoke and homemade grenades wear down C squad", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/死亡之网/);
    const hp = unit(s1, C_SQUAD[2])!.hp;
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/白糖/);
    expect(unit(s2, C_SQUAD[2])!.hp).toBe(hp - 20);
  });

  it("taking Karl's building: Karl gives up with a crushed wrist; next turn Yeshi's 'Big Cannon' fires from the 19th floor", () => {
    const s = take(start(), SNIPER_NEST);
    expect(texts(s)).toMatch(/盔甲也太好用了/);
    expect(unit(s, KARL)?.faction).not.toBe("raiders");
    const lhp = unit(s, LAMBERT)!.hp;
    const next = advanceTurnAndIncome(s);
    expect(texts(next)).toMatch(/800米/);
    expect(unit(next, LAMBERT)!.hp).toBeLessThan(lhp);
  });

  it("taking the entrance: Wenzi knocks Lambert out with rebar, and Chuguang finally enters", () => {
    const s = take(start(), ENTRANCE);
    expect(texts(s)).toMatch(/回本了/);
    // 朗伯特是被砸晕的，成了四名俘虏之一
    expect(unit(s, LAMBERT)?.faction ?? "gone").not.toBe("raiders");
    expect(texts(s)).toMatch(/终于轮到我登场了/);
    expect(unit(s, CHUGUANG)).toMatchObject({ faction: "alliance", generalId: "chuguang" });
    // 后面接了悬赏的玩家还在赶来
    for (const id of LATECOMERS) expect(unit(s, id)?.faction).toBe("alliance");
    // 下一回合：老白开盾、高斯步枪、哨声冲锋
    const next = advanceTurnAndIncome(s);
    expect(texts(next)).toMatch(/锤子也太牛批了/);
    expect(texts(next)).toMatch(/高斯步枪/);
    expect(unit(next, B_SQUAD[1])).toBeUndefined();
  });

  it("the stairs only count after Chuguang's charge; then Jerry and everyone left surrender", () => {
    const tunnel = st.objectives.find(o => o.id === "obj-gs-tunnel")!;
    expect(tunnel.afterEventIds).toEqual(["evt-gs-tunnel"]);
    let s = take(start(), ENTRANCE);
    s = advanceTurnAndIncome(s);
    s = take(s, TUNNEL_COVER);
    expect(texts(s)).toMatch(/我们投降/);
    expect(s.units.some(u => u.faction === "raiders")).toBe(false);
    expect(advanceTurnAndIncome(s).outcome).toBe("victory");
    expect(unit(s, JERRY)?.faction ?? "gone").not.toBe("raiders");
  });

  it("the sniper and the hidden pair in the car are optional", () => {
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-gs-nest", "obj-gs-car"]);
  });

  it("intro and victory follow the book", () => {
    const intro = (st.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/吃午饭/, /十五具尸体/, /红名/, /200银币、200贡献/, /狩猎要开始了/]) expect(intro).toMatch(w);
    const victory = (st.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/人海淹没/, /长钉/, /黑色的?手提箱/, /白鲨/, /只有四人被俘/, /伤亡17人/]) expect(victory).toMatch(w);
  });
});
