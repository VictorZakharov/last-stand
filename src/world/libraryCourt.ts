// The library's stone forecourt (from Kenneth: "around the library could be some stone work, statues etc"): flagstones
// from its door out to a low wall, a stone owl on its books on a post either side of the way in, an urn of flowers on
// each end of the wall, and what's left of an older colonnade beside it. All in the houses' one grain, so it adds no material.
import { Vec2, type Geometry } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { mulberry } from '../util';
import { valueNoise3 } from '../core/patterns';
import { planted, type Blocks, type HouseMats } from './houseKit';
import { GREYS, PALE_STONE, weatheredStone } from './stoneProps';
import { layBlock } from './stonework';
import type { Worn, Yard } from './yardKit';

/** where the court lies before the door (m, the cottage's frame): half its width, from its foot to its wall */
const COURT = { half: 2.7, from: 2.75, to: 7.9, thick: 0.035, joint: 0.035 };
/** the wall either side of the way in: how far it stands out, from where to where across, and how high */
const WALL = { z: 7.45, from: 2.85, to: 4.75, high: [0.2, 0.18, 0.16], thick: 0.34, cope: 0.07 };
/** the two owls: how far either side of the way in, their posts' height and side (m) */
const OWLS = { x: 2.2, z: 7.45, post: 0.62, side: 0.4 };
/** the old colonnade's stumps: where, how tall what's left of each stands, and the drum fallen from one */
const STUMPS = [{ x: -5.5, z: 2.6, high: 2.1 }, { x: -5.6, z: 4.6, high: 1.15 }, { x: -5.5, z: 6.6, high: 0.55 }];
const DRUM = { x: -6.7, z: 5.6, turn: 0.7, long: 0.95 };
const SHAFT = 0.24, FLUTES = 12;

/** the ground bare under the court, along its wall and round the stumps */
export const COURT_WORN: readonly Worn[] = [
  ...[3.4, 4.6, 5.8, 7.0].flatMap((z): Worn[] => [[-1.5, z, 1.75], [1.5, z, 1.75]]),
  ...[-1, 1].flatMap((s): Worn[] => [[s * 3.3, WALL.z, 0.55], [s * 4.1, WALL.z, 0.55], [s * 4.8, WALL.z, 0.55]]),
  ...STUMPS.map(({ x, z }): Worn => [x, z, 0.6]), [DRUM.x, DRUM.z, 0.7],
];

/** The flagstones: courses across the way in, each cut into flags of its own widths, no two alike in height or shade. */
function flags(b: Blocks, H: HouseMats): void {
  const rng = mulberry(2214);
  for (let z = COURT.from; z < COURT.to - 0.2;) {
    const deep = Math.min(COURT.to - z, 0.5 + rng() * 0.28);
    for (let x = -COURT.half - rng() * 0.25; x < COURT.half;) {
      const wide = Math.min(0.55 + rng() * 0.5, Math.max(0.35, COURT.half + 0.25 - x));
      const flag = b.trim(wide - COURT.joint, COURT.thick + rng() * 0.008, deep - COURT.joint, x + wide / 2, 0, z + deep / 2, H.dressed, weatheredStone(GREYS[Math.floor(rng() * GREYS.length)], 31, 0.45));
      flag.rotation.y = (rng() - 0.5) * 0.02;
      x += wide;
    }
    z += deep;
  }
}

/** One of the pair by the way in, `k` which: an owl of plain carved stone on two stone books, on a post no higher than a
 *  man's hip. Two of the Trials' Wardens a man and a half tall stood here, too grand for a village (from Kenneth: "lets
 *  tune it down for the statue size. Still have 2 statues, but smaller"). */
