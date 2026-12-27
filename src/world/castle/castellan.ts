// Isolde's table in the ward's north-west corner: the pass road's map, the ledger she writes in, the ward's keys, her
// chair behind it, a chest of rolls and the awning over it all; and the stores the last wagon brought, stacked by.
import { PLACES } from '../../data/castle';
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { keepApart } from '../rooms';
import { walkedPast } from '../solids';
import { starOf } from './arms';
import { bookPile, openBook } from './bound';
import { valance } from './drapery';
import { cage } from './fittings';
import { chair, chest, table } from './furniture';
import { board, fine, framed, stud, turned } from './joinery';
import { add, nook, pole, stand, type Yard } from './kit';
import type { CastleMats } from './mats';
import { registerRest } from './rest';
import { barrel, crate, sack } from './stores';
import { bent, rolls, sheetOf, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** Where the tools rest on the desk, in its frame. The ink and seal need a free hand's width between them. */
export const DESK = { top: 0.9, out: -0.1, ink: [0.7, 0.31], seal: [0.867, 0.415], wax: [0.865, 0.298] } as const;
const TOP = DESK.top;
const MAP = { x: -0.55, turn: 0.08 };
export const POINTER = { x: 0.038, y: 0.07, z: 0.45, length: 0.78, radius: 0.011 };
const road = Array.from({ length: 9 }, (_, k) => V(-0.36 + 0.09 * k, 0.008, 0.19 * Math.cos((k / 8) * 4)));
const route = new shapes.CatmullRom3(road).getSpacedPoints(18);

/** The road is drawn as 18 straight spans around the bends. Return a point in the desk frame. */
export function passRoad(fraction: number, point: Vec3): Vec3 {
  const along = fraction * (route.length - 1);
  const i = Math.min(route.length - 2, Math.floor(along));
  point.copy(route[i]).lerp(route[i + 1], along - i);
  const { x, z } = point;
  const c = Math.cos(MAP.turn), s = Math.sin(MAP.turn);
  return point.set(MAP.x + x * c + z * s, TOP + point.y, z * c - x * s);
}

/** A pointer laid across two rests on the reader's side of the chart. */
function mapPointer(node: Node, mats: CastleMats): void {
  const { x, y, z, length, radius } = POINTER;
  for (const at of [-0.67, -0.145]) {
    board(node, 0.047, y - 0.007, 0.05, at, TOP, z, mats.trim, { ease: 0.004 });
    for (const side of [-1, 1]) {
      board(node, 0.047, 0.012, 0.013, at, TOP + y - 0.007, z + 0.017 * side, mats.gold, { ease: 0.003 });
    }
  }
  const pointer = framed(node, x, TOP + y, z);
  pointer.name = 'map pointer';
  pointer.rotation.z = Math.PI / 2;
  pole(pointer, V(0, -0.071, 0), V(0, length - 0.01, 0), 0.007, mats.timber);
  pole(pointer, V(0, -0.064, 0), V(0, 0.067, 0), radius, mats.leather, 10);
  for (const end of [-0.068, 0.07]) pole(pointer, V(0, end, 0), V(0, end + 0.006, 0), 0.013, mats.gold);
  add(pointer, shapes.sphere(0.009, 8, 6), mats.gold, 0, length, 0);
  keepApart(pointer, true);
}

/** The ward's keys on their ring, lying on y. */
function keys(node: Node, mats: CastleMats, x: number, y: number, z: number): void {
  fine(add(node, shapes.torus(0.07, 0.006, 6, 20).rotateX(Math.PI / 2), mats.iron, x, y + 0.007, z));
  for (let k = 0; k < 5; k++) {
    const angle = 0.5 + k * 0.42;
    const key = framed(node, x + Math.cos(angle) * 0.07, y + 0.006, z + Math.sin(angle) * 0.07, -angle);
    const metal = k === 2 ? mats.gold : mats.iron;
    fine(add(key, shapes.torus(0.016, 0.0036, 5, 10).rotateX(Math.PI / 2), metal, 0.014, 0, 0));
    fine(pole(key, V(0.03, 0, 0), V(0.105 + (k % 2) * 0.02, 0, 0), 0.0035, metal, 5));
    for (const bit of [0, 0.014]) fine(board(key, 0.006, 0.004, 0.018 - bit * 0.4, 0.096 + (k % 2) * 0.02 - bit, -0.002, 0.009, metal, { ease: 0 }));
  }
}

/** What's on her table. */
function papers(node: Node, mats: CastleMats): void {
  // (the map of the pass, a weight at each corner)
  const map = framed(node, MAP.x, TOP, 0, MAP.turn);
  board(map, 0.95, 0.004, 0.7, 0, 0.0005, 0, mats.page, { ease: 0 });
  add(map, shapes.plane(0.94, 0.69).rotateX(-Math.PI / 2), mats.chart, 0, 0.0056, 0);
  for (const [x, z] of [[-0.42, -0.29], [0.42, -0.29], [-0.42, 0.29], [0.42, 0.29]]) {
    fine(vessel(map, [[0, 0], [0.034, 0], [0.036, 0.012], [0.02, 0.022], [0.012, 0.034], [0.018, 0.044], [0.01, 0.054], [0, 0.055]], x, 0.005, z, mats.gold, 12));
  }
  // The pass road in ink, and the red seals at either end.
  const line = bent(map, road, 0.0035, mats.timber, 18, 4);
  if (import.meta.env.DEV) {
    line.name = 'pass road';
    keepApart(line);
  }
  mapPointer(node, mats);
  for (const end of [road[0], road[8]]) fine(vessel(map, [[0, 0], [0.026, 0], [0.028, 0.005], [0.018, 0.009], [0, 0.007]], end.x, 0.006, end.z, mats.red, 10));
  const ledger = openBook(node, mats, 0.5, 0.36, 0.38, TOP, 0.2, 0, 'ledger');
  sheetOf(node, mats, 'letter', 0.2, 0.3, 0.88, TOP, -0.24, 0.3);
  const orders = sheetOf(node, mats, 'orders', 0.2, 0.3, DESK.wax[0], TOP, DESK.wax[1] - 0.09);
  const wax = vessel(node, [[0, 0], [0.034, 0], [0.036, 0.005], [0.032, 0.009], [0, 0.009]],
    DESK.wax[0], TOP + 0.002, DESK.wax[1], mats.red, 14);
  wax.name = 'sealing wax';
  keepApart(wax);
  const mark = add(node, starOf(0.019, 8, 0.42, 0.002).rotateX(-Math.PI / 2), mats.leather,
    DESK.wax[0], TOP + 0.011, DESK.wax[1]);
  mark.name = 'pressed star';
  mark.visible = false;
  keepApart(mark);
  if (import.meta.env.DEV) {
    ledger.name = 'gate returns';
    orders.name = 'duty orders';
    keepApart(ledger);
    keepApart(orders);
  }
  bookPile(node, mats, 0.16, TOP, -0.33, 3, 12);
  for (let k = 0; k < 9; k++) fine(add(node, shapes.cylinder(0.013, 0.013, 0.004, 10), k % 4 ? mats.gold : mats.steel, 0.45 + Math.cos(k * 2.4) * 0.008 * k,
    TOP + 0.002 + (k < 3 ? 0.004 * k : 0), -0.32 + Math.sin(k * 2.4) * 0.008 * k));
  // The working quill and seal return to these places between tasks.
  vessel(node, [[0, 0], [0.042, 0], [0.045, 0.012], [0.036, 0.05], [0.024, 0.058], [0.026, 0.066], [0.018, 0.066], [0.016, 0.05], [0, 0.048]], DESK.ink[0], TOP, DESK.ink[1],
    mats.iron, 14);
  vessel(node, [[0, 0], [0.026, 0], [0.03, 0.03], [0.022, 0.055], [0.027, 0.062], [0, 0.064]], 1.04, TOP, 0.06, mats.gold, 12);
  fine(add(node, shapes.cylinder(0.009, 0.009, 0.1, 7).rotateZ(Math.PI / 2), mats.red, 1.09, TOP + 0.009, 0.16)).rotation.y = 0.5;
  keys(node, mats, 1.067, TOP, 0.33);
  cage(node, mats, -1.08, TOP + 0.045, -0.36);
}

/** how far the awning's rails run under its cloth, clear of where it sags between them (m) */
const UNDER = 0.072;

/** The awning: a cloth sagging between four turned posts, scalloped along its edges, roped back to its pegs. */
function awning(node: Node, mats: CastleMats): void {
  const [half, front, back] = [1.95, 1.07, -1.47];
  /** the cloth's height at a point of it */
  const over = (x: number, z: number): number => {
    const [px, pz] = [x / half, (z + 0.2) / 1.27];
    return 2.48 - pz * 0.22 - 0.2 * (1 - px * px) * (1 - pz * pz);
  };
  for (const side of [-1, 1]) {
    for (const [z, high] of [[-1.35, over(1.8, -1.35)], [0.95, over(1.8, 0.95)]] as const) {
      board(node, 0.17, 0.09, 0.17, side * 1.8, 0, z, mats.trim, { ease: 0.02 });
      turned(node, 'pillar', 0.062, high - 0.1, side * 1.8, 0.08, z, mats.timber, 11);
      turned(node, 'finial', 0.05, 0.17, side * 1.8, high + 0.01, z, mats.gold, 10);
    }
    // (roped to the ground behind)
    const peg = V(side * 2.5, 0.12, -1.95);
    fine(pole(node, V(side * 1.8, over(1.8, -1.35), -1.35), peg, 0.009, mats.sack, 5));
    fine(pole(node, V(peg.x + side * 0.03, -0.05, peg.z - 0.03), V(peg.x - side * 0.02, 0.2, peg.z + 0.02), 0.018, mats.timber, 6));
    pole(node, V(side * 1.8, over(1.8, -1.35) - UNDER, -1.35), V(side * 1.8, over(1.8, 0.95) - UNDER, 0.95), 0.022, mats.timber, 7);
  }
  for (const z of [-1.35, 0.95]) pole(node, V(-1.8, over(1.8, z) - UNDER, z), V(1.8, over(1.8, z) - UNDER, z), 0.022, mats.timber, 7);
  const cover = shapes.plane(half * 2, front - back, 14, 10).rotateX(-Math.PI / 2);
  const { position } = cover.attributes;
  for (let k = 0; k < position.count; k++) position.setY(k, over(position.getX(k), position.getZ(k) - 0.2));
  cover.computeVertexNormals();
  add(node, cover, mats.blue, 0, 0, -0.2);
  // (seams sewn along it, a braid round it)
  for (const x of [-1.3, -0.65, 0, 0.65, 1.3]) fine(bent(node, Array.from({ length: 7 }, (_, k) => V(x, over(x, back + ((front - back) * k) / 6) + 0.004,
    back + ((front - back) * k) / 6)), 0.007, mats.straw, 8, 4));
  valance(node, mats, mats.blue, half * 2, 0.27, 0, over(0, front), front + 0.004);
  for (const side of [-1, 1]) {
    const edge = framed(node, side * half, 2.48, -0.2, (side * Math.PI) / 2);
    valance(edge, mats, mats.blue, front - back + 0.008, 0.27, 0, 0, 0.004, 0, (side * 0.44) / (front - back));
  }
  // (a cord and a tassel down each corner, where two valances meet)
  for (const side of [-1, 1]) for (const z of [back, front]) {
    const y = over(side * half, z);
    fine(pole(node, V(side * half, y + 0.012, z), V(side * half, y - 0.25, z), 0.013, mats.straw, 7));
    fine(add(node, shapes.sphere(0.024, 9, 7), mats.gold, side * half, y - 0.255, z));
    fine(add(node, shapes.cone(0.028, 0.11, 9), mats.straw, side * half, y - 0.315, z));
  }
  valance(node, mats, mats.blue, half * 2, 0.27, 0, over(0, back), back - 0.004, Math.PI);
  for (let k = 0; k <= 15; k++) {
    const x = -half + (k / 15) * half * 2;
    fine(add(node, shapes.cone(0.017, 0.07, 6), mats.straw, x, over(0, front) - 0.225, front + 0.012));
    fine(add(node, shapes.sphere(0.014, 6, 4), mats.gold, x, over(0, front) - 0.185, front + 0.012));
  }
}

/** The castellan's corner built. */
export function castellansTable(yard: Yard): void {
  for (const _ of tableSteps(yard)) { /* synchronous studio */ }
}

export function* tableSteps(yard: Yard): Generator<void> {
  const { mats } = yard;
  const here = nook(yard, PLACES.table);
  const desk = here.at('castellan table', 0, DESK.out);
  table(desk, mats, 2.5, 1.05, TOP);
  yield;
  papers(desk, mats);
  stand(yard, desk);
  yield;
  const seat = here.at('castellan chair', -0.22, -1.72, 0.34);
  chair(seat, mats, 0, 0, 0);
  registerRest(yard, seat, stand(yard, seat, { one: true }));
  yield;
  const mat = here.at('castellan carpet', 0, -0.75);
  board(mat, 3.0, 0.014, 2.0, 0, 0, 0, mats.carpet, { front: { u0: 0, u1: 1, v0: 0, v1: 1 }, ease: 0 });
  for (const side of [-1, 1]) for (let k = 0; k < 24; k++) fine(board(mat, 0.07, 0.006, 0.02, side * 1.53, 0.001, ((k + 0.5) / 24 - 0.5) * 1.96, mats.straw,
    { ease: 0 }));
  walkedPast(mat);
  const kept = here.at('castellan chest', -1.35, -1.35, 0.25);
  chest(kept, mats, 0, 0, 0.95, 0);
  stand(yard, kept);
  yield;
  const plans = here.at('castellan plans', 1.3, -1.25);
  vessel(plans, [[0, 0], [0.17, 0], [0.185, 0.02], [0.17, 0.05], [0.18, 0.22], [0.205, 0.4], [0.19, 0.41], [0.165, 0.22], [0, 0.2]], 0, 0, 0, mats.leather, 16);
  for (let k = 0; k < 6; k++) {
    const angle = k * 2.4;
    const roll = pole(plans, V(Math.cos(angle) * 0.06, 0.2, Math.sin(angle) * 0.06), V(Math.cos(angle) * 0.17, 0.72 + (k % 3) * 0.06, Math.sin(angle) * 0.17),
      0.026, mats.lime, 9);
    roll.castShadow = k < 3;
  }
  rolls(plans, mats, 0.05, 0, 0.42, 3, 0.4);
  stand(yard, plans);
  yield;
  const cover = here.at('awning', 0, -0.5);
  awning(cover, mats);
  for (const side of [-1, 1]) {
    here.keepOff(side * 1.8, -1.85, 0.1, 2.5);
    here.keepOff(side * 1.8, 0.45, 0.1, 2.2);
  }
  walkedPast(cover);
  yield;
  const goods = here.at('supplies', -4.6, 1.3, 0.2);
  crate(goods, mats, 0, 0, 0, 0.85);
  crate(goods, mats, 0.95, 0, 0.15, 0.72, 0.3);
  crate(goods, mats, 0.35, 0.874, 0.05, 0.62, -0.25);
  barrel(goods, mats, -0.75, 0.6, 0.95);
  stud(goods, 0, 0.5, 0.43, 0.01, mats.iron);
  stand(yard, goods);
  const flour = here.at('a sack of flour', -4.2, 2.2);
  sack(flour, mats, 0, 0, 0, 1.05);
  stand(yard, flour, { one: true });
}
