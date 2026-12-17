import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { hexDistance } from "../../engine/hexMath";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_TN_BLACKSTONE_212 as st, TNBS_COORDS, TNBS_UIDS } from "./stageTnBlackstone212";
import { allLines, allUnits, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 502 章（无人机侦察、选定炮击落点）到 503 章（炮击、滑翔机空降、祭坛）
const CHAPTER_END = 503;
const { ARMOR, EXO, ANDROIDS, ALTAR_GUARD, WAVE1, WAVE2, GLIDERS } = TNBS_UIDS;
const { ALTAR, RANCH, LINE, TOWERS, SHELL_ZONE, COLLAPSE, CAMP_ZONE } = TNBS_COORDS;
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const start = () => createInitialGameState(st);
const mutants = (s: ReturnType<typeof start>) => s.units.filter(u => u.faction === "mutants");
const owner = (s: ReturnType<typeof start>, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))?.owner;
const inside = (zone: { q: number; r: number }[], c: { q: number; r: number }) => zone.some(z => key(z) === key(c));
/** 把指定格上的人挪开，再让一支突击队员走进去占下来 */
const take = (s: ReturnType<typeof start>, c: { q: number; r: number }, uid = ARMOR[1]) => capture(without(s, ...s.units.filter(u => key(u) === key(c) && u.faction === "mutants").map(u => u.uid)), ...colRow(c), unit(s, uid)!);

describe("外传 黑石部落之战：地图和原著约定", () => {
  it("企业第二十六突击队视角：三支动力装甲、三支外骨骼、两支仿生人，没有能带兵的将领；不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.tech_navy, "tn-01-pioneer-211", st.id);
    expectOrder(STAGE_ORDER.tech_navy, st.id, "tn-04-brokenblade-213");
    expect(st).toMatchObject({ campaignLine: "tech_navy", playerFaction: "enterprise", era: "212", hostileFactions: ["mutants"], theaterId: "luoxia_oasis", mapArtOrder: 13 });
    const s = start();
    expect(s.resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.enemyProduction).toBeUndefined();
    for (const id of ARMOR) expect(unit(s, id)?.defId, id).toBe("pioneer_power_armor");
    for (const id of EXO) expect(unit(s, id)?.defId, id).toBe("exo_infantry");
    for (const id of ANDROIDS) expect(unit(s, id)?.defId, id).toBe("g9_blackswan");
    expect(s.units.filter(u => u.faction === "enterprise")).toHaveLength(8);
    expect(allUnits(st).some(u => u.generalId)).toBe(false);
    // 被关押的幸存者是平民，不做兵牌：图上只有突击队、变种人和联盟的滑翔机空降兵
    const kinds = { enterprise: ["pioneer_power_armor", "exo_infantry", "g9_blackswan"], mutants: ["mutant_hunter"], allies: ["glider_airborne"] } as Record<string, string[]>;
    for (const u of allUnits(st)) expect(kinds[u.faction], u.uid).toContain(u.defId);
    // 阵线和祭坛是要守、要拿的据点；两栋斜靠的大楼在炮击区里，阵线不在
    const t = new Map(st.tiles.map(x => [key(x), x]));
    for (const c of [LINE, ALTAR]) expect(t.get(key(c))?.isKeyObjective).toBe(true);
    expect(t.get(key(LINE))?.owner).toBe("enterprise");
    for (const c of [ALTAR, RANCH]) expect(t.get(key(c))?.owner).toBe("mutants");
    for (const c of TOWERS) { expect(t.get(key(c))?.label).toMatch(/斜靠的旧大楼/); expect(inside(SHELL_ZONE, c)).toBe(true); }
    expect(inside(SHELL_ZONE, LINE)).toBe(false);
  });

  it("尺度：不写牧场里的遭遇、不用暗示吃人的台词、不写射杀投降的祭司和关掉呼吸机", () => {
    for (const line of allLines(st)) expect(line.text).not.toMatch(/热汤|油锅|切碎|呼吸机|接生|牲口|子嗣|祭司|投降|治疗舱/);
    expect(st.briefing).not.toMatch(/热汤|油锅|切碎|呼吸机|接生|牲口|子嗣/);
    // 麦克伦、云松、苏明、阿德里亚、顾伟有立绘，用原话
    expect([...new Set(allLines(st).filter(l => l.speaker !== "旁白").map(l => l.speaker))].sort()).toEqual(["云松", "老白", "苏明", "阿德里亚", "麦克伦", "顾伟"].sort());
    expect(allLines(st).filter(l => l.speaker === "顾伟").every(l => l.portraitId === "guwei")).toBe(true);
    expect(allLines(st).filter(l => l.speaker === "云松").every(l => l.portraitId === "yunsong")).toBe(true);
  });
});

