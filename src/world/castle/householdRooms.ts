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
import { boots, cloakPegs, hat } from './clothing';
import { wallShelf } from './comforts';
import { herbs } from './food';
import { chest, cot, press, stool, table } from './furniture';
import { tapestry } from './hangings';
import { board, fine, framed, turned } from './joinery';
import type { Shell } from './keep';
import { add, at, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { buildPiece, hungOn, passed, stood } from './place';
import { rug } from './rugs';
import { rushMat } from './rushMat';
import { basket, chamberstick, mug, sheetOf, shield, vessel } from './wares';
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

/** A boat whittled out of a block, a mast and a rag of sail to it. */
function toyBoat(node: Node, mats: CastleMats): void {
  const hull = add(node, shapes.capsule(0.05, 0.2, 5, 12).rotateZ(Math.PI / 2), mats.planks, 0, 0.045, 0);
  hull.scale.set(1, 0.85, 0.8);
  fine(board(node, 0.2, 0.008, 0.05, 0, 0.078, 0, mats.timber, { ease: 0.002 }));
  pole(node, V(0.02, 0.07, 0), V(0.02, 0.33, 0), 0.006, mats.timber, 6);
  fine(board(node, 0.16, 0.15, 0.004, 0.01, 0.14, 0.008, mats.canvas, { ease: 0.001 }));
  fine(board(node, 0.05, 0.03, 0.003, 0.05, 0.3, 0.004, mats.madder, { ease: 0 }));
}

/** A knight turned on a lathe, a hand high, painted in his side's colour. */
function knightAtArms(node: Node, mats: CastleMats, coat: CastleMats['blue']): void {
  vessel(node, [[0, 0], [0.05, 0], [0.05, 0.018], [0.03, 0.026], [0, 0.026]], 0, 0, 0, mats.timber, 14);
  vessel(node, [[0.034, 0], [0.026, 0.05], [0.034, 0.1], [0.02, 0.122], [0, 0.124]], 0, 0.026, 0, coat, 14);
  add(node, shapes.sphere(0.022, 12, 9), mats.steel, 0, 0.166, 0);
  pole(node, V(0.045, 0.02, 0.01), V(0.045, 0.26, 0.01), 0.004, mats.planks, 5);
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
  // --- on their long walls: the nine riders over the lessons, the road north over their cloaks, what each has saved up ---
  hungOn(shell.above.between, 'the tapestry of the riders', -9.5, north, SOUTH, top, mats, (node) => tapestry(node, mats, 0, 3.3, 2.1, 1.62, 'riders'));
  hungOn(shell.above.between, 'the tapestry of the road', -9.6, south, NORTH, top, mats, (node) => tapestry(node, mats, 0, 3.42, 1.9, 1.24, 'map'));
  for (const [wall, turn] of [[north, SOUTH], [south, NORTH]] as const) {
    hungOn(shell.above.between, "the pages' shelf", west + 2.35, wall, turn, top, mats, (node) => wallShelf(node, mats, 2.0, 1.78, (shelf) => {
      if (turn === SOUTH) {
        hat(framed(shelf, -0.7, 0, 0), mats, mats.madder, 0);
        bookPile(shelf, mats, -0.2, 0, 0, 3, 31);
        toyBoat(framed(shelf, 0.45, 0, 0.01, 0.12), mats);
      } else {
        knightAtArms(framed(shelf, -0.62, 0, 0, 0.3), mats, mats.blue);
        knightAtArms(framed(shelf, -0.34, 0, 0.02, -0.5), mats, mats.madder);
        bookPile(shelf, mats, 0.15, 0, 0, 2, 22);
        hat(framed(shelf, 0.68, 0, 0), mats, mats.blue, 0);
      }
    }));
    hungOn(shell.above.between, "the garrison's shield", west + 2.35, wall, turn, top, mats, (node) => shield(node, mats, 0, 2.72, 0.04, 0.36, turn === SOUTH ? 'star' : 'bars'));
  }
  yield;
  passed(yard, "a page's boots", -8.75, south - 0.24, NORTH, (node) => boots(node, mats, 0, 0, 0.24));
  passed(yard, "the pages' rug", -8.9, (north + south) / 2 + 0.05, 0, (node) => rug(node, mats, 0, 0, 2.2, 1.1, 'madder'));
}

/** Nell's folding table, with the corner of the sheet she turns up. */
export function linenTable(yard: Yard, node: Node): Node {
  const { mats, group } = yard;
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
    pole(node, V(-wide / 2, y, z), V(wide / 2, y, z), 0.024, mats.timber, 10);
    for (const side of [-1, 1]) pole(node, V(side * (wide / 2 - 0.12), y, z), V(side * (wide / 2 - 0.12), high, 0), 0.009, mats.sack, 6);
  }
  // (either side as long as the other: its two borders at two heights read as one that broke off)
  for (const [x, z, broad, long, seed] of [[-0.5, -0.3, 0.9, 0.72, 3], [0.62, -0.3, 0.6, 0.5, 5], [-0.62, 0.3, 0.62, 0.56, 8], [0.42, 0.3, 0.95, 0.78, 11]] as const) {
    const hung = framed(node, x, 0, 0);
    overARail(hung, mats.woollen, y, z, 0.026, { wide: broad, front: long, back: long, folds: 3, deep: 0.022, seed, patch: HUNG_LINEN });
  }
}

/** The linen passage. Gives the corner of the sheet that Nell folds. */
export function* linenStorage(yard: Yard, shell: Pick<Shell, 'above' | 'ceiling'>): Generator<void, Node> {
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
  yield;
  const dried = new Node();
  dried.name = 'the airer';
  // (clear of the last press's cornice, and of the shelf on the wall behind it)
  dried.position.set(KEEP_PLACES.linen[0] + 0.55, top, north + 0.95);
  shell.ceiling.add(dried);
  buildPiece(dried, mats, node => airer(node, mats, 2.5, 3.9));
  yield;
  // --- on the bare end of the wall: what's to go back tonight, lavender drying under it, an apron to hand ---
  hungOn(shell.above.between, 'the linen shelf', -8.3, north, SOUTH, top, mats, (node) => {
    wallShelf(node, mats, 2.7, 2.12, (shelf) => {
      for (let k = 0; k < 4; k++) {
        const cloth = k === 2 ? 'blue' : 'linen';
        foldedUp(shelf, mats, cloth, 0.4, 0.22, 0.12 + (k % 2) * 0.05, 3, -1.08 + k * 0.47, 0, 0, (k % 3 - 1) * 0.03);
      }
      basket(shelf, mats, 0.98, 0, 0, mats.canvas, 0.62);
    });
    cloakPegs(node, mats, 2.3, 1.72, [mats.canvas, null, mats.blue, mats.canvas]);
    for (const x of [-1.2, 1.2]) herbs(node, mats, x, 1.94, 0.13, mats.leaf);
  });
  yield;
  const [x, z] = KEEP_PLACES.linen;
  const node = at(yard, 'linen table', x, z);
  buildPiece(node, mats, frame => {
    table(frame, mats, 1.7, 0.8, 0.86);
    linenThings(frame, mats, 0.86);
  });
  return node;
}
