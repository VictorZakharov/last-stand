// The Sunscour's shapes: its cliffs and mesas in their beds, the dunes beyond, the dais's obelisks, broken columns,
// cacti, storm glass and a beast's bones. Shapes alone: what stands where is world/desert.ts's.
import { floats, Geometry, mergeGeometries, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { clamp, mulberry, smooth, TAU } from '../util';
import { valueNoise3 } from '../core/patterns';
import { taperTube } from '../entities/models/shapes';
import { battered, bedded } from './desertGate';
import { boulderGeo, boxUVs, lumpy } from './props';

const flat = (parts: Geometry[]): Geometry => mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)));

/** A cliff's block about a metre round (stood `tall` times as high): a rock stepped in at its beds. */
export function cliffGeo(seed: number, tall: number): Geometry {
  const g = boulderGeo(seed, 1, 3), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) * tall, step = y / 0.55 + seed;
    // (the hard beds stand out, the soft ones worn back between them)
    const out = 1 + 0.12 * (smooth(clamp(Math.abs((step % 1 + 1) % 1 - 0.5) * 4 - 0.5, 0, 1)) - 0.5);
    p.setXYZ(i, p.getX(i) * out, y, p.getZ(i) * out);
  }
  boxUVs(g);
  g.computeVertexNormals();
  return bedded(g, seed % 7);
}

/** A mesa `r` m round at its top and `h` m high: a slope of fallen rock, then a sheer face in beds, its top flat. */
export function mesaGeo(seed: number, r: number, h: number): Geometry {
  const sides = 44, rows = 22, g = shapes.cylinder(1, 1, 1, sides, rows, false).toNonIndexed(), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), up = p.getY(i) + 0.5, round = Math.hypot(x, z);
    const ux = round > 1e-4 ? x / round : 0, uz = round > 1e-4 ? z / round : 0;
    const lobes = valueNoise3(ux * 1.7, 0, uz * 1.7, seed) - 0.5, clefts = valueNoise3(ux * 6, up * 1.2, uz * 6, seed + 1) - 0.5;
    const talus = up < 0.42 ? 1 + 0.9 * (1 - up / 0.42) ** 1.3 : 1 - (up - 0.42) * 0.12;
    const ledge = 0.05 * (valueNoise3(up * 14, 0.5, 0.5, seed + 2) - 0.5);
    const out = round * r * (talus + ledge + lobes * 0.55 + clefts * (up < 0.42 ? 0.1 : 0.24));
    p.setXYZ(i, ux * out, up * h - 0.6 + (up > 0.99 ? lobes * 1.2 : 0), uz * out);
  }
  boxUVs(g);
  const uv = g.attributes.uv;
  // (seen from 30 m and more: a tile 5 m)
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 5, uv.getY(i) / 5);
  g.computeVertexNormals();
  // (beds 2.5 times as thick as the cliffs' by the wall)
  return bedded(g, seed % 7, 0.4);
}

/** The dunes from `from` (m out) to `to`: rising from the floor, long backs lying across the wind; low where
 *  `low(angle)` nears 1 (behind the gates). Its uv is the floor's own, `tiles` over `2 * to` metres. */