describe("外传 黑石部落之战：剧情和战局同步", () => {
  it("第2、3回合变种人从工厂废墟一波波涌出来；难度越高涌出来的越多", () => {
    const s1 = start();
    for (const id of [...WAVE1, ...WAVE2]) expect(unit(s1, id), id).toBeUndefined();
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/揍扁他们/);
    for (const id of WAVE1) expect(unit(s2, id)?.defId, id).toBe("mutant_hunter");
    for (const id of WAVE2) expect(unit(s2, id), id).toBeUndefined();
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/只有两千只/);
    for (const id of WAVE2) expect(unit(s3, id)?.defId, id).toBe("mutant_hunter");
    const count = (d: "rookie" | "veteran" | "hardcore") => mutants(through(createInitialGameState(applyDifficulty(st, d)), 3)).length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("第4回合钢铁之心号炮击、两栋大楼垮塌：炮击区里的变种人挨炸，楼底下的更重；突击队不挨炸，之后不再涌兵", () => {
    const s3 = through(start(), 3);
    // 把几支变种人摆进炮击区和楼底下，再把一支突击队员摆进炮击区
    expect(s3.units.some(u => key(u) === key(TOWERS[0]))).toBe(false);
    const free = SHELL_ZONE.filter(c => !inside(COLLAPSE, c) && !s3.units.some(v => key(v) === key(c)));
    const spot: Record<string, { q: number; r: number }> = { [WAVE1[0]]: TOWERS[0], [WAVE1[1]]: free[0], [EXO[0]]: free[1] };
    const placed = { ...s3, units: s3.units.map(u => spot[u.uid] ? { ...u, ...spot[u.uid] } : u) };
    const s4 = through(placed, 4);
    expect(texts(s4)).toMatch(/最佳时机/);
    expect(texts(s4)).toMatch(/打得漂亮/);
    expect(s4.triggeredEvents).toEqual(expect.arrayContaining(["evt-bs-shell", "evt-bs-collapse"]));
    const before = (id: string) => unit(placed, id)!.hp;
    // 楼底下的先挨炮弹（60）再被大楼砸（100），满血的也活不下来
    expect(before(WAVE1[0])).toBeLessThanOrEqual(160);
    expect(unit(s4, WAVE1[0])).toBeUndefined();
    expect(unit(s4, WAVE1[1])!.hp).toBe(before(WAVE1[1]) - 60);
    expect(unit(s4, EXO[0])!.hp).toBe(before(EXO[0]));
    // 炮击之后寨子里不再往外涌兵：后面的回合事件只刷友军
    for (const e of st.events!.filter(e => (e.turn ?? 0) >= 4)) for (const u of e.spawnUnits ?? []) expect(u.faction).toBe("allies");
  });

  it("第5回合联盟的滑翔机降进寨子、占下牧场；滑翔机空降兵守在牧场和寨子南边，碰不到祭坛", () => {
    const s5 = through(start(), 5);
    expect(texts(s5)).toMatch(/滑翔机/);
    for (const id of GLIDERS) expect(unit(s5, id)?.faction, id).toBe("allies");
    expect(owner(s5, RANCH)).toBe("allies");
    expect(s5.triggeredEvents).toContain("evt-bs-ranch-allies");
    for (const g of st.events!.flatMap(e => e.spawnUnits ?? []).filter(u => u.faction === "allies"))
      expect(hexDistance(g.anchor!, ALTAR), g.uid).toBeGreaterThan(g.anchor!.radius + 1);
  });

  it("第6回合裁决者号上的麦克伦开口，钢铁之心号按坐标打第二轮：寨子里的变种人挨炸，友军不挨", () => {
    const s5 = through(start(), 5);
    const s6 = through(s5, 6);
    expect(texts(s6)).toMatch(/烂摊子/);
    const hit = mutants(s6).filter(u => inside(CAMP_ZONE, u) && unit(s5, u.uid) && unit(s5, u.uid)!.hp > u.hp);
    expect(hit.length).toBeGreaterThan(0);
    expect(unit(s6, ALTAR_GUARD)!.hp).toBeLessThan(unit(s5, ALTAR_GUARD)!.hp);
    for (const id of GLIDERS) expect(unit(s6, id)!.hp, id).toBe(unit(s5, id)!.hp);
  });

  it("次要目标：赶在滑翔机之前摸进牧场就记下，滑翔机来了不再替联盟占一次", () => {
    const early = take(through(start(), 3), RANCH, EXO[1]);
    expect(texts(early)).toMatch(/铁笼/);
    expect(early.triggeredEvents).toContain("evt-bs-ranch");
    const s5 = through(early, 5);
    expect(s5.triggeredEvents).not.toContain("evt-bs-ranch-allies");
    expect(owner(s5, RANCH)).toBe("enterprise");
    // 滑翔机先到，牧场就归了联盟，突击队占不了
    expect(through(start(), 5).triggeredEvents).not.toContain("evt-bs-ranch");
  });
});

describe("外传 黑石部落之战：胜负", () => {
  it("炮击之前阵线失守判负；炮击之后阵线丢了不翻旧账", () => {
    const s2 = through(start(), 2);
    const raider = mutants(s2).find(u => u.uid === WAVE1[0])!;
    expect(capture(without(s2, ARMOR[1]), ...colRow(LINE), raider).outcome).toBe("defeat");
    const s4 = through(start(), 4);
    const late = mutants(s4)[0];
    expect(capture(without(s4, ARMOR[1]), ...colRow(LINE), late).outcome).toBe("ongoing");
  });

  it("滑翔机降落之前拿下祭坛不算赢，等滑翔机到了才赢；超过回合上限判负；丢一台动力装甲不判负", () => {
    const s4 = through(start(), 4);
    const early = take(s4, ALTAR);
    expect(owner(early, ALTAR)).toBe("enterprise");
    expect(early.outcome).toBe("ongoing");
    const won = advanceTurnAndIncome(early);
    expect(won.outcome).toBe("victory");
    expect(texts(won)).toMatch(/没有我们要找的人/);
    expect(take(through(start(), 6), ALTAR).outcome).toBe("victory");
    expect(through(start(), st.maxTurns + 1).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(start(), ARMOR[0])).outcome).toBe("ongoing");
  });
});
