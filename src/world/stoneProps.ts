// The greens' stonework, beside the library's court (`libraryCourt.ts`): a roofed well (from
// Kenneth: "add some more decor... stone work, statues etc"). In the houses' one grain, like the props they stand among (`places/oddments.ts`).
import { Color, Outline, Vec2, Vec3, type Geometry } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { valueNoise3 } from '../core/patterns';
import { mulberry } from '../util';
import { rod } from './cartKit';
import type { Blocks, HouseMats, Tone } from './houseKit';
import { cask } from './yardKit';

export const GREYS = [0x9a9384, 0x8f897c, 0xa59d8c, 0x86837a, 0xaaa394];
export const PALE_STONE = 0xb4ac9b;
const MOSS = new Color(0x5d6a3a), SKY_IN_WATER = new Color(0x55767c);
const OAK = 0x7a5a3c, DARK = 0x54402c, SHINGLES = [0x6d5a44, 0x75624b, 0x63523f, 0x7d6a52], IRON = 0x3a3733, ROPE = 0xb79c6a;

/** Weathered stone: blotched, darker to its foot, moss where `mossy` of it lies damp. */
export function weatheredStone(tone: number, seed: number, mossy = 0.6): Exclude<Tone, number> {
  return (x, y, z, into) => {
    const patch = valueNoise3(x * 2.3 + seed, y * 2.3, z * 2.3, seed), fine = valueNoise3(x * 11, y * 11, z * 11, seed + 1);
    const damp = Math.max(0, Math.min(1, (patch - 0.5) * 4)) * Math.max(0.25, 1 - y / 0.9);
    return into.set(tone).multiplyScalar((0.8 + 0.2 * patch + 0.12 * fine) * (0.82 + 0.18 * Math.min(1, y / 0.5))).lerp(MOSS, damp * mossy);
  };
}

/** the well: its ring's middle and thickness, its courses, its water's height, its posts and its roof (m) */
const WELL = { r: 0.74, thick: 0.25, course: 0.215, courses: 3, stones: 11, water: 0.24, post: 1.95, eave: 0.98, rise: 0.62, half: 0.84 };

/** A stone of a ring cut to its curve: from `r0` to `r1` out, `turn` wide (rad) about its middle, `high` tall,
 *  its arrises worn off `worn` m. Straight blocks laid round a ring as tight as a well's ran into each other at the
 *  outside and their tops, in one plane, flickered (from Kenneth: "materials overlapping/glitching"). */
function curved(r0: number, r1: number, turn: number, high: number, worn: number): Geometry {
  const steps = 4, points: Vec2[] = [], out = r1 - worn, within = r0 + worn, half = turn / 2;
  for (let k = 0; k <= steps; k++) {
    const a = -half + worn / out + (turn - 2 * worn / out) * k / steps;
    points.push(new Vec2(Math.sin(a) * out, -Math.cos(a) * out));
  }
  for (let k = steps; k >= 0; k--) {
    const a = -half + worn / within + (turn - 2 * worn / within) * k / steps;
    points.push(new Vec2(Math.sin(a) * within, -Math.cos(a) * within));
  }
  return shapes.extrude(new Outline(points), { depth: high - worn * 2, bevelEnabled: true, bevelSize: worn, bevelThickness: worn, bevelSegments: 1 })
    .rotateX(-Math.PI / 2).translate(0, worn, 0);
}

/** A roofed well: a ring of stones cut to its curve and breaking joint, a coping oversailing them in and out, its shaft
 *  gone green and dark down to the water, a windlass between two posts with its rope and bucket. */
