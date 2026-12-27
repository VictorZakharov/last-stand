// The rest of the cellars (data/castleCellars.ts): the castle's well under its vault, the great vault and what's laid by in
// it, the gaoler's room, and the three cells past him, where nobody has been shut in for years.
import { CELLAR_ROOMS, WELL } from '../../data/castleCellars';
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { standing } from '../solids';
import { brazier } from './armouryPieces';
import { poleArms } from './armouryWalls';
import { bookPile, openBook } from './bound';
import { rack } from './casework';
import { boots, cloakPegs } from './clothing';
import { wallShelf } from './comforts';
import { cheese, crock, herbs, loaf, onions } from './food';
import { chair, chest, cot, settle, stool, table } from './furniture';
import { hallBench } from './hallPieces';
import { tapestry } from './hangings';
import { board, fine, framed, turned } from './joinery';
import type { FloorShell } from './keep';
import { add, drum, pole, type Yard } from './kit';
import type { CastleMats } from './mats';
import { hungOn, passed, stood } from './place';
import { rug } from './rugs';
import { rushMat } from './rushMat';
import { keyBoard } from './smallRooms';
import { barrel, bucket, crate, openSack, sack } from './stores';
import { gateLeaf } from './treasuryPieces';
import { candleBox, carpetRolls, greatPots, handcart, sawing, spareRing } from './vaultStores';
import { basket, bent, candle, chamberstick, jug, mug, sconce, vessel } from './wares';
import { foldedUp } from './woollens';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;

/** The castle's well: a broad kerb of three courses, worn at its lip, the water dark in it, and the windlass over it. */
function greatWell(node: Node, mats: CastleMats): void {
  const rng = mulberry(41);
  const { r } = WELL;
  const stones = 17;
  for (let row = 0; row < 3; row++) for (let k = 0; k < stones; k++) {
    const face = framed(node, 0, 0, 0, (TAU * (k + row * 0.5)) / stones);
    board(face, (TAU * (r - 0.13)) / stones - 0.012 - rng() * 0.01, 0.236, 0.28, 0, row * 0.244 + (k % 2) * 0.0022, r - 0.15 + rng() * 0.016, mats.trim, { ease: 0.026 });
  }
  for (let k = 0; k < 14; k++) board(framed(node, 0, 0, 0, (TAU * k) / 14), (TAU * (r - 0.02)) / 14 - 0.008, 0.11, 0.4, 0, 0.73 + (k % 2) * 0.0022, r - 0.16, mats.trim, { ease: 0.032 });
  vessel(node, [[r - 0.3, 0], [r - 0.3, 0.74]], 0, 0, 0, mats.dark, 30);
  add(node, shapes.circle(r - 0.3, 30).rotateX(-Math.PI / 2), mats.pool, 0, 0.36, 0);
  // --- the windlass on its two posts, a crank at either end ---
  for (const side of [-1, 1]) {
    const x = side * (r - 0.14);
    board(node, 0.18, 1.22, 0.2, x, 0.84, 0, mats.timber, { ease: 0.016 });
    board(node, 0.24, 0.09, 0.62, x, 0.841, 0, mats.timber, { ease: 0.012 });
    for (const lean of [-1, 1]) bent(node, [V(x, 0.96, lean * 0.27), V(x, 1.22, lean * 0.17), V(x, 1.4, lean * 0.08)], 0.034, mats.timber, 6, 7);
    for (const y of [0.97, 1.92]) board(node, 0.194, 0.05, 0.214, x, y, 0, mats.iron, { ease: 0.005 });
    pole(node, V(side * (r - 0.04), 1.72, 0), V(side * (r + 0.13), 1.72, 0), 0.022, mats.iron, 8);
    bent(node, [V(side * (r + 0.12), 1.72, 0), V(side * (r + 0.15), 1.6, side * 0.12), V(side * (r + 0.14), 1.5, side * 0.24)], 0.02, mats.iron, 6, 7);
    turned(node, 'short', 0.032, 0.22, side * (r + 0.14), 1.5, side * 0.24, mats.planks, 9).rotation.z = -side * Math.PI / 2;
  }
  const roller = framed(node, 0, 1.72, 0);
  roller.rotation.z = Math.PI / 2;
  vessel(roller, [[0, -r + 0.24], [0.13, -r + 0.24], [0.14, -r + 0.32], [0.1, -r + 0.38], [0.1, r - 0.38], [0.14, r - 0.32], [0.13, r - 0.24], [0, r - 0.24]], 0, 0, 0, mats.planks, 16);
  const rope: [number, number][] = [[0.098, -0.32]];
  for (let k = 0; k < 21; k++) for (const [out, on] of [[0.106, 0], [0.12, 0.008], [0.126, 0.015], [0.12, 0.022]]) rope.push([out, -0.315 + k * 0.03 + on]);
  rope.push([0.098, 0.32]);
  vessel(roller, rope, 0, 0, 0, mats.sack, 14);
  pole(node, V(0.05, 1.2, 0.11), V(0.05, 1.72, 0.11), 0.014, mats.sack, 6);
  bucket(node, mats, 0.05, 0.78, 0.11);
}

