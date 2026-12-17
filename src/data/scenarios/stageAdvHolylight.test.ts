import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { CAMPAIGN_SCENARIOS } from "./index";
import { STAGE_ADV_HOLYLIGHT_213 as st, HOLYLIGHT_COORDS, HOLYLIGHT_UIDS } from "./stageAdvHolylight213";
import { allLines, allUnits, capture, expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 792 章（一营空降、骑士团出动）到 795 章（骑士团全军覆没、博鲁多战死）
const CHAPTER_END = 795;
const { KNIGHTS, EXOS, ORDER, NORTH_GUARD, BATTALION, LAOBAI, YANDONG, CHAMPIONS, ROARING, FIRST_LINE, DROP, FOLLOW_UP,
  VET_START, HC_START, VET_FOLLOW, HC_FOLLOW, COMPANY } = HOLYLIGHT_UIDS;
const { DEEP, NORTH_BUNKER, SOUTH_BUNKER, FOYER, TO_VAULT, PLAZA, FLANK } = HOLYLIGHT_COORDS;
const start = () => createInitialGameState(st);
const hostile = (s: GameState) => s.units.filter(u => st.hostileFactions.includes(u.faction));
/** 把一支部队直接摆到某一格（测剧情打击用） */
const place = (s: GameState, uid: string, at: { q: number; r: number }): GameState =>
  ({ ...s, units: s.units.filter(u => u.uid === uid || key(u) !== key(at)).map(u => u.uid === uid ? { ...u, q: at.q, r: at.r } : u) });

describe("狂潮线 圣光骑士团 · 20号避难所外围反空降：地图和原著约定", () => {
  it("圣光骑士团视角的逆转推演：不征兵、不复活；团长不做将领，炎洞氏族是友军", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: [] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.adversaries, "adv-10-weifu-213", st.id);
    expectOrder(STAGE_ORDER.adversaries, st.id, "adv-11-vault13-215");
    expect(st).toMatchObject({ campaignLine: "adversaries", playerFaction: "torch", era: "213", theaterId: "jinchuan_marsh",
      maxTurns: 8, hostileFactions: ["alliance"], alliesLabel: "炎洞氏族" });
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.unlockedEliteIds).toEqual([]);
    expect(st.startingResources.respawnPoints).toBe(0);
    expect(st.enemyProduction ?? []).toEqual([]);
    expect(st.introDialogues![0].text).toMatch(/逆转推演/);
    // 骑士团的人都没有将领；炎洞氏族全是变种人
    const units = allUnits(st);
    expect(units.filter(u => u.faction === "torch").every(u => !u.generalId)).toBe(true);
    expect(new Set(units.filter(u => u.faction === "torch").map(u => u.defId))).toEqual(new Set(["inquisitor_executioner", "torch_exo_raider"]));
    expect(new Set(units.filter(u => u.faction === "allies").map(u => u.defId)))
      .toEqual(new Set(["mutant_cyborg", "mutant_gunner", "mutant_recoilless", "mutant_goblin"]));
    // 敌方只有一营和机械化步兵连，将领只有老白
    expect(units.filter(u => u.faction === "alliance" && u.generalId).map(u => u.generalId)).toEqual(["laobai"]);
    // 圣子没有立绘：只在旁白里；团长用“圣光骑士团团长”的立绘说那句“天国万岁”；博鲁多用自己的立绘说原话；杀人之匕用自己的立绘说频道里的原话
    expect(allLines(st).some(l => /圣子/.test(l.speaker))).toBe(false);
    for (const [name, id] of Object.entries({ 圣光骑士团团长: "shengguangtuanzhang" })) {
      const said = allLines(st).filter(l => l.speaker === name);
      expect(said.length, name).toBeGreaterThan(0);
      for (const l of said) expect(l.portraitId, name).toBe(id);
    }
    expect(allLines(st).filter(l => l.speaker === "博鲁多·炎洞").length).toBe(2);
    expect(allLines(st).filter(l => l.speaker === "博鲁多·炎洞").every(l => l.portraitId === "boluduo")).toBe(true);
    expect(allLines(st).filter(l => l.speaker === "杀人之匕").length).toBeGreaterThan(0);
    expect(allLines(st).filter(l => l.speaker === "杀人之匕").every(l => l.portraitId === "sharenzhibi")).toBe(true);
    expect(allLines(st).some(l => l.speaker === "圣光骑士团团长" && /天国万岁/.test(l.text))).toBe(true);
    expect(allLines(st).some(l => l.speaker === "博鲁多·炎洞" && /炎洞绝不投降！绝不！/.test(l.text))).toBe(true);
    // 只打仗：地牢和里面的幸存者不上地图、不写
    expect(st.tiles.some(t => /地牢|幸存者/.test(t.label ?? ""))).toBe(false);
    expect(allLines(st).some(l => /地牢|幸存者|苗床/.test(l.text))).toBe(false);
  });

  it("和主线死亡海岸是同一片海涯行省，沿用那一关的地区画面", () => {
    const art = (id: string) => { const s = CAMPAIGN_SCENARIOS.find(x => x.id === id)!; return s.mapArtOrder ?? s.order; };
    expect(art(st.id)).toBe(art("all-21-deathcoast-213"));
    expect(art(st.id)).toBe(art("leg-213-heaven"));
  });

  it("地图：西边炎洞氏族的地堡，中间被攻破的第一道防线和空降场，东边骑士团压过来的巷子", () => {
    const tiles = new Map(st.tiles.map(t => [key(t), t]));
    expect(tiles.get(key(DEEP))).toMatchObject({ owner: "allies", isKeyObjective: true, terrain: "city", structure: { kind: "bunker", faction: "allies" } });
    for (const c of [NORTH_BUNKER, SOUTH_BUNKER]) expect(tiles.get(key(c))).toMatchObject({ owner: "allies", structure: { kind: "bunker", faction: "allies" } });
    expect(tiles.get(key(FOYER))).toMatchObject({ owner: "alliance", terrain: "city", label: "地堡前厅（第一道防线）" });
    expect(tiles.get(key(TO_VAULT))?.label).toMatch(/20号避难所入口/);
    expect(st.tiles.filter(t => t.label === "被打哑的防空炮阵地")).toHaveLength(2);
    expect(st.tiles.filter(t => t.structure?.kind === "trench").every(t => t.structure!.faction === "torch" && t.owner === "torch")).toBe(true);
    // 空降场是开阔地，挨钻地弹的格子都在一营手里；骑士团的侧翼在东边
    expect(PLAZA.length).toBeGreaterThan(10);
    for (const c of PLAZA) expect(tiles.get(key(c))).toMatchObject({ terrain: "plains", owner: "alliance" });
    for (const c of FLANK) expect(tiles.get(key(c))?.owner).toBe("torch");
    // 骑士团开局都在东边的巷子和掩体里
    for (const uid of ORDER) expect(FLANK.map(key)).toContain(key(unit(start(), uid)!));
  });
});