function owl(b: Blocks, H: HouseMats, k: number): void {
  const { post, side } = OWLS, stone = weatheredStone(PALE_STONE, 57 + k, 0.35), turned = k ? -0.35 : 0.35;
  layBlock(b, { w: side, d: side, x: 0, y: 0, z: 0, courses: [post * 0.52, post * 0.48], least: 0.2, most: 0.5, sides: ['front', 'back', 'left', 'right'], splash: 0.2, tones: GREYS }, H.dressed, 671 + k);
  b.box(side + 0.09, 0.06, side + 0.09, 0, post, 0, H.dressed, weatheredStone(PALE_STONE, 41 + k));
  let y = post + 0.06;
  for (const [n, w] of [0.33, 0.29].entries()) {
    // (a book lying: its boards, and its leaves a little in from them)
    const book = b.at(0, y, 0, turned * 0.5 + (n ? -0.22 : 0.12));
    for (const up of [0, 0.062]) book.box(w, 0.012, w * 0.74, 0, up, 0, H.dressed, stone);
    book.box(w - 0.03, 0.05, w * 0.74 - 0.03, 0.008, 0.012, 0, H.dressed, weatheredStone(GREYS[1], 9 + n, 0.2));
    y += 0.074;
  }
  const bird = b.at(0, y, 0, turned * 0.4), feathered = (g: Geometry, rows: number, deep: number): Geometry => {
    // (its breast and wings cut in rows of feathers, each row breaking joint with the next)
    const at = g.attributes.position, lit = g.attributes.normal;
    for (let i = 0; i < at.count; i++) {
      const x = at.getX(i), up = at.getY(i), z = at.getZ(i), row = Math.floor(up * rows), a = Math.atan2(x, z) * 7 + (row & 1) * Math.PI;
      const cut = deep * (0.55 * (up * rows - row) + 0.45 * Math.abs(Math.cos(a / 2)));
      at.setXYZ(i, x + lit.getX(i) * cut, up, z + lit.getZ(i) * cut);
    }
    g.computeVertexNormals();
    return g;
  };
  const shape: [number, number][] = [[0.001, 0], [0.075, 0.004], [0.115, 0.05], [0.135, 0.12], [0.137, 0.19], [0.122, 0.26], [0.1, 0.31], [0.001, 0.33]];
  bird.mesh(feathered(shapes.lathe(shape.map(([x, up]) => new Vec2(x, up)), 34).scale(1, 1, 0.9), 26, 0.007), H.dressed, stone);
  for (const s of [-1, 1]) {
    const wing = bird.mesh(feathered(shapes.sphere(1, 20, 14).scale(0.05, 0.145, 0.1), 30, 0.006), H.dressed, stone);
    wing.position.set(s * 0.118, 0.165, -0.012);
    wing.rotation.set(0.16, 0, s * 0.1);
    for (const toe of [-0.018, 0.018]) {
      const claw = bird.mesh(shapes.sphere(1, 8, 6).scale(0.014, 0.014, 0.036), H.dressed, stone);
      claw.position.set(s * 0.045 + toe, 0.012, 0.108);
      claw.castShadow = false;
    }
  }
  const head = bird.at(0, 0.345, 0.012, turned);
  head.mesh(shapes.sphere(1, 24, 16).scale(0.118, 0.092, 0.1), H.dressed, stone);
  for (const s of [-1, 1]) {
    const face = head.mesh(shapes.cylinder(0.052, 0.058, 0.026, 20).rotateX(Math.PI / 2), H.dressed, stone);
    face.position.set(s * 0.046, 0.008, 0.082);
    face.rotation.y = s * 0.3;
    const eye = head.mesh(shapes.sphere(0.021, 12, 8), H.dressed, 0x4a463d);
    eye.position.set(s * 0.05, 0.012, 0.098);
    const ear = head.mesh(shapes.cone(0.027, 0.075, 7), H.dressed, stone);
    ear.position.set(s * 0.074, 0.095, 0.01);
    ear.rotation.z = -s * 0.42;
    for (const part of [face, eye, ear]) part.castShadow = false;
  }
  const beak = head.mesh(shapes.cone(0.016, 0.052, 6), H.dressed, stone);
  beak.position.set(0, -0.012, 0.112);
  beak.rotation.x = Math.PI - 0.3;
  beak.castShadow = false;
}