/** A long trough of one stone, water in it, a spout of lead over its end. */
function trough(node: Node, mats: CastleMats, long: number): void {
  for (const side of [-1, 1]) board(node, 0.24, 0.24, 0.56, side * (long / 2 - 0.3), 0, 0.34, mats.rubble, { ease: 0.014 });
  board(node, long, 0.1, 0.62, 0, 0.24, 0.34, mats.trim, { ease: 0.016 });
  for (const z of [0.07, 0.61]) board(node, long, 0.32, 0.08, 0, 0.34, z, mats.trim, { ease: 0.016 });
  for (const side of [-1, 1]) board(node, 0.08, 0.318, 0.46, side * (long / 2 - 0.04), 0.34, 0.34, mats.trim, { ease: 0.016 });
  board(node, long - 0.16, 0.004, 0.46, 0, 0.56, 0.34, mats.pool, { ease: 0 });
}

/** The well room: the reason a castle can shut its gate. */
export function wellRoom(yard: Yard, shell: FloorShell): void {
  const { mats } = yard;
  const { west, east, north, south } = CELLAR_ROOMS.well;
  stood(yard, 'the well', WELL.x, WELL.z, 0, (node) => greatWell(node, mats), { one: true, h: 1.0 });
  passed(yard, 'the well mat', 0, WELL.z + 1.95, 0, (node) => rushMat(node, mats, 1.9, 0.9));
  stood(yard, 'the trough', west, -5.7, EAST, (node) => trough(node, mats, 2.5));
  passed(yard, 'the drawn water', west + 1.1, -4.3, 0, (node) => { for (const [x, z] of [[0, 0], [0.42, 0.12], [0.12, 0.44]]) bucket(node, mats, x, 0, z); });
  stood(yard, 'the pails', east, -5.7, WEST, (node) => rack(node, mats, 2.1, 0.46, [0.28, 0.86], (y) => {
    for (let k = 0; k < 4; k++) bucket(node, mats, -0.75 + k * 0.5, y, 0.24);
  }));
  for (const side of [-1, 1]) stood(yard, 'water by', side * 4.5, north + 0.46, 0, (node) => {
    for (const k of [-1, 0, 1]) barrel(node, mats, k * 0.76, 0, 1.05);
  });
  // (what the tide of the well has been, year by year, cut in a board)
  hungOn(shell.sides.north, 'the marks', 0, north, SOUTH, 0, mats, (node) => {
    board(node, 0.34, 1.5, 0.03, 0, 0.75, 0.015, mats.timber, { ease: 0.01 });
    for (let k = 0; k < 12; k++) fine(board(node, k % 4 ? 0.1 : 0.2, 0.014, 0.006, k % 4 ? -0.06 : -0.01, 0.84 + k * 0.115, 0.032, mats.trim, { ease: 0.001 }));
  });
  for (const x of [-2.05, 2.05]) hungOn(shell.sides.north, 'a sconce', x, north, SOUTH, 0, mats, (node) => sconce(node, mats, 0, 1.75));
  for (const x of [-3.4, 3.4]) hungOn(shell.inner.between, 'a sconce', x, south, NORTH, 0, mats, (node) => sconce(node, mats, 0, 1.75));
}

