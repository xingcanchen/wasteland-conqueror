import { readdirSync, readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { COVER_HEADSET, COVER_LAYOUT } from "../data/titleCover";
import { loadDifficultyProgress, saveDifficultyProgress, STORAGE_DIFFICULTY_KEY } from "./difficulty";
import { DEFAULT_HQ_PROGRESSION, hqGeneralIds, loadHqProgression, promoteGeneralWithMerit, saveHqProgression } from "./progression";
import { loadAllSaveSlots, SAVES_STORAGE_KEY } from "./saveSystem";
import {
  checkTesterPasscode,
  isTesterMode,
  meritLabel,
  profileKey,
  reloadTesterModeForTest,
  setTesterMode,
  TESTER_MERIT,
  withTesterPerks,
} from "./testerMode";

const store = new Map<string, string>();
beforeEach(() => {
  store.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  });
  reloadTesterModeForTest();
});
afterEach(() => vi.unstubAllGlobals());

describe("测试者模式：口令和开关", () => {
  it("only 777 opens it; spaces and full-width digits are forgiven", () => {
    for (const ok of ["777", " 777 ", "７７７"]) expect(checkTesterPasscode(ok), ok).toBe(true);
    for (const bad of ["", "77", "7777", "776", "七七七", "777a", "666"]) expect(checkTesterPasscode(bad), bad).toBe(false);
  });

  it("is off by default, turns on and off, and survives a reload (it lives in storage)", () => {
    expect(isTesterMode()).toBe(false);
    setTesterMode(true);
    expect(isTesterMode()).toBe(true);
    reloadTesterModeForTest();
    expect(isTesterMode()).toBe(true);
    setTesterMode(false);
    expect(isTesterMode()).toBe(false);
    reloadTesterModeForTest();
    expect(isTesterMode()).toBe(false);
  });

  // 两个标签页：另一个标签页切换了模式，这个页面没重新载入前仍然读写自己载入时那一套存档
  it("another tab flipping the switch never redirects this page's saves", () => {
    const real = { ...DEFAULT_HQ_PROGRESSION, merit: 345 };
    saveHqProgression(real);
    const realRaw = store.get("wc404_hq_progression_v1");
    setTesterMode(true);
    reloadTesterModeForTest();
    expect(isTesterMode()).toBe(true);

    // 另一个标签页退出了测试者模式
    store.delete("wc404_tester_mode_v1");
    expect(isTesterMode()).toBe(true);
    saveHqProgression(withTesterPerks(loadHqProgression(), hqGeneralIds()));
    expect(store.get("wc404_hq_progression_v1")).toBe(realRaw);
    expect(store.get("wc404_tester_hq_progression_v1")).toContain(String(TESTER_MERIT));

    // 反过来：这个页面在正式档，另一个标签页开了测试者模式
    reloadTesterModeForTest();
    expect(isTesterMode()).toBe(false);
    const testerRaw = store.get("wc404_tester_hq_progression_v1");
    store.set("wc404_tester_mode_v1", "1");
    saveHqProgression({ ...real, merit: 400 });
    expect(store.get("wc404_tester_hq_progression_v1")).toBe(testerRaw);
    expect(JSON.parse(store.get("wc404_hq_progression_v1")!).merit).toBe(400);
  });
});

