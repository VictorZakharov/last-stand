// What the Cinder Brute wears (m, before its scale): a forged pauldron on its left shoulder, a studded strap over its
// chest and a belt with a flame on its buckle, an apron of plates before and behind, shackles, horns, tusks and crags.
import { Attribute, mergeGeometries, Vec3, type Geometry, type Vec3Tuple } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import type { Tone } from '../../form/bodyForm';
import { smooth, still } from '../../form/cloth';
import { strapped } from '../../form/laid';
import { placed, stood, tinted } from '../../form/pieces';
import { bothSides, spikes, type Spike } from '../../form/spikes';
import { lathe, noise3, taperTube } from '../../shapes';
import type { Field } from '../../surfaceNets';
import { DARK_IRON, HORN, IRON, LEATHER, PALE_STONE, STITCH, STONE, TUSK } from './tones';

const flat = (geometry: Geometry): Geometry => (geometry.index ? geometry.toNonIndexed() : geometry);
const joined = (parts: Geometry[]): Geometry => mergeGeometries(parts.map(flat))!;
const WORN: Tone = [0.21, 0.175, 0.15];

/** A rivet of radius `r`. */
const rivet = (r: number, at: Vec3Tuple, way: Vec3Tuple): Geometry => (
  stood(tinted(lathe([[r, 0], [r * 0.86, r * 0.45], [r * 0.45, r * 0.72], [0.001, r * 0.78]], 8), WORN), at, way)
);
/** A blunt bolt `h` high: a neck and a bevelled head. */
const bolt = (h: number, at: Vec3Tuple, way: Vec3Tuple): Geometry => stood(tinted(lathe([
  [0.27 * h, -0.2 * h], [0.27 * h, 0.4 * h], [0.4 * h, 0.44 * h], [0.4 * h, 0.58 * h], [0.24 * h, 0.94 * h], [0.001, h],
], 10), IRON), at, way);

/** The pauldron, on its left shoulder: a dome over three lames, each edged with a worn rim, four bolts and its rivets. */
export function pauldron(): Geometry {
  /** a band of a ball of radius `r`, from `low` to `high` (rad over its foot), its lower edge rolled */
  const plate = (r: number, low: number, high: number): Geometry => {
    const profile: [number, number][] = [[Math.cos(low) * (r - 0.014), Math.sin(low) * r], [Math.cos(low) * (r + 0.008), Math.sin(low) * r - 0.003], [Math.cos(low) * (r + 0.009), Math.sin(low) * r + 0.016]];
    const steps = 4;
    for (let i = 0; i <= steps; i++) {
      const at = low + 0.12 + (high - low - 0.12) * (i / steps);
      profile.push([Math.max(0.001, Math.cos(at) * r), Math.sin(at) * r]);
    }
    const band = tinted(lathe(profile, 20), IRON);
    const { color } = band.attributes;
    // (its rolled edge rubbed bright)
    for (let i = 0; i < color.count; i++) if (i % profile.length === 1 || i % profile.length === 2) color.setXYZ(i, ...WORN);
    return band;
  };
  const tilt = (geometry: Geometry, lean: number, at: Vec3Tuple): Geometry => placed(geometry, at, [0, 0, lean]);
  const parts = [
    tilt(plate(0.226, 0.42, Math.PI / 2), -0.42, [0.02, 0.03, 0]),
    tilt(plate(0.219, 0.16, 0.62), -0.55, [0.028, 0.012, 0]),
    tilt(plate(0.212, -0.1, 0.4), -0.68, [0.036, -0.012, 0]),
  ];
  const on = (turn: number, up: number): Vec3 => new Vec3(Math.sin(turn) * Math.cos(up), Math.sin(up), Math.cos(turn) * Math.cos(up)).applyAxisAngle(new Vec3(0, 0, 1), -0.42);
  for (const [turn, up, h] of [[0.9, 0.95, 0.1], [2.3, 0.95, 0.1], [1.57, 0.62, 0.075], [0, 1.45, 0.11]]) {
    const way = on(turn, up);
    parts.push(bolt(h, way.clone().multiplyScalar(0.222).add(new Vec3(0.02, 0.03, 0)).toArray(), way.toArray()));
  }
  for (let i = 0; i < 9; i++) {
    const way = on(0.1 + i * 0.37, 0.55);
    parts.push(rivet(0.0125, way.clone().multiplyScalar(0.225).add(new Vec3(0.02, 0.03, 0)).toArray(), way.toArray()));
  }
  return joined(parts);
}

/** Its belt, laid on `body` (its trunk's field), on [hips, spine, chest]. */
export function belt(body: Field, spineY: number): Geometry {
  const worn = (u: number, v: number): Tone => (v === 0 || v === 1 ? STITCH : LEATHER).map((c) => c * (0.85 + 0.3 * Math.abs(Math.sin(u * 37)))) as Tone;
  return strapped(body, {
    middle: [0, spineY + 0.005, 0], ahead: [0, 0, 1], up: [1, 0, 0], wide: 0.098, off: 0.019, reach: 0.6, cols: 40,
  }, worn, () => [[1, 1]]);
}

