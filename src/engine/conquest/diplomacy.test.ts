import { describe, expect, it } from "vitest";
import { CONQUEST_211 } from "../../data/conquest/era211";
import type { GameState } from "../gameState";
import { canEngage, conquestRelation } from "../sides";
import type { FactionId } from "../types";
import { playerDeclareWar } from "./actions";
import {
  BETRAYAL_MEMORY,
  PLAYER_OFFER_COOLDOWN,
  TRUCE_TURNS,
  aiDiplomacy,
  allianceRefusal,
  betrayAlly,
  ceasefireRefusal,
  dissolveAlliance,
  openOffers,
  playerAnswerOffer,
  playerProposeAlliance,
  playerProposeCeasefire,
  truceLeft,
} from "./diplomacy";
import { conquestOutcome, declareWarBlockReason, playerFoes } from "./rules";
import { createConquestGameState } from "./setup";

/** 把某个势力的部队削到只剩一支（让它“打不过”） */
const weaken = (s: GameState, f: FactionId): GameState => {
  let kept = false;
  return {
    ...s,
    units: s.units.filter((u) => {
      if (u.faction !== f) return true;
      if (kept) return false;
      kept = true;
      return true;
    }),
  };
};

describe("纪年征服：外交", () => {
  const base = () => createConquestGameState(CONQUEST_211, "legion", "veteran", undefined, 2);

  it("世仇不停战、不结盟：404 和嚼骨部落", () => {
    const s = createConquestGameState(CONQUEST_211, "alliance", "veteran", undefined, 2);
    expect(ceasefireRefusal(weaken(s, "raiders"), "raiders", "alliance")).toMatch(/世仇/);
    const r = playerProposeCeasefire(weaken(s, "raiders"), "raiders");
    expect(r.accepted).toBe(false);
    expect(conquestRelation(r.state.scenario, "alliance", "raiders")).toBe("war");
  });

  it("打不过的电脑势力同意停战；停战期内谁也不能宣战，过了才行", () => {
    let s = playerDeclareWar({ ...base(), turn: 8 }, "townguard");
    expect(conquestRelation(s.scenario, "legion", "townguard")).toBe("war");
    // 对方占上风：拒绝
    expect(playerProposeCeasefire(weaken(s, "legion"), "townguard").accepted).toBe(false);
    // 对方打不过：同意
    const r = playerProposeCeasefire(weaken(s, "townguard"), "townguard");
    expect(r.accepted).toBe(true);
    s = r.state;
    expect(conquestRelation(s.scenario, "legion", "townguard")).toBe("peace");
    expect(truceLeft(s, "legion", "townguard")).toBe(TRUCE_TURNS);
    expect(declareWarBlockReason(s.scenario, "legion", "townguard", s.turn)).toMatch(/停战期/);
    expect(playerDeclareWar(s, "townguard")).toBe(s);
    const later = { ...s, turn: s.turn + TRUCE_TURNS };
    expect(declareWarBlockReason(later.scenario, "legion", "townguard", later.turn)).toBeNull();
    // 打过仗的势力，停战了也还算要打掉的敌人
    expect(playerFoes(s)).toContain("townguard");
  });

  it("被拒绝后要隔几回合才能再提", () => {
    const s = playerDeclareWar({ ...base(), turn: 8 }, "townguard");
    const r1 = playerProposeCeasefire(weaken(s, "legion"), "townguard");
    expect(r1.accepted).toBe(false);
    const r2 = playerProposeCeasefire(r1.state, "townguard");
    expect(r2.message).toMatch(/回合后才能再提/);
    expect(r2.state).toBe(r1.state);
  });

  it("有共同的敌人就肯结盟；结盟后互不攻击", () => {
    // 军团和巨石城都去打血手
    let s = { ...base(), turn: 8 };
    // 没有共同的敌人、实力又差不多：不结盟（军团兵强，强得多时对方会主动靠拢，这里先削弱军团）
    expect(allianceRefusal(weaken(s, "legion"), "townguard", "legion")).toMatch(/共同的敌人/);
    s = playerDeclareWar(s, "bloodhand");
    expect(allianceRefusal(s, "townguard", "legion")).toBeNull();
    const r = playerProposeAlliance(s, "townguard");
    expect(r.accepted).toBe(true);
    expect(conquestRelation(r.state.scenario, "legion", "townguard")).toBe("ally");
    expect(canEngage(r.state.scenario, "legion", "townguard")).toBe(false);
    // 解盟：回到中立，几回合内不能宣战
    const d = dissolveAlliance(r.state, "legion", "townguard");
    expect(conquestRelation(d.scenario, "legion", "townguard")).toBe("peace");
    expect(declareWarBlockReason(d.scenario, "legion", "townguard", d.turn)).toMatch(/停战期/);
  });

  it("背盟：立刻开战，之后很久没人肯和背盟者结盟", () => {
    let s = playerDeclareWar({ ...base(), turn: 8 }, "bloodhand");
    s = playerProposeAlliance(s, "townguard").state;
    s = betrayAlly(s, "legion", "townguard");
    expect(conquestRelation(s.scenario, "legion", "townguard")).toBe("war");
    expect(s.scenario.conquest!.news.some((l) => l.includes("背弃"))).toBe(true);
    // 红河镇本来也在和血手打（假设），照样不肯和背盟者结盟
    const withWar = playerDeclareWar(s, "redriver");
    expect(allianceRefusal(s, "redriver", "legion")).toMatch(/背弃/);
    expect(withWar).toBeTruthy();
    const later = { ...s, turn: s.turn + BETRAYAL_MEMORY + 1 };
    expect(allianceRefusal(later, "redriver", "legion") ?? "").not.toMatch(/背弃/);
  });

  it("电脑向玩家求和：挂成提议，玩家接受后停战；过三回合没答复就作废", () => {
    let s = playerDeclareWar({ ...base(), turn: 8 }, "townguard");
    s = weaken(s, "townguard");
    // 掷骰全取 0：该做的都做
    s = aiDiplomacy(s, "townguard", () => 0);
    const offers = openOffers(s);
    expect(offers.some((o) => o.from === "townguard" && o.kind === "ceasefire")).toBe(true);
    const offer = offers.find((o) => o.kind === "ceasefire")!;
    expect(openOffers({ ...s, turn: s.turn + 3 })).toHaveLength(0);
    const ok = playerAnswerOffer(s, offer, true);
    expect(conquestRelation(ok.scenario, "legion", "townguard")).toBe("peace");
    expect(openOffers(ok)).toHaveLength(0);
    const no = playerAnswerOffer(s, offer, false);
    expect(conquestRelation(no.scenario, "legion", "townguard")).toBe("war");
  });

  it("玩家拒绝或者没理电脑的提议，电脑隔十回合才再提（不会每隔几回合就来一次）", () => {
    let s = weaken(playerDeclareWar({ ...base(), turn: 8 }, "townguard"), "townguard");
    s = aiDiplomacy(s, "townguard", () => 0);
    const offer = openOffers(s).find((o) => o.from === "townguard" && o.kind === "ceasefire")!;
    const asked = s.turn;
    const again = (st: GameState, turn: number) => openOffers(aiDiplomacy({ ...st, turn }, "townguard", () => 0)).filter((o) => o.from === "townguard" && o.turn === turn);
    // 拒绝之后
    const no = playerAnswerOffer(s, offer, false);
    for (let t = no.turn + 1; t < no.turn + PLAYER_OFFER_COOLDOWN; t++) expect(again(no, t), `第 ${t} 回合`).toHaveLength(0);
    expect(again(no, no.turn + PLAYER_OFFER_COOLDOWN)).toHaveLength(1);
    // 没理、提议过期之后
    for (let t = asked + 3; t < asked + PLAYER_OFFER_COOLDOWN; t++) expect(again(s, t), `第 ${t} 回合`).toHaveLength(0);
    expect(again(s, asked + PLAYER_OFFER_COOLDOWN)).toHaveLength(1);
    // 玩家自己被拒后的等待还是原来的回合数
    const r1 = playerProposeCeasefire(weaken(s, "legion"), "townguard");
    expect(playerProposeCeasefire({ ...r1.state, turn: r1.state.turn + 4 }, "townguard").message).not.toMatch(/回合后才能再提/);
  });

  it("胜利要打掉所有打过我方的势力；只停了战的不算，结了盟的不用打", () => {
    const s = { ...base(), turn: 8 };
    // 军团开局只和异种交战
    expect(playerFoes(s)).toEqual(["mutants"]);
    const fought = playerDeclareWar(s, "townguard");
    const truce = playerProposeCeasefire(weaken(fought, "townguard"), "townguard").state;
    expect(playerFoes(truce)).toContain("townguard");
    const c = truce.scenario.conquest!;
    const noMutants = {
      ...truce.scenario,
      conquest: { ...c, nations: c.nations.map((n) => (n.id === "mutants" ? { ...n, eliminated: true, eliminatedBy: "legion" as FactionId } : n)) },
    };
    expect(conquestOutcome(noMutants, truce.tiles).outcome).toBe("ongoing");
  });
});