/** The hall's boards for a great feast, stood on their edges between posts, their trestles stacked by them. */
function feastBoards(node: Node, mats: CastleMats, long: number): void {
  for (const x of [-long / 2 + 0.35, long / 2 - 0.35]) {
    board(node, 0.1, 0.09, 0.98, x, 0, 0.5, mats.timber);
    for (const z of [0.05, 0.95]) board(node, 0.09, 1.12, 0.08, x, 0.09, z, mats.timber);
  }
  for (let k = 0; k < 6; k++) {
    const one = framed(node, (k % 3 - 1) * 0.05, 0.09, 0.2 + k * 0.1);
    one.rotation.x = -0.05;
    board(one, long - (k % 2) * 0.12, 0.86, 0.05, 0, 0, 0, k % 2 ? mats.planks : mats.timber);
  }
}

/** Timber laid up on brackets out of a wall: beams below, boards over them, poles on top. */
function timberStack(node: Node, mats: CastleMats, long: number): void {
  for (const x of [-long / 2 + 0.4, 0, long / 2 - 0.4]) {
    board(node, 0.13, 1.72, 0.12, x, 0, 0.06, mats.timber);
    for (const y of [0.1, 0.74, 1.3]) {
      board(node, 0.1, 0.11, 0.7, x, y, 0.46, mats.timber);
      const brace = framed(node, x, y - 0.02, 0.12);
      if (y > 0.5) { brace.rotation.x = 0.72; board(brace, 0.06, 0.06, 0.42, 0, -0.13, 0.12, mats.timber); }
    }
  }
  for (let k = 0; k < 3; k++) board(node, long - (k % 2) * 0.3, 0.2, 0.19, (k - 1) * 0.06, 0.21, 0.25 + k * 0.22, mats.timber, { ease: 0.012 });
  for (let k = 0; k < 9; k++) board(node, long - ((k * 5) % 4) * 0.11, 0.035, 0.27, ((k * 7) % 5 - 2) * 0.03, 0.85 + Math.floor(k / 2) * 0.039, 0.3 + (k % 2) * 0.3, mats.planks, { ease: 0.004 });
  for (let k = 0; k < 6; k++) pole(node, V(-long / 2 + 0.05 + (k % 3) * 0.06, 1.455 + Math.floor(k / 4) * 0.082, 0.22 + (k % 4) * 0.13 + Math.floor(k / 4) * 0.065), V(long / 2 - (k % 2) * 0.2, 1.455 + Math.floor(k / 4) * 0.082, 0.22 + (k % 4) * 0.13 + Math.floor(k / 4) * 0.065), 0.044, mats.bark, 8);
}

/** The cooper's place: a cask half raised in its hoops, its staves by it, his bench. */
function coopersCask(node: Node, mats: CastleMats): void {
  const staves = 16;
  for (let k = 0; k < staves; k++) {
    if (k === 5 || k === 6) continue;
    const one = framed(node, 0, 0, 0, (TAU * k) / staves);
    const at = (up: number): Vec3 => V(0, up, 0.25 + 0.055 * Math.sin(Math.PI * Math.min(1, up / 0.86)) + (up > 0.5 ? (up - 0.5) * 0.2 : 0));
    for (let part = 0; part < 4; part++) {
      const [from, to] = [at(part * 0.215), at((part + 1) * 0.215)];
      const piece = framed(one, 0, from.y, from.z);
      piece.rotation.x = Math.atan2(to.z - from.z, to.y - from.y);
      board(piece, 0.104 + 0.012 * Math.sin(part), from.distanceTo(to) + 0.003, 0.022, 0, 0, 0, k % 3 ? mats.planks : mats.timber, { ease: 0.002 });
    }
  }
  for (const [y, r] of [[0.09, 0.286], [0.3, 0.32]]) fine(vessel(node, [[r, -0.022], [r + 0.007, -0.02], [r + 0.007, 0.02], [r, 0.022]], 0, y, 0, mats.iron, 26));
}

