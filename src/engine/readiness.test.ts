import { describe, expect, it } from "vitest";
import { UNIT_DEFS } from "../data/roster";
import { canUnitStillAct, nextReadyUnit, readyUnits } from "./readiness";
import type { SideScope } from "./sides";
import type { UnitInstance } from "./types";

function unit(uid: string, faction: UnitInstance["faction"], q: number, r: number, patch: Partial<UnitInstance> = {}): UnitInstance {
  const defId = faction === "alliance" ? "scavenger_militia" : "raider_mob";
  const d = UNIT_DEFS[defId];
  return { uid, defId, faction, q, r, hp: d.maxHp, maxHp: d.maxHp, morale: "normal", veterancy: 0, acted: false, hasMoved: false, ...patch };
}

describe("本回合还能行动的部队", () => {
  const range = UNIT_DEFS.scavenger_militia.rangeMax;

  it("没动过的算，已行动或阵亡的不算", () => {
    const units = [unit("a", "alliance", 0, 0), unit("b", "alliance", 1, 0, { acted: true }), unit("c", "alliance", 2, 0, { hp: 0 })];
    expect(readyUnits(units, "alliance").map((u) => u.uid)).toEqual(["a"]);
  });

  it("已移动的部队只有射程内有敌人时才算", () => {
    const moved = unit("m", "alliance", 0, 0, { hasMoved: true });
    expect(canUnitStillAct(moved, [moved, unit("far", "raiders", range + 3, 0)])).toBe(false);
    expect(canUnitStillAct(moved, [moved, unit("near", "raiders", range, 0)])).toBe(true);
    // 射程内只有友军、或敌人已阵亡，都不算
    expect(canUnitStillAct(moved, [moved, unit("ally", "alliance", 1, 0)])).toBe(false);
    expect(canUnitStillAct(moved, [moved, unit("dead", "raiders", 1, 0, { hp: 0 })])).toBe(false);
  });

  it("射程内只有友军阵营或按兵不动的内应，已移动的玩家部队不算待命", () => {
    const moved = unit("m", "alliance", 0, 0, { hasMoved: true });
    expect(canUnitStillAct(moved, [moved, unit("ally", "allies", 1, 0)], "alliance")).toBe(false);
    expect(canUnitStillAct(moved, [moved, unit("mole", "raiders", 1, 0, { dormant: true })], "alliance")).toBe(false);
    expect(readyUnits([moved, unit("ally", "allies", 1, 0)], "alliance")).toEqual([]);
    expect(readyUnits([moved, unit("foe", "raiders", 1, 0)], "alliance").map((u) => u.uid)).toEqual(["m"]);
  });

  it("按地图从上到下、从左到右排序，并且只列出指定势力", () => {
    const units = [unit("low", "alliance", 0, 3), unit("right", "alliance", 4, 0), unit("left", "alliance", 1, 0), unit("enemy", "raiders", 0, 0)];
    expect(readyUnits(units, "alliance").map((u) => u.uid)).toEqual(["left", "right", "low"]);
  });

  it("轮流定位：从当前选中的下一支开始，到最后一支后回到第一支", () => {
    const units = [unit("a", "alliance", 0, 0), unit("b", "alliance", 2, 0), unit("c", "alliance", 0, 2)];
    expect(nextReadyUnit(units, "alliance", null)?.uid).toBe("a");
    expect(nextReadyUnit(units, "alliance", "a")?.uid).toBe("b");
    expect(nextReadyUnit(units, "alliance", "c")?.uid).toBe("a");
    // 选中的是已行动部队或敌军：从第一支开始
    expect(nextReadyUnit(units, "alliance", "enemy-x")?.uid).toBe("a");
    expect(nextReadyUnit([unit("x", "alliance", 0, 0, { acted: true })], "alliance", null)).toBeNull();
  });

  it("征服模式：射程内只有中立、同盟的部队，已移动的部队不算待命；交战的才算", () => {
    const scope = {
      playerFaction: "alliance",
      hostileFactions: [],
      conquest: { nations: [], relations: { "alliance|raiders": "peace", "alliance|legion": "ally", "alliance|falcon": "war" } },
    } as unknown as SideScope;
    const moved = unit("m", "alliance", 0, 0, { hasMoved: true });
    expect(readyUnits([moved, unit("n", "raiders", 1, 0)], "alliance", scope)).toEqual([]);
    expect(readyUnits([moved, unit("a", "legion", 1, 0)], "alliance", scope)).toEqual([]);
    expect(readyUnits([moved, unit("f", "falcon", 1, 0)], "alliance", scope).map((u) => u.uid)).toEqual(["m"]);
    expect(nextReadyUnit([moved, unit("n", "raiders", 1, 0)], "alliance", null, scope)).toBeNull();
  });
});
