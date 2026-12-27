// Real petal geometry. Every flower grows along +Y with a radius of about 1.
import { BufferGeometry, Float32BufferAttribute } from "three";

type Whorl = {
  count: number;
  length: number;
  width: number;
  /** Elevation at the base of the petal, radians. */
  tilt: number;
  /** How much the petal bends down (positive) or in (negative) along its length. */
  bend: number;
  /** Where the petal is widest; higher is nearer the tip. */
  peak: number;
  /** Lower is rounder, higher is more pointed. */
  taper: number;
  cup?: number;
  notch?: number;
  ruffle?: number;
  offset?: number;
  base?: number;
  lift?: number;
  /** 0 inner .. 1 outer, used for tint. */
  layer?: number;
};

type Detail = { nu: number; nv: number };

class FlowerBuilder {
  pos: number[] = [];
  petal: number[] = [];
  index: number[] = [];

  whorl(w: Whorl, { nu, nv }: Detail) {
    const layer = w.layer ?? 1;
    for (let k = 0; k < w.count; k++) {
      const wobble = Math.sin(k * 12.9898 + w.count) * 0.5;
      const angle = ((k + wobble * 0.18) / w.count) * Math.PI * 2 + (w.offset ?? 0);
      const len = w.length * (1 + wobble * 0.12);
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      const first = this.pos.length / 3;
      let r = w.base ?? 0.05;
      let y = w.lift ?? 0;
      for (let j = 0; j <= nv; j++) {
        const v = j / nv;
        const breadth = Math.max(
          j === 0 ? 0.22 : 0.03,
          Math.sin(Math.PI * Math.pow(v * 0.97, w.peak)) ** w.taper,
        );
        for (let i = 0; i <= nu; i++) {
          const u = (i / nu) * 2 - 1;
          const x = u * breadth * w.width;
          const back = (w.notch ?? 0) * (1 - u * u) * v ** 5 * len;
          const up =
            y +
            (w.cup ?? 0.25) * u * u * breadth * w.width +
            (w.ruffle ?? 0) * Math.sin(u * 7 + k * 2) * v * v;
          const rr = r - back;
          this.pos.push(ca * rr - sa * x, up, sa * rr + ca * x);
          this.petal.push(angle, u, v, layer);
        }
        const e = w.tilt - w.bend * v;
        r += (Math.cos(e) * len) / nv;
        y += (Math.sin(e) * len) / nv;
      }
      for (let j = 0; j < nv; j++) {
        for (let i = 0; i < nu; i++) {
          const a = first + j * (nu + 1) + i;
          const b = a + nu + 1;
          this.index.push(a, a + 1, b, a + 1, b + 1, b);
        }
      }
    }
    return this;
  }

  /** Domed centre; petal.w = 2 marks it for the shader. */
  heart(radius: number, height: number, segments: number, rings: number) {
    const first = this.pos.length / 3;
    this.pos.push(0, height, 0);
    this.petal.push(0, 0, 0, 2);
    for (let j = 1; j <= rings; j++) {
      const q = j / rings;
      for (let i = 0; i < segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const bump = 1 + (rings > 1 ? 0.07 * Math.sin(i * 5 + j * 3) : 0);
        this.pos.push(
          Math.cos(a) * radius * q * bump,
          height * Math.sqrt(Math.max(0, 1 - q * q)) + 0.02,
          Math.sin(a) * radius * q * bump,
        );
        this.petal.push(0, Math.sin(i * 9.7 + j * 4.1), q, 2);
      }
    }
    for (let i = 0; i < segments; i++) {
      const n = (i + 1) % segments;
      this.index.push(first, first + 1 + n, first + 1 + i);
      for (let j = 0; j < rings - 1; j++) {
        const a = first + 1 + j * segments;
        const b = a + segments;
        this.index.push(a + i, a + n, b + i, a + n, b + n, b + i);
      }
    }
    return this;
  }

  /** Thin stamens for lilies. */
  stamens(count: number, length: number) {
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + 0.3;
      const first = this.pos.length / 3;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const w = 0.018;
      const r = length * 0.45;
      this.pos.push(-s * w, 0, c * w, s * w, 0, -c * w);
      this.pos.push(c * r - s * w * 2.6, length, s * r + c * w * 2.6);
      this.pos.push(c * r + s * w * 2.6, length, s * r - c * w * 2.6);
      for (const v of [0, 0, 1, 1]) this.petal.push(0, 0, v, 2);
      this.index.push(first, first + 1, first + 2, first + 1, first + 3, first + 2);
    }
    return this;
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute("position", new Float32BufferAttribute(this.pos, 3));
    g.setAttribute("aPetal", new Float32BufferAttribute(this.petal, 4));
    g.setIndex(this.index);
    g.computeVertexNormals();
    return g;
  }
}

export const SPECIES = ["daisy", "blossom", "rose", "lily", "peony"] as const;
export type Species = (typeof SPECIES)[number];

