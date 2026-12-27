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

/** Heart outline, roughly within [-1, 1]; t runs 0..1 from the top notch. */
export function heartOutline(t: number): Point {
  const a = t * Math.PI * 2;
  return {
    x: (16 * Math.sin(a) ** 3) / 17,
    y: (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2.5) / 17,
  };
}

const HEART = Array.from({ length: 120 }, (_, i) => heartOutline(i / 120));

export function insideHeart({ x, y }: Point): boolean {
  let inside = false;
  let prev = HEART[HEART.length - 1];
  for (const p of HEART) {
    if (prev && p.y > y !== prev.y > y) {
      if (x < ((prev.x - p.x) * (y - p.y)) / (prev.y - p.y) + p.x) inside = !inside;
    }
    prev = p;
  }
  return inside;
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
// The floral silhouette, in photo units: the photo is 1 wide, centred on 0,0.

export const PHOTO_W = 1920;
export const PHOTO_H = 643;
export const PHOTO_HALF_H = PHOTO_H / PHOTO_W / 2;
export const SILHOUETTE: Bounds = { minX: -0.72, maxX: 0.72, minY: -0.86, maxY: 0.82 };

export type Zone = "photo" | "skin" | "hair" | "veil" | "gold" | "outside";

function halfWidth(y: number): number {
  if (y > 0.12) return 0.6 * Math.sqrt(Math.max(0, 1 - ((y - 0.12) / 0.7) ** 2));
  if (y > -0.3) return 0.6;
  const k = Math.min(1, (-0.3 - y) / 0.4);
  return 0.6 + 0.1 * k * k * (3 - 2 * k);
}

/** Carries on the golden edge of the red veil that crosses the photograph. */
export function veilEdge(x: number): number {
  const beyond = Math.min(1, Math.max(0, (x + 0.047) / 0.6));
  return -PHOTO_HALF_H - 0.256 * (x + 0.047) - 0.05 * Math.sin(Math.PI * beyond);
}

export function zoneAt({ x, y }: Point): Zone {
  if (Math.abs(x) < 0.5 && Math.abs(y) < PHOTO_HALF_H) return "photo";
  if (y > SILHOUETTE.maxY || y < SILHOUETTE.minY + 0.45 * x * x) return "outside";
  if (Math.abs(x) > halfWidth(y)) return "outside";
  const edge = veilEdge(x);
  if (Math.abs(y - edge) < 0.017) return "gold";
  if (y < edge) return "veil";
  if ((x / 0.4) ** 2 + (y / 0.52) ** 2 < 1) return "skin";
  return "hair";
}

/** How far a point sits outside the photo's edge (0 when over the photo). */
export function distanceFromPhoto({ x, y }: Point): number {
  return Math.hypot(Math.max(0, Math.abs(x) - 0.5), Math.max(0, Math.abs(y) - PHOTO_HALF_H));
}

export const MAX_PHOTO_OVERLAP = 0.01;