/** The great vault. */
export function greatVault(yard: Yard, shell: FloorShell): void {
  const { mats } = yard;
  const { west, east, north, south } = CELLAR_ROOMS.vault;
  // --- the hall's own things, put by till it feasts ---
  stood(yard, 'the feast boards', west, 2.45, EAST, (node) => feastBoards(node, mats, 3.4));
  stood(yard, 'the feast benches', west + 0.4, 5.05, 0, (node) => {
    hallBench(node, mats, 1.5);
    const over = framed(node, 0.02, 0.97, 0.02);
    over.rotation.z = Math.PI;
    hallBench(over, mats, 1.44);
  });
  // --- the carpenter's timber down the east wall, the cooper's work where the light is ---
  stood(yard, 'the timber', east, 2.3, WEST, (node) => timberStack(node, mats, 5.0));
  passed(yard, "the cooper's mat", 0, 3.3, 0, (node) => rushMat(node, mats, 2.9, 1.7));
  stood(yard, "the cooper's cask", 0.75, 3.35, 0, (node) => coopersCask(node, mats), { one: true });
  passed(yard, "the cooper's staves", -0.95, 3.4, 0.35, (node) => {
    for (let k = 0; k < 14; k++) board(node, 0.86, 0.022, 0.1, ((k * 5) % 3 - 1) * 0.02, Math.floor(k / 4) * 0.026, (k % 4 - 1.5) * 0.112 + (Math.floor(k / 4) % 2) * 0.03, k % 3 ? mats.planks : mats.timber, { ease: 0.002 });
    for (const [k, r] of [0.27, 0.3, 0.32].entries()) fine(add(node, shapes.torus(r, 0.012, 5, 26).rotateX(Math.PI / 2), mats.iron, 0.06 - k * 0.05, 0.112 + k * 0.021, k * 0.03));
  });
  passed(yard, "the cooper's stool", 0.1, 2.75, 0, (node) => stool(node, mats, 0, 0, 0.4));
  stood(yard, "the carpenter's trestles", 3.85, 2.3, WEST, (node) => sawing(node, mats));
  // --- past the way across: the hall's spare ring, its carpets, its great pots, and the cart it all comes down by ---
  stood(yard, 'the spare ring', 0, 9.75, 0.2, (node) => spareRing(node, mats));
  stood(yard, 'the new candles', 1.5, 10.35, 0.5, (node) => {
    crate(node, mats, 0, 0, 0, 0.6);
    candleBox(framed(node, 0, 0.622, 0, 0.12), mats);
  });
  stood(yard, 'the rolled carpets', -4.05, 11.05, 0.05, (node) => carpetRolls(node, mats));
  stood(yard, 'the great pots', -3.95, 8.35, 0.3, (node) => greatPots(node, mats), { one: true });
  stood(yard, 'the handcart', 4.75, 10.6, NORTH + 0.22, (node) => handcart(node, mats));
  // --- where the stores are counted, in the middle of them: the tally book, a lantern's worth of candle, something to eat ---
  passed(yard, "the counting table's rug", 0, 5.2, 0, (node) => rug(node, mats, 0, 0, 2.6, 1.5, 'madder'));
  stood(yard, 'the counting table', 0, 5.2, 0, (node) => {
    table(node, mats, 1.6, 0.74, 0.78);
    openBook(node, mats, 0.4, 0.28, -0.1, 0.78, 0.06, 0.06, 'letter');
    chamberstick(node, mats, -0.6, 0.78, -0.12, 0.17);
    jug(node, 0.5, 0.78, -0.16, mats.clay, 0.7, 1.0);
    mug(node, 0.34, 0.78, 0.06, mats.pewter, 1.4);
    loaf(node, mats, 0.62, 0.78, 0.16, 0.4, 0.7);
  });
  passed(yard, "the counter's chair", 0, 5.95, NORTH, (node) => chair(node, mats, 0, 0, 0, mats.crimson));
  // --- meal and wool come up from the farms, by the way in from the well ---
  stood(yard, 'the sacks', 4.75, -1.75, 0.1, (node) => {
    for (const [x, z, size] of [[-0.75, 0, 1], [-0.12, -0.12, 0.95], [0.55, 0.02, 1], [-0.42, 0.52, 0.85]]) sack(node, mats, x, 0, z, size);
    openSack(node, mats, 0.24, 0, 0.55, 0.85, mats.bread);
    sack(framed(node, -0.42, 0.62, -0.05, 0.5), mats, 0, 0, 0, 0.8);
  });
  stood(yard, 'the wool', -4.3, -2.05, SOUTH, (node) => {
    for (const [k, x] of [-0.62, 0.12, 0.8].entries()) basket(node, mats, x, 0, (k % 2) * 0.16, [mats.canvas, mats.madder, mats.blue][k], 1.35);
  });
  for (const [x, z] of [[-2.2, 1.05], [2.05, 8.35]]) stood(yard, 'baskets by a column', x, z, x, (node) => {
    basket(node, mats, 0, 0, 0, x < 0 ? mats.red : mats.leaf, 1.25);
    basket(node, mats, 0.5, 0, 0.18, mats.bread, 1.0);
  });
  // --- casks and crates between the columns and along the south wall ---
  for (const [x, z, seed] of [[-2.75, 9.72, 0], [3.8, 8.8, 1], [3.8, 4.85, 2]]) stood(yard, 'casks by a column', x, z, seed * 0.7, (node) => {
    barrel(node, mats, 0, 0, 1);
    if (seed !== 1) barrel(node, mats, 0.02, 0.87, 0.86);
  }, { one: true });
  for (const x of [-4.4, 4.4]) stood(yard, 'the crates', x, south - 0.62, 0, (node) => {
    crate(node, mats, -0.62, 0, 0, 0.92, 0.04);
    crate(node, mats, 0.45, 0, 0.05, 0.86, -0.06);
    crate(node, mats, -0.5, 0.945, 0.04, 0.72, -0.14);
    if (x > 0) sack(node, mats, 0.5, 0.885, 0.05, 0.9);
    else crate(node, mats, 0.5, 0.885, 0.03, 0.56, 0.22);
  });
  stood(yard, 'the coffers', 0, south - 0.36, NORTH, (node) => { for (const [k, x] of [-1.25, 0, 1.25].entries()) chest(node, mats, x, 0, k === 1 ? 1.1 : 1.0, (k - 1) * 0.02); });
  stood(yard, 'the jars', west, 9.7, EAST, (node) => rack(node, mats, 2.0, 0.48, [0.3, 0.86, 1.36], (y, shelf) => {
    for (let k = 0; k < 4 + (shelf % 2); k++) crock(node, mats, -0.74 + k * (shelf % 2 ? 0.37 : 0.49), y, 0.24, 0.12 + (k % 2) * 0.02, 0.27 + ((k + shelf) % 3) * 0.04, (k + shelf) % 2 ? mats.glazed : mats.clay, k % 3 ? 'lid' : 'cloth');
  }));
  hungOn(shell.inner.between, 'a sconce', west, -2.05, EAST, 0, mats, (node) => sconce(node, mats, 0, 1.75));
  hungOn(shell.inner.between, 'a sconce', east, 8.2, WEST, 0, mats, (node) => sconce(node, mats, 0, 1.95));
  hungOn(shell.sides.south, 'a sconce', 0, south, NORTH, 0, mats, (node) => sconce(node, mats, 0, 1.75));
  hungOn(shell.sides.south, 'the garlands', 0, south, NORTH, 0, mats, (node) => {
    pole(node, V(-1.9, 2.32, 0.16), V(1.9, 2.32, 0.16), 0.026, mats.timber, 9);
    for (const side of [-1, 1]) pole(node, V(side * 1.7, 2.32, 0), V(side * 1.7, 2.32, 0.18), 0.014, mats.iron, 6);
    for (let k = 0; k < 9; k++) {
      const x = -1.66 + k * 0.415;
      if (Math.abs(x) < 0.2) continue;
      if (k % 2) onions(node, mats, x, 2.3, 0.16, 8 + (k % 3), k % 4 === 1 ? mats.madder : mats.bread);
      else herbs(node, mats, x, 2.3, 0.16, mats.leaf);
    }
  });
  void north;
}

