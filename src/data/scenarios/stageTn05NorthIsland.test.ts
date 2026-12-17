import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_TN05_NORTHISLAND_213 as st, TN05_UIDS } from "./stageTn05NorthIsland213";
import { expectDialogueRules, expectOrder, expectStageContracts, texts, through, unit, without } from "./stageTestKit";

// 原著 772 章（“拉肯”计划）到 775 章（海涯号沉没、捍卫号投降）
const CHAPTER_END = 775;
const { HARPOON, KRAKEN, HAIYA, FLYINGFISH, GUARDIAN } = TN05_UIDS;
const start = () => createInitialGameState(st);

describe("外传 拉肯计划 · 北岛海战：地图和原著约定", () => {
  it("南海联盟海军视角：全是军舰和潜艇，李明辉在安乐岛指挥、不上场，礁石号由章若文带（锁定）；不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["zhangruowen"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.tech_navy, "tn-04-brokenblade-213", st.id);
    expect(st).toMatchObject({ campaignLine: "tech_navy", playerFaction: "enterprise", era: "213", hostileFactions: ["townguard"] });
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    expect(start().units.filter(u => u.generalId).map(u => u.generalId)).toEqual(["zhangruowen"]);
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      for (const u of createInitialGameState(applyDifficulty(st, d)).units) expect(u.defId, u.uid).toMatch(/cruiser|destroyer|sub|battleship/);
  });
});

describe("外传 北岛海战：剧情和战局同步", () => {
  it("第3回合海涯号带飞鱼号、捍卫号回防；第4、6回合电磁炮砸鱼叉号；难度越高北联邦的船越多", () => {
    const s3 = through(start(), 3);
    for (const id of [HAIYA, FLYINGFISH, GUARDIAN]) expect(unit(s3, id), id).toBeDefined();
    const s4 = through(s3, 4);
    expect(unit(s4, HARPOON)!.hp).toBeLessThan(unit(s3, HARPOON)!.hp);
    expect(texts(s4)).toMatch(/质量弹/);
    const s6 = through(s4, 6);
    expect(unit(s6, HARPOON)!.hp).toBeLessThan(unit(s4, HARPOON)!.hp);
    const count = (d: "rookie" | "veteran" | "hardcore") => through(createInitialGameState(applyDifficulty(st, d)), 3).units.filter(u => u.faction === "townguard").length;
    expect(count("veteran")).toBeGreaterThan(count("rookie"));
    expect(count("hardcore")).toBeGreaterThan(count("veteran"));
  });

  it("击沉拉肯号、海涯号、飞鱼号就赢，捍卫号不用打；鱼叉号沉了判负", () => {
    const s3 = through(start(), 3);
    const sunk = without(without(without(s3, KRAKEN), HAIYA), FLYINGFISH);
    expect(unit(sunk, GUARDIAN)).toBeDefined();
    expect(advanceTurnAndIncome(sunk).outcome).toBe("victory");
    expect(advanceTurnAndIncome(without(start(), HARPOON)).outcome).toBe("defeat");
  });
});
