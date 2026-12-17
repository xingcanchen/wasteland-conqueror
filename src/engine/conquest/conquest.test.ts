import { beforeAll, describe, expect, it } from "vitest";
import { CONQUEST_SCENARIOS } from "../../data/conquest";
import { CONQUEST_211 } from "../../data/conquest/era211";
import { buildConquestTiles, hexLine } from "../../data/conquest/buildMap";
import { GENERAL_DEFS, UNIT_DEFS } from "../../data/roster";
import { CAMPAIGN_SCENARIOS } from "../../data/scenarios";
import { runEnemyAiTurn } from "../ai";
import { advanceTurnAndIncome, moveUnit, type GameState } from "../gameState";
import { hexDistance, hexNeighbors, offsetToAxial } from "../hexMath";
import { conquestRelation } from "../sides";
import type { AxialCoord, FactionId } from "../types";
import { canSettleConquest, conquestMerit, playerDeclareWar, researchGeneration, settleConquest } from "./actions";
import { runNationAi } from "./ai";
import { rosterInGen } from "./generals";
import { playerRoster } from "./focus";
import { canSeizeFrom, GEN_COSTS, isSiteTile, nationOf, siteTiles } from "./rules";
import { packConquestState, unpackConquestState } from "./save";
import { createConquestGameState } from "./setup";

const at = (s: GameState, c: AxialCoord) => s.tiles.find((t) => t.q === c.q && t.r === c.r)!;

/** 把一支部队摆到某格旁边的空地上（清掉周围 2 格的其他部队，免得挡路） */
function stageNextTo(s: GameState, uid: string, target: AxialCoord): GameState {
  const occupied = new Set(s.units.filter((u) => u.uid !== uid && u.hp > 0).map((u) => `${u.q},${u.r}`));
  const spot = hexNeighbors(target).find((c) => {
    const t = s.tiles.find((x) => x.q === c.q && x.r === c.r);
    return t && !occupied.has(`${c.q},${c.r}`) && t.terrain !== "river" && t.terrain !== "mountain";
  })!;
  return {
    ...s,
    units: s.units
      .filter((u) => u.uid === uid || hexDistance(u, target) > 2)
      .map((u) => (u.uid === uid ? { ...u, q: spot.q, r: spot.r, hasMoved: false, acted: false, hasAttacked: false } : u)),
  };
}