/** The slate the cells' guests are written on: three lines, each rubbed out. */
function slate(node: Node, mats: CastleMats): void {
  board(node, 0.86, 0.62, 0.03, 0, 1.4, 0.015, mats.timber);
  board(node, 0.76, 0.52, 0.008, 0, 1.45, 0.031, mats.dark, { ease: 0.001 });
  for (let k = 0; k < 3; k++) {
    fine(board(node, 0.05, 0.05, 0.003, -0.31, 1.82 - k * 0.15, 0.0395, mats.lime, { ease: 0 }));
    fine(board(node, 0.42 - (k % 2) * 0.1, 0.01, 0.003, 0.0 - (k % 2) * 0.05, 1.84 - k * 0.15, 0.0395, mats.lime, { ease: 0 }));
  }
}

/** The gaoler's room. */
export function gaolersRoom(yard: Yard, shell: FloorShell): void {
  const { mats } = yard;
  const { west, east, north, south } = CELLAR_ROOMS.gaoler;
  passed(yard, "the gaoler's rug", 11.3, -9.0, 0, (node) => rug(node, mats, 0, 0, 3.2, 2.1, 'madder'));
  stood(yard, "the gaoler's table", 11.3, -9.0, 0, (node) => {
    table(node, mats, 1.7, 0.85, 0.78);
    openBook(node, mats, 0.44, 0.31, -0.3, 0.78, 0.1, 0.05, 'letter');
    loaf(node, mats, 0.35, 0.78, 0.12, 0.4, 0.8);
    cheese(node, mats, 0.11, 0.08, 0.62, 0.78, -0.1, 0.8);
    jug(node, 0.1, 0.78, -0.24, mats.clay, 0.7, 1.05);
    mug(node, -0.66, 0.78, 0.2, mats.pewter, 1.4);
    mug(node, 0.68, 0.78, 0.24, mats.clay, 0.2);
    chamberstick(node, mats, -0.6, 0.78, -0.2, 0.13);
  });
  for (const [x, z] of [[10.9, -9.76], [11.75, -8.26], [12.55, -9.05]]) passed(yard, "the gaoler's stool", x, z, 0, (node) => stool(node, mats, 0, 0));
  hungOn(shell.sides.north, 'the cells\' keys', 8.2, north, SOUTH, 0, mats, (node) => keyBoard(node, mats));
  hungOn(shell.sides.north, 'the slate', 11.3, north, SOUTH, 0, mats, (node) => slate(node, mats));
  hungOn(shell.sides.north, 'a sconce', 12.3, north, SOUTH, 0, mats, (node) => sconce(node, mats, 0, 1.9));
  stood(yard, 'the records chest', 9.75, north + 0.36, SOUTH, (node) => chest(node, mats, 0, 0, 1.0));
  stood(yard, "the gaoler's bed", 15.35, south - 1.06, NORTH, (node) => cot(node, mats, 'red'));
  // (by its head: beside it they were in his way as he lay down)
  passed(yard, "the gaoler's boots", 14.62, south - 0.3, NORTH + 0.25, (node) => boots(node, mats, 0, 0, 0.3));
  stood(yard, "the gaoler's locker", 13.95, south - 0.36, NORTH, (node) => chest(node, mats, 0, 0, 0.8));
  stood(yard, 'the brazier', 12.9, south - 0.95, 0, (node) => brazier(node, mats), { one: true });
  hungOn(shell.inner.between, "the gaoler's bills", 11.5, south, NORTH, 0, mats, (node) => poleArms(node, mats, 1.0, ['halberd', 'partisan', 'halberd']));
  // --- he has nobody to keep but himself: a settle in from the draught, his crocks and his books on a shelf, supper hung up ---
  stood(yard, "the gaoler's settle", east, -9.6, WEST, (node) => settle(node, mats, 1.5, mats.crimson));
  passed(yard, "the settle's rug", east - 1.25, -9.6, EAST, (node) => rug(node, mats, 0, 0, 1.9, 1.1, 'indigo'));
  hungOn(shell.sides.north, "the gaoler's shelf", 14.1, north, SOUTH, 0, mats, (node) => {
    wallShelf(node, mats, 2.0, 1.72, (shelf) => {
      for (const [k, x] of [-0.8, -0.55, -0.3].entries()) crock(shelf, mats, x, 0, 0, 0.09, 0.2 + (k % 2) * 0.05, k % 2 ? mats.clay : mats.glazed);
      bookPile(shelf, mats, 0.05, 0, 0, 3, 71);
      jug(shelf, 0.42, 0, 0, mats.pewter, 0.8, 1.0);
      mug(shelf, 0.68, 0, 0.03, mats.pewter, 0.3);
      mug(shelf, 0.84, 0, -0.02, mats.clay, 1.7);
    });
    for (const [k, x] of [-0.62, -0.2, 0.22, 0.64].entries()) {
      if (k % 2) herbs(node, mats, x, 1.56, 0.13, mats.leaf);
      else onions(node, mats, x, 1.58, 0.13, 7, mats.bread);
    }
  });
  hungOn(shell.sides.east, 'the tapestry of the hills', east, -9.6, WEST, 0, mats, (node) => tapestry(node, mats, 0, 2.75, 1.7, 1.1, 'hills'));
  hungOn(shell.inner.between, "the gaoler's cloak", west, -7.3, EAST, 0, mats, (node) => cloakPegs(node, mats, 1.1, 1.9, [mats.leather, null, mats.blue]));
}

