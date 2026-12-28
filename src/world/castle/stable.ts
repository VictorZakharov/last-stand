// The stable against the ward's east wall: four stalls under thatch, each behind its half doors, and what a stable keeps
// about it: hay, water, saddles, a barrow.
import { valueNoise3 } from '../../core/patterns';
import { PLACES, STABLE_DEEP, STALL_WIDE, STALLS } from '../../data/castle';
import { Mesh, Node, Vec3, type Geometry } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { walkedPast } from '../solids';
import { Laid, newOutline, sawnOut } from './eased';
import { cage } from './fittings';
import { board, fine, framed, stud, strap } from './joinery';
import { add, nook, pole, stand, type Yard } from './kit';
import type { CastleMats } from './mats';
import { oatsAtDoor } from './oats';
import { EAVES, leanTo } from './roofing';
import { bridle, saddle } from './saddlery';
import { Signs } from './signs';
import { cartWheel, shoe } from './smithy';
import { bucket } from './stores';
import { TEXEL } from './wallwork';
import { bent, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** a half door: how far off the ground, how high (m) */
const DOOR = { foot: 0.1, high: 1.0 };

/** What's over an end's boards (its frame: the wall behind at -z): the frame it's nailed to, a shuttered window that lets
 *  the hay down its loft, and what hangs by it. `under` is how high the roof is over a spot along it, `tools` whether the
 *  fork and the rake hang on this one. */
function endWall(node: Node, mats: CastleMats, wide: number, under: (x: number) => number, tools: boolean): void {
  for (const y of [0.06, 1.42]) board(node, wide + 0.1, 0.13, 0.055, 0, y, 0.026, mats.timber, { ease: 0.012 });
  for (const x of [-wide / 2, 0, wide / 2]) board(node, 0.13, under(x) - (x ? 0.2 : 0.05), 0.06, x, 0.03, 0.032, mats.timber, { ease: 0.012 });
  for (const side of [-1, 1]) {
    const brace = framed(node, side * wide * 0.25, 0.805, 0.024);
    brace.rotation.z = side * Math.atan2(wide / 2 - 0.12, 1.2);
    board(brace, 0.1, Math.hypot(wide / 2 - 0.12, 1.2), 0.045, 0, -Math.hypot(wide / 2 - 0.12, 1.2) / 2, 0, mats.timber, { ease: 0.01 });
  }
  // --- the window ---
  const shutter = framed(node, wide * 0.25 * (tools ? 1 : -1), 1.62, 0.03);
  board(shutter, 0.6, 0.5, 0.03, 0, 0, -0.012, mats.dark, { ease: 0 });
  for (const side of [-1, 1]) {
    board(shutter, 0.07, 0.62, 0.06, side * 0.32, -0.06, 0.01, mats.timber, { ease: 0.01 });
    const leaf = framed(shutter, side * 0.29, 0.01, 0.03, side > 0 ? 0 : 0.62);
    for (let k = 0; k < 3; k++) board(leaf, 0.088, 0.48, 0.022, -side * (0.05 + k * 0.092), 0, 0, mats.planks, { ease: 0.004 });
    for (const y of [0.09, 0.36]) {
      fine(board(leaf, 0.25, 0.026, 0.008, -side * 0.13, y, 0.014, mats.iron, { ease: 0.003 }));
      for (const x of [0.04, 0.13, 0.22]) stud(leaf, -side * x, y + 0.013, 0.019, 0.008, mats.iron);
    }
  }
  for (const [y, over] of [[-0.075, 0.09], [0.5, 0.05]]) board(shutter, 0.71 + over, 0.075, 0.09, 0, y, 0.016, mats.timber, { ease: 0.012 });
  shoe(node, 0, 1.78, 0.07, 1.15, mats.iron);
  if (!tools) return;
  // --- the hay fork, the rake and a halter on their pegs ---
  const rail = -wide * 0.25;
  board(node, wide * 0.42, 0.08, 0.03, rail, 1.66, 0.04, mats.planks, { ease: 0.008 });
  for (const x of [-0.24, -0.08, 0.1, 0.27]) fine(pole(node, V(rail + x, 1.7, 0.05), V(rail + x, 1.72, 0.13), 0.011, mats.timber, 6));
  const fork = framed(node, rail - 0.16, 0, 0.1);
  fine(pole(fork, V(0, 0.3, 0), V(0, 1.78, 0), 0.0135, mats.planks, 7));
  for (const x of [-0.075, 0, 0.075]) fine(bent(fork, [V(0, 1.75, 0), V(x * 0.9, 1.82, 0), V(x, 1.92, 0.012), V(x * 1.05, 2.06, 0.03)], 0.006, mats.iron, 10, 5));
  const rake = framed(node, rail + 0.03, 0, 0.1);
  fine(pole(rake, V(0, 0.24, 0), V(0, 1.85, 0), 0.0125, mats.planks, 7));
  fine(board(rake, 0.4, 0.035, 0.03, 0, 1.84, 0, mats.timber, { ease: 0.008 }));
  for (let k = -4; k <= 4; k++) fine(pole(rake, V(k * 0.044, 1.85, 0.01), V(k * 0.044, 1.845, 0.085), 0.005, mats.timber, 5));
  coil(framed(node, rail + 0.3, 1.56, 0.075), mats);
}

/** A heap of loose straw or hay `wide` by `deep` and `high`, ragged at its edge, stalks stuck out of it. */
function heap(node: Node, mats: CastleMats, wide: number, deep: number, high: number, x: number, y0: number, z: number, seed: number): Mesh {
  const rng = mulberry(seed);
  const [rings, round] = [9, 40];
  const laid = new Laid();
  const up = V(0, 1, 0);
  const thrown = Array.from({ length: round }, () => 0.8 + rng() * 0.36);
  // (each eased by the two beside it, or its edge is a row of points)
  const lumps = thrown.map((out, k) => (thrown[(k + round - 1) % round] + out * 2 + thrown[(k + 1) % round]) / 4);
  /** the wisps it's thrown up in, 0 to 1, longer down the heap than round it */
  const tuft = (angle: number, share: number): number => valueNoise3(Math.sin(angle) * share * 9, Math.cos(angle) * share * 9, share * 3, seed);
  let before: number[] = [];
  for (let ring = 0; ring <= rings; ring++) {
    const share = ring / rings;
    const line = Array.from({ length: round + 1 }, (_, k) => {
      const angle = (TAU * k) / round;
      const out = share * (1 + (lumps[k % round] - 1) * share);
      const piled = high * (Math.cos(share * Math.PI) * 0.5 + 0.5) * (0.85 + 0.3 * lumps[(k + ring * 5) % round] * (share > 0 && share < 1 ? 1 : 0.7));
      // (never under the ground it lies on, which cut its edge into points)
      const y = Math.max(0.022, piled + high * 0.34 * (tuft(angle, share) - 0.5) * (1 - share ** 3));
      const [px, pz] = [(Math.sin(angle) * out * wide) / 2, (Math.cos(angle) * out * deep) / 2];
      return laid.corner(V(px, ring === rings ? 0 : y, pz), up, px * 1.3 + ring * 0.13, pz * 1.3 + share * 0.4);
    });
    if (before.length) for (let k = 1; k <= round; k++) laid.quad(before[k - 1], before[k], line[k], line[k - 1], up);
    before = line;
  }
  const made = laid.geometry();
  made.computeVertexNormals();
  const mound = add(node, made, mats.hay, x, y0, z);
  for (let k = 0; k < Math.round(wide * deep * 16) + 10; k++) {
    const [angle, r] = [rng() * TAU, Math.sqrt(rng()) * 0.96];
    const [px, pz] = [(Math.sin(angle) * r * wide) / 2, (Math.cos(angle) * r * deep) / 2];
    const y = y0 + high * (Math.cos(r * Math.PI) * 0.5 + 0.5) * 0.95;
    fine(pole(node, V(x + px, y - 0.01, z + pz), V(x + px + (rng() - 0.5) * 0.24, y + 0.03 + rng() * 0.09, z + pz + (rng() - 0.5) * 0.24), 0.0045, mats.hay, 3));
  }
  // (and what's trodden out from it, lying flat round its edge: without it the heap ended in a line, a mat cut to a shape)
  for (let k = 0; k < Math.round((wide + deep) * 22); k++) {
    const [angle, r] = [rng() * TAU, 0.9 + rng() * rng() * 0.3];
    const [px, pz] = [(Math.sin(angle) * r * wide) / 2, (Math.cos(angle) * r * deep) / 2];
    const [lies, half] = [angle + (rng() - 0.5) * 2.6, 0.07 + rng() * 0.09];
    const y = y0 + 0.012 + rng() * 0.02;
    fine(pole(node, V(x + px - Math.sin(lies) * half, y, z + pz - Math.cos(lies) * half), V(x + px + Math.sin(lies) * half, y + 0.004, z + pz + Math.cos(lies) * half), 0.005, mats.hay, 3));
  }
  return mound;
}

/** A smooth lump pulled about into hay, in wisps longer down it than across: by `by` at the most. */
function tousled(lump: Geometry, by: number, seed: number): Geometry {
  const { position } = lump.attributes;
  const middle = new Vec3();
  for (let k = 0; k < position.count; k++) {
    middle.set(position.getX(k), position.getY(k), position.getZ(k));
    const pulled = 1 + (by / Math.max(0.08, middle.length())) * (valueNoise3(middle.x * 26, middle.y * 9, middle.z * 26, seed) * 2 - 1.2);
    position.setXYZ(k, middle.x * pulled, middle.y * pulled, middle.z * pulled);
  }
  lump.computeVertexNormals();
  return lump;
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
    const to = k % 5 ? V(end * (wide / 2 + 0.05 + rng() * 0.07), y + (rng() - 0.6) * 0.1, dz + (rng() - 0.5) * 0.1) : V(from.x + (rng() - 0.5) * 0.2,
      high + 0.05 + rng() * 0.06, dz);
    fine(pole(one, from, to, 0.0045, mats.hay, 3));
  }
}