export function dunesGeo(from: number, to: number, tiles: number, low: (angle: number) => number): Geometry {
  const sides = 160, rings = 30, at: number[] = [], uv: number[] = [], index: number[] = [];
  for (let j = 0; j <= rings; j++) {
    const t = j / rings, r = from + (to - from) * t ** 1.5;
    for (let i = 0; i <= sides; i++) {
      const a = (i / sides) * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r;
      const wx = x * 0.94 + z * 0.34, wz = z * 0.94 - x * 0.34;
      const back = valueNoise3(wx * 0.045, 0, wz * 0.1, 21), swell = valueNoise3(wx * 0.02, 3, wz * 0.035, 22);
      const rise = smooth(clamp((r - from) / 14, 0, 1)) * (1 - 0.75 * low(a) * (1 - smooth(clamp((r - 45) / 25, 0, 1))));
      // (sharp along their crests; sunk into the floor at both ends)
      const y = rise * ((1 - Math.abs(back * 2 - 1)) * 4.2 + swell * 3) * (1 - t ** 6) - 0.05 - 0.4 * t ** 6;
      at.push(x, y, z);
      uv.push((x / (2 * to) + 0.5) * tiles, (0.5 - z / (2 * to)) * tiles);
    }
  }
  const row = sides + 1;
  for (let j = 0; j < rings; j++) for (let i = 0; i < sides; i++) {
    const a = j * row + i, b = a + row;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new Geometry();
  g.setAttribute('position', floats(at, 3));
  g.setAttribute('uv', floats(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** An obelisk of the dais's corners, 4.6 m tall on its plinth, its point cut to a pyramid. */
export function obeliskGeo(): Geometry {
  return flat([
    battered([0.78, 0.78], [0.72, 0.72], 0.34),
    battered([0.58, 0.58], [0.54, 0.54], 0.2).translate(0, 0.34, 0),
    battered([0.44, 0.44], [0.3, 0.3], 3.6).translate(0, 0.54, 0),
    battered([0.3, 0.3], [0.01, 0.01], 0.5).translate(0, 4.14, 0),
  ]);
}

/** A column broken off at about `high` m, on its round base: its drums stacked, the top one split aslant. */
export function columnGeo(seed: number, high: number): Geometry {
  const rng = mulberry(seed), parts = [shapes.cylinder(0.78, 0.84, 0.3, 20).translate(0, 0.15, 0), shapes.cylinder(0.62, 0.7, 0.16, 20).translate(0, 0.38, 0)];
  for (let y = 0.46; y < high;) {
    const tall = Math.min(0.85, high - y), last = y + tall >= high - 1e-3;
    const drum = shapes.cylinder(0.5, 0.52, tall, 20, 2), p = drum.attributes.position, lean = rng() * TAU, slope = last ? 0.2 + rng() * 0.25 : 0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), top = p.getY(i) > tall / 2 - 1e-3;
      if (top && last) p.setY(i, p.getY(i) + (x * Math.cos(lean) + z * Math.sin(lean)) * slope * 2 - rng() * 0.1);
    }
    drum.computeVertexNormals();
    // (settled a little out of line with the one under it)
    parts.push(drum.rotateY(rng() * TAU).translate((rng() - 0.5) * 0.07, y + tall / 2, (rng() - 0.5) * 0.07));
    y += tall;
  }
  const g = flat(parts);
  boxUVs(g);
  return lumpy(g, 0.006, seed);
}

/** A fallen column's drum along x, 1 m long (stretched to the length it's laid at). */
export function drumGeo(): Geometry {
  const g = shapes.cylinder(0.5, 0.52, 1, 20, 4).rotateZ(Math.PI / 2);
  boxUVs(g);
  return g;
}

/** a cactus limb's sides (two a rib) */
const CACTUS_SIDES = 22;

/** A limb of a cactus through `pts`, `r` thick, ribbed along it and round at its end. */
function cactusLimb(pts: Vec3[], r: number, segs: number): Geometry {
  const g = taperTube(pts, (t) => r * (0.88 + 0.12 * Math.sin(t * Math.PI)) * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.86) / 0.14) ** 2)), segs, CACTUS_SIDES);
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    if (i % (CACTUS_SIDES + 1) % 2 === 0) continue;
    p.setXYZ(i, p.getX(i) - n.getX(i) * r * 0.16, p.getY(i) - n.getY(i) * r * 0.16, p.getZ(i) - n.getZ(i) * r * 0.16);
  }
  g.computeVertexNormals();
  return g;
}