/** The passage and its three cells: a bed made up for whoever the ale has beaten, onions, and brooms. */
export function cells(yard: Yard, shell: FloorShell): void {
  const { mats } = yard;
  const { gaol, cellNorth, cellMiddle, cellSouth } = CELLAR_ROOMS;
  // (their gates, the two leaves of each standing open into it)
  for (const room of [cellNorth, cellMiddle, cellSouth]) for (const side of [1, -1] as const) {
    // (hung with their wall, or from above they stood by themselves in the air)
    const gate = hungOn(shell.inner.between, 'a cell gate', room.west + 0.17, (room.north + room.south) / 2 - side * 0.98, EAST, 0, mats,
      (node) => gateLeaf(framed(node, 0, 0, 0, side * -Math.PI / 2), mats, 0.84, 1.98, side));
    standing(gate, yard.group, yard.obstacles);
  }
  // --- the passage ---
  stood(yard, 'the waiting bench', gaol.west + 0.26, -1.35, 0, (node) => hallBench(node, mats, 2.0));
  for (const z of [-3.3, 1.4]) hungOn(shell.inner.between, 'a sconce', gaol.west, z, EAST, 0, mats, (node) => sconce(node, mats, 0, 1.85));
  stood(yard, 'the blankets', 8.4, gaol.south, NORTH, (node) => rack(node, mats, 1.7, 0.48, [0.3, 0.8, 1.3], (y, shelf) => {
    for (const [k, x] of [-0.42, 0.42].entries()) foldedUp(node, mats, (k + shelf) % 2 ? 'blue' : 'red', 0.6, 0.38, 0.16, 3, x, y, 0.25);
  }));
  // --- the north cell: made up ---
  stood(yard, "the guest's bed", cellNorth.east - 1.06, cellNorth.north + 0.55, WEST, (node) => cot(node, mats, 'blue'));
  stood(yard, "the guest's table", cellNorth.east - 0.36, cellNorth.south - 0.45, WEST, (node) => {
    table(node, mats, 0.62, 0.5, 0.66);
    candle(node, mats, -0.16, 0.66, -0.08, 0.14);
    openBook(node, mats, 0.26, 0.19, 0.1, 0.66, 0.06, 0.2);
  });
  passed(yard, "the guest's mat", 13.2, -3.95, 0, (node) => rushMat(node, mats, 1.7, 0.8));
  hungOn(shell.sides.east, 'a tally', cellNorth.east, -3.95, WEST, 0, mats, (node) => {
    for (let k = 0; k < 14; k++) fine(board(node, k % 5 === 4 ? 0.14 : 0.012, k % 5 === 4 ? 0.012 : 0.11, 0.004, (k % 5 === 4 ? 0.05 : (k % 5) * 0.03) + Math.floor(k / 5) * 0.2 - 0.25, 1.32 + (k % 5 === 4 ? 0.05 : 0), 0.004, mats.lime, { ease: 0 }));
  });
  // --- the middle one: it's dry, so the cook has it ---
  stood(yard, 'the onions', cellMiddle.east, (cellMiddle.north + cellMiddle.south) / 2, WEST, (node) => {
    board(node, 2.3, 0.08, 0.08, 0, 1.92, 0.2, mats.timber);
    for (const side of [-1, 1]) {
      board(node, 0.09, 1.92, 0.09, side * 1.1, 0, 0.2, mats.timber);
      board(node, 0.11, 0.08, 0.36, side * 1.1, 0, 0.2, mats.timber, { ease: 0.015 });
      const brace = framed(node, side * 0.86, 1.62, 0.2);
      brace.rotation.z = side * 0.72;
      board(brace, 0.055, 0.6, 0.05, 0, -0.26, 0, mats.timber);
    }
    for (let k = 0; k < 7; k++) onions(node, mats, -0.93 + k * 0.31, 1.92, 0.2, 9 + (k % 3), k % 3 === 1 ? mats.madder : mats.bread);
  });
  stood(yard, 'the apples', 13.6, cellMiddle.north + 0.38, 0, (node) => {
    crate(node, mats, -0.95, 0, 0, 0.5, 0.08);
    basket(framed(node, -0.95, 0.52, 0), mats, 0, 0, 0, mats.red, 0.95);
    sack(node, mats, -0.32, 0, -0.02, 0.95);
    openSack(node, mats, 0.27, 0, 0.02, 0.86, mats.bread);
    barrel(node, mats, 0.95, 0.02, 0.85);
  });
  stood(yard, 'the greens', 13.35, cellMiddle.south - 0.38, 0, (node) => {
    basket(node, mats, -0.62, 0, 0.02, mats.leaf, 1.3);
    crate(node, mats, 0.05, 0, 0, 0.56, -0.06);
    sack(node, mats, 0.68, 0, 0, 0.82);
  });
  // --- the south one: brooms and pails ---
  stood(yard, 'the brooms', cellSouth.east, 1.65, WEST, (node) => {
    board(node, 1.9, 0.09, 0.06, 0, 1.3, 0.1, mats.timber);
    for (let k = 0; k < 5; k++) {
      const one = framed(node, -0.72 + k * 0.36, 0, 0.3);
      one.rotation.x = -0.12;
      pole(one, V(0, 0.34, 0), V(0, 1.52 + (k % 2) * 0.06, 0), 0.015, mats.planks, 7);
      vessel(one, [[0.1, 0], [0.085, 0.12], [0.045, 0.32], [0.028, 0.42], [0, 0.42]], 0, 0, 0, mats.straw, 11);
      for (const y of [0.3, 0.36]) fine(drum(one, 0.044 - (y - 0.3) * 0.2, 0.05 - (y - 0.3) * 0.2, 0.016, 0, y, 0, mats.sack, 10));
    }
  });
  stood(yard, 'the pails', 13.7, cellSouth.south - 0.35, 0, (node) => { for (const [k, x] of [-0.7, -0.2, 0.32, 0.8].entries()) bucket(node, mats, x, 0, (k % 2) * 0.08); });
  stood(yard, 'a stack of crates', 14.2, cellSouth.north + 0.42, 0, (node) => { crate(node, mats, 0, 0, 0, 0.7, 0.03); crate(node, mats, -0.85, 0, 0.02, 0.62, -0.05); crate(node, mats, -0.02, 0.725, 0, 0.54, 0.2); });
}
