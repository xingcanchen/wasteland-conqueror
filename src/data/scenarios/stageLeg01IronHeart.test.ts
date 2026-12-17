import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState, moveUnit, type GameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_LEG01_IRONHEART_212 as st, LEG01_COORDS, LEG01_UIDS } from "./stageLeg01IronHeart212";
import { expectDialogueRules, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 402 章（七月暴雨、雷契尔出击）到 405 章（逃生舱落在沙漠、科尔威西撤、骷髅兵团到南门）
const CHAPTER_END = 405;
const { LEIQIER, SCORPIONS, KEWEI, PANGOLIN, AIRSHIP, TURNCOATS, JUNGLE, COUNTER, SOUTH_GATE } = LEG01_UIDS;
const { ANCHOR, EXITS } = LEG01_COORDS;
const start = () => createInitialGameState(st);
/** 把科尔威挪到撤离点旁边，再真实走上去 */
const walkOut = (s: GameState, uid = KEWEI): GameState => {
  const exit = EXITS[1];
  const beside = { q: exit.q + 1, r: exit.r };
  const cleared = { ...s, units: s.units.filter(u => u.uid === uid || (key(u) !== key(beside) && key(u) !== key(exit)))
    .map(u => u.uid === uid ? { ...u, ...beside, acted: false, hasMoved: false } : u) };
  return moveUnit(cleared, uid, exit);
};

describe("军团第1关 钢铁之心 · 落叶岭突围：地图和原著约定", () => {
  it("军团视角：科尔威带队，不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["kewei"] } });
    expectDialogueRules(st, CHAPTER_END);
    expect(STAGE_ORDER.legion[0]).toBe(st.id);
    expect(st).toMatchObject({ campaignLine: "legion", playerFaction: "legion", era: "212", order: 1, hostileFactions: ["alliance"] });
    expect(st.unlockedUnitIds).toEqual([]);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
  });

  it("飞艇不归地面指挥，营地里的扈从军按兵不动；雷契尔围着小镇", () => {
    const s = start();
    expect(unit(s, AIRSHIP)).toMatchObject({ dormant: true, faction: "legion" });
    for (const uid of TURNCOATS) expect(unit(s, uid)!.dormant, uid).toBe(true);
    expect(unit(s, KEWEI)!.generalId).toBe("kewei");
    expect(unit(s, LEIQIER)!.defId).toBe("exo_infantry");
    // 三档难度：我方兵力一样
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      expect(createInitialGameState(applyDifficulty(st, d)).units.filter(u => u.faction === "legion")).toHaveLength(s.units.filter(u => u.faction === "legion").length);
  });
});

describe("军团第1关：剧情和战局同步", () => {
  it("第2回合凌云撞翼、伞兵登舰；第3回合主炮被毁、火箭弹落在镇北装甲集群", () => {
    const s2 = through(start(), 2);
    expect(texts(s2)).toMatch(/右翼/);
    const hp = SCORPIONS.map(id => unit(s2, id)?.hp ?? 0);
    const s3 = through(s2, 3);
    expect(texts(s3)).toMatch(/400毫米主炮/);
    SCORPIONS.forEach((id, i) => expect(unit(s3, id)?.hp ?? 0, id).toBeLessThan(hp[i]));
  });

  it("第4回合：一号车和狼骑兵从北面杀来，雷契尔被楚光砸死", () => {
    const s4 = through(start(), 4);
    expect(texts(s4)).toMatch(/军团没有懦夫/);
    expect(unit(s4, LEIQIER)).toBeUndefined();
    for (const id of COUNTER) expect(unit(s4, id)?.faction, id).toBe("alliance");
    expect(unit(s4, "l1-chuguang")!.generalId).toBe("chuguang");
  });

  it("第5回合丛林兵团扑向锚地；第6回合麦克伦登上逃生舱，营地扈从军倒戈，穿山甲赶来", () => {
    const s5 = through(start(), 5);
    for (const id of JUNGLE) expect(unit(s5, id), id).toBeDefined();
    const s6 = through(s5, 6);
    expect(texts(s6)).toMatch(/前往逃生舱/);
    expect(unit(s6, AIRSHIP)).toBeUndefined();
    for (const id of TURNCOATS) expect(unit(s6, id)!.faction, id).toBe("alliance");
    expect(unit(s6, PANGOLIN)!.faction).toBe("legion");
    const s7 = through(s6, 7);
    for (const id of SOUTH_GATE) expect(unit(s7, id), id).toBeDefined();
  });

  it("逃生舱升空之前锚地失守判负", () => {
    const s5 = through(start(), 5);
    const lost = { ...s5, tiles: s5.tiles.map(t => key(t) === key(ANCHOR) ? { ...t, owner: "alliance" as const } : t) };
    expect(advanceTurnAndIncome(lost).outcome).toBe("defeat");
  });

  it("逃生舱升空之前，科尔威走到山路上也撤不出去；之后走上去就离开战场", () => {
    const early = walkOut(start());
    expect(unit(early, KEWEI)).toBeDefined();
    const s6 = through(start(), 6);
    const out = walkOut(s6);
    expect(unit(out, KEWEI)).toBeUndefined();
    expect(out.surrenderedUids).toContain(KEWEI);
    expect(out.outcome).toBe("victory");
    expect(texts(out)).toMatch(/落霞行省的沙漠/);
  });

  it("科尔威阵亡判负；穿山甲是次要目标，丢了不判负", () => {
    const s6 = through(start(), 6);
    expect(advanceTurnAndIncome(without(s6, KEWEI)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(s6, PANGOLIN)).outcome).toBe("ongoing");
    expect(st.objectives.filter(o => o.optional).map(o => o.id)).toEqual(["obj-l1-jungle", "obj-l1-pangolin"]);
  });

  it("开场和胜利对白对上原著", () => {
    const intro = (st.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/暴雨/, /417/, /五千对一千/, /自由开火/]) expect(intro).toMatch(w);
    const victory = (st.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/逃生舱/, /吃里扒外/, /穿山甲/]) expect(victory).toMatch(w);
  });
});
