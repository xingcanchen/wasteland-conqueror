import { describe, expect, it } from "vitest";
import { CONQUEST_SCENARIOS } from "../../data/conquest";
import { CONQUEST_212_FULL } from "../../data/conquest/era212full";
import { treeOf } from "../../data/conquest/focusTrees";
import { GENERAL_DEFS, UNIT_DEFS } from "../../data/roster";
import type { GameState } from "../gameState";
import { hexDistance, hexNeighbors } from "../hexMath";
import type { AxialCoord } from "../types";
import { BIG_MAP_SHOW_RANGE, BIG_MAP_TILES, stepConquestAi } from "./ai";
import { isFocusSpecial, playerRoster, specialBlockReason } from "./focus";
import { rosterInGen } from "./generals";
import { packConquestState, unpackConquestState } from "./save";
import { createConquestGameState } from "./setup";

const def = CONQUEST_212_FULL;

describe("212 年 · 全大陆", () => {
  it("登记在剧本目录里，地图 76×49，每座城都从首都走得到（不隔海、不被山围死）", () => {
    expect(CONQUEST_SCENARIOS).toContain(def);
    expect(def.terrain.length).toBe(def.rows);
    for (const line of def.terrain) expect(line.length).toBe(def.cols);
    const s = createConquestGameState(def, "alliance", "veteran", undefined, 1);
    const byKey = new Map(s.tiles.map((t) => [`${t.q},${t.r}`, t]));
    const passable = (t: (typeof s.tiles)[number]) => t.terrain !== "river" && t.terrain !== "mountain";
    const cities = s.tiles.filter((t) => t.terrain === "city" || t.terrain === "shelter");
    expect(cities.length).toBe(def.cities.length);
    const start = cities.find((t) => t.label === "曙光城")!;
    const seen = new Set([`${start.q},${start.r}`]);
    const queue = [start];
    while (queue.length) {
      const cur = queue.shift()!;
      for (const n of hexNeighbors(cur)) {
        const k = `${n.q},${n.r}`;
        const t = byKey.get(k);
        if (!t || seen.has(k) || !passable(t)) continue;
        seen.add(k);
        queue.push(t);
      }
    }
    expect(cities.filter((t) => !seen.has(`${t.q},${t.r}`)).map((t) => t.label)).toEqual([]);
  });

  it("各国的驻军城都是自己的，兵种、将领都存在", () => {
    for (const n of def.nations) {
      expect(def.cities.find((c) => c.label === n.capital)?.owner).toBe(n.id);
      for (const [city, units] of Object.entries(n.garrison)) {
        expect(def.cities.find((c) => c.label === city)?.owner, `${n.id} ${city}`).toBe(n.id);
        for (const u of units) {
          const [id, g] = u.split("@");
          expect(UNIT_DEFS[id], u).toBeTruthy();
          if (g) {
            expect(GENERAL_DEFS[g], u).toBeTruthy();
            expect(n.generals).toContain(g);
          }
        }
      }
      for (const id of [...n.roster, ...(n.earlyRoster ?? [])]) expect(UNIT_DEFS[id], `${n.id} ${id}`).toBeTruthy();
      for (const id of n.earlyRoster ?? []) expect(n.roster).toContain(id);
    }
  });

  it("原著 213 年才写到的本国招牌兵种（变种人哥布林、学院阿尔法、西岚农奴兵）开局第 1 代就能造", () => {
    const s = createConquestGameState(def, "institute", "veteran", undefined, 1);
    expect(rosterInGen(s.scenario, "mutants")).toContain("mutant_goblin");
    expect(rosterInGen(s.scenario, "borneo")).toContain("xilan_conscript");
    expect(playerRoster(s.scenario)).toContain("alpha_commando");
    // 学院自己的阿尔法特遣队是本国兵种，不算国策特殊兵种，没有数量上限
    expect(isFocusSpecial(s.scenario, "institute", "alpha_commando")).toBe(false);
    expect(specialBlockReason(s, "institute", "alpha_commando")).toBeNull();
    // 213 年的哥布林不会因为别的剧本出现而提前给不该有的势力
    expect(rosterInGen(s.scenario, "legion")).not.toContain("mutant_goblin");
  });

  it("学院有自己的国策树", () => {
    expect(treeOf("institute").id).toBe("institute");
  });

  it("乌伦在北伐西洲（第 332~334 章）被炸死：212 年以后的剧本里不再出现", () => {
    for (const sc of CONQUEST_SCENARIOS.filter((x) => Number(x.era) >= 212)) {
      for (const n of sc.nations) {
        expect(n.generals, `${sc.id} ${n.id}`).not.toContain("wulun");
        for (const units of Object.values(n.garrison)) for (const u of units) expect(u.endsWith("@wulun"), `${sc.id} ${u}`).toBe(false);
      }
    }
  });

  it("大地图的电脑回合只播我方附近的行动，远处各国交火一并算完不播（不然一回合要播两分钟）", () => {
    let s = createConquestGameState(def, "alliance", "veteran", undefined, 1);
    expect(s.tiles.length).toBeGreaterThan(BIG_MAP_TILES);
    const p = s.scenario.playerFaction;
    const nearPlayer = (st: GameState, c: AxialCoord) =>
      st.units.some((u) => u.hp > 0 && u.faction === p && hexDistance(u, c) <= BIG_MAP_SHOW_RANGE) ||
      st.tiles.some((t) => t.owner === p && (t.terrain === "city" || t.terrain === "shelter") && hexDistance(t, c) <= BIG_MAP_SHOW_RANGE);
    let shown = 0;
    for (let i = 0; i < 2000; i++) {
      const before = s;
      const r = stepConquestAi(s);
      s = r.state;
      if (r.done) break;
      const coords = [...(r.produced ?? []).map((x) => x.coord), ...(r.upgraded ?? []).map((x) => x.coord), ...(r.actedUnitCoord ? [r.actedUnitCoord] : []), ...(r.attackEvent ? [r.attackEvent.from, r.attackEvent.to] : [])];
      if (!coords.length) continue;
      shown++;
      expect(coords.some((c) => nearPlayer(before, c) || nearPlayer(s, c)), JSON.stringify(coords)).toBe(true);
    }
    expect(shown).toBeLessThan(60);
  });

  it("存档比对用的开局地图算一次记住，读档拿到的是复制品，改了不会串到下一次读档", () => {
    const s = createConquestGameState(def, "alliance", "veteran", undefined, 1);
    const packed = packConquestState(s);
    const a = unpackConquestState(packed.state, packed.tiles);
    const b = unpackConquestState(packed.state, packed.tiles);
    expect(a.scenario.tiles).not.toBe(b.scenario.tiles);
    a.scenario.tiles[0].owner = "mutants";
    a.scenario.units[0].hp = 1;
    a.tiles[0].owner = "mutants";
    const c = unpackConquestState(packed.state, packed.tiles);
    expect(c.scenario.tiles[0].owner).toBe(b.scenario.tiles[0].owner);
    expect(c.scenario.units[0].hp).toBe(b.scenario.units[0].hp);
    expect(c.tiles[0].owner).toBe(b.tiles[0].owner);
  });
});
