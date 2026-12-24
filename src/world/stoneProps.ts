// The greens' stonework, beside the library's court (`libraryCourt.ts`): a roofed well (from
// Kenneth: "add some more decor... stone work, statues etc"). In the houses' one grain, like the props they stand among (`places/oddments.ts`).
import { Color, Outline, Vec2, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { valueNoise3 } from '../core/patterns';
import { mulberry } from '../util';
import { rod } from './cartKit';
import type { Blocks, HouseMats, Tone } from './houseKit';
import { cask } from './yardKit';

export const GREYS = [0x9a9384, 0x8f897c, 0xa59d8c, 0x86837a, 0xaaa394];
export const PALE_STONE = 0xb4ac9b;
const MOSS = new Color(0x5d6a3a);
const OAK = 0x7a5a3c, DARK = 0x54402c, SHINGLES = [0x6d5a44, 0x75624b, 0x63523f, 0x7d6a52], IRON = 0x3a3733, ROPE = 0xb79c6a;

/** Weathered stone: blotched, darker to its foot, moss where `mossy` of it lies damp. */
export function weatheredStone(tone: number, seed: number, mossy = 0.6): Exclude<Tone, number> {
  return (x, y, z, into) => {
    const patch = valueNoise3(x * 2.3 + seed, y * 2.3, z * 2.3, seed), fine = valueNoise3(x * 11, y * 11, z * 11, seed + 1);
    const damp = Math.max(0, Math.min(1, (patch - 0.5) * 4)) * Math.max(0.25, 1 - y / 0.9);
    return into.set(tone).multiplyScalar((0.8 + 0.2 * patch + 0.12 * fine) * (0.82 + 0.18 * Math.min(1, y / 0.5))).lerp(MOSS, damp * mossy);
  };
}

/** the well: its ring's middle and thickness, its courses, its posts and its roof (m) */
const WELL = { r: 0.72, thick: 0.24, course: 0.22, courses: 3, stones: 13, post: 1.95, eave: 0.95, rise: 0.62, half: 0.82 };

/** A roofed well: a ring of cut stones breaking joint, a coping, a windlass between two posts with its rope and bucket. */
export function well(b: Blocks, H: HouseMats, seed: number): void {
  const rng = mulberry(seed);
  const ring = (y: number, r: number, thick: number, high: number, off: number, count: number): void => {
    for (let k = 0; k < count; k++) {
      const wide = Math.PI * 2 * (r + thick / 2) / count - 0.014;
      const stone = b.at(0, y, 0, (k + off) * (Math.PI * 2 / count));
      stone.box(wide, high - 0.012, thick * (0.96 + rng() * 0.07), 0, 0, r, H.dressed, weatheredStone(GREYS[Math.floor(rng() * GREYS.length)], seed + k, 0.8));
    }
  };
  for (let c = 0; c < WELL.courses; c++) ring(c * WELL.course, WELL.r, WELL.thick, WELL.course, (c % 2) / 2, WELL.stones);
  const top = WELL.courses * WELL.course;
  ring(top, WELL.r, WELL.thick + 0.1, 0.09, 0.25, 9);
  // (its shaft dark, the water a little way down)
  b.mesh(shapes.cylinder(WELL.r - WELL.thick / 2 - 0.03, WELL.r - WELL.thick / 2 - 0.03, top - 0.04, 24, 1, true).scale(-1, 1, 1), H.dressed, 0x2b2822).position.y = (top - 0.04) / 2 + 0.02;
  b.mesh(shapes.circle(WELL.r - WELL.thick / 2 - 0.02, 24).rotateX(-Math.PI / 2), H.metal, 0x25424c).position.y = 0.3;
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
  rod(b, H, new Vec3(0, axle, 0.09), new Vec3(0, top + 0.42, 0.09), 0.012, ROPE);
  cask(b.at(0, top + 0.1, 0.09), H, 0.14, 0.26, seed + 3, { inside: 0.05 });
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
