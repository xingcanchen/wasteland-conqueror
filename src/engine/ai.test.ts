import { describe, expect, it } from "vitest";
import { UNIT_DEFS } from "../data/roster";
import { CAMPAIGN_SCENARIOS } from "../data/scenarios";
import { runEnemyAiTurn, runEnemyProduction, stepSingleEnemyAi } from "./ai";
import { advanceTurnAndIncome, createInitialGameState, indexTiles, type GameState } from "./gameState";
import { hexDistance, coordKey } from "./hexMath";
import { getReachableHexes } from "./pathfinding";
import type { EnemyProductionRule, HexTile, ScenarioDef, UnitInstance } from "./types";
import { legacyAllianceOrder } from "./campaignProgress";

function unit(uid: string, defId: string, faction: UnitInstance["faction"], q: number, r: number, hp?: number): UnitInstance {
  const d = UNIT_DEFS[defId];
  return { uid, defId, faction, q, r, hp: hp ?? d.maxHp, maxHp: d.maxHp, morale: "normal", veterancy: 0, acted: false, hasMoved: false };
}
function fixture(units = [unit("e", "raider_mob", "raiders", 7, 4), unit("p", "scavenger_militia", "alliance", 1, 3)]): GameState {
  const tiles: HexTile[] = Array.from({ length: 72 }, (_, i) => ({ q: i % 9, r: Math.floor(i / 9), terrain: "plains", owner: "raiders" }));
  const scenario: ScenarioDef = { ...CAMPAIGN_SCENARIOS.find(s => s.id === "all-01-wetland-211")!, id: "ai-test", width: 9, height: 8, era: "212", tiles, units,
    events: [], introDialogues: [], victoryDialogues: [], objectives: [{ id: "hold", text: "hold", type: "survive", targetCoords: [] }], maxTurns: 100,
    enemyProduction: undefined, hostileFactions: ["raiders"] };
  return createInitialGameState(scenario);
}
function production(rule: Partial<EnemyProductionRule> = {}) {
  const s = fixture();
  s.tiles.find(t => t.q === 6 && t.r === 4)!.terrain = "city";
  s.scenario = { ...s.scenario, enemyProduction: [{ faction: "raiders", unitIds: ["raider_mob"], startingFunds: { coins: 42, alloy: 0 }, ...rule }] };
  return s;
}
const key = (c: { q: number; r: number }) => coordKey(c.q, c.r);

