// Pure shape math for the garden: no three.js, no DOM.

export type Point = { x: number; y: number };
export type Rng = () => number;

export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Bounds = { minX: number; maxX: number; minY: number; maxY: number };

/** Evenly covers a region with exactly `count` jittered points. */
export function fillRegion(
  count: number,
  bounds: Bounds,
  inside: (p: Point) => boolean,
  rng: Rng,
): { points: Point[]; spacing: number } {
  const lattice = (s: number): Point[] => {
    const out: Point[] = [];
    let row = 0;
    for (let y = bounds.minY; y <= bounds.maxY; y += s * 0.866, row++) {
      for (let x = bounds.minX + (row % 2) * s * 0.5; x <= bounds.maxX; x += s) {
        if (inside({ x, y })) out.push({ x, y });
      }
    }
    return out;
  };
  let lo = 0.004;
  let hi = 0.5;
  for (let i = 0; i < 18; i++) {
    const mid = (lo + hi) / 2;
    if (lattice(mid).length >= count) lo = mid;
    else hi = mid;
  }
  const points = lattice(lo).map((p) => {
    const j = {
      x: p.x + (rng() - 0.5) * lo * 0.75,
      y: p.y + (rng() - 0.5) * lo * 0.75,
    };
    return inside(j) ? j : p;
  });
  for (let i = points.length - 1; i > 0; i--) {
    const k = Math.floor(rng() * (i + 1));
    const a = points[i];
    const b = points[k];
    if (a && b) {
      points[i] = b;
      points[k] = a;
    }
  }
  return { points: points.slice(0, count), spacing: lo };
}

// ---------------------------------------------------------------------------
// The lotus that opens around the photo. Units: the photo is 1 wide, centred on 0,0.

export const PHOTO_W = 1920;
export const PHOTO_H = 643;
export const PHOTO_HALF_H = PHOTO_H / PHOTO_W / 2;

/** How far the lotus reaches sideways and up or down, in photo widths. */
export type Reach = { x: number; y: number };

/** Three rings of petals; the innermost lies on top. `tip` is a share of the full reach. */
const RINGS = [
  { count: 10, tip: 0.67, turn: 0 },
  { count: 10, tip: 0.85, turn: Math.PI / 10 },
  { count: 10, tip: 1, turn: 0 },
] as const;

export type PetalSpot = {
  ring: 0 | 1 | 2;
  /** 0 at the heart of the lotus, 1 at the petal's tip. */
  along: number;
  /** -1 and 1 at the petal's edges. */
  across: number;
};

/** Which giant petal covers a point, or null in the open sky between and beyond them. */
export function petalAt({ x, y }: Point, reach: Reach): PetalSpot | null {
  const px = x / reach.x;
  const py = y / reach.y;
  const r = Math.hypot(px, py);
  const angle = Math.atan2(px, py);
  for (const ring of [0, 1, 2] as const) {
    const { count, tip, turn } = RINGS[ring];
    const along = r / tip;
    if (along >= 1) continue;
    const step = (Math.PI * 2) / count;
    const off = angle - turn - Math.round((angle - turn) / step) * step;
    const half = tip * 0.205 * Math.sin(Math.PI * Math.pow(along, 1.25)) ** 0.75;
    const across = (r * Math.sin(off)) / Math.max(half, 1e-4);
    if (Math.abs(across) < 1) return { ring, along, across };
  }
  return null;
}

export const overPhoto = ({ x, y }: Point) => Math.abs(x) < 0.5 && Math.abs(y) < PHOTO_HALF_H;

/** How far a point sits outside the photo's edge (0 when over the photo). */
export function distanceFromPhoto({ x, y }: Point): number {
  return Math.hypot(Math.max(0, Math.abs(x) - 0.5), Math.max(0, Math.abs(y) - PHOTO_HALF_H));
}

export const MAX_PHOTO_OVERLAP = 0.01;
