// The household's two rooms on the first floor, over the kitchen: the pages', four beds and the table they learn their letters
// at; and the linen passage, where Nell folds what's done, by the stair the maids come down.
// (The frame is ridersRooms.ts'.)
import { KEEP_PLACES, UPPER } from '../../data/castleKeep';
import { KEEP_ROOMS } from '../../data/castleRooms';
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { keepApart } from '../rooms';
import { standing } from '../solids';
import { bookPile, openBook } from './bound';
import { rack } from './casework';
import { linenThings } from './chamberPieces';
import { boots, cloakPegs } from './clothing';
import { chest, cot, press, stool, table } from './furniture';
import { board, fine, framed, turned } from './joinery';
import type { Shell } from './keep';
import { add, at, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { hungOn, passed, stood } from './place';
import { rug } from './rugs';
import { rushMat } from './rushMat';
import { basket, chamberstick, mug, sheetOf } from './wares';
import { foldedUp, HUNG_LINEN, overARail } from './woollens';

const EAST = Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
const { top } = UPPER;
const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A horse's head on a stick, ridden round the ward till its paint went: leant in a corner. */
function hobbyHorse(node: Node, mats: CastleMats): void {
  const leant = framed(node, 0, 0, 0);
  leant.rotation.x = -0.16;
  pole(leant, V(0, 0.02, 0), V(0, 0.98, 0), 0.015, mats.planks, 8);
  const head = framed(leant, 0, 0.98, 0, EAST);
  add(head, shapes.capsule(0.052, 0.16, 4, 10).rotateX(0.35), mats.madder, 0, 0.07, 0.01).scale.set(0.8, 1, 1.25);
  add(head, shapes.capsule(0.04, 0.12, 4, 10).rotateX(1.25), mats.madder, 0, 0.17, 0.1).scale.set(0.82, 1, 1);
  for (const side of [-1, 1]) {
    fine(add(head, shapes.cone(0.016, 0.06, 6), mats.madder, side * 0.022, 0.235, 0.02));
    fine(add(head, shapes.sphere(0.008, 7, 5), mats.dark, side * 0.035, 0.18, 0.085));
  }
  for (let k = 0; k < 6; k++) fine(add(head, shapes.sphere(0.022, 7, 5), mats.straw, 0, 0.03 + k * 0.034, -0.055 + k * 0.009));
}

/** Wooden swords stood in a cask of their own. */
function wasters(node: Node, mats: CastleMats): void {
  add(node, shapes.cylinder(0.19, 0.16, 0.46, 18, 1, true), mats.planks, 0, 0.23, 0);
  add(node, shapes.circle(0.17, 18).rotateX(-Math.PI / 2), mats.dark, 0, 0.3, 0);
  for (const y of [0.09, 0.37]) fine(add(node, shapes.torus(0.18 + y * 0.03, 0.009, 5, 22).rotateX(Math.PI / 2), mats.iron, 0, y, 0));
  for (let k = 0; k < 5; k++) {
    const one = framed(node, Math.sin(k * 1.7) * 0.07, 0.28, Math.cos(k * 1.7) * 0.07, k * 1.3);
    one.rotation.x = 0.1 + (k % 3) * 0.05;
    board(one, 0.034, 0.5, 0.013, 0, 0, 0, mats.lime, { ease: 0.004 });
    board(one, 0.16, 0.026, 0.026, 0, 0.5, 0, mats.planks, { ease: 0.006 });
    turned(one, 'short', 0.013, 0.13, 0, 0.525, 0, mats.planks, 8);
  }
}

/** The pages' room. */
export function* pagesRoom(yard: Yard, shell: Pick<Shell, 'above'>): Generator<void> {
  const { mats } = yard;
  const { west, north, south } = KEEP_ROOMS.pages;
  let k = 0;
  for (const x of [west + 1.13, west + 3.5]) {
    for (const z of [north + 0.55, south - 0.55]) {
      const number = k++;
      stood(yard, "a page's bed", x, z, EAST, (node) => cot(node, mats, number % 3 ? 'red' : 'blue', true));
    }
    passed(yard, "the pages' mat", x + 0.1, (north + south) / 2, 0, (node) => rushMat(node, mats, 1.9, 0.62));
  }
  // --- where they learn their letters: slates, a book between two, a candle ---
  yield;
  stood(yard, 'the lesson table', -9.5, north + 0.44, SOUTH, (node) => {
    table(node, mats, 2.1, 0.66, 0.74);
    openBook(node, mats, 0.36, 0.26, -0.12, 0.74, 0.02, 0.1);
    for (const [x, turn] of [[-0.72, 0.16], [0.44, -0.2]] as const) {
      const slate = framed(node, x, 0.74, 0.1, turn);
      board(slate, 0.3, 0.012, 0.22, 0, 0, 0, mats.timber, { ease: 0.004 });
      fine(board(slate, 0.26, 0.003, 0.18, 0, 0.0115, 0, mats.lead, { ease: 0 }));
      fine(board(slate, 0.007, 0.007, 0.08, 0.06, 0.0145, 0.02, mats.page, { ease: 0.002 })).rotation.y = 0.7;
    }
    bookPile(node, mats, 0.84, 0.74, -0.1, 3, 14);
    chamberstick(node, mats, 0.16, 0.74, -0.2, 0.12);
    mug(node, -0.42, 0.74, -0.2, mats.clay, 0.6);
    sheetOf(node, mats, 'letter', 0.16, 0.22, 0.16, 0.742, 0.12, -0.35);
  });
  for (const x of [-10.15, -8.95]) passed(yard, "a page's stool", x, north + 1.08, 0, (node) => stool(node, mats, 0, 0, 0.42));
  yield;
  hungOn(shell.above.between, "the pages' cloaks", -9.7, south, NORTH, top, mats, (node) => {
    cloakPegs(node, mats, 1.9, 1.72, [mats.blue, mats.blue, null, mats.blue]);
  });
  stood(yard, "the pages' chest", -10.1, south - 0.36, NORTH, (node) => chest(node, mats, 0, 0, 1.0));
  yield;
  stood(yard, 'wooden swords', -11.05, south - 0.36, 0, wasters, { one: true });
  passed(yard, 'the hobby horse', -8.1, south - 0.2, NORTH, hobbyHorse);
  yield;
  passed(yard, "a page's boots", -8.75, south - 0.24, NORTH, (node) => boots(node, mats, 0, 0, 0.24));
  passed(yard, "the pages' rug", -8.9, (north + south) / 2 + 0.05, 0, (node) => rug(node, mats, 0, 0, 2.2, 1.1, 'madder'));
}

/** Nell's folding table, with the corner of the sheet she turns up. */
function linenTable(yard: Yard): Node {
  const { mats, group } = yard;
  const [x, z] = KEEP_PLACES.linen;
  const node = at(yard, 'linen table', x, z);
  table(node, mats, 1.7, 0.8, 0.86);
  linenThings(node, mats, 0.86);
  // Leave a hand's breadth of hem over the rim for Nell to take from below.
  const hem = -0.25;
  foldedUp(node, mats, 'linen', 0.31, 0.46, 0.0135, 1, -0.155, 0.863, hem);
  const corner = new Node();
  corner.name = 'linen fold';
  corner.position.set(0, 0.88, hem);
  node.add(corner);
  foldedUp(corner, mats, 'linen', 0.285, 0.46, 0.0125, 1, 0.143, -0.014, 0);
  keepApart(corner);
  standing(node, group, yard.obstacles);
  return corner;
}

/** Sheets drying over two poles let down from the joists on cords, their hems over a head's height. */
function airer(node: Node, mats: CastleMats, wide: number, high: number): void {
  const y = 3.0;
  for (const z of [-0.3, 0.3]) {
    pole(node, V(-wide / 2, y, z), V(wide / 2, y, z), 0.016, mats.planks, 8);
    for (const side of [-1, 1]) pole(node, V(side * (wide / 2 - 0.12), y, z), V(side * (wide / 2 - 0.12), high, 0), 0.005, mats.sack, 4);
  }
  for (const [x, z, broad, long, seed] of [[-0.5, -0.3, 0.9, 0.72, 3], [0.62, -0.3, 0.6, 0.5, 5], [-0.62, 0.3, 0.62, 0.56, 8], [0.42, 0.3, 0.95, 0.78, 11]] as const) {
    const hung = framed(node, x, 0, 0);
    overARail(hung, mats.woollen, y, z, 0.018, { wide: broad, front: long, back: long * 0.85, folds: 4, deep: 0.04, seed, patch: HUNG_LINEN });
  }
}

/** The linen passage. Gives the corner of the sheet that Nell folds. */
export function* linenStorage(yard: Yard): Generator<void> {
  const { mats } = yard;
  const { west, north, south } = KEEP_ROOMS.linenPassage;
  passed(yard, "the linen's rug", KEEP_PLACES.linen[0], KEEP_PLACES.linen[1] - 0.95, 0, (node) => rug(node, mats, 0, 0, 2.7, 1.4, 'madder'));
  yield;
  for (const x of [west + 1.1, west + 3.0, west + 4.9]) {
    stood(yard, 'linen press', x, north, SOUTH, (node) => press(node, mats, 1.75, 2.3));
    yield;
  }
  // --- open shelves of what's in use, sheets over blankets ---
  stood(yard, 'linen shelves', -12.55, south, NORTH, (node) => rack(node, mats, 2.6, 0.5, [0.32, 0.86, 1.4, 1.9], (y, shelf) => {
    for (let k = 0; k < 5; k++) {
      const x = (k - 2) * 0.49;
      const cloth = shelf === 0 ? (k % 2 ? 'red' : 'blue') : 'linen';
      foldedUp(node, mats, cloth, 0.42, 0.36, 0.1 + ((k * 3 + shelf) % 3) * 0.05, 3 + ((k + shelf) % 3), x, y, 0.26, ((k + shelf) % 3 - 1) * 0.04);
    }
  }));
  yield;
  stood(yard, 'the wash basket', -7.75, south - 0.42, 0.2, (node) => basket(node, mats, 0, 0, 0, mats.canvas, 1.35), { one: true });
}

export function* linenPassage(yard: Yard, shell: Shell): Generator<void, Node> {
  const { mats } = yard;
  const { north } = KEEP_ROOMS.linenPassage;
  const dried = new Node();
  dried.name = 'the airer';
  dried.position.set(KEEP_PLACES.linen[0] - 0.1, top, north + 0.75);
  shell.ceiling.add(dried);
  airer(dried, mats, 2.5, 3.9);
  yield;
  return linenTable(yard);
}
