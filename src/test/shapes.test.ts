import { describe, expect, it } from "vitest";
import { buildFlowers, buildHeroes } from "@/garden/layout";
import { growHeart, heartDistance } from "@/garden/heart";
import { createRng, distanceFromPhoto, petalAt } from "@/garden/shapes";

const phone = { x: 0.76, y: 1 };
const desktop = { x: 1.15, y: 0.58 };

describe("flower formations", () => {
  it("leaves the photograph clear: no flower reaches more than a sliver over its edge", () => {
    for (const set of [
      ...buildFlowers(2400, phone).values(),
      ...buildFlowers(2400, desktop).values(),
      ...buildHeroes(56).values(),
    ]) {
      for (let i = 0; i < set.count; i++) {
        const [x = 0, y = 0, , size = 0] = set.frame.subarray(i * 4, i * 4 + 4);
        expect(size - distanceFromPhoto({ x, y })).toBeLessThan(0.02);
      }
    }
  });

  it("uses every flower asked for", () => {
    const total = [...buildFlowers(3600, phone).values()].reduce((n, s) => n + s.count, 0);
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

  it("opens as separate petals with sky between the tips, never one solid outline", () => {
    const step = Math.PI / 10;
    const at = (angle: number, r: number) =>
      petalAt({ x: Math.sin(angle) * r * phone.x, y: Math.cos(angle) * r * phone.y }, phone);
    expect(at(0, 0.97)?.ring).toBe(2);
    expect(at(step, 0.97)).toBeNull();
    expect(at(0, 0.4)?.ring).toBe(0);
    expect(at(0, 1.02)).toBeNull();
  });
});
