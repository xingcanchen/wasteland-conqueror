import { describe, expect, it } from "vitest";
import { axialToPixel, hexDistance, offsetToAxial, pixelToAxial } from "./hexMath";

describe("hexMath", () => {
  it("round-trips offsetToAxial -> axialToPixel -> pixelToAxial cleanly", () => {
    for (let row = 0; row < 12; row++) {
      for (let col = 0; col < 16; col++) {
        const axial = offsetToAxial(col, row);
        const px = axialToPixel(axial.q, axial.r, 44);
        const picked = pixelToAxial(px.x, px.y, 44);
        expect(picked).toEqual(axial);
      }
    }
  });

  it("computes symmetric hex distances", () => {
    const a = offsetToAxial(0, 0);
    const b = offsetToAxial(3, 2);
    expect(hexDistance(a, b)).toBe(hexDistance(b, a));
    expect(hexDistance(a, a)).toBe(0);
  });
});