describe("enemy production", () => {
  it("supports old saves, is pure and deterministic, logs and exhausts new units", () => {
    const s = production();
    const original = structuredClone(s);
    const a = runEnemyProduction(s), b = runEnemyProduction(s);
    expect(a).toEqual(b); expect(s).toEqual(original);
    expect(a.produced).toHaveLength(1);
    const fresh = a.state.units.find(u => u.uid === a.produced![0].uid)!;
    expect(fresh).toMatchObject({ hp: UNIT_DEFS.raider_mob.maxHp, acted: true, hasMoved: true });
    expect(a.state.nextSeq).toBeGreaterThan(s.nextSeq);
    expect(a.state.combatLog[0]).toMatchObject({ tone: "enemy" });
    expect(runEnemyAiTurn(a.state).state.units.find(u => u.uid === fresh.uid)).toEqual(fresh);
  });
  it.each([
    { startingFunds: { coins: 41, alloy: 0 } }, { maxAlive: 1 }, { maxProduced: 0 }, { fromTurn: 2 }, { untilTurn: 0 },
  ])("does not produce when constrained: %j", rule => {
    expect(runEnemyProduction(production(rule)).produced).toEqual([]);
  });
  it("requires alloy as well as coins and defaults income multiplier to one", () => {
    const s = production({ unitIds: ["armed_pickup"], startingFunds: { coins: 100, alloy: 24 } });
    s.scenario.units = [...s.scenario.units, unit("reserve", "armed_pickup", "raiders", 8, 6)];
    expect(runEnemyProduction(s).produced).toEqual([]);
    s.tiles[0].incomeAlloy = 1;
    expect(runEnemyProduction(s).produced?.[0].defId).toBe("armed_pickup");
  });
  it("applies faction caps across multiple recruitment sites and avoids UID collisions", () => {
    const s = production({ startingFunds: { coins: 420, alloy: 0 }, maxAlive: 3, maxProduced: 1 });
    s.tiles.find(t => t.q === 8 && t.r === 7)!.terrain = "city";
    s.units[0].uid = "u-ai-1";
    const result = runEnemyProduction(s);
    expect(result.produced).toHaveLength(1);
    expect(result.produced![0].uid).not.toBe("u-ai-1");
    expect(new Set(result.state.units.map(u => u.uid)).size).toBe(result.state.units.length);
  });
  it("selects AA against aircraft when this faction has a canon AA option", () => {
    const s = production({ unitIds: ["raider_mob", "aa_quad_truck"], startingFunds: { coins: 1000, alloy: 1000 } });
    s.scenario.units = [...s.scenario.units, unit("reserve", "aa_quad_truck", "raiders", 8, 6)];
    s.units[1] = unit("p", "mosquito_bomber", "alliance", 1, 3);
    expect(runEnemyProduction(s).produced?.[0].defId).toBe("aa_quad_truck");
  });
  it("counts previous production and current living units", () => {
    const s = production({ maxProduced: 2 }); s.enemyProducedCount = { raiders: 2 };
    expect(runEnemyProduction(s).produced).toEqual([]);
  });
  it("credits every owned tile once at the multiplier, regardless of production caps", () => {
    const s = production({ maxProduced: 0, incomeMultiplier: 2 });
    s.tiles[0].incomeCoins = 7; s.tiles[1].incomeAlloy = 3;
    s.tiles[2] = { ...s.tiles[2], owner: "alliance", incomeCoins: 99 };
    const a = runEnemyProduction(s);
    expect(a.state.enemyFunds?.raiders).toEqual({ coins: 56, alloy: 6 });
    expect(runEnemyProduction(a.state)).toEqual({ state: a.state, produced: [] });
    const step = stepSingleEnemyAi(s);
    expect(step.produced).toEqual([]);
    expect(stepSingleEnemyAi(step.state).state.enemyFunds).toEqual(step.state.enemyFunds);
    expect(runEnemyProduction({ ...a.state, turn: 2 }).state.enemyFunds?.raiders).toEqual({ coins: 70, alloy: 12 });
  });
  it("uses only own empty cities/shelters, prioritizing the front", () => {
    const s = production({ startingFunds: { coins: 42, alloy: 0 } });
    s.tiles.find(t => t.q === 6 && t.r === 4)!.owner = "legion";
    s.tiles.find(t => t.q === 7 && t.r === 4)!.terrain = "city"; // occupied
    s.tiles.find(t => t.q === 2 && t.r === 3)!.terrain = "shelter";
    s.tiles.find(t => t.q === 8 && t.r === 7)!.terrain = "city";
    expect(runEnemyProduction(s).produced?.[0].coord).toEqual({ q: 2, r: 3 });
    s.tiles.find(t => t.q === 2 && t.r === 3)!.terrain = "plains";
    s.tiles.find(t => t.q === 8 && t.r === 7)!.terrain = "plains";
    expect(runEnemyProduction(s).produced).toEqual([]);
  });
  it("does not repeat production across animation steps and never acts with the recruit", () => {
    let s = production({ startingFunds: { coins: 420, alloy: 0 } });
    const first = stepSingleEnemyAi(s); expect(first.produced).toHaveLength(1);
    const fresh = first.state.units.find(u => u.uid === first.produced![0].uid)!;
    s = first.state;
    for (let i = 0; i < 10; i++) { const step = stepSingleEnemyAi(s); s = step.state; if (step.done) break; }
    expect(s.enemyProducedCount?.raiders).toBe(1);
    expect(s.units.find(u => u.uid === fresh.uid)).toEqual(fresh);
  });
  it("saves for a counter instead of spending its budget on cheap units", () => {
    const s = production({ unitIds: ["raider_mob", "mortar_squad"], startingFunds: { coins: 60, alloy: 25 } });
    s.scenario = { ...s.scenario, units: [...s.scenario.units, unit("reserve", "mortar_squad", "raiders", 8, 6)] };
    s.units[1] = unit("p", "armed_pickup", "alliance", 1, 3);
    expect(runEnemyProduction(s).produced).toEqual([]);
    s.tiles[0].incomeCoins = 50;
    expect(runEnemyProduction(s).produced?.[0].defId).toBe("mortar_squad");
  });
  it("rejects elites, unknown/unseen types and non-hostile factions at runtime", () => {
    const s = production({ unitIds: ["death_corps_guard", "missing", "armed_pickup"] });
    expect(runEnemyProduction(s).produced).toEqual([]);
    s.scenario.enemyProduction![0].faction = "alliance";
    expect(runEnemyProduction(s).produced).toEqual([]);
  });
});

