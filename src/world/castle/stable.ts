// The stable against the ward's east wall: four stalls under thatch, each behind its half doors, and what a stable keeps
// about it: hay, water, saddles, a barrow.
import { Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { PLACES, STALL_WIDE, STALLS, WARD } from '../../data/castle';
import { mulberry, TAU } from '../../util';
import { standing, walkedPast } from '../solids';
import { Laid, newOutline, sawnOut } from './eased';
import { cage } from './fittings';
import { board, fine, framed, stud, strap, type Paint } from './joinery';
import { add, at, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { TEXEL } from './wallwork';
import { EAVES, leanTo } from './roofing';
import { Signs } from './signs';
import { cartWheel, shoe } from './smithy';
import { bucket } from './stores';
import { bent, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** a half door: how far off the ground, how high (m) */
const DOOR = { foot: 0.1, high: 1.0 };

/** A heap of loose straw or hay `wide` by `deep` and `high`, ragged at its edge, stalks stuck out of it. */
export function heap(node: Node, mats: CastleMats, wide: number, deep: number, high: number, x: number, y0: number, z: number, seed: number): Mesh {
  const rng = mulberry(seed);
  const [rings, round] = [5, 18];
  const laid = new Laid();
  const up = V(0, 1, 0);
  const lumps = Array.from({ length: round }, () => 0.86 + rng() * 0.26);
  let before: number[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    const share = ring / rings;
    const line = Array.from({ length: round + 1 }, (_, k) => {
      const angle = (TAU * k) / round;
      const out = share * (1 + (lumps[k % round] - 1) * share);
      const y = high * (Math.cos(share * Math.PI) * 0.5 + 0.5) * (0.85 + 0.3 * lumps[(k + ring * 5) % round] * (share > 0 && share < 1 ? 1 : 0.7));
      const [px, pz] = [(Math.sin(angle) * out * wide) / 2, (Math.cos(angle) * out * deep) / 2];
      return laid.corner(V(px, ring === rings ? 0 : y, pz), up, px * 1.3 + ring * 0.13, pz * 1.3 + share * 0.4);
    });
    if (before.length) for (let k = 1; k <= round; k++) laid.quad(before[k - 1], before[k], line[k], line[k - 1], up);
    before = line;
  }
  const made = laid.geometry();
  made.computeVertexNormals();
  const mound = add(node, made, mats.hay, x, y0, z);
  for (let k = 0; k < Math.round(wide * deep * 5) + 6; k++) {
    const [angle, r] = [rng() * TAU, 0.35 + rng() * 0.6];
    const [px, pz] = [(Math.sin(angle) * r * wide) / 2, (Math.cos(angle) * r * deep) / 2];
    const y = y0 + high * (Math.cos(r * Math.PI) * 0.5 + 0.5) * 0.95;
    fine(pole(node, V(x + px, y - 0.01, z + pz), V(x + px + (rng() - 0.5) * 0.24, y + 0.03 + rng() * 0.09, z + pz + (rng() - 0.5) * 0.24), 0.0045, mats.hay, 3));
  }
  return mound;
}

/** A truss of hay bound with two cords, its foot at y0. */
function truss(node: Node, mats: CastleMats, x: number, y0: number, z: number, turn: number, seed: number): void {
  const one = framed(node, x, y0, z, turn);
  const [wide, high, deep] = [1.12, 0.52, 0.7];
  board(one, wide, high, deep, 0, 0, 0, mats.hay, { ease: 0.07, texel: 1.3 });
  for (const side of [-0.3, 0.3]) board(one, 0.018, high + 0.012, deep + 0.012, side, -0.006, 0, mats.sack, { ease: 0.06 });
  const rng = mulberry(seed);
  for (let k = 0; k < 22; k++) {
    const end = k % 2 ? 1 : -1;
    const [y, dz] = [0.06 + rng() * (high - 0.1), (rng() - 0.5) * (deep - 0.12)];
    const from = k % 5 ? V(end * (wide / 2 - 0.01), y, dz) : V((rng() - 0.5) * wide * 0.8, high - 0.005, dz);
    const to = k % 5 ? V(end * (wide / 2 + 0.05 + rng() * 0.07), y + (rng() - 0.6) * 0.1, dz + (rng() - 0.5) * 0.1) : V(from.x + (rng() - 0.5) * 0.2, high + 0.05 + rng() * 0.06, dz);
    fine(pole(one, from, to, 0.0045, mats.hay, 3));
  }
}

/** A leaf of a stall's half door, hung at `hinge` (-1 its left side, 1 its right), its middle at x, against z = 0. */
function halfDoor(node: Node, mats: CastleMats, x: number, z: number, wide: number, hinge: number): void {
  const leaf = framed(node, x, DOOR.foot, z);
  const planks = 6;
  const each = wide / planks;
  for (let k = 0; k < planks; k++) board(leaf, each - 0.006, DOOR.high - 0.03 - ((k * 5) % 3) * 0.004, 0.032, (k - (planks - 1) / 2) * each, 0, 0, mats.planks, { ease: 0.007 });
  // (a lining behind them, or the sun comes through between as bright threads)
  board(leaf, wide - 0.02, DOOR.high - 0.06, 0.01, 0, 0.005, -0.02, mats.timber, { ease: 0 });
  const [low, high] = [0.13, DOOR.high - 0.22];
  for (const y of [low, high]) board(leaf, wide - 0.03, 0.12, 0.028, 0, y, 0.03, mats.timber, { ease: 0.007 });
  const [across, up] = [wide - 0.16, high - low - 0.12];
  const brace = framed(leaf, 0, (low + high + 0.12) / 2, 0.03);
  brace.rotation.z = -hinge * Math.atan2(up, across);
  board(brace, Math.hypot(across, up) - 0.07, 0.1, 0.027, 0, -0.05, 0, mats.timber, { ease: 0.007 });
  board(leaf, wide, 0.045, 0.1, 0, DOOR.high - 0.03, 0.008, mats.timber, { ease: 0.014 });
  for (const y of [low + 0.06, high + 0.06]) {
    const bar = framed(leaf, (hinge * wide) / 2, y, 0.044);
    bar.scale.set(1, 1.7, 1);
    strap(bar, 0.62, 0, 0, 0, -hinge, mats.iron);
    fine(add(leaf, shapes.cylinder(0.019, 0.019, 0.13, 8), mats.iron, (hinge * wide) / 2, y, 0.056));
  }
}

/** The wall between two stalls, along z from the wall to `deep`: planks to a rail, turned bars over them. */
function partition(node: Node, mats: CastleMats, x: number, deep: number): void {
  const [rows, rail] = [5, 1.38];
  for (let row = 0; row < rows; row++) board(node, 0.045, rail / rows - 0.006, deep - 0.3, x, 0.02 + (row * rail) / rows, deep / 2 - 0.05, mats.planks, { ease: 0.007 });
  board(node, 0.11, 0.075, deep - 0.28, x, rail + 0.01, deep / 2 - 0.05, mats.timber, { ease: 0.016 });
  board(node, 0.095, 0.07, deep - 0.28, x, 2.02, deep / 2 - 0.05, mats.timber, { ease: 0.016 });
  const bars = Math.round((deep - 0.6) / 0.3);
  for (let k = 0; k <= bars; k++) vessel(node, [[0.028, 0], [0.028, 0.04], [0.019, 0.07], [0.024, 0.28], [0.019, 0.49], [0.028, 0.52], [0.028, 0.56]], x, rail + 0.08, 0.25 + (k / bars) * (deep - 0.7), mats.timber, 6);
}

/** A stall's inside from its middle at x: its straw, its manger with the hay over it, a ring and a pail. */
function stallWithin(node: Node, mats: CastleMats, x: number, deep: number, k: number): void {
  heap(node, mats, STALL_WIDE - 0.3, deep - 0.8, 0.13, x, 0, deep / 2 - 0.1, 300 + k);
  const rack = framed(node, x - 0.78, 0, 0);
  // (the manger: a trough of boards on brackets)
  for (const [z, lean] of [[0.12, 0], [0.5, 0.22]] as const) {
    const side = framed(rack, 0, 0.78, z);
    side.rotation.x = lean;
    board(side, 0.98, 0.3, 0.03, 0, 0, 0, mats.planks);
  }
  board(rack, 0.98, 0.03, 0.4, 0, 0.79, 0.3, mats.planks);
  for (const side of [-1, 1]) {
    board(rack, 0.035, 0.32, 0.46, side * 0.48, 0.774, 0.3, mats.timber);
    fine(pole(rack, V(side * 0.4, 0.4, 0.04), V(side * 0.4, 0.78, 0.44), 0.03, mats.timber, 6));
  }
  fine(add(rack, shapes.sphere(0.2, 9, 5).scale(2, 0.32, 0.85), mats.hay, 0, 0.98, 0.31));
  // (the hayrack: raked bars between two rails, hay stuffed behind them)
  for (const [y, z] of [[1.32, 0.13], [1.94, 0.46]]) board(rack, 0.96, 0.055, 0.055, 0, y, z, mats.timber);
  for (let bar = 0; bar < 8; bar++) raked(rack, -0.42 + bar * 0.12, mats);
  const stuffed = add(rack, shapes.sphere(0.3, 11, 8), mats.hay, 0, 1.68, 0.24);
  stuffed.scale.set(1.5, 0.98, 0.62);
  const rng = mulberry(40 + k);
  for (let n = 0; n < 16; n++) {
    const px = (rng() - 0.5) * 0.8;
    fine(pole(rack, V(px, 1.85 + rng() * 0.08, 0.28), V(px + (rng() - 0.5) * 0.2, 2.02 + rng() * 0.12, 0.34 + rng() * 0.16), 0.005, mats.hay, 3));
    fine(pole(rack, V(px, 1.5 + rng() * 0.2, 0.36), V(px + (rng() - 0.5) * 0.1, 1.32 + rng() * 0.15, 0.44 + rng() * 0.1), 0.005, mats.hay, 3));
  }
  bucket(node, mats, x + 0.95, 0.02, 0.4);
}
/** One bar of a hayrack, at x. */
function raked(rack: Node, x: number, mats: CastleMats): void {
  fine(pole(rack, V(x, 1.35, 0.14), V(x, 1.95, 0.45), 0.015, mats.planks, 6));
}

/** A saddle over a beam along z, its seat's top about y 0: the blanket, the flaps, pommel and cantle, girth and stirrups. */
export function saddle(node: Node, mats: CastleMats, cloth: Paint): void {
  /** A skin over the beam: `long` along it, down to `down` either side, `lift` off the last. */
  const skin = (long: number, down: number, lift: number, material: Paint, seat: boolean): void => {
    const [along, across] = [10, 12];
    const laid = new Laid();
    let before: number[] = [];
    for (let row = 0; row <= along; row++) {
      const z = (row / along - 0.5) * long;
      const line = Array.from({ length: across + 1 }, (_, k) => {
        const side = (k / across) * 2 - 1;
        const reach = Math.abs(side);
        // (round over the beam, then hanging; the flaps cut round at their feet)
        const drop = reach ** 1.7 * down * (seat ? 1 - 0.35 * (Math.abs(z / long) * 2) ** 3 : 1);
        const x = Math.sign(side) * (0.05 + lift + 0.17 * Math.sqrt(reach)) * Math.min(1, reach * 4);
        const rise = seat ? (0.09 * Math.max(0, z / long * 2) ** 2.4 + 0.11 * Math.max(0, (-z / long) * 2) ** 2.4) * Math.max(0, 1 - reach * 2.6) : 0;
        const way = V(side * 1.4, 1.1 - reach, 0).normalize();
        return laid.corner(V(x, lift - drop + rise, z), way, z * 1.6, reach * down * 1.6);
      });
      if (before.length) for (let k = 1; k <= across; k++) laid.quad(before[k - 1], before[k], line[k], line[k - 1], V((k - 0.5) / across * 2 - 1, 0.4, 0));
      before = line;
    }
    const made = laid.geometry();
    made.computeVertexNormals();
    add(node, made, material);
  };
  skin(0.64, 0.42, 0.012, cloth, false);
  skin(0.52, 0.5, 0.03, mats.leather, true);
  for (const [z, high, lean] of [[0.25, 0.13, 0.2], [-0.26, 0.15, -0.3]]) {
    const arch = bent(node, [V(-0.13, -0.02, z), V(-0.09, high * 0.8, z + lean * 0.1), V(0, high, z + lean * 0.14), V(0.09, high * 0.8, z + lean * 0.1), V(0.13, -0.02, z)], 0.017, mats.leather, 12, 7);
    fine(arch);
  }
  for (const side of [-1, 1]) {
    const x = side * 0.265;
    fine(board(node, 0.006, 0.34, 0.028, x, -0.62, 0.05, mats.timber, { ease: 0 }));
    fine(bent(node, [V(x, -0.62, 0.05), V(x, -0.66, 0.0), V(x, -0.74, -0.012), V(x, -0.745, 0.05), V(x, -0.74, 0.112), V(x, -0.66, 0.1), V(x, -0.62, 0.05)], 0.007, mats.steel, 14, 5));
    stud(framed(node, x, -0.24, 0.05, (side * Math.PI) / 2), 0, 0, 0.004, 0.013, mats.gold);
  }
}

/** Two saddles on their trestle, a bridle and a collar hung at its end. */
function tack(node: Node, mats: CastleMats): void {
  pole(node, V(0, 0.96, -0.95), V(0, 0.96, 0.95), 0.06, mats.timber, 8);
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) pole(node, V(side * 0.36, 0, end * 0.9), V(side * 0.02, 0.98, end * 0.76), 0.035, mats.timber, 7);
    board(node, 0.5, 0.05, 0.04, 0, 0.36, end * 0.85, mats.timber);
  }
  board(node, 0.05, 0.06, 1.7, 0, 0.35, 0, mats.timber);
  saddle(framed(node, 0, 1.04, 0.42), mats, mats.blue);
  saddle(framed(node, 0, 1.04, -0.42), mats, mats.madder);
  bridle(framed(node, 0, 0.98, 1.0), mats);
}

/** A bridle hung from a peg against z = 0: its crown, its cheeks, the bit and the reins looped back up. */
function bridle(node: Node, mats: CastleMats): void {
  for (const side of [-1, 1]) {
    fine(bent(node, [V(0, 0.02, 0.03), V(side * 0.06, -0.03, 0.03), V(side * 0.075, -0.2, 0.026), V(side * 0.055, -0.36, 0.024)], 0.008, mats.leather, 9, 5));
    fine(add(node, shapes.torus(0.026, 0.005, 5, 11), mats.steel, side * 0.055, -0.385, 0.026));
    fine(bent(node, [V(side * 0.055, -0.41, 0.026), V(side * 0.1, -0.58, 0.03), V(side * 0.03, -0.68, 0.034), V(0, -0.69, 0.034)], 0.006, mats.leather, 9, 4));
  }
  fine(pole(node, V(-0.055, -0.385, 0.03), V(0.055, -0.385, 0.03), 0.007, mats.steel, 6));
  fine(bent(node, [V(-0.07, -0.1, 0.03), V(0, -0.125, 0.045), V(0.07, -0.1, 0.03)], 0.008, mats.leather, 7, 5));
  fine(bent(node, [V(-0.066, -0.27, 0.028), V(0, -0.3, 0.05), V(0.066, -0.27, 0.028)], 0.008, mats.leather, 7, 5));
  stud(node, 0, -0.118, 0.05, 0.012, mats.gold);
}

/** A coil of rope hung from a hook against z = 0. */
function coil(node: Node, mats: CastleMats): void {
  fine(bent(node, [V(0, 0.04, 0), V(0, 0.03, 0.07), V(0, 0.07, 0.1)], 0.008, mats.iron, 6, 5));
  for (let k = 0; k < 4; k++) {
    const loop = fine(add(node, shapes.torus(0.105 + k * 0.006, 0.011, 5, 18), mats.sack, (k - 1.5) * 0.006, -0.1 - k * 0.006, 0.03 + k * 0.014));
    loop.scale.y = 1.3;
  }
  fine(add(node, shapes.torus(0.03, 0.01, 5, 9).rotateX(Math.PI / 2), mats.sack, 0, -0.02, 0.05));
}

/** A stone trough hollowed out of one block on two bearers, water standing in it. Along z. */
function stoneTrough(node: Node, mats: CastleMats): void {
  const [wide, high, long, rim] = [0.66, 0.46, 1.8, 0.1];
  for (const end of [-1, 1]) board(node, wide + 0.06, 0.13, 0.26, 0, 0, end * 0.55, mats.trim, { ease: 0.03 });
  for (const side of [-1, 1]) {
    board(node, rim, high, long, side * (wide - rim) / 2, 0.117, 0, mats.trim, { ease: 0.026, texel: TEXEL });
    board(node, wide - rim * 1.6, high, rim, 0, 0.12, side * (long - rim) / 2, mats.trim, { ease: 0.026, texel: TEXEL });
  }
  board(node, wide - rim, 0.12, long - rim, 0, 0.124, 0, mats.trim, { ease: 0, texel: TEXEL });
  add(node, shapes.plane(wide - rim * 1.7, long - rim * 1.7).rotateX(-Math.PI / 2), mats.water, 0, 0.5, 0);
  // (a spout's stone at its end, a bucket on the ground by it)
  bent(node, [V(0, 0.72, -long / 2 - 0.16), V(0, 0.8, -long / 2 - 0.06), V(0, 0.77, -long / 2 + 0.08), V(0, 0.7, -long / 2 + 0.11)], 0.024, mats.iron, 9, 8);
  board(node, 0.34, 0.86, 0.22, 0, 0, -long / 2 - 0.17, mats.trim, { ease: 0.03 });
  bucket(node, mats, 0.05, 0, long / 2 + 0.28);
}

/** A wooden barrow of muck and straw, its fork stood in it. Its wheel to +z. */
function barrow(node: Node, mats: CastleMats): void {
  for (const side of [-1, 1]) {
    pole(node, V(side * 0.34, 0.56, -1.05), V(side * 0.13, 0.27, 0.72), 0.028, mats.timber, 7);
    pole(node, V(side * 0.3, 0, -0.42), V(side * 0.29, 0.44, -0.3), 0.027, mats.timber, 7);
    const wall = framed(node, side * 0.29, 0.42, -0.02, side * 0.12);
    wall.rotation.z = -side * 0.24;
    for (let row = 0; row < 2; row++) board(wall, 0.026, 0.17, 0.98, 0, row * 0.176, 0, mats.planks);
  }
  board(node, 0.5, 0.03, 0.98, 0, 0.42, -0.02, mats.planks).rotation.x = 0.15;
  const front = framed(node, 0, 0.36, 0.46);
  front.rotation.x = 0.42;
  for (let row = 0; row < 2; row++) board(front, 0.5 + row * 0.09, 0.19, 0.026, 0, row * 0.196, 0, mats.planks);
  const wheel = framed(node, 0, 0.23, 0.72, Math.PI / 2);
  wheel.scale.set(0.42, 0.42, 0.42);
  cartWheel(wheel, mats, 0.55);
  heap(node, mats, 0.72, 0.98, 0.3, 0, 0.6, 0.0, 77);
  const fork = framed(node, 0.08, 0.72, -0.12, 0.5);
  fork.rotation.x = -0.32;
  pole(fork, V(0, 0, 0), V(0, 1.12, 0), 0.015, mats.planks, 7);
  for (const side of [-1, 0, 1]) fine(bent(fork, [V(0, 0.02, 0), V(side * 0.07, -0.04, 0), V(side * 0.085, -0.16, 0.02), V(side * 0.08, -0.3, 0.05)], 0.0075, mats.steel, 8, 5));
}

/** The stable built, its horses to come (life.ts). */
export function stable(yard: Yard): void {
  const { mats, group } = yard;
  const [x, z] = PLACES.stable;
  const deep = WARD.half - x;
  const wide = STALLS.length * STALL_WIDE;
  const node = at(yard, 'stable', WARD.half, z, -Math.PI / 2);
  leanTo(node, mats, wide + 0.4, deep, 'thatch', STALLS.length + 1);
  const signs = new Signs(STALLS.map(({ name }) => name));
  // (its frame: the wall at z = 0, its front at +deep; along x, the stalls from north to south)
  STALLS.forEach((stall, k) => {
    const mid = stall.z - z;
    for (const side of [-1, 1]) halfDoor(node, mats, mid + side * 0.66, deep - 0.13, 1.3, side);
    // (the strip the second leaf shuts against)
    board(node, 0.07, DOOR.high - 0.05, 0.022, mid, DOOR.foot + 0.005, deep - 0.158, mats.timber, { ease: 0.005 });
    // (the latch: a bar through two staples, its ring)
    fine(board(node, 0.34, 0.05, 0.02, mid, 0.86, deep - 0.052, mats.iron, { ease: 0.004 }));
    for (const side of [-1, 1]) fine(board(node, 0.03, 0.085, 0.03, mid + side * 0.1, 0.843, deep - 0.05, mats.iron, { ease: 0.004 }));
    fine(add(node, shapes.torus(0.032, 0.006, 5, 12), mats.iron, mid + 0.15, 0.835, deep - 0.032));
    if (k) partition(node, mats, mid - STALL_WIDE / 2, deep);
    stallWithin(node, mats, mid, deep, k);
    signs.hang(node, stall.name, 0.86, mid, EAVES.high - 0.31, deep - 0.05);
    for (const side of [-1, 1]) fine(pole(node, V(mid + side * 0.36, EAVES.high - 0.17, deep - 0.04), V(mid + side * 0.36, EAVES.high - 0.08, deep - 0.04), 0.006, mats.iron, 5));
    // A shoe over each door, a bare hook for Lantern.
    if (stall.coat) shoe(node, mid - 0.58, EAVES.high - 0.07, deep - 0.05, 0.95, mats.gold);
    else fine(bent(node, [V(mid - 0.58, EAVES.high + 0.05, deep - 0.06), V(mid - 0.58, EAVES.high, deep - 0.01), V(mid - 0.58, EAVES.high + 0.03, deep + 0.02)], 0.007, mats.iron, 6, 5));
  });
  // (what hangs on the posts: a halter's rope, a lantern)
  for (let k = 0; k <= STALLS.length; k++) {
    const px = (k / STALLS.length - 0.5) * (wide + 0.1);
    if (k % 2) {
      cage(node, mats, px, 1.62, deep + 0.1);
      fine(bent(node, [V(px, 2.0, deep - 0.06), V(px, 2.06, deep + 0.04), V(px, 2.02, deep + 0.1)], 0.01, mats.iron, 7, 5));
    } else coil(framed(node, px, 1.62, deep - 0.055), mats);
  }
  // (its two ends, boarded up to the roof, each board's head sawn to its slope)
  const slope = EAVES.rise / deep;
  const under = (pz: number): number => EAVES.high + EAVES.rise / 2 + 0.13 - (pz - deep / 2 - 0.2) * slope - 0.066 * Math.hypot(1, slope);
  for (const side of [-1, 1]) {
    const end = side * (wide / 2 + 0.12);
    const boards = 14;
    for (let k = 0; k < boards; k++) {
      const pz = 0.12 + ((k + 0.5) / boards) * (deep - 0.35);
      const half = (deep - 0.35) / boards / 2 - 0.003;
      const sawn = newOutline();
      sawn.moveTo(-half, 0.03);
      sawn.lineTo(half, 0.03);
      sawn.lineTo(half, under(pz - half));
      sawn.lineTo(-half, under(pz + half));
      add(node, sawnOut(sawn, 0.035), mats.planks, end, 0, pz).rotation.y = Math.PI / 2;
    }
    for (const y of [0.3, 1.5]) board(node, 0.05, 0.14, deep - 0.4, end + side * 0.03, y, deep / 2 - 0.06, mats.timber);
  }
  walkedPast(node);
  // (its front as a body meets it: a row of circles, as its whole footprint is shut)
  const steps = Math.ceil((wide + 0.4) / 0.5);
  for (let k = 0; k <= steps; k++) {
    yard.obstacles.push({ x: x + 0.45, z: z + (k / steps - 0.5) * (wide + 0.2), r: 0.45, h: 2.3 });
  }
  for (const end of [-1, 1]) {
    for (let k = 1; k <= 5; k++) yard.obstacles.push({ x: x + 0.45 + k, z: z + end * (wide / 2 - 0.2), r: 0.45, h: 2.3 });
  }
  // --- hay for them, water, their saddles, and the barrow ---
  const hay = at(yard, 'hay', x - 0.2, z + wide / 2 + 0.78, 0.12);
  truss(hay, mats, -0.6, 0, 0, 0, 1);
  truss(hay, mats, 0.6, 0, 0.1, 0.05, 2);
  truss(hay, mats, 0, 0.52, 0.05, -0.06, 3);
  heap(hay, mats, 1.9, 0.8, 0.1, 0.1, 0, 0.12, 9);
  standing(hay, group, yard.obstacles);
  const trough = at(yard, 'water trough', x - 0.75, z - wide / 2 - 1.1, 0);
  stoneTrough(trough, mats);
  standing(trough, group, yard.obstacles);
  const saddles = at(yard, 'saddles', x + 2.1, z - wide / 2 - 1.05, Math.PI / 2);
  tack(saddles, mats);
  standing(saddles, group, yard.obstacles);
  const pushed = at(yard, 'barrow', x + 4.4, z - wide / 2 - 1.1, 2.2);
  barrow(pushed, mats);
  standing(pushed, group, yard.obstacles);
}
