// Wren's mews: a slated frame open to the yard, the perches and the nesting boxes in it, her gloves and hoods on their
// pegs, and the block Needle sits on out before it (birds.ts puts her there).
import { PLACES } from '../../data/castle';
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { standing, walkedPast } from '../solids';
import { glove } from './clothing';
import { Laid, newOutline, sawnOut } from './eased';
import { board, fine, framed, stud, turned } from './joinery';
import { add, at, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { slates, SMALL_SLATE } from './roofing';
import { bent, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** the frame: how wide and deep, how high its plate stands before and behind (m) */
const FRAME = { wide: 3.6, deep: 1.75, front: 2.62, back: 2.18 };

/** A nesting box, its foot at y0: boards, an arched hole with a sill, a lid that lifts. */
function nest(node: Node, mats: CastleMats, x: number, y0: number): void {
  const [wide, high, deep] = [0.53, 0.44, 0.34];
  const front = newOutline();
  front.moveTo(-wide / 2, 0);
  front.lineTo(wide / 2, 0);
  front.lineTo(wide / 2, high);
  front.lineTo(-wide / 2, high);
  front.lineTo(-wide / 2, 0);
  const hole = newOutline();
  hole.moveTo(-0.11, 0.09);
  hole.lineTo(-0.11, 0.22);
  hole.absarc(0, 0.22, 0.11, Math.PI, 0, true);
  hole.lineTo(0.11, 0.09);
  hole.lineTo(-0.11, 0.09);
  front.holes.push(hole);
  const box = framed(node, x, y0, 0);
  add(box, sawnOut(front, 0.022, 7, 0.003), mats.planks, 0, 0, deep - 0.011);
  board(box, wide - 0.01, high, 0.012, 0, 0, 0.02, mats.dark, { ease: 0 });
  for (const side of [-1, 1]) board(box, 0.022, high, deep - 0.02, side * (wide / 2 - 0.011), 0, deep / 2 - 0.01, mats.planks, { ease: 0.004 });
  board(box, wide - 0.012, 0.022, deep - 0.01, 0, 0.004, deep / 2 - 0.005, mats.planks, { ease: 0.004 });
  const lid = framed(box, 0, high + 0.035, 0);
  lid.rotation.x = 0.13;
  board(lid, wide + 0.05, 0.024, deep + 0.09, 0, 0, deep / 2 + 0.03, mats.timber, { ease: 0.006 });
  board(box, 0.32, 0.026, 0.12, 0, 0.058, deep + 0.05, mats.timber, { ease: 0.006 });
  for (const side of [-1, 1]) fine(board(box, 0.05, 0.012, 0.012, side * 0.18, high - 0.02, deep + 0.012, mats.iron, { ease: 0 }));
  fine(add(box, shapes.sphere(0.1, 8, 5).scale(1, 0.4, 0.6), mats.hay, 0, 0.09, deep - 0.1));
}

/** A hawk's hood on its peg: two domed cheeks of leather, a plume on its crown. */
function hood(node: Node, mats: CastleMats, x: number, y: number, z: number, colour: 0 | 1 | 2): void {
  const leather = [mats.leather, mats.red, mats.blue][colour];
  fine(pole(node, V(x, y, z), V(x, y + 0.012, z + 0.09), 0.008, mats.timber, 6));
  const cap = framed(node, x, y - 0.02, z + 0.075);
  fine(vessel(cap, [[0.028, -0.02], [0.036, 0], [0.034, 0.022], [0.02, 0.042], [0, 0.048]], 0, 0, 0, leather, 10));
  for (let k = 0; k < 4; k++) fine(pole(cap, V(0, 0.045, 0), V(Math.cos(k * 1.6) * 0.022, 0.09, Math.sin(k * 1.6) * 0.022), 0.004, k % 2 ? mats.canvas : mats.red, 4));
  for (const side of [-1, 1]) fine(pole(cap, V(side * 0.026, -0.015, -0.01), V(side * 0.034, -0.085, 0), 0.0025, mats.leather, 3));
}

/** A lure: a pair of wings bound to a weighted pad, hung by its line. */
function lure(node: Node, mats: CastleMats, x: number, y: number, z: number): void {
  fine(pole(node, V(x, y, z), V(x, y + 0.012, z + 0.08), 0.008, mats.timber, 6));
  fine(pole(node, V(x, y + 0.005, z + 0.065), V(x, y - 0.3, z + 0.05), 0.004, mats.sack, 4));
  fine(board(node, 0.05, 0.11, 0.024, x, y - 0.41, z + 0.05, mats.leather, { ease: 0.008 }));
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const feather = fine(add(framed(node, x + side * 0.02, y - 0.33, z + 0.06), shapes.sphere(1, 6, 4).scale(0.016, 0.085 - k * 0.006, 0.004).translate(0,
        -0.08, 0), k % 2 ? mats.canvas : mats.leather));
      feather.rotation.z = side * (0.15 + k * 0.2);
    }
  }
}