describe("combat planning", () => {
  it("kills a vulnerable target first even when another unit has a valuable alternative", () => {
    const s = fixture([unit("melee", "raider_mob", "raiders", 3, 3), unit("gun", "mortar_squad", "raiders", 2, 3),
      unit("valuable", "scavenger_militia", "alliance", 3, 4), unit("weak", "scavenger_militia", "alliance", 4, 3, 8)]);
    s.units[2].generalId = "chuguang";
    const step = stepSingleEnemyAi(s);
    expect(step.attackEvent?.defenderKilled).toBe(true);
    expect(step.state.units.some(u => u.uid === "weak")).toBe(false);
  });
  it("fires artillery before melee, then focuses the damaged survivor", () => {
    const s = fixture([unit("melee", "raider_mob", "raiders", 3, 3), unit("gun", "mortar_squad", "raiders", 2, 3),
      unit("p", "scavenger_militia", "alliance", 4, 3), unit("other", "scavenger_militia", "alliance", 3, 4)]);
    const first = stepSingleEnemyAi(s);
    expect(first.attackEvent?.defId).toBe("mortar_squad");
    expect(stepSingleEnemyAi(first.state).attackEvent?.to).toEqual(first.attackEvent?.to);
  });
  it("retreats a wounded ranged unit from next-turn melee reach", () => {
    const s = fixture([unit("gun", "mortar_squad", "raiders", 4, 3, 20), unit("p", "raider_mob", "alliance", 2, 3)]);
    const step = stepSingleEnemyAi(s);
    expect(step.movedTo).toBeDefined();
    expect(hexDistance(step.movedTo!, s.units[1])).toBeGreaterThan(hexDistance(s.units[0], s.units[1]));
    expect(step.attackEvent).toBeUndefined();
  });
  it("takes an available killing shot after moving instead of retreating", () => {
    const s = fixture([unit("gun", "mortar_squad", "raiders", 4, 3, 20), unit("p", "raider_mob", "alliance", 3, 3, 8)]);
    const first = stepSingleEnemyAi(s);
    expect(first.movedTo).toBeDefined();
    expect(first.state.units.find(u => u.uid === "gun")?.acted).toBe(false);
    expect(stepSingleEnemyAi(first.state).attackEvent?.defenderKilled).toBe(true);
  });
  it("avoids adjacency and next-turn melee contact when artillery has a safe move", () => {
    const s = fixture([unit("gun", "mortar_squad", "raiders", 4, 3), unit("p", "raider_mob", "alliance", 3, 3)]);
    const step = stepSingleEnemyAi(s);
    const gun = step.state.units.find(u => u.uid === "gun")!;
    expect(hexDistance(gun, s.units[1])).toBeGreaterThan(1);
    const reach = getReachableHexes(s.units[1], indexTiles(s.tiles), s.units);
    expect([...reach.values()].some(n => hexDistance(n.coord, gun) === 1)).toBe(false);
  });
  it("keeps a guard on a required capture point when no target is in range", () => {
    const s = fixture();
    const guard = s.units[0];
    s.tiles.find(t => key(t) === key(guard))!.terrain = "city";
    s.scenario.objectives = [{ id: "cap", text: "cap", type: "capture", targetCoords: [{ q: guard.q, r: guard.r }] }];
    const after = runEnemyAiTurn(s).state.units.find(u => u.uid === guard.uid)!;
    expect(key(after)).toBe(key(guard));
  });
  it("prioritizes players near the shelter and units threatening enemy objectives", () => {
    for (const type of ["shelter", "capture"] as const) {
      const s = fixture([unit("gun", "mortar_squad", "raiders", 4, 3),
        unit("ordinary", "scavenger_militia", "alliance", 2, 3), unit("priority", "scavenger_militia", "alliance", 6, 3)]);
      const t = s.tiles.find(t => t.q === 8 && t.r === 3)!;
      t.terrain = type === "shelter" ? "shelter" : "city";
      t.owner = type === "shelter" ? "alliance" : "raiders";
      if (type === "capture") s.scenario.objectives = [{ id: "cap", text: "cap", type: "capture", targetCoords: [t] }];
      expect(stepSingleEnemyAi(s).attackEvent?.to).toEqual({ q: 6, r: 3 });
    }
  });
  it("stages a city guard nearby so production can begin next turn", () => {
    const s = production({ startingFunds: { coins: 84, alloy: 0 } });
    const city = s.tiles.find(t => t.terrain === "city")!;
    s.units[0] = { ...s.units[0], q: city.q, r: city.r };
    s.scenario.objectives = [{ id: "cap", text: "cap", type: "capture", targetCoords: [city] }];
    const after = runEnemyAiTurn(s).state;
    expect(hexDistance(after.units[0], city)).toBe(1);
    const next = runEnemyProduction(advanceTurnAndIncome(after));
    expect(next.produced).toHaveLength(1);
    expect(next.produced![0].coord).toEqual({ q: city.q, r: city.r });
  });
  it("never attacks another hostile faction", () => {
    const s = fixture([unit("e", "raider_mob", "raiders", 4, 3), unit("npc", "scavenger_militia", "legion", 5, 3), unit("p", "scavenger_militia", "alliance", 0, 0)]);
    expect(runEnemyAiTurn(s).state.units.find(u => u.uid === "npc")?.hp).toBe(UNIT_DEFS.scavenger_militia.maxHp);
  });
});

