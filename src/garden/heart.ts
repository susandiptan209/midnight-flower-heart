// A human heart as a solid shape, so flowers can grow over its real surface.
// Seen from the front, about 1.3 wide and 2.2 tall: x right, y up, z to the viewer.
// The apex points down to the viewer's right, as it does in a chest facing you.
import { fillRegion, type Rng } from "./shapes";

type Vec = readonly [number, number, number];

export type HeartPart = "muscle" | "atrium" | "aorta" | "pulmonary" | "cava" | "coronary";

export type HeartSpot = {
  position: [number, number, number];
  normal: [number, number, number];
  part: HeartPart;
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

function smoothMin(a: number, b: number, k: number): number {
  const h = clamp01(0.5 + (0.5 * (b - a)) / k);
  return b + (a - b) * h - k * h * (1 - h);
}

function ellipsoid(x: number, y: number, z: number, c: Vec, r: Vec): number {
  const px = x - c[0];
  const py = y - c[1];
  const pz = z - c[2];
  const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
  const k1 = Math.hypot(px / (r[0] * r[0]), py / (r[1] * r[1]), pz / (r[2] * r[2]));
  return k1 < 1e-6 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
}

/** Tube from a to b whose radius runs from ra to rb. */
function tube(x: number, y: number, z: number, a: Vec, b: Vec, ra: number, rb: number): number {
  const bx = b[0] - a[0];
  const by = b[1] - a[1];
  const bz = b[2] - a[2];
  const px = x - a[0];
  const py = y - a[1];
  const pz = z - a[2];
  const h = clamp01((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz));
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h);
}

type Segment = readonly [Vec, Vec, number, number];

const AORTA: readonly Segment[] = [
  [[-0.08, 0.3, 0.06], [-0.13, 0.7, 0.03], 0.155, 0.15],
  [[-0.13, 0.7, 0.03], [-0.03, 0.88, -0.03], 0.15, 0.14],
  [[-0.03, 0.88, -0.03], [0.16, 0.92, -0.12], 0.14, 0.13],
  [[0.16, 0.92, -0.12], [0.31, 0.79, -0.22], 0.13, 0.12],
  [[0.31, 0.79, -0.22], [0.35, 0.5, -0.32], 0.12, 0.11],
  [[-0.07, 0.92, -0.02], [-0.15, 1.2, 0], 0.062, 0.055],
  [[0.06, 0.96, -0.07], [0.05, 1.25, -0.06], 0.055, 0.048],
  [[0.18, 0.95, -0.12], [0.25, 1.2, -0.12], 0.055, 0.048],
];
const PULMONARY: readonly Segment[] = [
  [[0.03, 0.2, 0.28], [0.12, 0.52, 0.23], 0.16, 0.145],
  [[0.12, 0.52, 0.23], [0.3, 0.68, 0.08], 0.145, 0.125],
  [[0.3, 0.68, 0.08], [0.62, 0.8, 0], 0.115, 0.08],
  [[0.32, 0.66, 0.06], [0.62, 0.58, -0.05], 0.09, 0.065],
];
const CAVA: readonly Segment[] = [
  [[-0.4, 0.4, -0.02], [-0.38, 1.05, -0.06], 0.11, 0.1],
  [[-0.4, 0, -0.1], [-0.36, -0.58, -0.12], 0.1, 0.09],
];

/** Where the vessels end; larger blossoms grow out of these. */
export const VESSEL_ENDS: readonly Vec[] = [
  [-0.38, 1.13, -0.04],
  [-0.16, 1.25, 0.02],
  [0.05, 1.3, -0.04],
  [0.26, 1.25, -0.1],
  [0.69, 0.83, 0.02],
  [0.68, 0.57, -0.03],
  [-0.35, -0.66, -0.1],
];

const chain = (x: number, y: number, z: number, list: readonly Segment[]) => {
  let d = Infinity;
  for (const [a, b, ra, rb] of list) d = Math.min(d, tube(x, y, z, a, b, ra, rb));
  return d;
};

function parts(x: number, y: number, z: number) {
  let body = smoothMin(
    tube(x, y, z, [-0.06, 0.08, -0.02], [0.1, -0.3, 0.06], 0.47, 0.41),
    tube(x, y, z, [0.1, -0.3, 0.06], [0.36, -0.82, 0.12], 0.4, 0.12),
    0.12,
  );
  body = smoothMin(body, ellipsoid(x, y, z, [-0.2, -0.12, 0.2], [0.36, 0.42, 0.28]), 0.1);
  const atria = Math.min(
    ellipsoid(x, y, z, [-0.42, 0.28, 0.04], [0.25, 0.29, 0.26]),
    ellipsoid(x, y, z, [0.38, 0.33, 0.06], [0.2, 0.14, 0.2]),
  );
  return {
    body,
    atria,
    aorta: chain(x, y, z, AORTA),
    pulmonary: chain(x, y, z, PULMONARY),
    cava: chain(x, y, z, CAVA),
  };
}

/** Signed distance to the heart: negative inside. */
export function heartDistance(x: number, y: number, z: number): number {
  const p = parts(x, y, z);
  return Math.min(smoothMin(p.body, p.atria, 0.035), p.aorta, p.pulmonary, p.cava);
}