/** The frame: four posts and their braces, the back boarded, the roof hung with slates. */
function frame(node: Node, posts: Node, mats: CastleMats): void {
  const { wide, deep, front, back } = FRAME;
  for (const x of [-1, 1]) {
    for (const [z, high] of [[-1, back], [1, front]] as const) {
      board(posts, 0.24, 0.1, 0.24, x * 1.7, 0, z * 0.8, mats.trim, { ease: 0.024 });
      board(posts, 0.13, high - 0.08, 0.13, x * 1.7, 0.09, z * 0.8, mats.timber, { ease: 0.016 });
      if (z > 0) bent(node, [V(x * 1.68, high - 0.6, 0.8), V(x * 1.55, high - 0.24, 0.8), V(x * 1.18, high - 0.02, 0.8)], 0.036, mats.timber, 6, 7);
    }
    const rail = framed(node, x * 1.7, (front + back) / 2, 0);
    rail.rotation.x = -Math.atan2(front - back, 1.6);
    board(rail, 0.1, 0.13, 2.1, 0, -0.03, 0.06, mats.timber, { ease: 0.012 });
  }
  for (const [z, high] of [[-0.8, back], [0.8, front]]) board(node, wide + 0.1, 0.12, 0.12, 0, high - 0.02, z, mats.timber, { ease: 0.012 });
  const planks = 16;
  for (let k = 0; k < planks; k++) board(node, 3.42 / planks - 0.006, back - 0.24, 0.032, ((k + 0.5) / planks - 0.5) * 3.42, 0.16, -0.84, mats.planks, { ease: 0.006 });
  for (const y of [0.3, 1.32]) board(node, 3.4, 0.09, 0.035, 0, y, -0.806, mats.timber);
  const long = deep + 0.62;
  const roof = framed(node, 0, back + 0.02, -1.08);
  roof.rotation.x = -Math.atan2(front - back, 1.6);
  roof.rotation.y = 0;
  // (its slates run down to the back: the head of it stands over the front)
  const over = framed(roof, 0, 0.12, long, Math.PI);
  for (let k = 0; k <= 5; k++) board(over, 0.07, 0.09, long - 0.05, (k / 5 - 0.5) * (wide + 0.1), -0.1, long / 2, mats.timber);
  board(over, wide + 0.44, 0.026, long, 0, -0.018, long / 2, mats.boards, { ease: 0 });
  slates(over, mats, wide + 0.5, long + 0.02, 12, SMALL_SLATE);
  for (const side of [-1, 1]) board(over, 0.035, 0.15, long + 0.02, side * (wide / 2 + 0.24), -0.09, long / 2, mats.timber);
  board(over, wide + 0.5, 0.14, 0.035, 0, -0.08, 0.01, mats.timber);
  board(over, wide + 0.52, 0.024, 0.2, 0, 0.04, 0.09, mats.iron, { ease: 0.004 });
}