describe("scenario production and regression", () => {
  it("enables all stages except the mutant siege with canon-compatible hostile non-elites", () => {
    // 第 6 关（变种人围城）、第 16 关（钢铁之心号甲板夜战，蝠翼人只靠回合事件分波登舰）和第 20 关（沙洲岛，绿皮是登陆舰运来的有限千人队，
    // 分三批抢滩，罐头厂不会现场造兵）没有敌方据点；76号街遭遇战（伏击队十一个全写在开局和剧情里，部落老巢不在图上）同理；除夕夜袭（灰狼带来的一百五十人全写在剧情里，分批压上）同理；松林峪（迪隆带来的装甲和五支千人队全写在剧情里，分梯队压上，北侧高地不会现场造兵）同理；79 号避难所开荒（异种和野人各守各的楼，不会现造）、雾中血战（永氏和它的十几个孩子都写在剧情里）同理；丰饶之都（猎鹰第 2 万人队一轮轮填上来、第 7 回合撤走，都写在剧情里）同理；G40 闪电突破（第 40 千人队弹药见底，十分钟被打穿）同理；五环线遭遇战（乌仇带来的二十名佣兵，打一个少一个）同理；丛林激战（猴群和图斯的五十来号人都在图上或写在剧情里，巨蛋不会现造）同理；松林峪南坡阻击（铁牙的五百增援和熊牙的百人队都是从西洲走过来的，松林里不会现造）同理；勇士行动（一夜之间的事，赶来的百人队都由剧情按回合送到）同理；夜袭电视台（同样是一夜之间的事）同理；徘徊者（千人队的重坦、轻坦和追兵都在图上或写在剧情里，戈壁滩上不会现造）同理；北门首战（獾的十人队）和夜袭（猹的二十一人）都只是一队人马，打一个少一个，同理；阵营线里军团的落叶岭突围、戈壁伏击、330 高地，狂潮线的火烧北门、湿地夜战、雪夜死守实验基地，对面都是原著里有数的人马，同理；狼骑兵夜袭（进城查看的就是一支扈从军百人队和一个十人队）同理；G53 佯攻（对面就是穿山甲的第 7 百人队，补上来的弹药和小队写在剧情里）同理；虎鲸迫降（学院的C组一直在履带车上没动）同理；巨石城起义（城门口买制服的佣兵写在剧情里）同理；府山（格瑞的千人队和山上的老弱都在图上，打一个少一个）同理；尘埃镇（来叫门的就是使徒带来的一支百人队，看不见的火炮只按回合炮击）同理；冠军研究所（变种人的增援车队和欧鲁只按回合开来）同理；林间血战（欧格的五支百人队一口气冲过来，后面的百人队只按回合赶到）同理；希望镇遇袭（欧格带来的就是一支百人队，燃烧兵团只按回合赶到）同理；火炬的裁判庭（被“福音”控制的居民和行刑者小队都按回合涌来，庄园里不会现造）同理；起雾了（库鲁的千人队按回合从雾里聚拢过来，旷野上不会现造）同理；冠军研究所攻坚（霍格的人都守在楼里和街上的掩体后面，不会现造）同理；浪潮再临守电台（浪潮按回合从雾里和地铁口涌出来，都写在剧情里）同理；北二环的泰坦与西娅（腐朽骑士、泰坦和西娅都写在剧情里）同理；军团线阿卡勒会战（机步师和征服者十号是一场遭遇战里有数的人马，按回合冲进来）同理；军团线苏拉克县突破（婆罗国边军和第一、第二万人队都是有数的人马，反扑按回合扑上来，月族人抵抗军的炮只按回合炮击）同理；狂潮线的死守青石县（新联盟的兵团都按回合开来，飞机、火箭车和援军都写在剧情里）同理；外传黑石部落（约两千只变种人从工厂废墟一波波涌出来，都写在剧情里，炮击之后寨子里不再往外涌）同理；军团线日出湖西岸（婆罗国第3、4、5万人队守着挖好的战壕，填上来的千人队都写在剧情里、按回合从地道口钻出来，梅塔尔的直属千人队到防炮洞失守才断后）同理；狂潮线的强攻松林峪南坡（燃烧兵团和白银兵团就是坡上那一百多人，垃圾君和补给都写在剧情里）同理；军团线天堂之战（菌变体靠大蘑菇的孢子从弹坑里爬起来、爬行者冲上来、人皇投射的进化体，都按回合写在剧情里，菌丝地不会现造）同理；军团线天都西郊（婆罗国的万人队和联盟钳形包围的部队都是有数的人马，按回合压上来）同理；军团线世界之塔下的停火（死亡兵团和骷髅兵团是攻进南入口的那些人，停火后转为友军；触须按回合从世界之塔一圈圈蔓延出来，都写在剧情里，城里不会现造）同理；狂潮线的X-13遗迹营地伏击（联军营地里的人马和狼骑兵都写在开局和剧情里，按回合赶来，营地不会现造）同理；狂潮线的西洲反空降搜捕（伞兵都是从天上落下来的，按回合空投、分批摸进城，城里不会现造）同理；狂潮线的夜袭钢铁之心号（甲板上的近卫和舰员是有数的人，W-2、燃烧兵团、楚光和企业突击队都按回合赶来）同理；狂潮线的20号避难所外围反空降（一营就是跳伞落下来的四百多人，后续小队、炮艇机、老白的机械化步兵连和火箭巢都按回合写在剧情里，废墟里不会现造）同理；狂潮线的死守冠军研究所（奇美拉小队、丛林兵团和骷髅兵团就是攻研究所的那些人，按回合压上来，街区里不会现造）同理；狂潮线的罗松山最后阵地（丛林兵团和风暴兵团的人马都写在开局和剧情里，按回合杀上山，山里不会现造）同理；狂潮线的断刃山诱敌入洞（冲进山里的两个千人队、企业云蜓和风暴兵团都是有数的人马，按回合写在剧情里）同理；狂潮线的府山门户（死亡之爪骑兵按回合从军列上分批冲下来，902 巨炮只按回合开火，军列不会现造）同理；其余每关都要敌军造兵。
    expect(CAMPAIGN_SCENARIOS.filter(s => !s.enemyProduction?.length).map(s => legacyAllianceOrder(s.id) || s.id)).toEqual(["all-211-northgate", "all-211-nightraid", "all-211-street76", "all-211-gardenstreet", "all-211-newyear", "all-212-fifthring", 6, "all-212-jungle", "all-212-fuelrod", "all-212-southslope", "all-212-warrior", "all-212-switchblade", "all-212-songlinyu", "all-212-vault79", "all-212-yongshi", "all-212-wolfriders", "all-212-harvest", "all-212-wanderer", "all-212-g53feint", "all-212-g40blitz", "all-212-orcacrash", "all-212-uprising", "all-213-dusttown", "all-213-champion", "all-213-rearguard", "all-213-hopetown", "all-213-tribunal", "all-213-fog", 16, "all-213-institute", "all-213-wave", "all-213-hell", "all-213-fushan", "all-213-weifu", 20, "all-213-northisland",
      "leg-01-ironheart-212", "leg-02-wanderer-212", "leg-03-hill330-212", "leg-04-blackcloud-213", "leg-05-cave-213", "leg-213-heaven", "leg-06-guangtian-213", "leg-214-sulak", "leg-214-sunrise", "leg-214-akale", "leg-214-tiandu", "leg-07-ravinka-214", "leg-08-117th-214", "leg-09-batoya-215", "leg-215-worldtower", "tn-212-blackstone", "tn-04-brokenblade-213", "tn-05-shazhou-213", "tn-214-serik", "tn-07-yongye-214", "tn-08-177th-215", "adv-01-bloodhand-211", "adv-02-wetland-211", "adv-211-zhongzhou", "adv-03-blacksnake-212", "adv-04-gangya-212", "adv-212-qingshi", "adv-212-southslope", "adv-212-dragnet", "adv-05-songlin-212", "adv-06-westzhou-212", "adv-212-guixu", "adv-07-ouge-213", "adv-08-delu-213", "adv-213-gaen", "adv-213-hoge", "adv-213-fushan", "adv-213-brokenblade", "adv-09-bloodpeak-213", "adv-10-weifu-213", "adv-213-holylight", "adv-213-luosong", "adv-11-vault13-215", "adv-12-station-215"]);
    for (const s of CAMPAIGN_SCENARIOS) for (const rule of s.enemyProduction ?? []) {
      expect(s.hostileFactions).toContain(rule.faction);
      const appeared = [...s.units, ...(s.events ?? []).flatMap(e => e.spawnUnits ?? [])].filter(u => u.faction === rule.faction).map(u => u.defId);
      for (const id of rule.unitIds) {
        expect(appeared).toContain(id);
        expect(UNIT_DEFS[id].isElite).not.toBe(true);
        expect(Number(UNIT_DEFS[id].minEra ?? 211)).toBeLessThanOrEqual(Number(s.era));
      }
    }
  });
  it("where the enemy produces, the player can recruit too (except the two stages whose forces the book caps)", () => {
    // 开拓者号首战：152 章写明那是开拓者号能出动的全部地面武装；天堂岛空间站：真空舱室里没有兵营也没有培养舱
    const CANON_NO_RECRUIT = ["tn-01-pioneer-211", "all-27-paradise-215"];
    for (const s of CAMPAIGN_SCENARIOS.filter(x => x.enemyProduction?.length && !CANON_NO_RECRUIT.includes(x.id))) {
      expect(s.unlockedUnitIds.length, s.id).toBeGreaterThan(0);
      // 开局就有钱补兵，或者自己的据点有收入
      const cheapest = Math.min(...s.unlockedUnitIds.map(id => UNIT_DEFS[id].costCoins));
      const income = s.tiles.filter(t => t.owner === s.playerFaction).reduce((n, t) => n + (t.incomeCoins ?? 0), 0);
      expect(s.startingResources.coins >= cheapest || income > 0, s.id).toBe(true);
      // 有地方征兵：开局就有自己的据点，或者图上有能打下来的据点
      expect(s.tiles.some(t => t.terrain === "city" || t.terrain === "shelter"), s.id).toBe(true);
    }
    for (const id of CANON_NO_RECRUIT) expect(CAMPAIGN_SCENARIOS.find(s => s.id === id)?.unlockedUnitIds, id).toEqual([]);
  });
  it.each(CAMPAIGN_SCENARIOS)("$id simulates six passive-player turns with valid terrain and no overlaps", async scenario => {
    let state = createInitialGameState(scenario);
    for (let i = 0; i < 6; i++) {
      const before = state.units.map(u => u.uid);
      state = runEnemyAiTurn(state).state;
      if (!scenario.enemyProduction) {
        expect(state.units.every(u => before.includes(u.uid))).toBe(true);
        expect(state.enemyProductionTurn).toBeUndefined();
        expect(state.enemyFunds).toBeUndefined();
      }
      expect(new Set(state.units.map(key)).size).toBe(state.units.length);
      for (const u of state.units) {
        const terrain = state.tiles.find(t => key(t) === key(u))!.terrain;
        const cat = UNIT_DEFS[u.defId].category;
        if (cat === "naval") expect(["river", "bridge"]).toContain(terrain);
        else if (cat !== "air") expect(["river", "mountain"]).not.toContain(terrain);
      }
      state = advanceTurnAndIncome(state);
    }
    // Let Vitest flush worker updates between these CPU-heavy scenario cases.
    await new Promise(resolve => setTimeout(resolve, 0));
  }, 20_000);
  it.each(CAMPAIGN_SCENARIOS.filter(s => s.enemyProduction?.length))("$id recruits during the battle and respects its full-battle cap", async scenario => {
    let state = createInitialGameState(scenario);
    let first = Infinity;
    for (let i = 0; i < scenario.maxTurns && state.outcome === "ongoing"; i++) {
      state = runEnemyAiTurn(state).state;
      if (Object.values(state.enemyProducedCount ?? {}).some(n => n! > 0)) first = Math.min(first, state.turn);
      state = advanceTurnAndIncome(state);
    }
    const rule = scenario.enemyProduction![0];
    const count = state.enemyProducedCount?.[rule.faction] ?? 0;
    console.info(`stage ${scenario.order} production: ${count}, first turn ${first}, battle ended ${state.outcome} on turn ${state.turn}`);
    const sites = scenario.tiles.filter(t => t.owner === rule.faction && ["city", "shelter"].includes(t.terrain));
    const permanentlyHeld = sites.every(t => scenario.units.some(u => key(u) === key(t) && u.anchor?.radius === 0));
    if (permanentlyHeld) {
      // Stage 8's canonical guards now hold both sites. Production needs a vacant site.
      expect(count).toBe(0);
      const initial = createInitialGameState(scenario);
      const cleared = { ...initial, units: initial.units.filter(u => key(u) !== key(sites[0])) };
      expect(runEnemyProduction(cleared).produced!.length).toBeGreaterThan(0);
    } else {
      // Stronger commanders can keep production sites/full-alive slots occupied longer.
      // The invariant is legal production during the battle, not a fixed turn-4 casualty.
      expect(first).toBeLessThanOrEqual(scenario.maxTurns);
    }
    expect(count).toBeLessThanOrEqual(rule.maxProduced!);
    await new Promise(resolve => setTimeout(resolve, 0));
  }, 30000);
  it("finishes a stage-7 enemy turn within a generous 1500ms budget", () => {
    const s = createInitialGameState(CAMPAIGN_SCENARIOS.find((x) => x.id === "all-07-westzhou-212")!);
    const start = performance.now(); runEnemyAiTurn(s);
    const ms = performance.now() - start;
    console.info(`stage 7 AI turn: ${ms.toFixed(1)}ms`);
    expect(ms).toBeLessThan(1500);
  });
});