/** A leaf of a stall's half door, hung at `hinge` (-1 its left side, 1 its right), its middle at x, against z = 0. */
function halfDoor(node: Node, mats: CastleMats, x: number, z: number, wide: number, hinge: number): void {
  const leaf = framed(node, x, DOOR.foot, z);
  const planks = 6;
  const each = wide / planks;
  for (let k = 0; k < planks; k++) board(leaf, each - 0.006, DOOR.high - 0.03 - ((k * 5) % 3) * 0.004, 0.032, (k - (planks - 1) / 2) * each, 0, 0,
    mats.planks, { ease: 0.007 });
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
  for (let row = 0; row < rows; row++) board(node, 0.045, rail / rows - 0.006, deep - 0.3, x, 0.02 + (row * rail) / rows, deep / 2 - 0.05, mats.planks,
    { ease: 0.007 });
  board(node, 0.11, 0.075, deep - 0.28, x, rail + 0.01, deep / 2 - 0.05, mats.timber, { ease: 0.016 });
  board(node, 0.095, 0.07, deep - 0.28, x, 2.02, deep / 2 - 0.05, mats.timber, { ease: 0.016 });
  const bars = Math.round((deep - 0.6) / 0.3);
  for (let k = 0; k <= bars; k++) vessel(node, [[0.028, 0], [0.028, 0.04], [0.019, 0.07], [0.024, 0.28], [0.019, 0.49], [0.028, 0.52], [0.028, 0.56]], x,
    rail + 0.08, 0.25 + (k / bars) * (deep - 0.7), mats.timber, 6);
}

