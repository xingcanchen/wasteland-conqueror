import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { UNIT_DEFS } from "../data/roster";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import { createInitialGameState, type GameState } from "../engine/gameState";
import { battleCues, battleIsTense, bodyKind, MAX_CUES_PER_STEP, selectSound, weaponSound } from "./battleCues";
import { BATTLE_TENSE_MUSIC, BATTLE_THEME_MUSIC, BATTLE_THEMES, battleMusic, battleTheme } from "./battleMusic";
import { CAMPAIGN_FACTION_LINES } from "../data/campaignCatalog";
import { HALL_MUSIC, hallMusic, SOUND_BY_ID, SOUND_CUES, soundFiles } from "./soundManifest";

const start = () => createInitialGameState(CAMPAIGN_SCENARIOS[0]);
const ids = (cues: { id: string }[]) => cues.map((c) => c.id);

describe("声音清单", () => {
  it("每条都有中文名和制作说明，编号不重复", () => {
    expect(new Set(SOUND_CUES.map((c) => c.id)).size).toBe(SOUND_CUES.length);
    for (const c of SOUND_CUES) {
      expect(c.label, c.id).toMatch(/[一-龥]/);
      expect(c.brief.length, c.id).toBeGreaterThan(8);
      expect(c.volume, c.id).toBeGreaterThan(0);
      expect(c.volume, c.id).toBeLessThanOrEqual(1);
    }
  });

  it("不做人物配音：制作说明里没有台词、念白", () => {
    for (const c of SOUND_CUES) expect(c.brief, c.id).not.toMatch(/台词：|念白|喊出|说出/);
  });

  it("标了 ready 的文件都在，没标的文件都不在（放进文件后要把 ready 改成 true）", () => {
    for (const c of SOUND_CUES)
      for (const f of soundFiles(c)) expect(existsSync(`public/${f.replace(/^\.\//, "")}`), f).toBe(c.ready);
  });

  it("每个兵种的开火、移动、阵亡都有对应的声音", () => {
    for (const id of Object.keys(UNIT_DEFS)) {
      expect(SOUND_BY_ID[weaponSound(id)], `${id} 开火`).toBeDefined();
      expect(["infantry", "creature", "wheeled", "tracked", "air", "ship"]).toContain(bodyKind(id));
    }
    expect(weaponSound("tamed_deathclaw")).toBe("fire_creature");
    expect(weaponSound("alliance_tank_1")).toBe("fire_tank_cannon");
    expect(weaponSound("mortar_squad")).toBe("fire_mortar");
    expect(bodyKind("armed_pickup")).toBe("wheeled");
    expect(bodyKind("alliance_tank_1")).toBe("tracked");
  });

  it("选中部队：步兵、装甲、空军、海军、变种生物各有一种声音，每个兵种都对得上", () => {
    for (const id of Object.keys(UNIT_DEFS)) expect(SOUND_BY_ID[selectSound(id)]?.ready, `${id} 选中`).toBe(true);
    const cat = (c: string) => Object.keys(UNIT_DEFS).find((id) => UNIT_DEFS[id].category === c && bodyKind(id) !== "creature")!;
    expect(selectSound(cat("infantry"))).toBe("select_infantry");
    expect(selectSound("alliance_tank_1")).toBe("select_armor");
    expect(selectSound("armed_pickup")).toBe("select_armor");
    expect(selectSound(cat("air"))).toBe("select_air");
    expect(selectSound(cat("naval"))).toBe("select_naval");
    expect(selectSound("tamed_deathclaw")).toBe("select_creature");
  });

  it("界面和战斗用到的曲目都在清单里", () => {
    for (const id of ["music_title", "music_hq", ...Object.values(HALL_MUSIC), ...Object.values(BATTLE_THEME_MUSIC), ...BATTLE_TENSE_MUSIC, "sting_victory", "sting_defeat", "ui_click"])
      expect(SOUND_BY_ID[id], id).toBeDefined();
  });

  it("战斗音乐按关卡地形和主题挑：每个主题都有关卡用、曲子各不相同，典型的关对得上", () => {
    const byId = Object.fromEntries(CAMPAIGN_SCENARIOS.map((s) => [s.id, s]));
    const used = new Set(CAMPAIGN_SCENARIOS.map((s) => battleTheme(s)));
    for (const t of BATTLE_THEMES) {
      expect(used.has(t.id), t.id).toBe(true);
      expect(SOUND_BY_ID[t.music]?.ready, t.music).toBe(true);
    }
    expect(new Set(BATTLE_THEMES.map((t) => t.music)).size).toBe(BATTLE_THEMES.length);
    const theme = (id: string) => battleTheme(byId[id]);
    expect(theme("all-04-springthunder-212")).toBe("snow");
    expect(theme("adv-03-blacksnake-212")).toBe("snow");
    expect(theme("adv-211-zhongzhou")).toBe("snow");
    expect(theme("all-10-lostvalley-212")).toBe("desert");
    expect(theme("tn-05-shazhou-213")).toBe("ocean");
    expect(theme("all-20-shazhou-213")).toBe("ocean");
    expect(theme("all-212-fuelrod")).toBe("ruins");
    expect(theme("all-212-jungle")).toBe("grassland");
    expect(theme("all-18-tenpeaks-213")).toBe("mountain");
    expect(theme("all-15-jinhe-213")).toBe("fog");
    expect(theme("all-27-paradise-215")).toBe("sky");
    expect(theme("all-16-singularity-213")).toBe("sky");
    expect(theme("all-211-northgate")).toBe("plains");
    expect(battleMusic(byId["all-04-springthunder-212"], false)).toBe("music_battle_snow");
    expect(BATTLE_TENSE_MUSIC).toContain(battleMusic(byId["all-04-springthunder-212"], true));
  });

  it("战役大厅：每条阵营线选关时有自己的一首，司令部和战役科技两页放司令部音乐", () => {
    const lines = CAMPAIGN_FACTION_LINES.map((l) => l.id);
    expect(Object.keys(HALL_MUSIC).sort()).toEqual([...lines].sort());
    expect(new Set(lines.map((l) => hallMusic("campaigns", l))).size).toBe(lines.length);
    expect(hallMusic("campaigns", "alliance")).toBe("music_hall");
    for (const l of lines) {
      expect(SOUND_BY_ID[hallMusic("campaigns", l)].ready, l).toBe(true);
      expect(hallMusic("hq", l)).toBe("music_hq");
      expect(hallMusic("tech", l)).toBe("music_hq");
    }
  });
});

