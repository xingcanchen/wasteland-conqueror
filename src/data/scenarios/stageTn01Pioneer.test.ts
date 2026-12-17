import { describe, expect, it } from "vitest";
import { advanceTurnAndIncome, createInitialGameState } from "../../engine/gameState";
import { applyDifficulty } from "../../engine/difficulty";
import { sameSide } from "../../engine/sides";
import { STAGE_ORDER } from "../campaignCatalog";
import { STAGE_TN01_PIONEER_211 as st, TN01_PIONEER_COORDS, TN01_PIONEER_UIDS } from "./stageTn01Pioneer211";
import { capture, expectDialogueRules, expectStageContracts, texts, through, unit } from "./stageTestKit";

// 原著 150 章（瓦努斯在榆木区挖工事）到 155 章（十夫长投降、瓦努斯在指挥所里等着）
const CHAPTER_END = 155;
const { LUYANG, ARMOR, EXO, FIRST_LINE, FLANK, ALLIES_404, EAST_LINE } = TN01_PIONEER_UIDS;
const { COMMAND, HIGH } = TN01_PIONEER_COORDS;
const colRow = (c: { q: number; r: number }) => [c.q + (c.r - (c.r & 1)) / 2, c.r] as const;
const start = () => createInitialGameState(st);
const luyang = (s: ReturnType<typeof start>) => s.units.find(u => u.uid === LUYANG)!;

describe("外传第1关 开拓者号 · 榆木区夜战：地图和原著约定", () => {
  it("企业视角的第一关：卢扬带队，不征兵、不复活", () => {
    expectStageContracts(st, { chapterEnd: CHAPTER_END, deployment: { lockedGeneralIds: ["luyang"] } });
    expectDialogueRules(st, CHAPTER_END);
    expect(STAGE_ORDER.tech_navy[0]).toBe(st.id);
    expect(st).toMatchObject({ campaignLine: "tech_navy", playerFaction: "enterprise", era: "211", order: 1 });
    expect(st.chapterRef).toMatch(/150~155/);
    expect(st.unlockedUnitIds).toEqual([]);
    expect(st.unlockedEliteIds).toEqual([]);
    expect(start().resources).toMatchObject({ coins: 0, alloy: 0, respawnPoints: 0 });
  });

  it("开拓者号能出动的全部地面武装：五支动力装甲、三支外骨骼轻步兵", () => {
    const s = start();
    const own = s.units.filter(u => u.faction === "enterprise");
    expect(own.map(u => u.uid).sort()).toEqual([...ARMOR, ...EXO].sort());
    expect(own.filter(u => u.defId === "pioneer_power_armor")).toHaveLength(5);
    expect(unit(s, LUYANG)!.generalId).toBe("luyang");
    // 难度只加敌方强度：三档兵力一样、能带的将领一样
    for (const d of ["rookie", "veteran", "hardcore"] as const) {
      const g = createInitialGameState(applyDifficulty(st, d));
      expect(g.units.filter(u => u.faction === "enterprise")).toHaveLength(8);
    }
  });

  it("404 的援军是盟友，和企业一边", () => {
    expect(sameSide("enterprise", "allies", "enterprise")).toBe(true);
  });
});

describe("外传第1关：剧情和战局同步", () => {
  it("第1回合：无人机扑进第一道防线，战壕里的克隆人挨了一轮扫射", () => {
    const s = start();
    expect(texts(s)).toMatch(/八点整/);
    for (const uid of FIRST_LINE.slice(1, 6)) expect(unit(s, uid)!.hp, uid).toBeLessThan(unit(s, uid)!.maxHp);
  });

  it("第3回合：十夫长撤回第二道防线，克隆人从两侧包抄", () => {
    const s3 = through(start(), 3);
    expect(texts(s3)).toMatch(/包抄/);
    for (const uid of FLANK) expect(unit(s3, uid), uid).toBeDefined();
  });

  it("第4回合：两百名 404 援军到侧翼，两枚高爆弹落在战线东侧", () => {
    const s3 = through(start(), 3);
    const hp = EAST_LINE.map(uid => unit(s3, uid)?.hp ?? 0);
    const s4 = through(s3, 4);
    expect(texts(s4)).toMatch(/援军/);
    for (const uid of ALLIES_404) expect(unit(s4, uid)?.faction, uid).toBe("allies");
    EAST_LINE.forEach((uid, i) => expect(unit(s4, uid)?.hp ?? 0, uid).toBeLessThan(hp[i]));
  });

  it("夺下高地：阵地被凿穿，千人队不再往前补人；之后不会再有包抄", () => {
    const s = start();
    const taken = capture(s, ...colRow(HIGH), luyang(s));
    expect(texts(taken)).toMatch(/凿了个对穿/);
    const s3 = through(taken, 3);
    for (const uid of FLANK) expect(unit(s3, uid), uid).toBeUndefined();
  });

  it("拿下高地和指挥所才算赢；瓦努斯坐在指挥所里，军团投降", () => {
    const s = start();
    const high = capture(s, ...colRow(HIGH), luyang(s));
    expect(advanceTurnAndIncome(high).outcome).toBe("ongoing");
    const done = capture(high, ...colRow(COMMAND), luyang(high));
    expect(texts(done)).toMatch(/举起了酒杯/);
    expect(done.units.some(u => u.faction === "legion")).toBe(false);
    expect(advanceTurnAndIncome(done).outcome).toBe("victory");
  });

  it("开场和胜利对白对上原著", () => {
    const intro = (st.introDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/开拓者号/, /瓦努斯/, /克隆人/, /今晚八点/, /动力装甲/]) expect(intro).toMatch(w);
    const victory = (st.victoryDialogues ?? []).map(l => l.text).join("\n");
    for (const w of [/投降/, /葡萄酒/, /大雪纷飞/, /永久合作伙伴/]) expect(victory).toMatch(w);
  });
});
