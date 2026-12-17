import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { HexTile, UnitInstance } from "../engine/types";
import { SelectionActionBar } from "./SelectionActionBar";

const port: HexTile = { q: 3, r: 3, terrain: "city", owner: "alliance" };
const guard = { uid: "g", defId: "exo_infantry", faction: "alliance", q: 3, r: 3, hp: 100, maxHp: 100, morale: "normal", veterancy: 1, acted: false } as UnitInstance;
const bar = (unit: UnitInstance | null, canLaunchShips: boolean) =>
  renderToStaticMarkup(createElement(SelectionActionBar, {
    unit, tile: port, era: "213", playerFaction: "alliance", generalBlockReason: null, freeGeneralCount: 0, canLaunchShips, onOpen: () => {},
  }));
const recruitButton = (html: string) => /<button[^>]*>(?:(?!<\/button>).)*造兵(?:(?!<\/button>).)*<\/button>/.exec(html)![0];

describe("recruit button on a garrisoned site", () => {
  it("stays open at a port that can launch ships (ships go to the water next to it)", () => {
    expect(recruitButton(bar(guard, true))).not.toContain("disabled");
  });
  it("is blocked inland while a unit stands in the city", () => {
    expect(recruitButton(bar(guard, false))).toContain("disabled");
    expect(recruitButton(bar(guard, false))).toContain("城内有部队驻扎");
  });
  it("is open on an empty city", () => {
    expect(recruitButton(bar(null, false))).not.toContain("disabled");
  });
});
