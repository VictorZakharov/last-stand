// What the great vault keeps on its floor (cellarWorks.ts): the hall's things put by till it feasts, its spare ring of
// candles, its carpets rolled; the carpenter's trestles with a board half sawn; the cart the cellars are filled by.
import { Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { candleBand } from './hallPieces';
import { board, fine, framed, stud, turned } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { rolledRug } from './rugs';
import { crate, sack } from './stores';
import { cartWheel } from './wheel';
import { bent, chain, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A ring of candles from the hall's beams set down on four blocks, its candles out of it, its chain coiled inside it. */
export function spareRing(node: Node, mats: CastleMats): void {
  const up = 0.3;
  for (let k = 0; k < 4; k++) {
    const block = framed(node, 0, 0, 0, ((k + 0.5) * TAU) / 4);
    board(block, 0.34, 0.14, 0.2, 0, 0, 0.95, mats.timber, { ease: 0.012 });
    board(block, 0.24, up - 0.14, 0.16, 0.02, 0.14, 0.95, mats.planks, { ease: 0.01 });
  }
  candleBand(node, mats, 0.95, up, 12, false);
  const turns = 3, points = turns * 12;
  const coil = Array.from({ length: points + 1 }, (_, k) => {
    const [angle, r] = [(k / 12) * TAU, 0.34 - (k / points) * 0.13];
    return V(Math.cos(angle) * r, 0.03 + (k / points) * 0.05, Math.sin(angle) * r);
  });
  for (let k = 0; k < points; k += 3) chain(node, mats, coil[k], coil[k + 3], 0.1);
  turned(framed(node, 0.02, 0.012, 0), 'finial', 0.09, 0.26, 0, 0, 0, mats.gold, 14);
}

/** An open box of new candles, in straw. */
export function candleBox(node: Node, mats: CastleMats): void {
  const [wide, high, deep] = [0.56, 0.22, 0.36];
  // (its floor lies inside its four sides)
  board(node, wide - 0.042, 0.02, deep - 0.042, 0, 0.024, 0, mats.planks);
  for (const side of [-1, 1]) {
    board(node, wide, high, 0.02, 0, 0.02, side * (deep / 2 - 0.01), mats.planks);
    board(node, 0.02, high, deep - 0.042, side * (wide / 2 - 0.012), 0.02, 0, mats.planks);
    board(node, 0.05, 0.018, deep - 0.01, side * wide * 0.3, 0, 0, mats.timber);
  }
  board(node, wide - 0.05, 0.1, deep - 0.05, 0, 0.04, 0, mats.straw, { ease: 0.03 });
  for (let k = 0; k < 14; k++) {
    const taper = framed(node, -0.2 + (k % 7) * 0.067, 0.152 + Math.floor(k / 7) * 0.033, (k % 2) * 0.012 - 0.006);
    taper.rotation.set(Math.PI / 2, 0, ((k * 5) % 7 - 3) * 0.02);
    fine(add(taper, shapes.cylinder(0.014, 0.017, 0.27, 8), mats.wax));
  }
}

/** The hall's carpets rolled and tied, three in the hollow of two bearers and one on top (they lie along x). */
export function carpetRolls(node: Node, mats: CastleMats): void {
  for (const x of [-0.7, 0.7]) board(node, 0.12, 0.09, 1.3, x, 0, 0, mats.timber, { ease: 0.012 });
  const long = 2.3;
  for (const [k, kind] of (['runner', 'madder', 'indigo'] as const).entries()) {
    rolledRug(framed(node, (k - 1) * 0.05, 0.09, (k - 1) * 0.39), mats, long - (k % 2) * 0.2, 0.19, kind);
  }
  rolledRug(framed(node, 0.04, 0.41, -0.19), mats, long - 0.35, 0.18, 'runner');
}

/** One sawing trestle, its top across z. */
function trestle(node: Node, mats: CastleMats, x: number): void {
  const one = framed(node, x, 0, 0);
  board(one, 0.11, 0.1, 0.86, 0, 0.6, 0, mats.timber, { ease: 0.01 });
  for (const z of [-0.33, 0.33]) {
    for (const side of [-1, 1]) {
      // (halved over each other where they cross at the top: in one plane, their faces flickered there)
      const leg = framed(one, side * 0.15, 0, z + side * 0.004);
      leg.rotation.z = side * 0.24;
      board(leg, 0.055, 0.64, 0.07, 0, 0, 0, mats.timber, { ease: 0.006 });
    }
    board(one, 0.3, 0.06, 0.035, 0, 0.22, z + 0.05, mats.planks);
  }
}

/** A board on two trestles sawn half through, the saw left in the cut, its dust under it. */
export function sawing(node: Node, mats: CastleMats): void {
  const [top, cut] = [0.7, 0.42];
  for (const x of [-0.72, 0.62]) trestle(node, mats, x);
  board(node, 2.5, 0.045, 0.34, 0.03, top, 0.06, mats.planks, { ease: 0.004 });
  board(node, 2.2, 0.04, 0.2, -0.1, top, -0.26, mats.timber, { ease: 0.004 });
  fine(board(node, 0.006, 0.002, 0.2, cut, top + 0.0455, 0.13, mats.dark, { ease: 0 }));
  const saw = framed(node, cut, top + 0.1, 0.3);
  saw.rotation.x = 0.5;
  board(saw, 0.004, 0.12, 0.74, 0, -0.06, 0, mats.forged, { ease: 0.001 });
  board(saw, 0.026, 0.17, 0.12, 0, -0.08, 0.42, mats.timber, { ease: 0.012 });
  // (the dust it has made, a few ends sawn off)
  const dust = add(node, shapes.sphere(0.3, 14, 6), mats.straw, cut, 0.004, 0.16);
  dust.scale.set(1, 0.16, 0.72);
  for (const [x, z, turn] of [[0.02, 0.42, 0.4], [0.22, 0.5, -0.7], [-0.2, 0.36, 1.2]] as const) {
    board(framed(node, x, 0, z, turn), 0.2, 0.045, 0.12, 0, 0, 0, mats.planks, { ease: 0.004 });
  }
}

/** The cellars' cart, tipped onto its legs: two wheels, a boarded bed, its shafts to +z, sacks and a crate on it. */
export function handcart(node: Node, mats: CastleMats): void {
  const [wide, long, up] = [0.86, 1.5, 0.52];
  for (let k = 0; k < 5; k++) board(node, wide / 5 - 0.008, 0.035, long, ((k - 2) * wide) / 5, up, 0, mats.planks);
  for (const z of [-0.62, 0, 0.62]) board(node, wide, 0.06, 0.07, 0, up - 0.06, z, mats.timber);
  board(node, wide + 0.12, 0.07, 0.08, 0, up - 0.13, -0.12, mats.timber);
  for (const side of [-1, 1]) {
    cartWheel(framed(node, side * (wide / 2 + 0.13), 0.42, -0.12, (side * Math.PI) / 2), mats, 0.42);
    board(node, 0.03, 0.2, long, side * (wide / 2 - 0.015), up + 0.035, 0, mats.planks);
    for (const z of [-0.6, 0, 0.6]) {
      board(node, 0.04, 0.3, 0.05, side * (wide / 2 + 0.02), up - 0.03, z, mats.timber);
      stud(framed(node, side * (wide / 2 + 0.041), 0, z, (side * Math.PI) / 2), 0, up + 0.16, 0, 0.01, mats.iron);
    }
    bent(node, [V(side * 0.36, up - 0.03, 0.4), V(side * 0.36, up, 1.0), V(side * 0.33, up + 0.06, 1.62)], 0.026, mats.timber, 8, 8);
    board(node, 0.055, up - 0.04, 0.06, side * 0.36, 0, 0.72, mats.timber);
  }
  fine(pole(node, V(-0.33, up + 0.055, 1.56), V(0.33, up + 0.055, 1.56), 0.018, mats.planks, 8));
  board(node, wide - 0.06, 0.2, 0.03, 0, up + 0.035, -long / 2 + 0.02, mats.planks);
  crate(node, mats, -0.02, up + 0.035, -0.36, 0.52, 0.06);
  for (const [x, z, size] of [[-0.2, 0.16, 0.86], [0.22, 0.2, 0.8], [0, 0.5, 0.72]] as const) sack(node, mats, x, up + 0.035, z, size);
}

/** The feasts' great pots: one upright, a lesser one in it, and their lids leaned on them. */
export function greatPots(node: Node, mats: CastleMats): void {
  const pot = (at: Node, r: number): void => {
    vessel(at, [[0, 0.05], [r * 0.7, 0.06], [r * 0.98, r * 0.42], [r, r * 0.95], [r * 1.07, r * 1.05], [r * 1.05, r * 1.1], [r * 0.95, r * 0.98],
      [r * 0.92, r * 0.44], [r * 0.6, 0.1], [0, 0.09]], 0, 0, 0, mats.cast, 26);
    for (let k = 0; k < 3; k++) {
      const leg = framed(at, 0, 0, 0, (k * TAU) / 3 + 0.4);
      board(leg, 0.05, 0.12, 0.05, 0, 0, r * 0.62, mats.cast, { ease: 0.01 });
    }
    for (const side of [-1, 1]) fine(add(at, shapes.torus(0.06, 0.012, 6, 14), mats.iron, side * r * 1.03, r * 0.86, 0));
  };
  pot(node, 0.42);
  const inner = framed(node, 0.03, 0.2, 0.02);
  inner.rotation.z = 0.12;
  pot(inner, 0.3);
  // (its foot out on the flags, its back against the greater one's rim, between the handles)
  const lean = 0.35, foot = 0.465 + 0.46 * Math.tan(lean);
  const lid = framed(framed(node, 0, 0, 0, 1.2), foot - 0.4 * Math.sin(lean), 0.4 * Math.cos(lean), 0);
  lid.rotation.z = lean - Math.PI / 2;
  vessel(lid, [[0, 0], [0.4, 0], [0.4, 0.012], [0.2, 0.05], [0.03, 0.06], [0.03, 0.1], [0, 0.105]], 0, 0, 0, mats.planks, 24);
}