/** A cactus `high` m tall: a ribbed trunk and `arms` bent up from its sides. */
export function cactusGeo(seed: number, high: number, arms: number): Geometry {
  const rng = mulberry(seed), lean = (rng() - 0.5) * 0.2;
  const parts = [cactusLimb([new Vec3(0, -0.15, 0), new Vec3(lean * 0.3, high * 0.5, 0), new Vec3(lean, high, lean * 0.5)], 0.27, 16)];
  for (let k = 0; k < arms; k++) {
    const a = seed + (k / arms) * TAU + rng() * 0.5, y = high * (0.34 + rng() * 0.22), out = 0.55 + rng() * 0.15, up = high * (0.24 + rng() * 0.2);
    const c = Math.cos(a), s = Math.sin(a);
    parts.push(cactusLimb([
      new Vec3(c * 0.08, y, s * 0.08), new Vec3(c * out * 0.7, y + 0.03, s * out * 0.7),
      new Vec3(c * out, y + 0.24, s * out), new Vec3(c * (out + 0.02), y + up, s * (out + 0.02)),
    ], 0.17, 14));
  }
  return flat(parts);
}

/** Storm glass: sand a lightning strike has fused, in spikes fanned out from one foot. */
export function glassGeo(seed: number): Geometry {
  const rng = mulberry(seed), parts: Geometry[] = [];
  for (let k = 0; k < 11; k++) {
    const a = (k / 11) * TAU + rng() * 0.6, tilt = k === 0 ? 0.08 : 0.25 + rng() * 0.55, long = k === 0 ? 1.65 : 0.65 + rng() * 0.8, r = 0.1 + long * 0.075;
    parts.push(flat([
      shapes.cylinder(r * 0.8, r * 0.55, long * 0.8, 6, 1, true).translate(0, long * 0.4, 0),
      shapes.cone(r * 0.8, long * 0.2, 6, 1, true).translate(0, long * 0.9, 0),
    ]).rotateZ(-tilt).rotateY(a).translate(Math.cos(a) * 0.16, -0.06, -Math.sin(a) * 0.16));
  }
  return flat(parts);
}

/** A great beast's bones along x (some 5 m, its tail's end in the sand): its spine's knuckles, ribs arching up either
 *  side, the skull lying at its head. */
export function bonesGeo(seed: number): Geometry {
  const rng = mulberry(seed), parts: Geometry[] = [];
  const spine = (t: number): Vec3 => new Vec3(-2.3 + t * 4.2, 0.5 - 0.62 * t * t, Math.sin(t * 2.6) * 0.16);
  parts.push(taperTube([0, 0.25, 0.5, 0.75, 1].map(spine), (t) => 0.13 * (1 - t * 0.5), 26, 8));
  for (let k = 0; k < 12; k++) parts.push(lumpy(shapes.sphere(0.19 - k * 0.007, 8, 6).toNonIndexed(), 0.08, k).translate(...spine(k / 12).toArray()));
  for (let k = 0; k < 7; k++) {
    const t = 0.13 + k * 0.105, foot = spine(t), size = 1 - Math.abs(k - 2.3) * 0.11;
    for (const side of [-1, 1]) {
      // (one broken short here and there)
      const broken = rng() < 0.2 ? 0.55 : 1;
      const arc = [0, 0.28, 0.6, 1].map((u) => {
        // (out from the spine, up, and in again at the top)
        const turn = u * broken * 2.3;
        return new Vec3(foot.x - turn * 0.12, foot.y + size * 0.85 * (1 - Math.cos(turn)), side * size * 0.95 * Math.sin(turn));
      });
      parts.push(taperTube(arc, (u) => 0.085 * (1 - u * 0.6), 12, 7));
    }
  }
  // the skull: a long muzzle, its brow, two horns swept back
  const skull = [
    lumpy(shapes.sphere(1, 14, 10).toNonIndexed().scale(0.5, 0.33, 0.36), 0.05, 5).translate(-2.95, 0.36, 0),
    lumpy(shapes.sphere(1, 12, 8).toNonIndexed().scale(0.55, 0.2, 0.22), 0.05, 6).translate(-3.45, 0.24, 0),
  ];
  for (const side of [-1, 1]) {
    skull.push(taperTube([new Vec3(-2.8, 0.5, side * 0.24), new Vec3(-2.75, 0.85, side * 0.7), new Vec3(-3.05, 1.2, side * 0.95), new Vec3(-3.5, 1.35, side * 0.9)], (t) => 0.1 * (1 - t * 0.85), 12, 7));
  }
  parts.push(...skull);
  return flat(parts);
}