/** The perches: two rails wound where they're gripped, jesses hung from them, straw under. */
function perches(node: Node, mats: CastleMats): void {
  for (const y of [1.05, 1.6]) {
    const rail = pole(node, V(-1.66, y, -0.25), V(1.66, y, -0.25), 0.04, mats.timber, 9);
    rail.name = 'perch';
    for (const side of [-1, 1]) {
      board(node, 0.07, 0.09, 0.62, side * 1.52, y - 0.12, -0.53, mats.timber);
      fine(pole(node, V(side * 1.52, y - 0.34, -0.79), V(side * 1.52, y - 0.09, -0.32), 0.022, mats.iron, 6));
    }
    for (let k = -2; k <= 2; k++) {
      const x = k * 0.62 + (y > 1.2 ? 0.2 : 0);
      if (Math.abs(x) > 1.4) continue;
      const wound = vessel(node, [[0.043, -0.13], [0.052, -0.12], [0.049, -0.08], [0.053, -0.04], [0.049, 0], [0.053, 0.04], [0.049, 0.08], [0.052, 0.12],
        [0.043, 0.13]], x, y, -0.25, k % 2 ? mats.sack : mats.leather, 10);
      wound.rotation.z = Math.PI / 2;
      fine(add(node, shapes.torus(0.018, 0.004, 4, 9), mats.gold, x + 0.05, y - 0.07, -0.21));
      for (const by of [0, 0.022]) fine(pole(node, V(x + 0.04 + by, y - 0.02, -0.205), V(x + 0.05 + by, y - 0.19, -0.2), 0.0035, mats.leather, 3));
    }
  }
  strewn(node, mats, 1.55, 0.62, -0.25);
}

/** Straw strewn under the perches: wisps lying every way, thick in the middle and thinning out on the earth. */
function strewn(node: Node, mats: CastleMats, wide: number, deep: number, z: number): void {
  const rng = mulberry(913);
  const laid = new Laid();
  const up = V(0, 1, 0);
  for (let k = 0; k < 420; k++) {
    const [angle, out] = [rng() * TAU, rng() ** 0.7];
    const [x, pz] = [Math.cos(angle) * out * wide, z + Math.sin(angle) * out * deep];
    const [turn, long] = [rng() * TAU, 0.07 + rng() * 0.12], half = 0.003 + rng() * 0.003;
    const y = 0.008 + (1 - out) * rng() * 0.04, tip = y + rng() * 0.022;
    const [dx, dz] = [Math.cos(turn), Math.sin(turn)];
    const corner = (end: number, side: number): number => laid.corner(V(x + dx * end * long - dz * side * half, end > 0 ? tip : y,
      pz + dz * end * long + dx * side * half), up, k * 0.037 + side * 0.01, end * 0.12);
    laid.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), up);
  }
  fine(add(node, laid.geometry(), mats.hay, 0, 0, 0));
}

/** The block: a turned post on a stone, its top bound in leather and studded, the ring her leash is tied to. Its top's at 1.1. */
function falconBlock(node: Node, mats: CastleMats): void {
  vessel(node, [[0.36, 0], [0.36, 0.05], [0.33, 0.075], [0.2, 0.09], [0, 0.09]], 0, 0, 0, mats.trim, 14);
  turned(node, 'pillar', 0.082, 0.84, 0, 0.09, 0, mats.timber, 12);
  vessel(node, [[0.05, 0.92], [0.12, 0.935], [0.165, 0.99], [0.172, 1.05], [0.168, 1.085], [0.15, 1.1], [0, 1.1]], 0, 0, 0, mats.leather, 18);
  fine(add(node, shapes.torus(0.171, 0.009, 5, 22).rotateX(Math.PI / 2), mats.gold, 0, 1.04, 0));
  for (let k = 0; k < 12; k++) stud(framed(node, 0, 0, 0, (TAU * k) / 12), 0, 1.075, 0.166, 0.007, mats.gold);
  fine(add(node, shapes.torus(0.034, 0.006, 5, 12), mats.iron, 0, 0.86, 0.075));
  fine(bent(node, [V(0, 0.83, 0.08), V(0.05, 0.6, 0.16), V(0.16, 0.22, 0.2), V(0.3, 0.1, 0.12), V(0.33, 0.085, -0.04)], 0.006, mats.leather, 12, 4));
}

