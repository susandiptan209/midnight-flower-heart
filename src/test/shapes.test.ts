import { describe, expect, it } from "vitest";
import { buildFlowers, buildHeroes } from "@/garden/layout";
import { growHeart, heartDistance } from "@/garden/heart";
import { createRng, distanceFromPhoto, veilEdge, PHOTO_HALF_H } from "@/garden/shapes";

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

  it("grows over the surface of a human heart, its apex low on the viewer's right", () => {
    const { spots } = growHeart(1500, createRng(1));
    expect(spots).toHaveLength(1500);
    for (const { position } of spots) {
      expect(Math.abs(heartDistance(...position))).toBeLessThan(0.03);
    }
    const lowest = spots.reduce((a, b) => (b.position[1] < a.position[1] ? b : a));
    expect(lowest.position[0]).toBeGreaterThan(0.2);
    for (const part of ["muscle", "atrium", "aorta", "pulmonary", "cava", "coronary"]) {
      expect(spots.some((s) => s.part === part)).toBe(true);
    }
  });

  it("continues the veil's golden edge from where the photograph ends", () => {
    expect(veilEdge(870 / 1920 - 0.5)).toBeCloseTo(-PHOTO_HALF_H, 2);
  });
});