/** The belt's buckle: a round plate with a flame on it, `z` ahead of the spine's joint. */
export function buckle(z: number): Geometry {
  const plate = tinted(lathe([[0.076, 0], [0.079, 0.012], [0.07, 0.02], [0.062, 0.012], [0.001, 0.011]], 20), IRON);
  const rim = tinted(shapes.torus(0.071, 0.0085, 5, 22).rotateX(Math.PI / 2).translate(0, 0.015, 0), WORN);
  const flame = [[0, 0.07, 0], [0.018, 0.05, -0.5], [-0.018, 0.05, 0.5]].map(([x, long, lean]) => (
    tinted(taperTube([new Vec3(x, 0.013, 0.03), new Vec3(x + lean * 0.022, 0.017, 0.03 - long * 0.5), new Vec3(x - lean * 0.012, 0.014, 0.03 - long)],
      (t) => 0.0135 * Math.sin(Math.PI * (0.22 + 0.78 * t)) + 0.0015, 6, 6), WORN)
  ));
  return joined([plate, rim, ...flame]).rotateX(Math.PI / 2).translate(0, 0.005, z);
}

/** The apron's plate, hung from the belt (the hips' space): dark leather between two straps of iron. */
export function apron(ahead: 1 | -1): Geometry {
  // (flared at its foot, clear of the thighs as he strides; behind, laid close under the belt)
  const [r, half, long, flare] = ahead > 0 ? [0.27, 0.68, 0.33, 0.1] : [0.228, 0.68, 0.33, 0.045];
  const at = (u: number, v: number, off: number): Vec3 => {
    const turn = (u - 0.5) * 2 * half;
    const out = r + flare * v + off + Math.sin(turn * 7) * 0.004 * v;
    return new Vec3(Math.sin(turn) * out * 1.04, 0.06 - long * v, Math.cos(turn) * out * 0.9);
  };
  const plate = still({
    cols: 14, rows: 5, hem: (u) => 1 - 0.02 * Math.cos(u * 40), hole: () => false, size: [0.3, 0.3], tone: () => DARK_IRON,
    at: (u, v, out) => out.copy(at(u, v, 0)),
  });
  const edge = (low: number, high: number): Geometry => still({
    cols: 4, rows: 5, hem: () => 1, hole: () => false, size: [0.05, 0.3], tone: () => WORN,
    at: (u, v, out) => out.copy(at(low + (high - low) * u, v * 1.02, u === 0 || u === 1 ? 0.001 : 0.0095)),
  });
  const studs = [0.06, 0.94].flatMap((u) => [0.18, 0.5, 0.86].map((v) => {
    const on = at(u, v, 0.0095);
    return rivet(0.013, on.toArray(), [on.x, 0, on.z]);
  }));
  return joined([plate, edge(0.0, 0.13), edge(0.87, 1), ...studs]).rotateY(ahead > 0 ? 0 : Math.PI);
}

/** The shackle on a forearm, `y` down its elbow's space. */
export const shackle = (y: number): Geometry => joined([
  tinted(lathe([[0.122, -0.05], [0.147, -0.054], [0.151, -0.046], [0.143, -0.036], [0.141, 0.036], [0.15, 0.046], [0.146, 0.054], [0.121, 0.05]], 22), IRON),
  ...[0.4, 2.0, 3.6, 5.2].map((turn) => rivet(0.0135, [Math.sin(turn) * 0.14, 0, Math.cos(turn) * 0.14], [Math.sin(turn), 0, Math.cos(turn)])),
]).translate(0, y, 0);

export const link = (turned: boolean): Geometry => (
  tinted(shapes.torus(0.032, 0.0105, 6, 12).scale(0.82, 1.42, 1), IRON).rotateY(turned ? Math.PI / 2 : 0).translate(0, -0.038, 0)
);

/** Its horns, curling out, down and forward as a ram's. */
export const horns = (): Geometry => spikes(bothSides([{
  at: [0.1, 0.142, 0.015], way: [1, 0.36, -0.2], long: 0.29, r: 0.058, hook: [0.02, 0.02, -0.03], curl: [-0.1, -0.25, 0.2],
  ridges: 13, depth: 0.15, sides: 10, segments: 39, taper: 0.4,
}]), ...HORN);

export const tusks = (): Geometry => spikes(bothSides([{
  at: [0.079, -0.056, 0.138], way: [0.1, 1, 0.34], long: 0.112, r: 0.024, hook: [0.012, 0, -0.03], segments: 7, sides: 9, taper: 0.5,
}]), ...TUSK);