export function flowerGeometry(species: Species, fine: boolean): BufferGeometry {
  const f = new FlowerBuilder();
  switch (species) {
    case "daisy": {
      const d = fine ? { nu: 2, nv: 5 } : { nu: 1, nv: 3 };
      const n = fine ? 19 : 11;
      f.whorl(
        {
          count: n,
          length: 0.86,
          width: fine ? 0.13 : 0.19,
          tilt: 0.12,
          bend: 0.4,
          peak: 1.5,
          taper: 0.45,
          base: 0.12,
          cup: 0.5,
          notch: 0.05,
        },
        d,
      );
      if (fine) {
        f.whorl(
          {
            count: 15,
            length: 0.7,
            width: 0.12,
            tilt: 0.42,
            bend: 0.5,
            peak: 1.5,
            taper: 0.45,
            base: 0.12,
            lift: 0.03,
            offset: 0.13,
            cup: 0.5,
            layer: 0.8,
          },
          d,
        );
      }
      return f.heart(0.25, 0.17, fine ? 16 : 6, fine ? 4 : 1).build();
    }
    case "blossom": {
      const d = fine ? { nu: 4, nv: 6 } : { nu: 2, nv: 3 };
      f.whorl(
        {
          count: 5,
          length: 0.92,
          width: 0.5,
          tilt: 0.42,
          bend: 0.62,
          peak: 1.75,
          taper: 0.62,
          notch: 0.12,
          cup: 0.22,
          ruffle: fine ? 0.035 : 0,
        },
        d,
      );
      return f.heart(0.14, 0.13, fine ? 12 : 5, fine ? 3 : 1).build();
    }
    case "rose": {
      if (!fine) {
        const d = { nu: 2, nv: 2 };
        f.whorl(
          {
            count: 5,
            length: 0.95,
            width: 0.62,
            tilt: 0.35,
            bend: 0.5,
            peak: 1.5,
            taper: 0.5,
            cup: 0.15,
          },
          d,
        );
        f.whorl(
          {
            count: 4,
            length: 0.72,
            width: 0.5,
            tilt: 0.95,
            bend: 0.5,
            peak: 1.5,
            taper: 0.5,
            offset: 0.6,
            layer: 0.6,
          },
          d,
        );
        f.whorl(
          {
            count: 3,
            length: 0.52,
            width: 0.36,
            tilt: 1.35,
            bend: 0.2,
            peak: 1.4,
            taper: 0.5,
            offset: 0.2,
            layer: 0.25,
          },
          d,
        );
        return f.build();
      }
      const d = { nu: 4, nv: 5 };
      const rings: [number, number, number, number, number][] = [
        [7, 1.05, 0.62, 0.22, 0.95],
        [6, 0.94, 0.58, 0.55, 0.85],
        [6, 0.82, 0.5, 0.85, 0.7],
        [5, 0.7, 0.42, 1.1, 0.55],
        [4, 0.6, 0.34, 1.28, 0.25],
        [3, 0.52, 0.25, 1.42, 0],
      ];
      rings.forEach(([count, length, width, tilt, bend], i) => {
        f.whorl(
          {
            count,
            length,
            width,
            tilt,
            bend,
            peak: 1.65,
            taper: 0.5,
            cup: 0.12 + i * 0.12,
            offset: i * 0.77,
            base: 0.05,
            notch: 0.05,
            ruffle: 0.03,
            layer: 1 - i / 6,
          },
          d,
        );
      });
      return f.build();
    }
    case "lily": {
      const d = fine ? { nu: 4, nv: 8 } : { nu: 2, nv: 3 };
      f.whorl(
        {
          count: 3,
          length: 1.12,
          width: 0.27,
          tilt: 0.85,
          bend: 1.35,
          peak: 0.95,
          taper: 0.85,
          cup: 0.35,
        },
        d,
      );
      f.whorl(
        {
          count: 3,
          length: 1.08,
          width: 0.33,
          tilt: 0.95,
          bend: 1.35,
          peak: 0.95,
          taper: 0.85,
          cup: 0.3,
          offset: Math.PI / 3,
          lift: 0.01,
          layer: 0.8,
        },
        d,
      );
      return f.stamens(fine ? 6 : 3, 0.55).build();
    }
    case "peony": {
      const d = fine ? { nu: 4, nv: 5 } : { nu: 2, nv: 2 };
      f.whorl(
        {
          count: 6,
          length: 0.95,
          width: 0.56,
          tilt: 0.55,
          bend: 0.1,
          peak: 1.6,
          taper: 0.55,
          cup: 0.35,
          notch: 0.06,
        },
        d,
      );
      f.whorl(
        {
          count: 6,
          length: 0.84,
          width: 0.48,
          tilt: 0.95,
          bend: -0.1,
          peak: 1.5,
          taper: 0.6,
          cup: 0.4,
          offset: 0.5,
          layer: 0.65,
        },
        d,
      );
      if (fine) {
        f.whorl(
          {
            count: 5,
            length: 0.7,
            width: 0.36,
            tilt: 1.2,
            bend: -0.2,
            peak: 1.4,
            taper: 0.6,
            cup: 0.5,
            offset: 0.2,
            layer: 0.35,
          },
          d,
        );
      }
      return f.heart(0.16, 0.2, fine ? 10 : 5, fine ? 2 : 1).build();
    }
  }
}