describe("纪年征服：各年份的地图和势力数据", () => {
  it("河道是一条不断的线：相邻两格都挨着，陆军没法从缝里过河", () => {
    expect(hexLine([2, 8], [7, 9]).length).toBe(hexDistance(offsetToAxial(2, 8), offsetToAxial(7, 9)) + 1);
    for (const def of CONQUEST_SCENARIOS) for (const line of def.rivers ?? []) {
      for (let i = 0; i + 1 < line.length; i++) {
        const cells = hexLine(line[i], line[i + 1]);
        expect(cells[0]).toEqual(line[i]);
        expect(cells[cells.length - 1]).toEqual(line[i + 1]);
        for (let k = 0; k + 1 < cells.length; k++) {
          expect(hexDistance(offsetToAxial(...cells[k]), offsetToAxial(...cells[k + 1])), `${def.id} 河段 ${line[i]}→${line[i + 1]}`).toBe(1);
        }
      }
    }
  });

  it("每个年份的地图画面借用同一年份某一关的画面（不会借到别的地区）", () => {
    for (const def of CONQUEST_SCENARIOS) {
      const same = CAMPAIGN_SCENARIOS.filter((s) => s.era === def.era && (s.mapArtOrder ?? s.order) === def.mapArtOrder);
      expect(same.length, `${def.id} 的 mapArtOrder ${def.mapArtOrder}`).toBeGreaterThan(0);
    }
  });

  for (const def of CONQUEST_SCENARIOS) {
    it(`${def.id}：每座城都落在地图上，首都都有标记`, () => {
      const tiles = buildConquestTiles(def);
      expect(tiles.length).toBe(def.cols * def.rows);
      for (const c of def.cities) {
        const hits = tiles.filter((t) => t.label === c.label && isSiteTile(t));
        expect(hits.length, c.label).toBe(1);
        expect(hits[0].owner, c.label).toBe(c.owner);
      }
      for (const n of def.nations) {
        const cap = tiles.find((t) => t.label === n.capital);
        expect(cap?.capitalOf, n.name).toBe(n.id);
        expect(cap?.owner, n.name).toBe(n.id);
      }
    });

    it(`${def.id}：兵种、将领、开局驻军都查得到`, () => {
      for (const n of def.nations) {
        for (const id of n.roster) expect(UNIT_DEFS[id], `${n.name} 兵种 ${id}`).toBeTruthy();
        for (const g of n.generals) expect(GENERAL_DEFS[g], `${n.name} 将领 ${g}`).toBeTruthy();
        for (const [label, list] of Object.entries(n.garrison)) {
          const city = def.cities.find((c) => c.label === label);
          // 驻军放在自己的城边，或者开局就结盟的友邦的城边（派去友邦前线的部队）
          const allied = (def.alliances ?? []).some(([a, b]) => (a === n.id && b === city?.owner) || (b === n.id && a === city?.owner));
          expect(city?.owner === n.id || allied, `${n.name} 驻军的城 ${label} 归 ${city?.owner}`).toBe(true);
          for (const e of list) {
            const [defId, gen] = e.split("@");
            expect(UNIT_DEFS[defId], `${label} 驻军 ${e}`).toBeTruthy();
            if (gen) expect(GENERAL_DEFS[gen], `${label} 驻军将领 ${gen}`).toBeTruthy();
          }
        }
      }
      const key = ([a, b]: [FactionId, FactionId]) => [a, b].sort().join("|");
      for (const pair of [...def.wars, ...(def.alliances ?? []), ...(def.feuds ?? [])]) {
        for (const f of pair) expect(def.nations.some((n) => n.id === f), `${def.id} 关系里的 ${f}`).toBe(true);
      }
      const wars = new Set(def.wars.map(key));
      for (const pair of def.alliances ?? []) expect(wars.has(key(pair)), `${pair} 又打仗又结盟`).toBe(false);
      const allies = new Set((def.alliances ?? []).map(key));
      for (const pair of def.feuds ?? []) expect(allies.has(key(pair)), `${pair} 世仇却结盟`).toBe(false);
    });

    it(`${def.id}：每座城从各国首都都走得到（陆路不被河、海、山隔断）`, () => {
      const tiles = buildConquestTiles(def);
      const byKey = new Map(tiles.map((t) => [`${t.q},${t.r}`, t]));
      const capital = tiles.find((t) => t.label === def.nations[0].capital)!;
      const seen = new Set([`${capital.q},${capital.r}`]);
      const queue: AxialCoord[] = [capital];
      while (queue.length) {
        const c = queue.shift()!;
        for (const n of hexNeighbors(c)) {
          const k = `${n.q},${n.r}`;
          const t = byKey.get(k);
          if (!t || seen.has(k) || t.terrain === "river" || t.terrain === "mountain") continue;
          seen.add(k);
          queue.push(n);
        }
      }
      for (const t of tiles.filter(isSiteTile)) expect(seen.has(`${t.q},${t.r}`), `${def.id}：${t.label} 走不到`).toBe(true);
    });

    it(`${def.id}：开局每个能选的势力都有部队，没有两支部队叠在一格，部队不站在河里和山上`, () => {
      for (const player of def.nations.filter((n) => n.playable).map((n) => n.id)) {
        const s = createConquestGameState(def, player, "veteran", undefined, 7);
        const seen = new Set<string>();
        for (const u of s.units) {
          const k = `${u.q},${u.r}`;
          expect(seen.has(k), `${player} 开局 ${k} 叠了两支部队`).toBe(false);
          seen.add(k);
          const t = at(s, u);
          expect(t, `${u.defId} 在图外`).toBeTruthy();
          // 飞机可以停在河湖上空，地面部队不行
          if (UNIT_DEFS[u.defId].category !== "air") expect(["river", "mountain"], `${u.defId} 在 ${k}`).not.toContain(t.terrain);
        }
        for (const n of s.scenario.conquest!.nations) {
          expect(s.units.filter((u) => u.faction === n.id).length, n.name).toBeGreaterThan(0);
        }
        for (const [a, b] of def.alliances ?? []) expect(conquestRelation(s.scenario, a, b), `${a}-${b}`).toBe("ally");
        for (const [a, b] of def.wars) expect(conquestRelation(s.scenario, a, b), `${a}-${b}`).toBe("war");
      }
    });
  }
});