function partAt(x: number, y: number, z: number): HeartPart {
  const p = parts(x, y, z);
  const least = Math.min(p.body, p.atria, p.aorta, p.pulmonary, p.cava);
  if (least === p.aorta) return "aorta";
  if (least === p.pulmonary) return "pulmonary";
  if (least === p.cava) return "cava";
  return least === p.atria ? "atrium" : "muscle";
}

function normalAt(x: number, y: number, z: number): [number, number, number] {
  const e = 0.012;
  const nx = heartDistance(x + e, y, z) - heartDistance(x - e, y, z);
  const ny = heartDistance(x, y + e, z) - heartDistance(x, y - e, z);
  const nz = heartDistance(x, y, z + e) - heartDistance(x, y, z - e);
  const l = Math.hypot(nx, ny, nz) || 1;
  return [nx / l, ny / l, nz / l];
}

/** Depth of the visible surface at (x, y), or null beside the heart. */
export function heartFront(x: number, y: number): number | null {
  let z = 0.75;
  for (let i = 0; i < 40 && z > -0.6; i++) {
    const d = heartDistance(x, y, z);
    if (d < 0.003) return z;
    z -= Math.max(d * 0.9, 0.004);
  }
  return null;
}

// Coronary arteries, drawn over the front of the muscle.
const CORONARIES: readonly (readonly (readonly [number, number])[])[] = [
  [
    [0.13, 0.26],
    [0.17, 0.05],
    [0.18, -0.2],
    [0.26, -0.48],
    [0.36, -0.8],
  ],
  [
    [0.17, 0.05],
    [0.34, -0.08],
    [0.46, -0.24],
  ],
  [
    [0.18, -0.2],
    [0.35, -0.36],
    [0.44, -0.52],
  ],
  [
    [-0.12, 0.24],
    [-0.26, 0.06],
    [-0.4, -0.1],
    [-0.38, -0.3],
    [-0.2, -0.5],
    [0.04, -0.66],
  ],
  [
    [-0.4, -0.1],
    [-0.2, -0.16],
    [-0.04, -0.3],
  ],
];

function nearCoronary(x: number, y: number): boolean {
  for (const line of CORONARIES) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1];
      const b = line[i];
      if (!a || !b) continue;
      const width = 0.027 - 0.0025 * i;
      if (tube(x, y, 0, [a[0], a[1], 0], [b[0], b[1], 0], width, width) < 0) return true;
    }
  }
  return false;
}

const BOUNDS = { minX: -0.72, maxX: 0.74, minY: -1, maxY: 1.32 };

/** `count` places spread over the heart, most of them where the viewer sees them. */
export function growHeart(count: number, rng: Rng): { spots: HeartSpot[]; spacing: number } {
  // A coarse map answers "is this over the heart?" cheaply while spacing is searched.
  const cell = 0.02;
  const cols = Math.ceil((BOUNDS.maxX - BOUNDS.minX) / cell) + 1;
  const rows = Math.ceil((BOUNDS.maxY - BOUNDS.minY) / cell) + 1;
  const covered = new Uint8Array(cols * rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (heartFront(BOUNDS.minX + c * cell, BOUNDS.minY + r * cell) !== null) {
        covered[r * cols + c] = 1;
      }
    }
  }
  const over = (x: number, y: number) => {
    const c = Math.round((x - BOUNDS.minX) / cell);
    const r = Math.round((y - BOUNDS.minY) / cell);
    return c >= 0 && r >= 0 && c < cols && r < rows && covered[r * cols + c] === 1;
  };

  const front = Math.round(count * 0.8);
  const { points, spacing } = fillRegion(front, BOUNDS, (p) => over(p.x, p.y), rng);
  const spots: HeartSpot[] = [];
  for (const p of points) {
    const z = heartFront(p.x, p.y);
    if (z === null) continue;
    let part = partAt(p.x, p.y, z);
    if (part === "muscle" && nearCoronary(p.x, p.y)) part = "coronary";
    spots.push({ position: [p.x, p.y, z], normal: normalAt(p.x, p.y, z), part });
  }
  // The rest wrap round the sides, so the heart stays whole as it turns.
  let tries = 0;
  while (spots.length < count) {
    let x = BOUNDS.minX + rng() * (BOUNDS.maxX - BOUNDS.minX);
    let y = BOUNDS.minY + rng() * (BOUNDS.maxY - BOUNDS.minY);
    let z = rng() * 1.1 - 0.55;
    if (Math.abs(heartDistance(x, y, z)) > 0.25) continue;
    for (let i = 0; i < 4; i++) {
      const d = heartDistance(x, y, z);
      const n = normalAt(x, y, z);
      x -= n[0] * d;
      y -= n[1] * d;
      z -= n[2] * d;
    }
    if (Math.abs(heartDistance(x, y, z)) > 0.02) continue;
    const normal = normalAt(x, y, z);
    if ((normal[2] > 0.5 || normal[2] < -0.5) && tries++ < count * 20) continue;
    spots.push({ position: [x, y, z], normal, part: partAt(x, y, z) });
  }
  return { spots, spacing };
}