describe("测试者模式：测试档和正式存档分开", () => {
  it("maps every progress key to a tester key only while the mode is on", () => {
    expect(profileKey("wc404_hq_progression_v1")).toBe("wc404_hq_progression_v1");
    setTesterMode(true);
    expect(profileKey("wc404_hq_progression_v1")).toBe("wc404_tester_hq_progression_v1");
    expect(profileKey("wc404_battle_saves_v1")).toBe("wc404_tester_battle_saves_v1");
  });

  it("leaves the real save untouched: HQ, difficulty stars and battle saves all go to the tester profile", () => {
    const real = { ...DEFAULT_HQ_PROGRESSION, merit: 345, recruited: ["chuguang", "fangchang", "yeshi", "laobai"] };
    saveHqProgression(real);
    saveDifficultyProgress({ "all-01-wetland-211": { rookie: 3 } });
    store.set(SAVES_STORAGE_KEY, JSON.stringify({ auto: { slotId: "auto", savedAt: "12-06 10:00" } }));
    const before = new Map(store);

    setTesterMode(true);
    // 测试档是一套新的：读不到正式存档里的东西
    expect(loadHqProgression().merit).toBe(DEFAULT_HQ_PROGRESSION.merit);
    expect(loadDifficultyProgress({})).toEqual({});
    expect(loadAllSaveSlots()).toEqual({});
    // 在测试档里随便升：写进去的是测试档的键
    const tester = withTesterPerks(loadHqProgression(), hqGeneralIds());
    const promoted = promoteGeneralWithMerit(tester, "laobai");
    expect(promoted.generalRanks.laobai).toBe(2);
    saveDifficultyProgress({ "all-27-paradise-215": { hardcore: 3 } });
    for (const [k, v] of before) expect(store.get(k), k).toBe(v);

    setTesterMode(false);
    // 退出后正式存档原样回来，测试档里升的军衔不带过来
    expect(loadHqProgression()).toMatchObject({ merit: 345, recruited: real.recruited });
    expect(loadHqProgression().generalRanks.laobai).toBe(1);
    expect(loadDifficultyProgress({})).toEqual({ "all-01-wetland-211": { rookie: 3 } });
    expect(store.get(profileKey(STORAGE_DIFFICULTY_KEY, true))).toContain("all-27-paradise-215");
  });

  // 以后新增进度存档时忘了走 profileKey，测试档就会写坏正式存档：这里按源码逐处检查
  it("every localStorage call on progress goes through profileKey", () => {
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        const p = `${dir}/${e.name}`;
        if (e.isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) files.push(p);
      }
    };
    walk("src");
    // 这两个文件不属于进度：测试者模式自己的开关，和两边共用的系统设置
    const shared = ["src/engine/testerMode.ts", "src/engine/settings.ts"];
    const offenders: string[] = [];
    let checked = 0;
    for (const file of files.filter((f) => !shared.includes(f))) {
      readFileSync(file, "utf8").split(/\r?\n/).forEach((line, i) => {
        for (const m of line.matchAll(/localStorage\.(getItem|setItem|removeItem)\(\s*([^,)]*)/g)) {
          checked++;
          if (!m[2].startsWith("profileKey(")) offenders.push(`${file}:${i + 1} ${m[0]}`);
        }
      });
    }
    expect(checked).toBeGreaterThanOrEqual(15);
    expect(offenders).toEqual([]);
  });
});

describe("测试者模式：测试档里的司令部", () => {
  it("recruits every HQ general and keeps merit topped up; ranks stay as they are", () => {
    const all = hqGeneralIds();
    const base = { ...DEFAULT_HQ_PROGRESSION, merit: 12, recruited: ["chuguang"] };
    const perks = withTesterPerks(base, all);
    expect(perks.merit).toBe(TESTER_MERIT);
    expect(perks.recruited).toEqual(all);
    expect(perks.generalRanks).toEqual(base.generalRanks);
    // 已经补满就原样返回，界面不会反复重画
    expect(withTesterPerks(perks, all)).toBe(perks);
    // 花掉军功后再补回来
    const spent = promoteGeneralWithMerit(perks, "laobai");
    expect(spent.merit).toBeLessThan(TESTER_MERIT);
    expect(withTesterPerks(spent, all).merit).toBe(TESTER_MERIT);
  });

  it("shows merit as ∞ only in tester mode", () => {
    expect(meritLabel(200, false)).toBe("200");
    expect(meritLabel(TESTER_MERIT, true)).toBe("∞");
  });
});

describe("测试者模式：封面上的入口", () => {
  it("the hidden hotspot sits on Chuguang's headset: his front portrait, right half, ear height", () => {
    const lead = COVER_LAYOUT.allies.find((c) => c.front);
    expect(lead?.id).toBe(COVER_HEADSET.generalId);
    expect(COVER_HEADSET.left).toBeGreaterThanOrEqual(55);
    expect(COVER_HEADSET.left + COVER_HEADSET.width).toBeLessThanOrEqual(76);
    expect(COVER_HEADSET.top).toBeGreaterThanOrEqual(30);
    expect(COVER_HEADSET.top + COVER_HEADSET.height).toBeLessThanOrEqual(56);
  });
});