/** The travelling box, its lid ajar on what she flies them with. */
function box(node: Node, mats: CastleMats): void {
  const [wide, high, deep] = [0.72, 0.36, 0.48];
  for (const side of [-1, 1]) {
    for (let row = 0; row < 2; row++) {
      board(node, wide, high / 2 - 0.004, 0.026, 0, 0.03 + (row * high) / 2, side * (deep / 2 - 0.013), mats.planks);
      board(node, 0.026, high / 2 - 0.004, deep - 0.06, side * (wide / 2 - 0.013), 0.03 + (row * high) / 2, 0, mats.planks);
    }
    for (const x of [-0.24, 0.24]) board(node, 0.045, high + 0.004, 0.01, x, 0.028, side * (deep / 2 + 0.004), mats.iron, { ease: 0.003 });
    fine(bent(node, [V(side * (wide / 2), 0.24, -0.09), V(side * (wide / 2 + 0.05), 0.2, -0.05), V(side * (wide / 2 + 0.05), 0.2, 0.05),
      V(side * (wide / 2), 0.24, 0.09)], 0.012, mats.sack, 8, 5));
  }
  board(node, wide - 0.04, 0.03, deep - 0.04, 0, 0.02, 0, mats.planks);
  const lid = framed(node, 0, high + 0.03, -deep / 2);
  lid.rotation.x = -0.75;
  board(lid, wide + 0.03, 0.028, deep + 0.03, 0, 0, deep / 2, mats.planks);
  for (const x of [-0.24, 0.24]) board(lid, 0.045, 0.01, deep + 0.036, x, 0.027, deep / 2, mats.iron, { ease: 0.003 });
  add(node, shapes.box(wide - 0.08, 0.01, deep - 0.08), mats.hay, 0, 0.27, 0);
  glove(node, mats, -0.14, 0.28, 0.06, 0.5, -1);
  fine(add(node, shapes.torus(0.07, 0.012, 5, 14).rotateX(Math.PI / 2), mats.sack, 0.17, 0.29, 0.02));
}

/** The mews built. */
export function mews(yard: Yard): void {
  const { mats, group } = yard;
  const [x, z] = PLACES.mews;
  const [mx, mz] = [x + 2.6, z - 2.9];
  const shed = at(yard, 'mews', mx, mz);
  const posts = at(yard, 'mews posts', mx, mz);
  frame(shed, posts, mats);
  for (const px of [-1.7, 1.7]) for (const pz of [-0.8, 0.8]) yard.obstacles.push({ x: mx + px, z: mz + pz, r: 0.1, h: 2.4 });
  walkedPast(posts);
  const boxes = framed(shed, 0, 0, -0.83);
  for (let k = -2; k <= 2; k++) nest(boxes, mats, k * 0.6, 1.68);
  board(boxes, 3.2, 0.05, 0.36, 0, 1.63, 0.18, mats.timber);
  perches(shed, mats);
  for (let k = 0; k < 5; k++) hood(shed, mats, -1.36 + k * 0.17, 1.4, -0.79, ([0, 1, 2, 0, 1] as const)[k]);
  lure(shed, mats, 0.95, 1.4, -0.79);
  lure(shed, mats, 1.22, 1.4, -0.79);
  standing(shed, group, yard.obstacles);
  const kept = at(yard, 'mews box', x + 3.7, z - 1.55, -0.3);
  box(kept, mats);
  standing(kept, group, yard.obstacles);
  const perch = at(yard, 'falcon block', x, z);
  falconBlock(perch, mats);
  yard.obstacles.push({ x, z, r: 0.24, h: 1.1 });
  walkedPast(perch);
}