describe("战场音效规则", () => {
  it("开火：攻击方的武器声，然后命中声；歼灭时接着放阵亡声", () => {
    const s = start();
    const player = s.scenario.playerFaction;
    const me = s.units.find((u) => u.faction === player)!;
    const foe = s.units.find((u) => u.faction !== player && u.faction !== "allies")!;
    const hit: GameState = { ...s, units: s.units.map((u) => (u.uid === me.uid ? { ...u, acted: true } : u.uid === foe.uid ? { ...u, hp: u.hp - 10 } : u)) };
    const cues = battleCues(s, hit);
    expect(cues[0]).toEqual({ id: weaponSound(me.defId), delayMs: 0 });
    expect(ids(cues)).toContain(bodyKind(foe.defId) === "infantry" || bodyKind(foe.defId) === "creature" ? "hit_soft" : "hit_armor");
    const kill: GameState = { ...hit, units: hit.units.filter((u) => u.uid !== foe.uid) };
    expect(ids(battleCues(s, kill)).some((id) => id.startsWith("destroy_"))).toBe(true);
    // 投降离场不算被歼灭
    expect(ids(battleCues(s, { ...kill, surrenderedUids: [foe.uid] })).some((id) => id.startsWith("destroy_"))).toBe(false);
  });

  it("移动、占领、回合切换、胜负", () => {
    const s = start();
    const player = s.scenario.playerFaction;
    const me = s.units.find((u) => u.faction === player)!;
    const moved: GameState = { ...s, units: s.units.map((u) => (u.uid === me.uid ? { ...u, q: u.q + 1 } : u)) };
    expect(ids(battleCues(s, moved))[0]).toMatch(/^move_/);
    const site = s.tiles.find((t) => t.terrain === "city" && t.owner !== player)!;
    const taken: GameState = { ...s, tiles: s.tiles.map((t) => (t === site ? { ...t, owner: player } : t)) };
    expect(ids(battleCues(s, taken))).toContain("capture_city");
    // 占领时城市等级从“没写”变成基础等级，不放升级声；自己的城升级才放
    const takenLv: GameState = { ...s, tiles: s.tiles.map((t) => (t === site ? { ...t, owner: player, cityLevel: (site.cityLevel ?? 1) + 1 } as typeof t : t)) };
    expect(ids(battleCues(s, takenLv))).not.toContain("city_upgrade");
    const mine = s.tiles.find((t) => t.terrain === "city" && t.owner === player && (t.cityLevel ?? 1) < 4) ?? { ...site, owner: player, cityLevel: 1 };
    const own: GameState = { ...s, tiles: s.tiles.map((t) => (t.q === mine.q && t.r === mine.r ? mine : t)) };
    const up: GameState = { ...own, tiles: own.tiles.map((t) => (t === mine ? ({ ...t, cityLevel: (mine.cityLevel ?? 1) + 1 } as typeof t) : t)) };
    expect(ids(battleCues(own, up))).toContain("city_upgrade");
    expect(ids(battleCues(s, { ...s, activeFaction: "falcon", turn: s.turn }))).toContain("turn_enemy");
    expect(ids(battleCues(s, { ...s, outcome: "victory" }))).toContain("sting_victory");
    expect(ids(battleCues(s, { ...s, outcome: "defeat" }))).toContain("sting_defeat");
  });

  it("剧情炮击 / 空袭：触发带区域打击的剧情事件时先放爆炸，被炸没的部队随后放阵亡声", () => {
    const area = (e: NonNullable<GameState["scenario"]["events"]>[number]) => (e.bombard?.coords.length ?? 0) > 0;
    const sc = CAMPAIGN_SCENARIOS.find((x) => x.events?.some(area))!;
    const ev = sc.events!.find(area)!;
    const s = createInitialGameState(sc);
    const victim = s.units.find((u) => u.faction !== sc.playerFaction && u.faction !== "allies")!;
    const after: GameState = { ...s, triggeredEvents: [...s.triggeredEvents, ev.id], units: s.units.filter((u) => u.uid !== victim.uid) };
    const cues = battleCues(s, after);
    expect(cues[0]).toEqual({ id: "bombard", delayMs: 0 });
    expect(cues.find((c) => c.id.startsWith("destroy_"))?.delayMs).toBeGreaterThan(800);
    // 没有区域打击的剧情事件不放炮击声
    const plain = sc.events!.find((e) => !e.bombard);
    if (plain) expect(ids(battleCues(s, { ...s, triggeredEvents: [...s.triggeredEvents, plain.id] }))).not.toContain("bombard");
    // 只点名打掉某个单位的（狙杀、无人机点杀）也不放成片的爆炸，只放阵亡声
    const sc2 = CAMPAIGN_SCENARIOS.find((x) => x.events?.some((e) => e.bombard && !area(e)))!;
    const snipe = sc2.events!.find((e) => e.bombard && !area(e))!;
    const s2 = createInitialGameState(sc2);
    const target = s2.units.find((u) => u.uid === snipe.bombard!.targetUnitUids![0]) ?? s2.units.find((u) => u.faction !== sc2.playerFaction)!;
    const sniped = ids(battleCues(s2, { ...s2, triggeredEvents: [...s2.triggeredEvents, snipe.id], units: s2.units.filter((u) => u.uid !== target.uid) }));
    expect(sniped).not.toContain("bombard");
    expect(sniped.some((id) => id.startsWith("destroy_"))).toBe(true);
    // 点名打伤、没打死（第 1 关的哨声排枪）：放一声命中
    const wounded = ids(battleCues(s2, { ...s2, triggeredEvents: [...s2.triggeredEvents, snipe.id], units: s2.units.map((u) => (u.uid === target.uid ? { ...u, hp: u.hp - 10 } : u)) }));
    expect(wounded.some((id) => id.startsWith("hit_"))).toBe(true);
    expect(wounded).not.toContain("bombard");
    // 没有剧情打击时，掉血（比如回合开始的地形伤害）不放命中声
    const drained = ids(battleCues(s2, { ...s2, units: s2.units.map((u) => (u.uid === target.uid ? { ...u, hp: u.hp - 10 } : u)) }));
    expect(drained.some((id) => id.startsWith("hit_"))).toBe(false);
    expect(SOUND_BY_ID.bombard.ready).toBe(true);
  });

  it("敌军回合的战鼓：AI 演播时战局的行动方不变，由界面在开始演播敌军回合时放（友军走完接敌军、没有友军直接进敌军，两处都要放）", () => {
    const app = readFileSync("src/App.tsx", "utf8");
    expect(app).toMatch(/const startEnemyPhase = \(\) => \{[^}]*audio\.play\("turn_enemy"\)/);
    expect(app.match(/startEnemyPhase\(\);/g)?.length).toBe(2);
  });

  it("同一步不重复、不超过上限；换关、同一个状态不出声", () => {
    const s = start();
    expect(battleCues(s, s)).toEqual([]);
    const other = createInitialGameState(CAMPAIGN_SCENARIOS[1]);
    expect(battleCues(s, other)).toEqual([]);
    // 读档、重开本关
    expect(battleCues({ ...s, turn: 5 }, s)).toEqual([]);
    expect(battleCues(s, { ...s, turn: s.turn + 4, outcome: "victory" })).toEqual([]);
    const busy: GameState = {
      ...s, outcome: "victory", turn: s.turn + 1, triggeredEvents: [...s.triggeredEvents, "x"],
      pendingDialogues: [...s.pendingDialogues, { speaker: "旁白", text: "测试" }],
      tiles: s.tiles.map((t) => (t.terrain === "city" ? { ...t, owner: s.scenario.playerFaction, cityLevel: 4 as const } : t)),
    };
    const cues = battleCues(s, busy);
    expect(cues.length).toBeLessThanOrEqual(MAX_CUES_PER_STEP);
    expect(new Set(ids(cues)).size).toBe(cues.length);
  });

  it("危急曲：只剩最后两回合时换上", () => {
    const s = start();
    expect(battleIsTense({ ...s, turn: s.scenario.maxTurns })).toBe(true);
    expect(battleIsTense({ ...s, outcome: "defeat" })).toBe(false);
  });
});
