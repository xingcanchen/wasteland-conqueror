import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, objectiveProgress, type GameState } from "../../engine/gameState";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_UPRISING_212 as up, UPRISING_UIDS } from "./stageUprising212";
import { allLines, allUnits, capture, expectDialogueRules, expectStageContracts, key, texts, through, unit, without, expectOrder } from "./stageTestKit";

// 新插的主线关：原著 541~546 章
const CHAPTER_END = 546;
const { YESHI, LAOBAI, KUANGFENG, WORKERS, WEILUN, FIRST, JOEY, LOOTERS, UNIFORM, GATE, FLAT_W, FLAT_E, RADIO, HOTEL, WAREHOUSE } = UPRISING_UIDS;
const tile = (s: { tiles: GameState["tiles"] }, c: { q: number; r: number }) => s.tiles.find(t => key(t) === key(c))!;
const progress = (s: GameState, id: string) => {
  const o = s.scenario.objectives.find(x => x.id === id)!;
  return objectiveProgress(o, s.scenario, s.tiles, s.units, s.turn, s.triggeredEvents, s.surrenderedUids, s.heldObjectiveIds);
};
const start = () => createInitialGameState(up);
const yeshi = (s: GameState) => s.units.find(u => u.uid === YESHI)!;

describe("巨石城起义：地图和原著约定", () => {
  it("matches its blueprint; it follows the Griffin palace raid and comes before the Boulder City crackdown", () => {
    expectStageContracts(up, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["yeshi"] } });
    expect(up.chapterRef).toMatch(/541~546/);
    const line = STAGE_ORDER.alliance;
    expectOrder(line, "all-13-griffin-212", "all-212-uprising");
    expectOrder(line, "all-212-uprising", "all-14-boulder-212");
  });

  it("dialogue: short lines, real portraits, speakers already debuted", () => {
    expectDialogueRules(up, CHAPTER_END);
  });

  it("the closed inner gate to the north, the radio station, the players' hotel by the great wall; no recruiting", () => {
    expect(tile(up, GATE)).toMatchObject({ owner: "townguard", label: "内城大门（紧闭）" });
    expect(tile(up, RADIO)).toMatchObject({ owner: "townguard", isKeyObjective: true, label: "巨石城之声报社" });
    expect(tile(up, HOTEL)).toMatchObject({ owner: "alliance", label: "远方之风大酒店" });
    expect(tile(up, WAREHOUSE)).toMatchObject({ owner: "townguard", label: "外城仓库" });
    for (const c of [FLAT_W, FLAT_E]) expect(tile(up, c).label).toMatch(/靠近内城的公寓/);
    expect(up.unlockedUnitIds).toEqual([]);
    expect(up.enemyProduction ?? []).toHaveLength(0);
  });

  it("the militia does not fight its own people: both cohorts start dormant; nobody without a portrait speaks", () => {
    for (const id of [WEILUN, ...FIRST]) expect(up.units.find(u => u.uid === id), id).toMatchObject({ faction: "townguard", dormant: true });
    for (const id of JOEY) expect(allUnits(up).find(u => u.uid === id), id).toMatchObject({ faction: "townguard", dormant: true });
    for (const id of WORKERS) expect(up.units.find(u => u.uid === id)!.faction).toBe("allies");
    for (const name of ["艾丽莎", "乔伊", "伟伦", "洛维特", "斯伯格", "房明", "莱茵", "墨尔文", "玖玖", "豪斯"]) expect(allLines(up).some(l => l.speaker === name)).toBe(false);
  });
});

describe("巨石城起义：剧情和战局同步", () => {
  it("turn 2: Weilun orders fire, the muzzles go up an inch; the first cohort defects and Weilun disappears; Joey comes looking for Alisa", () => {
    const s1 = start();
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/枪口抬高了一寸/);
    for (const id of WORKERS) expect(unit(s2, id)?.hp ?? 0, id).toBeLessThan(unit(s1, id)!.hp);
    for (const id of FIRST) expect(unit(s2, id), id).toMatchObject({ faction: "allies" });
    for (const id of FIRST) expect(unit(s2, id)!.dormant, id).toBeFalsy();
    expect(unit(s2, WEILUN)).toBeUndefined();
    for (const id of JOEY) expect(unit(s2, id), id).toMatchObject({ faction: "townguard", dormant: true });
  });

  it("turn 3: Laobai and Kuangfeng come back; Alisa stands in front of the crowd and Joey's men join the union", () => {
    const s3 = through(start(), 3);
    expect(texts(s3)).toMatch(/感知力退步了/);
    expect(unit(s3, LAOBAI)).toMatchObject({ faction: "alliance", generalId: "laobai" });
    expect(unit(s3, KUANGFENG)).toMatchObject({ faction: "alliance", generalId: "kuangfeng" });
    expect(texts(s3)).toMatch(/他们不是暴徒/);
    for (const id of JOEY) expect(unit(s3, id), id).toMatchObject({ faction: "allies" });
  });

  it("turn 4 mercenaries in bought militia uniforms come through the wall gate; turn 5 the Boulder Tower falls", () => {
    const s4 = through(start(), 4);
    expect(texts(s4)).toMatch(/民兵团的制服/);
    for (const id of UNIFORM) expect(unit(s4, id), id).toMatchObject({ faction: "raiders", aiOrder: { kind: "attack", target: HOTEL } });
    const s5 = through(s4, 5);
    expect(texts(s5)).toMatch(/巨石大厦塌了/);
  });

  it("the radio only counts after Joey defects; stopping the looters and holding the radio wins", () => {
    const early = capture(start(), 12, 5, yeshi(start()));
    expect(progress(early, "obj-up-radio").done).toBe(false);
    expect(early.triggeredEvents).not.toContain("evt-up-radio");
    const s3 = through(start(), 3);
    const radio = capture(s3, 12, 5, yeshi(s3));
    expect(texts(radio)).toMatch(/起义纲领/);
    expect(progress(radio, "obj-up-radio").done).toBe(true);
    expect(radio.outcome).toBe("ongoing");
    const won = advanceTurnAndIncome(without(radio, ...LOOTERS));
    expect(won.outcome).toBe("victory");
    // 打掉买制服的佣兵、找到伟伦只算次要目标
    expect(progress(without(through(start(), 4), ...UNIFORM), "obj-up-uniform").done).toBe(true);
    const found = capture(s3, 14, 8, yeshi(s3));
    expect(texts(found)).toMatch(/伟伦被找到了/);
    expect(progress(found, "obj-up-weilun").done).toBe(true);
  });

  it("running out the night without the radio is a defeat", () => {
    let s = without(start(), ...LOOTERS);
    while (s.outcome === "ongoing" && s.turn <= up.maxTurns) s = advanceTurnAndIncome({ ...s, tiles: s.tiles.map(t => key(t) === key(RADIO) ? { ...t, owner: "townguard" } : t) });
    expect(s.outcome).toBe("defeat");
  });

  it("intro and victory follow the book", () => {
    const intro = (up.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/斯伯格/, /把斯伯格交出来/, /伟伦/, /趁火打劫/, /两百多玩家/]) expect(intro).toMatch(w);
    const victory = (up.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/投降派/, /抬高了枪口/, /1507/, /他们还是有希望的/, /救助里面的幸存者/, /人联的后裔/]) expect(victory).toMatch(w);
  });
});