describe("纪年征服：关系、占城、灭国、胜负", () => {
  let s0: GameState;
  beforeAll(() => {
    s0 = createConquestGameState(CONQUEST_211, "alliance", "veteran", undefined, 3);
  });

  it("开局关系照剧本：和嚼骨部落交战，和军团中立，异种和谁都打", () => {
    const sc = s0.scenario;
    expect(conquestRelation(sc, "alliance", "raiders")).toBe("war");
    expect(conquestRelation(sc, "alliance", "legion")).toBe("peace");
    expect(conquestRelation(sc, "legion", "mutants")).toBe("war");
    expect(conquestRelation(sc, "townguard", "bloodhand")).toBe("war");
  });

  it("无主据点谁都能占；中立势力的城要先宣战才能占", () => {
    expect(canSeizeFrom(s0.scenario, "neutral", "alliance")).toBe(true);
    expect(canSeizeFrom(s0.scenario, "legion", "alliance")).toBe(false);
    const war = playerDeclareWar(s0, "legion");
    expect(canSeizeFrom(war.scenario, "legion", "alliance")).toBe(true);
    expect(conquestRelation(war.scenario, "alliance", "legion")).toBe("war");
    expect(war.scenario.conquest!.news.at(-1)).toContain("宣战");
    // 宣战不会把军团拉进和别人的仗
    expect(conquestRelation(war.scenario, "legion", "raiders")).toBe("peace");
    // 已经在打的再宣战不变
    expect(playerDeclareWar(war, "legion")).toBe(war);
  });

  it("攻下敌国首都：它亡国，城和领土归我方，部队解散", () => {
    const raiders = nationOf(s0.scenario, "raiders")!;
    const mine = s0.units.find((u) => u.faction === "alliance" && UNIT_DEFS[u.defId]?.category === "infantry")!;
    let s = stageNextTo(s0, mine.uid, raiders.capital);
    const raiderLand = s.tiles.filter((t) => t.owner === "raiders").length;
    expect(raiderLand).toBeGreaterThan(0);
    s = moveUnit(s, mine.uid, raiders.capital);
    expect(at(s, raiders.capital).owner).toBe("alliance");
    const r = nationOf(s.scenario, "raiders")!;
    expect(r.eliminated).toBe(true);
    expect(r.eliminatedBy).toBe("alliance");
    expect(s.tiles.some((t) => t.owner === "raiders")).toBe(false);
    expect(s.units.some((u) => u.faction === "raiders")).toBe(false);
    expect(s.scenario.conquest!.aiQueue).not.toContain("raiders");
    expect(s.earnedMerit).toBeGreaterThan(s0.earnedMerit);
  });

  it("首都丢了判负", () => {
    const me = nationOf(s0.scenario, "alliance")!;
    const raider = s0.units.find((u) => u.faction === "raiders" && UNIT_DEFS[u.defId]?.category === "infantry")!;
    let s = stageNextTo(s0, raider.uid, me.capital);
    s = moveUnit(s, raider.uid, me.capital);
    expect(s.outcome).toBe("defeat");
  });

  it("所有交战的敌国都灭了判胜；中立势力不用打", () => {
    let s = s0;
    for (const f of ["raiders", "bloodhand", "mutants"] as FactionId[]) {
      const n = nationOf(s.scenario, f)!;
      const mine = s.units.find((u) => u.faction === "alliance" && UNIT_DEFS[u.defId]?.category === "infantry" && u.hp > 0)!;
      s = stageNextTo(s, mine.uid, n.capital);
      s = moveUnit(s, mine.uid, n.capital);
      expect(nationOf(s.scenario, f)!.eliminated, f).toBe(true);
    }
    expect(s.outcome).toBe("victory");
    expect(nationOf(s.scenario, "legion")!.eliminated).toBeFalsy();
    expect(conquestMerit(s)).toBeGreaterThan(300);
  });

  it("全图八成的城在手可以提前结算", () => {
    expect(canSettleConquest(s0)).toBe(false);
    const sites = siteTiles(s0.tiles);
    const need = Math.ceil(sites.length * 0.8);
    const give = new Set(sites.slice(0, need).map((t) => `${t.q},${t.r}`));
    const big = { ...s0, tiles: s0.tiles.map((t) => (give.has(`${t.q},${t.r}`) ? { ...t, owner: "alliance" as FactionId } : t)) };
    expect(canSettleConquest(big)).toBe(true);
    const done = settleConquest(big);
    expect(done.outcome).toBe("victory");
  });

  it("升级军备：科技点不够不动；够了升一代、扣点、能造的兵变多", () => {
    expect(researchGeneration({ ...s0, resources: { ...s0.resources, tech: GEN_COSTS[2] - 1 } }).scenario.conquest!.nations).toBe(
      s0.scenario.conquest!.nations
    );
    const rich = { ...s0, resources: { ...s0.resources, tech: GEN_COSTS[2] + 5 } };
    const up = researchGeneration(rich);
    expect(nationOf(up.scenario, "alliance")!.gen).toBe(2);
    expect(up.resources.tech).toBe(5);
    expect(rosterInGen(up.scenario, "alliance").length).toBeGreaterThan(rosterInGen(s0.scenario, "alliance").length);
    // 玩家能造的兵 = 本国兵种 + 跨国采购（征服模式全兵种开放）
    expect(up.scenario.unlockedUnitIds).toEqual(playerRoster(up.scenario));
    for (const id of rosterInGen(up.scenario, "alliance")) expect(up.scenario.unlockedUnitIds).toContain(id);
    // 特种兵：211 年还没有，升到 212 年那一代才有；玩家不论哪国都能派
    expect(s0.scenario.unlockedEliteIds).toEqual([]);
    expect(up.scenario.unlockedEliteIds.length).toBeGreaterThan(0);
    for (const id of up.scenario.unlockedEliteIds) expect(UNIT_DEFS[id].isElite).toBe(true);
    const raiders = createConquestGameState(CONQUEST_211, "raiders", "veteran", undefined, 3);
    const rUp = researchGeneration({ ...raiders, resources: { ...raiders.resources, tech: 999 } });
    expect(rUp.scenario.unlockedEliteIds.length).toBeGreaterThan(0);
  });
});

