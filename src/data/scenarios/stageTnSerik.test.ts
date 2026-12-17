import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { UNIT_DEFS } from "../roster";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_TN_SERIK_214 as st, TNSERIK_COORDS, TNSERIK_UIDS } from "./stageTnSerik214";
import { expectDialogueRules, expectOrder, expectStageContracts, key, texts, through, unit, without } from "./stageTestKit";

// 原著 923 章（赛里克岛海战）；收尾的局势用到 929~931 章（登陆舰在南海联盟舰队护送下西进、史丹佛不知道舰队已全军覆没、企业宣战）
const CHAPTER_END = 931;
const { HARPOON, RAILGUN, SHIPS, REAR_AIRSHIPS, FLANK_AIRSHIPS, EXTRA_SHIPS } = TNSERIK_UIDS;
const { RAILGUN_SITE } = TNSERIK_COORDS;
const start = () => createInitialGameState(st);
const legion = (s: ReturnType<typeof start>) => s.units.filter(u => u.faction === "legion");

describe("外传 赛里克岛海战：地图和原著约定", () => {
  it("南海联盟海军视角：鱼叉号、四艘驱逐舰、三艘核潜艇加岛上一台电磁炮；李明辉在鱼叉号上；不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["liminghui"] } });
    expectDialogueRules(st, CHAPTER_END);
    expectOrder(STAGE_ORDER.tech_navy, "tn-05-shazhou-213", st.id);
    expectOrder(STAGE_ORDER.tech_navy, st.id, "tn-07-yongye-214");
    expect(st).toMatchObject({ campaignLine: "tech_navy", playerFaction: "enterprise", era: "214", hostileFactions: ["legion"] });
    const s = start();
    expect(s.resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
    const mine = s.units.filter(u => u.faction === "enterprise");
    const count = (defId: string) => mine.filter(u => u.defId === defId).length;
    expect([count("kraken_cruiser"), count("federal_destroyer"), count("dolphin_sub"), count("heavy_artillery_400")]).toEqual([1, 4, 3, 1]);
    expect(unit(s, HARPOON)!.generalId).toBe("liminghui");
    expect(mine.filter(u => u.generalId)).toHaveLength(1);
    // 岛上的电磁炮固定在赛里克岛；海上只有这一座小岛
    expect(key(unit(s, RAILGUN)!)).toBe(key(RAILGUN_SITE));
    expect(st.tiles.filter(t => t.terrain !== "river")).toHaveLength(3);
    // 南方军团：二十三艘舰艇按兵牌缩成九支编队（三分之二是近海支援舰），五艘钢铁飞艇（两艘第3回合才绕过来）
    expect(SHIPS).toHaveLength(9);
    expect(SHIPS.filter(id => st.units.find(u => u.uid === id)!.defId === "armed_freighter")).toHaveLength(6);
    expect([...REAR_AIRSHIPS, ...FLANK_AIRSHIPS]).toHaveLength(5);
    // 敌我双方的船都只在水上
    for (const d of ["rookie", "veteran", "hardcore"] as const)
      for (const u of createInitialGameState(applyDifficulty(st, d)).units)
        if (UNIT_DEFS[u.defId].category === "naval") expect(st.tiles.find(t => key(t) === key(u))!.terrain, u.uid).toBe("river");
  });
});

describe("外传 赛里克岛海战：剧情和战局同步", () => {
  it("第1、2回合反舰导弹和炮射无人机放风筝，打伤全部舰艇、不碰飞艇；难度越高南方军团的舰艇越多", () => {
    const s1 = start();
    expect(texts(s1)).toMatch(/风筝/);
    for (const id of SHIPS) expect(unit(s1, id)!.hp, id).toBeLessThan(unit(s1, id)!.maxHp);
    for (const id of REAR_AIRSHIPS) expect(unit(s1, id)!.hp, id).toBe(unit(s1, id)!.maxHp);
    const s2 = through(s1, 2);
    expect(texts(s2)).toMatch(/第二轮/);
    for (const id of SHIPS) expect(unit(s2, id)!.hp, id).toBeLessThan(unit(s1, id)!.hp);
    // 硬核多出来的舰艇也挨导弹
    const hard = createInitialGameState(applyDifficulty(st, "hardcore"));
    for (const id of EXTRA_SHIPS) expect(unit(hard, id)!.hp, id).toBeLessThan(unit(hard, id)!.maxHp);
    const ships = (d: "rookie" | "veteran" | "hardcore") => legion(createInitialGameState(applyDifficulty(st, d))).filter(u => UNIT_DEFS[u.defId].category === "naval").length;
    expect(ships("veteran")).toBeGreaterThan(ships("rookie"));
    expect(ships("hardcore")).toBeGreaterThan(ships("veteran"));
  });

  it("第3回合两艘飞艇从南边绕过来；第4回合岛上电磁炮过载打它们；第6回合剩下三艘飞艇逃离", () => {
    const s2 = through(start(), 2);
    for (const id of FLANK_AIRSHIPS) expect(unit(s2, id), id).toBeUndefined();
    const s3 = through(s2, 3);
    for (const id of FLANK_AIRSHIPS) expect(unit(s3, id), id).toBeDefined();
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/电磁炮过载/);
    for (const id of FLANK_AIRSHIPS) expect(unit(s4, id)!.hp, id).toBeLessThan(unit(s3, id)!.hp);
    const s6 = through(s4, 6);
    expect(texts(s6)).toMatch(/仓皇逃离/);
    for (const id of REAR_AIRSHIPS) expect(unit(s6, id), id).toBeUndefined();
    expect(s6.surrenderedUids).toEqual(expect.arrayContaining(REAR_AIRSHIPS));
    // 绕过来的两艘先被打掉，台词照原文“剩下的三艘”
    const downed = through(without(through(s4, 5), ...FLANK_AIRSHIPS), 6);
    expect(texts(downed)).toMatch(/剩下的三艘飞艇/);
    expect(texts(s6)).not.toMatch(/剩下的三艘飞艇/);
  });

  it("击沉全部舰艇、打掉绕过来的两艘飞艇就赢（逃走的三艘不用追）；鱼叉号或岛上电磁炮没了判负", () => {
    const s3 = through(start(), 3);
    const notYet = advanceTurnAndIncome(without(s3, ...SHIPS));
    expect(notYet.outcome).toBe("ongoing");
    const won = advanceTurnAndIncome(without(s3, ...SHIPS, ...FLANK_AIRSHIPS));
    expect(won.outcome).toBe("victory");
    expect(won.units.some(u => REAR_AIRSHIPS.includes(u.uid))).toBe(true);
    expect(texts(won)).toMatch(/假想敌战略/);
    // 硬核多出来的舰艇也要击沉
    const hard = through(createInitialGameState(applyDifficulty(st, "hardcore")), 3);
    expect(advanceTurnAndIncome(without(hard, ...SHIPS, ...FLANK_AIRSHIPS)).outcome).toBe("ongoing");
    expect(advanceTurnAndIncome(without(hard, ...SHIPS, ...FLANK_AIRSHIPS, ...EXTRA_SHIPS)).outcome).toBe("victory");
    expect(advanceTurnAndIncome(without(start(), HARPOON)).outcome).toBe("defeat");
    expect(advanceTurnAndIncome(without(start(), RAILGUN)).outcome).toBe("defeat");
  });
});