/** The low wall on side `s` of the way in, coped, its far end a pier with an urn of flowers. */
function wing(b: Blocks, H: HouseMats, s: number): void {
  const long = WALL.to - WALL.from, high = WALL.high.reduce((sum, c) => sum + c, 0), pier = 0.46;
  layBlock(b, { w: long, d: WALL.thick, x: 0, y: 0, z: 0, courses: WALL.high, least: 0.24, most: 0.5, sides: ['front', 'back', s > 0 ? 'left' : 'right'], splash: 0.2, tones: GREYS }, H.dressed, 611 + s);
  b.box(long, WALL.cope, WALL.thick + 0.08, 0, high, 0, H.dressed, weatheredStone(PALE_STONE, 12 + s));
  const end = b.at(s * (long / 2 + pier / 2), 0, 0);
  layBlock(end, { w: pier, d: pier, x: 0, y: 0, z: 0, courses: [...WALL.high, 0.18], least: 0.18, most: 0.46, sides: ['front', 'back', 'left', 'right'], splash: 0.2, tones: GREYS }, H.dressed, 640 + s);
  end.box(pier + 0.1, WALL.cope, pier + 0.1, 0, high + 0.18, 0, H.dressed, weatheredStone(PALE_STONE, 15 + s));
  const urn = end.at(0, high + 0.18 + WALL.cope, 0), rim = 0.46;
  const profile: [number, number][] = [[0.001, 0], [0.13, 0], [0.13, 0.035], [0.07, 0.06], [0.06, 0.1], [0.11, 0.15], [0.18, 0.24], [0.2, 0.34], [0.185, 0.4], [0.23, 0.44], [0.23, rim], [0.19, rim], [0.17, 0.41], [0.001, 0.41]];
  urn.mesh(shapes.lathe(profile.map(([x, y]) => new Vec2(x, y)), 28), H.dressed, weatheredStone(PALE_STONE, 21 + s, 0.3));
  planted(urn, H.dressed, 0.15, 0.4, 0, 0, 14, mulberry(88 + s), true);
}

/** A fluted shaft `high` tall, broken off slantwise at its head where `broken`. */
function shaft(high: number, seed: number, broken: boolean): Geometry {
  const g = shapes.cylinder(SHAFT * 0.94, SHAFT, high, 60, 10), at = g.attributes.position;
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i);
    const flute = 1 - 0.07 * Math.max(0, Math.cos(Math.atan2(x, z) * FLUTES)) - 0.04 * valueNoise3(x * 6, y * 6, z * 6, seed);
    const head = broken && y > high / 2 - 0.001 ? 0.35 * x + 0.22 * (valueNoise3(x * 9, seed, z * 9, seed) - 0.5) : 0;
    at.setXYZ(i, x * flute, y + head, z * flute);
  }
  g.computeVertexNormals();
  return g;
}

/** What's left of a column: its base and as much of its shaft as stands. */
function stump(b: Blocks, H: HouseMats, high: number, seed: number): void {
  b.box(0.66, 0.12, 0.66, 0, 0, 0, H.dressed, weatheredStone(GREYS[seed % GREYS.length], seed));
  const base: [number, number][] = [[0.31, 0], [0.33, 0.04], [0.31, 0.09], [0.27, 0.1], [0.28, 0.14], [0.25, 0.17]];
  b.mesh(shapes.lathe(base.map(([x, y]) => new Vec2(x, y)), 32), H.dressed, weatheredStone(PALE_STONE, seed)).position.y = 0.12;
  const stone = weatheredStone(PALE_STONE, seed + 3, 0.8);
  b.mesh(shaft(high - 0.29, seed, true), H.dressed, (x, y, z, into) => stone(x, y + high / 2, z, into)).position.y = 0.29 + (high - 0.29) / 2;
}

/** The court built before the library. */
export function libraryCourt(yard: Yard, H: HouseMats): void {
  yard.lay('library flags', (b) => flags(b, H));
  for (const [k, s] of [-1, 1].entries()) {
    yard.stand('library owl', { x: s * OWLS.x, z: OWLS.z, turn: 0 }, (b) => owl(b, H, k));
    yard.stand('library wall', { x: s * (WALL.from + WALL.to) / 2, z: WALL.z, turn: 0 }, (b) => wing(b, H, s));
  }
  STUMPS.forEach(({ x, z, high }, k) => yard.stand('old column', { x, z, turn: k * 1.9 }, (b) => stump(b, H, high, 70 + k)));
  yard.stand('old column drum', DRUM, (b) => {
    const stone = weatheredStone(PALE_STONE, 91, 0.9);
    const drum = b.mesh(shaft(DRUM.long, 90, false), H.dressed, (x, y, z, into) => stone(x, y + 0.3, z, into));
    drum.rotation.z = Math.PI / 2;
    drum.position.y = SHAFT * 0.9;
  });
}