describe("狂潮线 圣光骑士团 · 20号避难所外围反空降：按回合的剧情", () => {
  it("开局：一营攻破了第一道防线、守着前厅；炎洞氏族挨过轰炸，守着地堡", () => {
    const s = start();
    expect(s.units.filter(u => u.faction === "torch")).toHaveLength(8);
    for (const uid of YANDONG) expect(unit(s, uid)?.faction, uid).toBe("allies");
    for (const uid of [...FIRST_LINE, ...DROP]) expect(unit(s, uid)?.faction, uid).toBe("alliance");
    expect(unit(s, "hl-bn-foyer")).toMatchObject({ q: FOYER.q, r: FOYER.r });
    expect(texts(s)).toMatch(/流沙/);
    expect(texts(s)).toMatch(/危险已经逼近了他的身旁/);
    for (const uid of [...CHAMPIONS, ...ROARING, ...FOLLOW_UP, ...COMPANY]) expect(unit(s, uid), uid).toBeUndefined();
  });

  it("第2回合：大只佬、勇士杀到战场；第3回合：一营后面的小队压上来", () => {
    const s2 = through(start(), 2);
    for (const uid of CHAMPIONS) expect(unit(s2, uid)?.faction, uid).toBe("allies");
    expect(texts(s2)).toMatch(/钻地弹打光了/);
    for (const uid of FOLLOW_UP) expect(unit(s2, uid), uid).toBeUndefined();
    const s3 = through(start(), 3);
    for (const uid of FOLLOW_UP) expect(unit(s3, uid)?.faction, uid).toBe("alliance");
    expect(texts(s3)).toMatch(/我们需要弹药/);
  });

  it("第4回合：炮艇机回来了，钻地弹砸穿北边的碉堡", () => {
    const s3 = through(start(), 3);
    const s4 = advanceTurnAndIncome(s3);
    expect(unit(s4, NORTH_GUARD)!.hp).toBe(unit(s3, NORTH_GUARD)!.hp - 60);
    expect(texts(s4)).toMatch(/霸王/);
    expect(texts(s4)).toMatch(/开阔地/);
  });

  it("第5、6回合：圣子离开；冲上空降场开阔地的骑士挨钻地弹，留在掩体里的不挨，一营自己不挨", () => {
    const plaza = PLAZA.find(c => !start().units.some(u => key(u) === key(c)))!;
    const s5 = advanceTurnAndIncome(place(through(start(), 4), KNIGHTS[0], plaza));
    expect(texts(s5)).toMatch(/圣子万岁/);
    expect(texts(s5)).toMatch(/这一次，骑士团没有冲出掩体/);
    expect(unit(s5, KNIGHTS[0])!.hp).toBe(unit(start(), KNIGHTS[0])!.maxHp - 60);
    expect(unit(s5, KNIGHTS[1])!.hp).toBe(unit(start(), KNIGHTS[1])!.maxHp);
    const drop = unit(s5, DROP[0])!;
    expect(PLAZA.map(key)).toContain(key(drop));
    expect(drop.hp).toBe(drop.maxHp);
    const s6 = advanceTurnAndIncome(place(through(start(), 5), EXOS[0], plaza));
    expect(unit(s6, EXOS[0])!.hp).toBe(unit(start(), EXOS[0])!.maxHp - 60);
    for (const uid of ROARING) expect(unit(s6, uid)?.faction, uid).toBe("allies");
    expect(texts(s6)).toMatch(/变种人的吼声/);
  });

  it("第7回合：老白拿下20号，机械化步兵连从骑士团身后杀来；第8回合火箭巢覆盖侧翼", () => {
    const s6 = through(start(), 6);
    for (const uid of COMPANY) expect(unit(s6, uid), uid).toBeUndefined();
    const s7 = through(start(), 7);
    for (const uid of COMPANY) expect(unit(s7, uid)?.faction, uid).toBe("alliance");
    expect(unit(s7, LAOBAI)?.generalId).toBe("laobai");
    expect(texts(s7)).toMatch(/20号避难所已经控制/);
    expect(texts(s7)).toMatch(/让你们久等了/);
    const s8 = advanceTurnAndIncome(s7);
    expect(texts(s8)).toMatch(/火箭巢/);
    expect(texts(s8)).toMatch(/天国万岁/);
    // 还留在东边巷子里的骑士挨了火箭；机械化步兵连自己不挨
    for (const uid of ORDER) expect(unit(s8, uid)!.hp, uid).toBe(unit(s7, uid)!.hp - 50);
    for (const uid of COMPANY) expect(unit(s8, uid)!.hp, uid).toBe(unit(s7, uid)!.hp);
  });

  it("夺回地堡前厅，播一句旁白", () => {
    const taken = capture(start(), 5, 5, unit(start(), KNIGHTS[0])!);
    expect(taken.triggeredEvents).toContain("evt-hl-foyer");
    expect(texts(taken)).toMatch(/第一道防线/);
  });
});

