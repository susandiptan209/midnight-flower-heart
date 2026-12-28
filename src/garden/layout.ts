// Decides where every flower, glow and butterfly stands in each scene.
import {
  MAX_PHOTO_OVERLAP,
  PHOTO_HALF_H,
  SILHOUETTE,
  createRng,
  distanceFromPhoto,
  fillRegion,
  zoneAt,
  type Point,
  type Rng,
  type Zone,
} from "./shapes";
import { growHeart, VESSEL_ENDS, type HeartPart } from "./heart";
import type { Species } from "./petals";

type RGB = readonly [number, number, number];

const hex = (h: string): RGB => {
  const n = parseInt(h, 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const palette = (list: string) => list.split(" ").map(hex);

const WHITE = palette("fff6ea fffaf4 ffeef2 fff3da");
const GARDEN: Record<Species, RGB[]> = {
  daisy: palette("fff6ea ffd9e6 ffd34f fff6ea ff9ec4"),
  blossom: palette("8d62f2 c39bff ff6fae ffcf4a 7a4be0 ff4f9a b184ff"),
  rose: palette("ffa234 ff7a45 ff5f8f ffb95e f0415c ff8fb0"),
  lily: palette("ff8cc0 e23fa6 ffc2dc c86bff ffe0ea"),
  peony: palette("ee3352 ff4d86 d92c92 ff7a63"),
};
const FRAME: Record<Exclude<Zone, "photo" | "outside">, RGB[]> = {
  hair: palette("3d1a78 5b2fc4 7a45e8 a93bb8 d23f97 4a3fce"),
  skin: palette("ffb27a ff9d6b ffc79c f5836a f79c98 ffd9ae"),
  veil: palette("8c1233 c21b40 e23a58 a31538 f0566c"),
  gold: palette("ffc64a ffe08e ffb02e"),
};
/** Living colours for the heart: red muscle, scarlet aorta, violet veins, golden arteries. */
const HEART: Record<HeartPart, RGB[]> = {
  muscle: palette("c40f2c dd1f3e ef3e55 a80d33 f2586a cf2358"),
  atrium: palette("d63c62 b81f4c ee6c84 c22a55"),
  aorta: palette("ff4a2e ff6a3a f23420 ff8350"),
  pulmonary: palette("6a47ea 8b5ff5 5542dc a479ff"),
  cava: palette("4f3fd6 6a3fd0 7d62f5"),
  coronary: palette("ffd98a fff1d6 ffc65c"),
};
const HALO = palette("ff8cc0 c39bff ffcf6a d23f97 fff0dc");

const pick = <T>(list: readonly T[], rng: Rng): T => {
  const item = list[Math.floor(rng() * list.length)];
  if (item === undefined) throw new Error("Empty palette");
  return item;
};

export type InstanceSet = {
  count: number;
  scatter: Float32Array;
  heart: Float32Array;
  field: Float32Array;
  frame: Float32Array;
  seed: Float32Array;
  heartNormal: Float32Array;
  heartColor: Float32Array;
  gardenColor: Float32Array;
  frameColor: Float32Array;
};

type V3 = [number, number, number];
type V4 = [number, number, number, number];
type Item = {
  species: Species;
  scatter: V4;
  heart: V4;
  heartNormal: V3;
  heartColor: RGB;
  field: V4;
  frame: V4;
  seed: V4;
  gardenColor: RGB;
  frameColor: RGB;
};

export const FIELD_NEAR = -3;
export const FIELD_FAR = -62;

function pack(items: Item[]): InstanceSet {
  const n = items.length;
  const set: InstanceSet = {
    count: n,
    scatter: new Float32Array(n * 4),
    heart: new Float32Array(n * 4),
    field: new Float32Array(n * 4),
    frame: new Float32Array(n * 4),
    seed: new Float32Array(n * 4),
    heartNormal: new Float32Array(n * 3),
    heartColor: new Float32Array(n * 3),
    gardenColor: new Float32Array(n * 3),
    frameColor: new Float32Array(n * 3),
  };
  items.forEach((it, i) => {
    set.scatter.set(it.scatter, i * 4);
    set.heart.set(it.heart, i * 4);
    set.field.set(it.field, i * 4);
    set.frame.set(it.frame, i * 4);
    set.seed.set(it.seed, i * 4);
    set.heartNormal.set(it.heartNormal, i * 3);
    set.heartColor.set(it.heartColor, i * 3);
    set.gardenColor.set(it.gardenColor, i * 3);
    set.frameColor.set(it.frameColor, i * 3);
  });
  return set;
}

const seed4 = (rng: Rng): V4 => [rng(), rng(), rng(), rng()];
const scatterSpot = (rng: Rng, size: number): V4 => [
  rng() * 2 - 1,
  rng() * 2 - 1,
  6 - Math.pow(rng(), 0.8) * 27,
  size,
];

/** Hair falls in wavy strands, the veil in diagonal folds. */
function frameColor(p: Point, zone: Zone, rng: Rng): RGB {
  if (zone === "photo" || zone === "outside") return pick(HALO, rng);
  const list = FRAME[zone];
  let k = rng();
  if (zone === "hair") {
    const angle = Math.atan2(p.x, p.y + 0.35);
    const strand = Math.sin(angle * 15 + Math.sin(p.y * 7 + p.x * 3) * 1.7);
    k = (strand * 0.5 + 0.5) * 0.72 + k * 0.28;
  } else if (zone === "veil") {
    const fold = Math.sin((p.y * 1.5 + p.x * 0.55) * 26 + Math.sin(p.x * 6) * 1.2);
    const order = [0, 3, 1, 2, 4];
    const i = order[Math.min(4, Math.floor(((fold * 0.5 + 0.5) * 0.75 + k * 0.25) * 5))] ?? 1;
    return list[i] ?? pick(list, rng);
  } else if (zone === "skin") {
    // Warmest at the brow, deeper towards the hairline.
    const depth = Math.min(1, (p.x / 0.4) ** 2 + (p.y / 0.52) ** 2);
    if (rng() < (depth - 0.55) * 1.4) return pick(palette("e2695c d9567a f5836a"), rng);
  }
  return list[Math.min(list.length - 1, Math.floor(k * list.length))] ?? pick(list, rng);
}

function gardenSpot(rng: Rng, white: boolean): V4 {
  const z = FIELD_NEAR + (FIELD_FAR - FIELD_NEAR) * Math.pow(rng(), 0.92);
  if (white) {
    // A pale ribbon winding through the colour.
    const x = Math.sin(z * 0.21 + 0.8) * 0.45 + (rng() + rng() - 1) * 0.17;
    return [x, rng() * 0.16, z, 0.15 + rng() * 0.16];
  }
  if (rng() < 0.13) return [rng() * 2 - 1, 1 + rng() * 3.4, z, 0.06 + rng() * 0.1];
  const x = (rng() * 2 - 1) * (0.35 + rng() * 0.75);
  return [x, rng() * 0.22, z, 0.12 + Math.pow(rng(), 2) * 0.26];
}

function speciesFor(rng: Rng): Species {
  const r = rng();
  if (r < 0.2) return "daisy";
  if (r < 0.56) return "blossom";
  if (r < 0.78) return "rose";
  if (r < 0.9) return "lily";
  return "peony";
}

export function buildFlowers(total: number, seed = 2027): Map<Species, InstanceSet> {
  const rng = createRng(seed);

  // Portrait silhouette spots: a fine row hugging the photo, then an even mosaic, then strays.
  const edgeRow: Point[] = [];
  const stepX = 0.0165;
  for (let x = -0.5; x <= 0.5; x += stepX) {
    edgeRow.push({ x, y: PHOTO_HALF_H + 0.009 }, { x, y: -PHOTO_HALF_H - 0.009 });
  }
  for (let y = -PHOTO_HALF_H; y <= PHOTO_HALF_H; y += stepX) {
    edgeRow.push({ x: 0.509, y }, { x: -0.509, y });
  }
  const strays = Math.round(total * 0.07);
  const mosaic = fillRegion(
    total - edgeRow.length - strays,
    SILHOUETTE,
    (p) => {
      const z = zoneAt(p);
      return z !== "photo" && z !== "outside" && distanceFromPhoto(p) > 0.012;
    },
    rng,
  );

  type FrameSpot = { p: Point; z: number; size: number; zone: Zone };
  const frame: FrameSpot[] = [
    ...edgeRow.map((p) => ({ p, z: 0.004, size: 0.0175, zone: zoneAt(p) })),
    ...mosaic.points.map((p) => {
      const size = mosaic.spacing * (0.62 + rng() * 0.5);
      const zone = zoneAt(p);
      // Ragged hem and outline, so the figure dissolves into petals instead of ending.
      const hem = Math.max(0, (-0.52 - p.y) / 0.34);
      const loose = hem * hem * rng();
      return {
        p: { x: p.x + (rng() - 0.5) * loose * 0.3, y: p.y - loose * 0.12 },
        z: (rng() - 0.5) * 0.05 + loose * 0.2,
        size: Math.min(size, distanceFromPhoto(p) + MAX_PHOTO_OVERLAP) * (1 - loose * 0.35),
        zone,
      };
    }),
    ...Array.from({ length: strays }, () => {
      const a = rng() * Math.PI * 2;
      const r = 1.04 + Math.pow(rng(), 1.6) * 0.5;
      return {
        p: { x: Math.sin(a) * 0.64 * r, y: Math.cos(a) * 0.84 * r },
        z: (rng() - 0.5) * 0.3,
        size: 0.006 + rng() * 0.011,
        zone: "outside" as Zone,
      };
    }),
  ];

  const heart = growHeart(total, rng);

  const buckets = new Map<Species, Item[]>();
  const order = fillOrder(total, rng);
  for (let i = 0; i < total; i++) {
    const h = heart.spots[i];
    const f = frame[order[i] ?? i];
    if (!h || !f) continue;
    const white = rng() < 0.24;
    const species = white ? (rng() < 0.62 ? "daisy" : "blossom") : speciesFor(rng);
    const item: Item = {
      species,
      scatter: scatterSpot(rng, 0.07 + Math.pow(rng(), 3) * 0.26),
      heart: [
        ...h.position,
        heart.spacing * (h.part === "coronary" ? 0.62 : 0.72 + Math.pow(rng(), 2) * 0.6),
      ],
      heartNormal: h.normal,
      heartColor: pick(HEART[h.part], rng),
      field: gardenSpot(rng, white),
      frame: [f.p.x, f.p.y, f.z, f.size],
      seed: seed4(rng),
      gardenColor: white ? pick(WHITE, rng) : pick(GARDEN[species], rng),
      frameColor: frameColor(f.p, f.zone, rng),
    };
    const list = buckets.get(species);
    if (list) list.push(item);
    else buckets.set(species, [item]);
  }
  return new Map([...buckets].map(([s, items]) => [s, pack(items)]));
}

function fillOrder(n: number, rng: Rng): number[] {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const k = Math.floor(rng() * (i + 1));
    const a = order[i] ?? i;
    order[i] = order[k] ?? k;
    order[k] = a;
  }
  return order;
}

/** Large, finely modelled flowers: close-ups in the field, a crown in the portrait. */
export function buildHeroes(total: number, seed = 91): Map<Species, InstanceSet> {
  const rng = createRng(seed);
  const buckets = new Map<Species, Item[]>();
  const kinds: Species[] = ["rose", "daisy", "peony", "lily", "blossom", "rose", "daisy"];
  const crown = 13;
  const hem = 16;
  for (let i = 0; i < total; i++) {
    const species = kinds[i % kinds.length] ?? "rose";
    let frame: V4 = [rng() - 0.5, 0.9, -0.2, 0];
    if (i < crown) {
      const a = ((i + 0.5) / crown - 0.5) * 2.5;
      frame = [
        Math.sin(a) * 0.47,
        0.02 + Math.cos(a) * 0.56,
        0.05,
        0.05 + 0.028 * Math.cos(a) + rng() * 0.012,
      ];
    } else if (i < crown + hem) {
      const k = (i - crown + 0.5) / hem;
      const x = (k - 0.5) * 1.24;
      frame = [x, -0.68 + 0.42 * x * x - rng() * 0.12, 0.06, 0.036 + rng() * 0.034];
    }
    // In the heart, blossoms open where the vessels end; the others wait inside it.
    const end = VESSEL_ENDS[i % VESSEL_ENDS.length] ?? [0, 0, 0];
    const blooming = i < VESSEL_ENDS.length * 2;
    const nudge = i < VESSEL_ENDS.length ? 0 : 0.075;
    const side = i % 2 === 0 ? 1 : -1;
    const item: Item = {
      species,
      scatter: scatterSpot(rng, 0.16 + rng() * 0.2),
      heart: blooming
        ? [
            end[0] + (rng() - 0.5) * nudge * 2,
            end[1] - nudge * 0.9,
            end[2] + nudge,
            0.105 - nudge * 0.4,
          ]
        : [0, -0.1, -0.1, 0.05],
      heartNormal: [(rng() - 0.5) * 0.7, 0.35, 0.85],
      heartColor: pick(palette("ff8fb0 ffb95e fff0e0 ff5f8f"), rng),
      field: [
        // Kept in world units by the shader (seed.y < 0 marks a hero).
        side * (0.55 + Math.pow(rng(), 1.4) * 2.6),
        0.25 + rng() * 0.55,
        -7 - (i / total) * 41 + rng() * 1.2,
        0.3 + rng() * 0.38,
      ],
      frame,
      seed: seed4(rng),
      gardenColor:
        species === "daisy" && rng() < 0.7 ? pick(WHITE, rng) : pick(GARDEN[species], rng),
      frameColor:
        i < crown
          ? pick(palette("fff6ea ffb95e ff8fb0 ffe0ea f7c1ff"), rng)
          : pick(palette("ff5f8f ffb02e fff0e0 e23a58 ff8cc0"), rng),
    };
    const list = buckets.get(species);
    if (list) list.push(item);
    else buckets.set(species, [item]);
  }
  return new Map([...buckets].map(([s, items]) => [s, pack(items)]));
}

/** Glowing pollen that travels with the flowers. */
export function buildDust(total: number, seed = 7): InstanceSet {
  const rng = createRng(seed);
  const tones = palette("ffd98a fff1cf ffb3d6 d9b8ff ffc46a");
  return pack(
    Array.from({ length: total }, () => {
      const turn = rng() * Math.PI * 2;
      const rise = rng() * 2 - 1;
      const reach = Math.sqrt(1 - rise * rise) * (0.72 + rng() * 0.35);
      const a = rng() * Math.PI * 2;
      const r = 0.96 + Math.pow(rng(), 1.7) * 0.75;
      const tone = pick(tones, rng);
      return {
        species: "daisy" as Species,
        scatter: scatterSpot(rng, 0.03 + rng() * 0.05),
        heart: [
          Math.cos(turn) * reach + 0.05,
          rise * 1.25 + 0.12,
          Math.sin(turn) * reach,
          0.01 + rng() * 0.013,
        ] as V4,
        heartNormal: [0, 0, 1] as V3,
        heartColor: tone,
        field: [
          rng() * 2 - 1,
          0.2 + Math.pow(rng(), 1.5) * 3.6,
          FIELD_NEAR + rng() * (FIELD_FAR - FIELD_NEAR),
          0.025 + rng() * 0.05,
        ] as V4,
        frame: [
          Math.sin(a) * 0.66 * r,
          Math.cos(a) * 0.86 * r,
          0.1 + rng() * 0.2,
          0.005 + rng() * 0.009,
        ] as V4,
        seed: seed4(rng),
        gardenColor: tone,
        frameColor: tone,
      };
    }),
  );
}

export function buildButterflies(total: number, seed = 33) {
  const rng = createRng(seed);
  const tones = palette("ff5fae ffd257 c08bff fff4e6 ff8f5a 9b7bff ff7fd0");
  const seeds = new Float32Array(total * 4);
  const colors = new Float32Array(total * 3);
  for (let i = 0; i < total; i++) {
    seeds.set(seed4(rng), i * 4);
    colors.set(pick(tones, rng), i * 3);
  }
  return { seeds, colors };
}

export function buildGrass(total: number, seed = 5): Float32Array {
  const rng = createRng(seed);
  const out = new Float32Array(total * 4);
  for (let i = 0; i < total; i++) {
    out.set(
      [
        (rng() * 2 - 1) * (0.25 + rng() * 0.8),
        0.3 + rng() * 0.62,
        FIELD_NEAR + (FIELD_FAR + 14 - FIELD_NEAR) * rng(),
        rng(),
      ],
      i * 4,
    );
  }
  return out;
}
