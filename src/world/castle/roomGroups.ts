// What fills the keep's rooms away from their walls, so none opens on bare boards: the kitchen's table of what goes up to
// the hall next, a saddle on its horse in the armoury, a trunk at the foot of every rider's bed with what each left on it,
// and the carpets under them.
import { HALL, INSIDE } from '../../data/castleKeep';
import { Vec3, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { openHelm } from './armouryPieces';
import { planishing, scouringBarrel } from './armouryWork';
import { cabbage, cheese, loaf, pie } from './food';
import { settle, stool, table } from './furniture';
import { board, fine, framed } from './joinery';
import { add, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { passed, stood } from './place';
import { rug } from './rugs';
import { rushMat } from './rushMat';
import { saddle } from './saddlery';
import { openSack } from './stores';
import { ridersTrunk } from './trunks';
import { basket, chamberstick, CUP, jug, shield, sword, vessel } from './wares';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI;
const INNER = HALL.half + INSIDE.thick, BETWEEN = INSIDE.thick / 2;
const HALF_PI = Math.PI / 2;
const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** a platter: its foot's ring, its rim's edge turned over, its well */
const PLATTER = [[0, 0.002], [0.082, 0.002], [0.084, 0], [0.094, 0], [0.097, 0.005], [0.134, 0.0145], [0.138, 0.018], [0.134, 0.021], [0.1, 0.0135],
  [0.088, 0.0095], [0, 0.0095]] as const;

/** The table the hall's dishes wait on: pies, a ham on its platter, bread, trenchers in a stack, jugs and cups. */
function servery(node: Node, mats: CastleMats): void {
  const y = 0.82;
  table(node, mats, 2.0, 0.76, y);
  pie(node, mats, -0.78, y, 0.12, 0.15, 1);
  pie(node, mats, -0.47, y, -0.13, 0.13, 2);
  pie(node, mats, -0.4, y, 0.2, 0.12, 3);
  board(framed(node, 0.05, y, 0.1, 0.1), 0.5, 0.022, 0.3, 0, 0, 0, mats.planks, { ease: 0.008 });
  loaf(node, mats, -0.04, y + 0.022, 0.1, 0.5, 0.9);
  cheese(node, mats, 0.085, 0.07, 0.2, y + 0.022, 0.12, 0.9);
  for (let k = 0; k < 6; k++) vessel(node, PLATTER, 0.08 + (k % 2) * 0.004, y + k * 0.0135, -0.2 + (k % 3) * 0.003, k % 3 ? mats.pewter : mats.planks, 24);
  jug(node, 0.46, y, -0.16, mats.clay, 0.6, 1.05);
  jug(node, 0.68, y, -0.18, mats.pewter, -0.5, 1);
  for (let k = 0; k < 6; k++) vessel(node, CUP, 0.45 + (k % 3) * 0.13, y, 0.08 + Math.floor(k / 3) * 0.14, mats.steel, 12);
  // (under it, on its stretchers' board)
  board(node, 1.66, 0.025, 0.5, 0, 0.17, 0, mats.planks, { ease: 0.006 });
  basket(node, mats, -0.55, 0.195, 0, mats.bread, 1.05);
  for (const [x, z, r] of [[0.42, -0.08, 0.1], [0.62, 0.06, 0.09], [0.5, 0.12, 0.08]]) cabbage(node, mats, x, 0.195, z, r);
}

/** A saddle on its horse, the cloth it's rubbed with over the beam's end and the tin on the floor. */
function saddleHorse(node: Node, mats: CastleMats): void {
  pole(node, V(0, 0.96, -0.5), V(0, 0.96, 0.5), 0.06, mats.timber, 8);
  for (const end of [-1, 1]) {
    for (const side of [-1, 1]) pole(node, V(side * 0.34, 0, end * 0.48), V(side * 0.02, 0.98, end * 0.36), 0.034, mats.timber, 7);
    board(node, 0.46, 0.05, 0.04, 0, 0.34, end * 0.44, mats.timber);
  }
  board(node, 0.05, 0.06, 0.84, 0, 0.33, 0, mats.timber);
  saddle(framed(node, 0, 1.03, 0), mats, 'red');
  fine(add(node, shapes.cylinder(0.05, 0.05, 0.035, 14), mats.steel, 0.46, 0.0175, 0.3));
}

/** The rooms below, the ones with floor to spare. */
/** The armoury's mending: a shield with its straps off, a sword and two helms waiting for a rivet, and what they're put right with. */
function mendingTable(node: Node, mats: CastleMats): void {
  const top = 0.78;
  table(node, mats, 2.1, 0.86, top);
  const laid = framed(node, 0, top, 0);
  laid.rotation.x = -Math.PI / 2;
  shield(laid, mats, -0.62, 0.02, 0.02, 0.33, 'bars');
  sword(laid, mats, 0.16, 0.24, 0.016, -HALF_PI);
  openHelm(node, mats, 0.36, top, -0.2, 0.6);
  openHelm(node, mats, 0.7, top, -0.16, -0.4);
  // (rivets in a bowl, a hammer, a roll of strapping)
  vessel(node, [[0, 0], [0.045, 0], [0.075, 0.04], [0.07, 0.042], [0.04, 0.01], [0, 0.01]], 0.42, top, 0.2, mats.clay, 14);
  for (let k = 0; k < 9; k++) fine(add(node, shapes.sphere(0.009, 6, 4), mats.steel, 0.42 + Math.cos(k * 2.4) * 0.028, top + 0.017 + (k % 2) * 0.008, 0.2 + Math.sin(k * 2.4) * 0.028));
  pole(node, V(0.56, top + 0.022, 0.3), V(0.8, top + 0.022, 0.16), 0.012, mats.planks, 7);
  board(node, 0.036, 0.04, 0.1, 0.81, top + 0.002, 0.155, mats.forged, { ease: 0.004 });
  fine(add(node, shapes.torus(0.055, 0.016, 6, 16).rotateX(HALF_PI), mats.leather, 0.12, top + 0.016, -0.24));
  chamberstick(node, mats, -0.12, top, -0.27, 0.14);
}

export function* groupsBelow(yard: Yard): Generator<void, void, undefined> {
  // --- the kitchen: what goes to the hall next, a mat where the cook stands, sacks under the window ---
  stood(yard, 'servery', -8.65, 7.0, WEST, servery);
  passed(yard, "the baker's mat", -11.2, 5.02, 0, (node, mats) => rushMat(node, mats, 2.7, 0.8));
  stood(yard, 'open sacks', -15.58, 2.42, 0, (node, mats) => openSack(node, mats, 0, 0, 0, 0.95, mats.canvas));
  yield;
  // --- the armoury: a saddle being mended, a mat inside the door ---
  stood(yard, 'saddle horse', -9.3, -4.95, 0.5, saddleHorse);
  stood(yard, 'planishing stump', -12.75, -10.6, 0.4, planishing);
  stood(yard, 'scouring barrel', -11.1, -10.0, -0.2, scouringBarrel);
  passed(yard, 'rush mat', -7.75, -6.05, 0, (node, mats) => rushMat(node, mats, 1.7, 1.05));
  stood(yard, 'the mending table', -9.5, -8.75, EAST, mendingTable);
  passed(yard, "the mender's stool", -8.75, -8.45, 0, (node, mats) => stool(node, mats, 0, 0));
  yield;
  // --- the muniment room: a carpet from its door ---
  passed(yard, "the records' carpet", 8.1, 3.5, 0, (node, mats) => rug(node, mats, 0, 0, 2.6, 1.7, 'indigo'));
}

/** The rooms above, `beds` where the riders' stand along either wall (x). */
export function* groupsAbove(yard: Yard, beds: { north: readonly number[]; south: readonly number[] }): Generator<void, void, undefined> {
  const { mats } = yard;
  // --- the long room: a trunk at each bed's foot ---
  let number = 0;
  for (const x of beds.north) stood(yard, "a rider's trunk", x, -INSIDE.z + 2.42, 0, (node) => ridersTrunk(node, mats, number++));
  for (const x of beds.south) stood(yard, "a rider's trunk", x, -BETWEEN - 2.42, NORTH, (node) => ridersTrunk(node, mats, number++));
  yield;
  // --- the star room's: a settle under its chart, a carpet before it ---
  stood(yard, "the watcher's settle", INNER, 8.3, EAST, (node) => settle(node, mats, 1.6, mats.velvet));
  passed(yard, "the settle's carpet", 7.72, 8.35, EAST, (node) => rug(node, mats, 0, 0, 2.2, 1.15, 'madder'));
}