describe("狂潮线 圣光骑士团 · 20号避难所外围反空降：胜负", () => {
  it("打垮冲进地堡群的一营小队就赢；后面的小队还没压上来时不算", () => {
    const early = without(start(), ...BATTALION);
    expect(advanceTurnAndIncome(early).outcome).toBe("ongoing");
    const won = advanceTurnAndIncome(without(through(start(), 3), ...BATTALION));
    expect(won.outcome).toBe("victory");
    expect(won.pendingDialogues.map(l => l.text).join("\n")).toMatch(/全军覆没/);
    // 机械化步兵连不在要打垮的名单里
    for (const uid of COMPANY) expect(BATTALION).not.toContain(uid);
  });

  it("老玩家、硬核多出来的一营小队也要打掉", () => {
    for (const d of ["veteran", "hardcore"] as const) {
      const s3 = through(createInitialGameState(applyDifficulty(st, d)), 3);
      const base = [...FIRST_LINE, ...DROP, ...FOLLOW_UP];
      expect(advanceTurnAndIncome(without(s3, ...base)).outcome, d).toBe("ongoing");
      expect(advanceTurnAndIncome(without(s3, ...BATTALION)).outcome, d).toBe("victory");
    }
    // 硬核在老玩家那几支之外再多几支
    expect(VET_START.length + VET_FOLLOW.length).toBeGreaterThan(0);
    expect(HC_START.length + HC_FOLLOW.length).toBeGreaterThan(0);
  });

  it("骑士团丢了四支判负，丢三支不判负；八个回合打不垮一营判负；次要目标丢了不判负", () => {
    const s = through(start(), 3);
    expect(advanceTurnAndIncome(without(s, ...ORDER.slice(0, 3))).outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(without(s, ...ORDER.slice(0, 4))).outcome).toBe("defeat");
    expect(through(start(), 9).outcome).toBe("defeat");
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-hl-foyer", "obj-hl-deep"]);
    // 地堡深处丢了只是次要目标没做到
    const lost = { ...s, tiles: s.tiles.map(t => key(t) === key(DEEP) ? { ...t, owner: "alliance" as const } : t) };
    expect(advanceTurnAndIncome(lost).outcome).toBe("ongoing");
  });

  it("难度越高，一营的人越多", () => {
    const count = (d: "rookie" | "veteran" | "hardcore") => hostile(through(createInitialGameState(applyDifficulty(st, d)), 3)).length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });
});
