import { describe, expect, it } from "vitest";
import { buildFlowers, buildHeroes } from "@/garden/layout";
import { distanceFromPhoto, insideHeart, veilEdge, PHOTO_HALF_H } from "@/garden/shapes";

describe("flower formations", () => {
  it("leaves the photograph clear: no flower reaches more than a sliver over its edge", () => {
    for (const set of [...buildFlowers(2400).values(), ...buildHeroes(56).values()]) {
      for (let i = 0; i < set.count; i++) {
        const [x = 0, y = 0, , size = 0] = set.frame.subarray(i * 4, i * 4 + 4);
        expect(size - distanceFromPhoto({ x, y })).toBeLessThan(0.02);
      }
    }
  });

  it("uses every flower asked for", () => {
    const total = [...buildFlowers(3600).values()].reduce((n, s) => n + s.count, 0);
    expect(total).toBe(3600);
  });

  it("forms a heart with a notch on top and a point below", () => {
    expect(insideHeart({ x: 0, y: 0 })).toBe(true);
    expect(insideHeart({ x: 0, y: 0.7 })).toBe(false);
    expect(insideHeart({ x: 0.45, y: 0.7 })).toBe(true);
    expect(insideHeart({ x: 0.5, y: -0.7 })).toBe(false);
  });

  it("continues the veil's golden edge from where the photograph ends", () => {
    expect(veilEdge(870 / 1920 - 0.5)).toBeCloseTo(-PHOTO_HALF_H, 2);
  });
});