/** A stall's inside from its middle at x: its straw, its manger with the hay over it, a ring and a pail. */
function stallWithin(node: Node, mats: CastleMats, x: number, deep: number, k: number): void {
  heap(node, mats, STALL_WIDE - 0.3, deep - 0.7, 0.2, x, 0, deep / 2 - 0.1, 300 + k);
  const rack = framed(node, x - 0.78, 0, 0);
  // (the manger: a trough of boards on four legs, those by the wall going up to bear the rack)
  for (const [z, lean] of [[0.12, 0], [0.5, 0.22]] as const) {
    const side = framed(rack, 0, 0.78, z);
    side.rotation.x = lean;
    board(side, 0.98, 0.3, 0.03, 0, 0, 0, mats.planks);
  }
  board(rack, 0.98, 0.03, 0.4, 0, 0.79, 0.3, mats.planks);
  for (const side of [-1, 1]) {
    board(rack, 0.035, 0.32, 0.46, side * 0.48, 0.774, 0.3, mats.timber);
    board(rack, 0.07, 2.02, 0.07, side * 0.445, 0, 0.06, mats.timber, { ease: 0.012 });
    board(rack, 0.07, 0.78, 0.07, side * 0.445, 0, 0.45, mats.timber, { ease: 0.012 });
    fine(board(rack, 0.045, 0.07, 0.34, side * 0.445, 0.22, 0.255, mats.timber));
  }
  fine(add(rack, tousled(shapes.sphere(0.2, 18, 10).scale(2, 0.32, 0.85), 0.05, k), mats.hay, 0, 0.98, 0.31));
  // (the hayrack: raked bars between two rails, hay stuffed behind them)
  for (const [y, z] of [[1.32, 0.13], [1.94, 0.46]]) board(rack, 0.96, 0.055, 0.055, 0, y, z, mats.timber);
  for (let bar = 0; bar < 8; bar++) raked(rack, -0.42 + bar * 0.12, mats);
  add(rack, tousled(shapes.sphere(0.3, 24, 16).scale(1.5, 0.98, 0.62), 0.085, k + 7), mats.hay, 0, 1.68, 0.24);
  const rng = mulberry(40 + k);
  for (let n = 0; n < 30; n++) {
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

/** Two saddles on their trestle, a bridle and a collar hung at its end. */
function tack(node: Node, mats: CastleMats): void {
  pole(node, V(0, 0.96, -0.95), V(0, 0.96, 0.95), 0.06, mats.timber, 8);
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) pole(node, V(side * 0.36, 0, end * 0.9), V(side * 0.02, 0.98, end * 0.76), 0.035, mats.timber, 7);
    board(node, 0.5, 0.05, 0.04, 0, 0.36, end * 0.85, mats.timber);
  }
  board(node, 0.05, 0.06, 1.7, 0, 0.35, 0, mats.timber);
  saddle(framed(node, 0, 1.03, 0.42), mats, 'blue');
  saddle(framed(node, 0, 1.03, -0.42), mats, 'red');
  bridle(framed(node, 0, 0.98, 1.0), mats);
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
  add(node, shapes.plane(wide - rim * 1.7, long - rim * 1.7).rotateX(-Math.PI / 2), mats.pool, 0, 0.5, 0);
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
  for (const side of [-1, 0, 1]) fine(bent(fork, [V(0, 0.02, 0), V(side * 0.07, -0.04, 0), V(side * 0.085, -0.16, 0.02), V(side * 0.08, -0.3, 0.05)], 0.0075,
    mats.steel, 8, 5));
}

