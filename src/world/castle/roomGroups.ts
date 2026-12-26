// What fills the keep's rooms away from their walls, so none opens on bare boards: the kitchen's table of what goes up to
// the hall next, a saddle on its horse in the armoury, a table for callers in the Marshal's chamber, a trunk at the
// foot of every rider's bed with what each left on it, and the carpets under them.
import * as shapes from '../../engine/api/shapes/index.ts';
import { Vec3, type Node } from '../../engine/api/index.ts';
import { HALL, INSIDE } from '../../data/castleKeep';
import { rushMat } from './armouryWalls';
import { sideboard } from './casework';
import { folded } from './chamberPieces';
import { boots } from './clothing';
import { cabbage, cheese, loaf, pie } from './food';
import { chair, chest, roundTable, settle, table } from './furniture';
import { board, fine, framed } from './joinery';
import { add, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { passed, stood } from './place';
import { rug } from './rugs';
import { saddle } from './stable';
import { openSack } from './stores';
import { basket, bookPile, chamberstick, CUP, jug, openBook, vessel } from './wares';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI;
const INNER = HALL.half + INSIDE.thick, BETWEEN = INSIDE.thick / 2;
const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** a platter: its foot's ring, its rim's edge turned over, its well */
const PLATTER = [[0, 0.002], [0.082, 0.002], [0.084, 0], [0.094, 0], [0.097, 0.005], [0.134, 0.0145], [0.138, 0.018], [0.134, 0.021], [0.1, 0.0135], [0.088, 0.0095], [0, 0.0095]] as const;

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
  saddle(framed(node, 0, 1.04, 0), mats, mats.blue);
  fine(add(node, shapes.cylinder(0.05, 0.05, 0.035, 14), mats.steel, 0.46, 0.0175, 0.3));
}

/** A rider's trunk, by its number: a folded cloak on one, boots by another, a book and a cup on the next. */
function trunk(node: Node, mats: CastleMats, number: number): void {
  chest(node, mats, 0, 0, 0.78);
  const top = 0.5;
  if (number % 3 === 0) for (let k = 0; k < 2; k++) folded(node, mats, 0.4 - k * 0.03, 0.27, 0.03, top + k * 0.05, 0, 4, number % 2 ? mats.madder : mats.blanket);
  else if (number % 3 === 1) boots(node, mats, 0.56, 0.02, 0.38);
  else {
    bookPile(node, mats, -0.14, top, 0, 2, number + 5);
    vessel(node, CUP, 0.16, top, 0.04, mats.steel, 12);
  }
}

/** The rooms below, the ones with floor to spare. */
export function* groupsBelow(yard: Yard): Generator<void, void, undefined> {
  // --- the kitchen: what goes to the hall next, a mat where the baker stands, sacks by the sink ---
  stood(yard, 'servery', -8.6, 7.1, WEST, servery);
  passed(yard, "the baker's mat", -11.2, 5.02, 0, (node, mats) => rushMat(node, mats, 2.7, 0.8));
  stood(yard, 'open sacks', -7.15, 1.05, 0, (node, mats) => {
    openSack(node, mats, 0, 0, 0, 0.95, mats.canvas);
    openSack(node, mats, -0.08, 0, 0.62, 0.85, mats.straw);
  });
  yield;
  // --- the armoury: a saddle being mended, a mat inside the door ---
  stood(yard, 'saddle horse', -9.35, -3.5, 0.5, saddleHorse);
  passed(yard, 'rush mat', -8.0, -6.05, 0, (node, mats) => rushMat(node, mats, 1.9, 1.7));
  yield;
  // --- the Marshal's chamber: where she sat with whoever came, a book open on it still ---
  passed(yard, "the callers' carpet", 8.85, -1.95, 0, (node, mats) => rug(node, mats, 0, 0, 3.3, 2.3, 'madder'));
  stood(yard, "the callers' settle", 8.85, -BETWEEN, NORTH, (node, mats) => settle(node, mats, 1.7, mats.crimson));
  stood(yard, "the callers' table", 8.85, -1.75, 0, (node, mats) => {
    roundTable(node, mats, 0.46, 0.7);
    openBook(node, mats, 0.34, 0.24, -0.06, 0.7, 0.06, 0.4);
    chamberstick(node, mats, 0.2, 0.7, -0.2, 0.13);
    vessel(node, CUP, 0.27, 0.7, 0.12, mats.gold, 14);
  }, { one: true });
  stood(yard, "a caller's chair", 7.75, -2.35, 1.0, (node, mats) => chair(node, mats, 0, 0, 0), { one: true });
  yield;
  // --- the muniment room: a carpet from its door ---
  passed(yard, "the records' carpet", 8.3, 3.2, 0, (node, mats) => rug(node, mats, 0, 0, 2.6, 1.7, 'indigo'));
}

/** The rooms above, `beds` where the riders' stand along either wall (x). */
export function* groupsAbove(yard: Yard, beds: { north: readonly number[]; south: readonly number[] }): Generator<void, void, undefined> {
  const { mats } = yard;
  // --- the long room: a trunk at each bed's foot ---
  let number = 0;
  for (const x of beds.north) stood(yard, "a rider's trunk", x, -INSIDE.z + 2.42, 0, (node) => trunk(node, mats, number++));
  for (const x of beds.south) stood(yard, "a rider's trunk", x, -BETWEEN - 2.42, NORTH, (node) => trunk(node, mats, number++));
  yield;
  // --- the council's: wine for ten by the hall's wall, a carpet from the door ---
  stood(yard, "the council's sideboard", INNER, -8.6, EAST, (node) => sideboard(node, mats, 1.8));
  passed(yard, "the council's second carpet", 8.0, -3.3, 0, (node) => rug(node, mats, 0, 0, 2.5, 1.7, 'indigo'));
  yield;
  // --- the star room's: a settle under its chart, a carpet before it ---
  stood(yard, "the watcher's settle", INNER, 8.3, EAST, (node) => settle(node, mats, 1.6, mats.velvet));
  passed(yard, "the settle's carpet", 8.02, 8.55, EAST, (node) => rug(node, mats, 0, 0, 2.5, 1.5, 'madder'));
}