export function well(b: Blocks, H: HouseMats, seed: number): void {
  const rng = mulberry(seed), tau = Math.PI * 2, r0 = WELL.r - WELL.thick / 2, r1 = WELL.r + WELL.thick / 2;
  /** a ring of `count` stones standing on `y`, no two of a width */
  const ring = (y: number, from: number, to: number, high: number, off: number, count: number, tones: readonly number[], mossy: number): void => {
    const cuts = Array.from({ length: count }, (_, k) => (k + off + (rng() - 0.5) * 0.24) * tau / count), joint = 0.011 / to;
    cuts.forEach((at, k) => {
      const next = k + 1 < count ? cuts[k + 1] : cuts[0] + tau, turn = next - at - joint, proud = rng() * 0.014;
      const stone = b.at(0, y, 0, -(at + next) / 2), tone = weatheredStone(tones[Math.floor(rng() * tones.length)], seed + k + Math.round(y * 40), mossy);
      stone.mesh(curved(from, to + proud, turn, high - 0.006, 0.013), H.dressed, (x, up, z, into) => {
        tone(x, up + y, z, into);
        // (its inner face in the shaft's shade, slimed toward the water)
        const deep = Math.hypot(x, z) < from + 0.02 ? Math.min(1, (top + 0.05 - up - y) / (top - WELL.water)) : 0;
        return into.multiplyScalar(1 - 0.72 * deep);
      });
    });
  };
  const top = WELL.courses * WELL.course;
  for (let c = 0; c < WELL.courses; c++) ring(c * WELL.course, r0, r1, WELL.course, (c % 2) / 2, WELL.stones, GREYS, 0.8);
  ring(top, r0 - 0.045, r1 + 0.06, 0.1, 0.25, 9, [PALE_STONE, 0xa9a08f, 0xbab2a1], 0.45);
  // (the joints dark behind the stones, and the water: near black at the shaft's foot, the sky in its middle)
  for (const [r, flip] of [[r0 + 0.045, -1], [r1 - 0.045, 1]]) {
    b.mesh(shapes.cylinder(r, r, top - 0.02, 26, 1, true).scale(flip, 1, 1), H.dressed, 0x1d1b17).position.y = (top - 0.02) / 2 + 0.01;
  }
  const water = shapes.circle(r0 + 0.04, 30).rotateX(-Math.PI / 2);
  b.mesh(water, H.metal, (x, _y, z, into) => into.set(0x1a2f33).lerp(SKY_IN_WATER, Math.max(0, 1 - Math.hypot(x - 0.05, z + 0.06) / (r0 * 0.9)) * 0.55)).position.y = WELL.water;
  for (const s of [-1, 1]) {
    b.box(0.11, WELL.post, 0.11, s * (WELL.r + 0.02), top, 0, H.dressed, OAK);
    for (const f of [-1, 1]) rod(b, H, new Vec3(s * (WELL.r + 0.02), top + WELL.post - 0.45, 0), new Vec3(s * (WELL.r + 0.02), top + WELL.post - 0.06, f * 0.42), 0.028, DARK);
  }
  const axle = top + 0.95;
  rod(b, H, new Vec3(-WELL.r - 0.24, axle, 0), new Vec3(WELL.r + 0.1, axle, 0), 0.035, IRON);
  rod(b, H, new Vec3(-0.42, axle, 0), new Vec3(0.42, axle, 0), 0.085, OAK);
  for (let k = 0; k < 7; k++) b.mesh(shapes.torus(0.092, 0.012, 6, 16).rotateY(Math.PI / 2), H.dressed, ROPE).position.set(-0.1 + k * 0.025, axle, 0);
  rod(b, H, new Vec3(-WELL.r - 0.24, axle, 0), new Vec3(-WELL.r - 0.24, axle - 0.28, 0.1), 0.018, IRON);
  rod(b, H, new Vec3(-WELL.r - 0.24, axle - 0.28, 0.1), new Vec3(-WELL.r - 0.42, axle - 0.28, 0.1), 0.022, DARK);
  rod(b, H, new Vec3(0, axle, 0.09), new Vec3(0, top + 0.45, 0.09), 0.012, ROPE);
  cask(b.at(0, top + 0.13, 0.09), H, 0.14, 0.26, seed + 3, { inside: 0.05 });
  roofed(b, H, top + WELL.post, rng);
}

/** The well's roof: two slopes of split shingles in courses, each lapping the one under it, and a ridge board. */
function roofed(b: Blocks, H: HouseMats, y: number, rng: () => number): void {
  const pitch = Math.atan2(WELL.rise, WELL.half), slope = Math.hypot(WELL.rise, WELL.half) + 0.12, rows = 5;
  for (const s of [-1, 1]) {
    const side = b.at(0, y + WELL.rise, 0, s > 0 ? 0 : Math.PI);
    const pane = side.at(0, 0, 0);
    pane.g.rotation.x = pitch;
    pane.box(WELL.eave * 2 - 0.06, 0.03, slope, 0, -0.045, slope / 2, H.dressed, DARK);
    for (let row = 0; row < rows; row++) {
      for (let x = -WELL.eave; x < WELL.eave - 0.05;) {
        const wide = Math.min(0.12 + rng() * 0.09, WELL.eave - x), long = slope / rows + 0.09 + rng() * 0.02;
        const shingle = pane.box(wide - 0.008, 0.022, long, x + wide / 2, 0, slope * (row + 1) / rows - long / 2 + 0.03, H.dressed, SHINGLES[Math.floor(rng() * SHINGLES.length)]);
        shingle.rotation.x = 0.07;
        x += wide;
      }
    }
  }
  b.box(WELL.eave * 2 + 0.04, 0.05, 0.13, 0, y + WELL.rise - 0.005, 0, H.dressed, OAK);
  const gable = new Outline([new Vec2(-WELL.half + 0.08, 0), new Vec2(WELL.half - 0.08, 0), new Vec2(0, WELL.rise - 0.1)]);
  for (const s of [-1, 1]) {
    const board = b.mesh(shapes.extrude(gable, { depth: 0.03, bevelEnabled: false }).rotateY(Math.PI / 2), H.dressed, OAK);
    board.position.set(s * (WELL.r + 0.02) - 0.015, y - 0.02, 0);
  }
}