const crag = (at: Vec3Tuple, way: Vec3Tuple, long: number, r: number): Spike => (
  { at, way, long: long * 0.86, r: r * 1.12, hook: [0, long * 0.12, 0], segments: 4, sides: 7, taper: 0.52 }
);
/** How far open the crust of `geometry` stands at each point (body.ts's `fissured`), `open` told where it is. */
function molten(geometry: Geometry, open: (x: number, y: number, z: number) => number): Geometry {
  const { position } = geometry.attributes;
  const uv = Array.from({ length: position.count }, (_, i) => [open(position.getX(i), position.getY(i), position.getZ(i)), 0]);
  geometry.setAttribute('uv', new Attribute(new Float32Array(uv.flat()), 2));
  return geometry;
}
/** Crags broken out of the rock: no two alike, no side of one true. */
function craggy(list: Spike[], root: Tone, tip: Tone): Geometry {
  const stone = spikes(list, root, tip);
  const { position } = stone.attributes;
  const broken = noise3(19);
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    const by = (seed: number): number => (broken(x * 24 + seed, y * 24, z * 24) - 0.5) * 0.05;
    position.setXYZ(i, x + by(0), y + by(31), z + by(67));
  }
  stone.computeVertexNormals();
  return stone;
}
/** The crags down its back (the chest's space), its crown's and its bare shoulder's. */
export const backCrags = (): Geometry => craggy([
  crag([0, 0.44, -0.1], [0, 1, -0.45], 0.2, 0.07), crag([0.02, 0.38, -0.2], [0, 0.8, -1], 0.22, 0.078), crag([-0.01, 0.27, -0.27], [0, 0.45, -1], 0.17, 0.066),
  crag([0.01, 0.14, -0.28], [0, 0.3, -1], 0.12, 0.054), crag([0, 0.0, -0.27], [0, 0.2, -1], 0.09, 0.046),
  ...bothSides([
    crag([0.13, 0.44, -0.1], [0.35, 1, -0.4], 0.14, 0.058), crag([0.15, 0.34, -0.2], [0.4, 0.8, -0.9], 0.15, 0.06),
    crag([0.13, 0.21, -0.27], [0.3, 0.45, -1], 0.11, 0.05), crag([0.24, 0.38, -0.1], [0.5, 1, -0.3], 0.1, 0.05),
  ]),
], STONE, PALE_STONE);
export const crownCrags = (): Geometry => craggy([
  crag([0, 0.185, 0.05], [0, 1, 0.1], 0.07, 0.034), crag([0.01, 0.19, -0.02], [0, 1, -0.3], 0.1, 0.042),
  ...bothSides([crag([0.052, 0.18, 0.02], [0.3, 1, 0], 0.062, 0.032)]),
], STONE, PALE_STONE);
export const shoulderCrags = (): Geometry => spikes([
  crag([-0.04, 0.17, 0.02], [-0.25, 1, 0.1], 0.14, 0.055), crag([-0.11, 0.14, -0.05], [-0.6, 1, -0.2], 0.12, 0.05),
  crag([-0.13, 0.11, 0.06], [-0.9, 0.8, 0.3], 0.1, 0.046), crag([-0.02, 0.17, -0.08], [-0.1, 1, -0.5], 0.1, 0.045),
], STONE, PALE_STONE);

/** The ribbed ring of stone round its molten heart (the chest's space), `z` ahead. */
export function heartRing(z: number): Geometry {
  const ring = shapes.torus(0.104, 0.034, 7, 40);
  const { position } = ring.attributes;
  const at = new Vec3();
  for (let i = 0; i < position.count; i++) {
    at.fromBufferAttribute(position, i);
    const turn = Math.atan2(at.y, at.x);
    const middle = new Vec3(Math.cos(turn) * 0.104, Math.sin(turn) * 0.104, 0);
    // (broken into seven uneven blocks)
    const along = turn + Math.sin(turn * 2 + 0.7) * 0.24;
    const block = 0.74 + 0.32 * Math.abs(Math.sin(along * 3.5)) ** 0.35;
    at.sub(middle).multiplyScalar(block * (1 + 0.16 * Math.sin(Math.round(along * 1.114) * 2.3))).add(middle);
    position.setXYZ(i, at.x, at.y, at.z);
  }
  ring.computeVertexNormals();
  // (cooled right through: its seams ran across it into the heart, and no ring was left)
  return molten(tinted(ring, PALE_STONE).translate(0, 0.1, z), () => -1);
}
/** The lava in it, a few flakes of crust adrift on it. */
export const heart = (z: number): Geometry => (
  molten(tinted(shapes.sphere(1, 16, 9).scale(0.092, 0.092, 0.05).translate(0, 0.1, z), STONE), (x, y) => 2.6 - 1.7 * smooth(0.03, 0.09, Math.hypot(x, y - 0.1)))
);
