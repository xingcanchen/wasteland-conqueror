import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CAMPAIGN_SCENARIOS } from "./index";
import { NPC_PORTRAITS } from "../npcPortraits";
import { GENERAL_DEFS } from "../roster";

// 有立绘的人，原著里的话由本人说，不由旁白转述成「某某说：“……”」。
// 每补一张立绘，这条检查会把各关里还没改回本人说话的旁白列出来。
// 确实该留在旁白里的句子写进下面的名单，并注明原因。
const KEEP_IN_NARRATION: [RegExp, string][] = [
  [/押了黑蛇全员无伤的赌徒们骂成一片/, "说话的是酒馆里的赌徒"],
  [/冲进了狮牙的藏身处：“都别动！双手抱头！”/, "喊话的是玩家们（战地佬不在场时的替身）"],
  [/传教士要镇上的人向圣子献上膝盖/, "说话的是传教士"],
  [/莫尔顿的复制体断了胳膊和腿/, "说话的是复制体，不用莫尔顿本人的立绘"],
  [/^原著里，河树扔下火场去堵他/, "逆转推演里交代原著的经过"],
  [/^狐牙(低声说|按住他|盯着指挥部墙上那个被炸开的洞)：“头儿/, "逆转推演里编的话，不挂在本人名下"],
];

const esc = (n: string) => n.replace(/[-/\^$*+?.()|[\]{}]/g, "\$&");
const hasArt = (id: string) => existsSync("public/assets/portraits/" + id + ".png");

describe("narration does not speak for people who have portraits", () => {
  const names = new Set<string>();
  for (const [name, id] of Object.entries(NPC_PORTRAITS)) if (hasArt(id)) names.add(name);
  for (const g of Object.values(GENERAL_DEFS)) {
    if (!hasArt(g.portraitId ?? g.id)) continue;
    const plain = g.name.replace(/[“”]/g, "");
    names.add(plain);
    names.add(plain.split("·").pop()!);
  }
  const patterns = [...names].filter(n => n.length >= 2).map(n => [n, new RegExp(esc(n) + "[^“”。！？]{0,24}[：:，]“")] as const);

  it("the name list is not empty and covers both generals and story characters", () => {
    expect(names.has("熊牙")).toBe(true);
    expect(names.has("老白")).toBe(true);
    expect(names.has("金牙")).toBe(true);
  });

  for (const s of CAMPAIGN_SCENARIOS) {
    it(`${s.id}: no「某某：“……”」narration for a character who has a portrait`, () => {
      const lines = [...(s.introDialogues ?? []), ...(s.victoryDialogues ?? []), ...(s.events ?? []).flatMap(e => e.dialogues ?? [])];
      const bad: string[] = [];
      for (const l of lines) {
        if (l.speaker !== "旁白" || KEEP_IN_NARRATION.some(([re]) => re.test(l.text))) continue;
        const hit = patterns.find(([, re]) => re.test(l.text));
        if (hit) bad.push(`${hit[0]}：${l.text}`);
      }
      expect(bad).toEqual([]);
    });
  }

  it("every kept sentence still exists (drop stale entries)", () => {
    const all = CAMPAIGN_SCENARIOS.flatMap(s => [...(s.introDialogues ?? []), ...(s.victoryDialogues ?? []), ...(s.events ?? []).flatMap(e => e.dialogues ?? [])])
      .filter(l => l.speaker === "旁白").map(l => l.text);
    for (const [re, why] of KEEP_IN_NARRATION) expect(all.some(t => re.test(t)), why).toBe(true);
  });
});