describe("纪年征服：存档和电脑对打", () => {
  it("存档只存变化的地块，读回来地图一模一样", () => {
    let s = createConquestGameState(CONQUEST_211, "townguard", "veteran", undefined, 11);
    for (let i = 0; i < 6; i++) {
      s = runNationAi(s, "townguard");
      s = runEnemyAiTurn(s).state;
      s = advanceTurnAndIncome(s);
    }
    const packed = packConquestState(s);
    expect(packed.state.tiles.length).toBe(0);
    const json = JSON.parse(JSON.stringify(packed));
    const back = unpackConquestState(json.state, json.tiles);
    expect(back.tiles.length).toBe(s.tiles.length);
    for (let i = 0; i < s.tiles.length; i++) {
      const a = s.tiles[i], b = back.tiles[i];
      expect([b.q, b.r, b.owner, b.cityLevel ?? 1, b.structure ?? null, b.terrain]).toEqual([a.q, a.r, a.owner, a.cityLevel ?? 1, a.structure ?? null, a.terrain]);
    }
    expect(JSON.stringify(json).length).toBeLessThan(JSON.stringify(s).length / 2);
  });

  for (const [def, player] of CONQUEST_SCENARIOS.map((d) => [d, d.nations.find((n) => n.playable && n.id !== "alliance")!.id] as const)) {
    it(`${def.id}：电脑替各方对打 100 回合不卡死，有势力被灭`, () => {
      let s = createConquestGameState(def, player, "veteran", undefined, 5);
      for (let turn = 1; turn <= 100 && s.outcome === "ongoing"; turn++) {
        s = runNationAi(s, player);
        if (s.outcome !== "ongoing") break;
        s = runEnemyAiTurn(s).state;
        s = advanceTurnAndIncome(s);
      }
      expect(s.turn).toBeGreaterThan(5);
      expect(s.scenario.conquest!.nations.some((n) => n.eliminated)).toBe(true);
      // 每支部队都在图上、没叠格
      const seen = new Set<string>();
      for (const u of s.units.filter((x) => x.hp > 0)) {
        const k = `${u.q},${u.r}`;
        expect(seen.has(k)).toBe(false);
        seen.add(k);
      }
    }, 180_000);
  }
});