/** its roof's width and depth (m) */
export const STABLE_ROOF = [STALLS.length * STALL_WIDE + 0.4, STABLE_DEEP] as const;

/** The stable built, its horses to come (life.ts). */
export function stable(yard: Yard): void {
  const { mats } = yard;
  const here = nook(yard, PLACES.stable);
  const deep = STABLE_DEEP;
  const wide = STALLS.length * STALL_WIDE;
  const node = here.at('stable', 0, 0);
  oatsAtDoor(node, mats);
  here.keepOff(1.09, deep + 0.134, 0.164, 1.07);
  leanTo(node, mats, ...STABLE_ROOF, 'thatch', STALLS.length + 1);
  const signs = new Signs(STALLS.map(({ name }) => name), mats.stallSigns);
  // (its frame: the wall at z = 0, its front at +deep; along x, the stalls)
  STALLS.forEach((stall, k) => {
    const mid = stall.left;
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
    for (const side of [-1, 1]) fine(pole(node, V(mid + side * 0.36, EAVES.high - 0.17, deep - 0.04), V(mid + side * 0.36, EAVES.high - 0.08, deep - 0.04),
      0.006, mats.iron, 5));
    // A shoe over each door, a bare hook for Lantern.
    if (stall.coat) shoe(node, mid - 0.58, EAVES.high - 0.07, deep - 0.05, 0.95, mats.gold);
    else fine(bent(node, [V(mid - 0.58, EAVES.high + 0.05, deep - 0.06), V(mid - 0.58, EAVES.high, deep - 0.01), V(mid - 0.58, EAVES.high + 0.03,
      deep + 0.02)], 0.007, mats.iron, 6, 5));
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
    // (its ledges and a brace on the inside: bare, it was one blank sheet across the last stall)
    const inside = end + (side > 0 ? -0.024 : 0.059);
    for (const y of [0.42, 1.3, 2.05]) board(node, 0.045, 0.15, deep - 0.4, inside, y, deep / 2 - 0.05, mats.timber, { ease: 0.012 });
    const reach = deep - 0.62, brace = framed(node, inside, 0.93, deep / 2 - 0.05);
    brace.rotation.x = -Math.atan2(0.62, reach);
    board(brace, 0.034, 0.13, Math.hypot(0.62, reach), 0, -0.065, 0, mats.timber, { ease: 0.01 });
    const boards = 14;
    for (let k = 0; k < boards; k++) {
      const pz = 0.12 + ((k + 0.5) / boards) * (deep - 0.35);
      const half = (deep - 0.35) / boards / 2 - 0.006;
      const sawn = newOutline();
      sawn.moveTo(-half, 0.03);
      sawn.lineTo(half, 0.03);
      sawn.lineTo(half, under(pz - half));
      sawn.lineTo(-half, under(pz + half));
      add(node, sawnOut(sawn, 0.035), mats.planks, end, 0, pz).rotation.y = Math.PI / 2;
    }
    endWall(framed(node, end + side * 0.02, 0, deep / 2 - 0.06, (side * Math.PI) / 2), mats, deep - 0.4, (out) => under(deep / 2 - 0.06 - side * out), side > 0);
  }
  walkedPast(node);
  // (its front as a body meets it: a row of circles, as its whole footprint is shut)
  const steps = Math.ceil((wide + 0.4) / 0.5);
  for (let k = 0; k <= steps; k++) {
    here.keepOff((k / steps - 0.5) * (wide + 0.2), deep - 0.45, 0.45, 2.3);
  }
  for (const end of [-1, 1]) {
    for (let k = 1; k <= 5; k++) here.keepOff(end * (wide / 2 - 0.2), deep - 0.45 - k, 0.45, 2.3);
  }
  // --- hay for them, water, their saddles, and the barrow ---
  const hay = here.at('hay', wide / 2 + 0.7, deep - 0.75, Math.PI / 2 + 0.12);
  truss(hay, mats, -0.6, 0, 0, 0, 1);
  truss(hay, mats, 0.6, 0, 0.1, 0.05, 2);
  truss(hay, mats, 0, 0.52, 0.05, -0.06, 3);
  heap(hay, mats, 1.9, 0.8, 0.1, 0.1, 0, 0.12, 9);
  stand(yard, hay);
  const trough = here.at('water trough', wide / 2 + 0.9, deep + 1.0, Math.PI / 2 - 0.2);
  stoneTrough(trough, mats);
  stand(yard, trough);
  const saddles = here.at('saddles', -wide / 2 - 1.05, deep - 2.1, Math.PI);
  tack(saddles, mats);
  stand(yard, saddles);
  const pushed = here.at('barrow', -wide / 2 - 1.1, deep - 4.4, Math.PI / 2 + 2.2);
  barrow(pushed, mats);
  stand(yard, pushed);
}
