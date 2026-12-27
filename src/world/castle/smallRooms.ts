// The four small rooms of the keep's ground floor (data/castleRooms.ts): the bakery and the pantry between the kitchen and
// the armoury, and across the hall the guard room, with the treasury behind it. What each is for tells who goes there: the
// bread and the stores are reached from the kitchen alone, and nobody comes to the coin but past the guard.
import { HALL } from '../../data/castleKeep';
import { KEEP_ROOMS } from '../../data/castleRooms';
import { Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { openHelm } from './armouryPieces';
import { arms } from './arms';
import { bowRack, poleArms } from './armouryWalls';
import { openBook } from './bound';
import { ovenOf } from './breadOven';
import { breadRack, rack } from './casework';
import { boots, cloakPegs } from './clothing';
import { cheese, crock, loaf, pie } from './food';
import { chest, cot, stool, table } from './furniture';
import { board, fine, framed } from './joinery';
import type { Shell } from './dressing';
import { add, drum, pole, type Yard } from './kit';
import { bakingThings, hangingRail, tuns, workbench } from './kitchenPieces';
import { crockShelves, peelingBench, peels } from './kitchenWalls';
import type { CastleMats } from './mats';
import { hungOn, passed, stood } from './place';
import { warDrum } from './roomPieces';
import { rug } from './rugs';
import { rushMat } from './rushMat';
import { barrel, bucket, crate, openSack, sack } from './stores';
import { coins, gateLeaf, openCoffer, scales, strongShelves } from './treasuryPieces';
import { basket, casket, chamberstick, CUP, jug, sconce, shield, sword, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;

/** The trough the dough rises in, on its trestles: some of it showing past the cloth. */
function doughTrough(node: Node, mats: CastleMats): void {
  const [long, high] = [1.1, 0.72];
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) pole(node, V(side * 0.36, 0, end * 0.2), V(side * 0.3, high - 0.2, end * 0.1), 0.026, mats.timber, 7);
    board(node, 0.05, 0.07, 0.44, side * 0.3, high - 0.26, 0, mats.timber);
    board(node, 0.035, 0.24, 0.44, side * (long / 2 - 0.02), high - 0.2, 0, mats.planks);
    // (its sides lean out)
    const cheek = framed(node, 0, high - 0.2, side * 0.17);
    cheek.rotation.x = side * 0.2;
    board(cheek, long, 0.25, 0.03, 0, 0, 0, mats.planks);
  }
  board(node, long - 0.04, 0.03, 0.34, 0, high - 0.2, 0, mats.planks);
  const risen = add(node, shapes.sphere(1, 22, 10).scale(long / 2 - 0.08, 0.15, 0.17), mats.crumb, 0, high - 0.05, 0);
  risen.name = 'risen dough';
  const cloth = framed(node, -0.16, high + 0.052, 0);
  cloth.rotation.z = 0.04;
  board(cloth, 0.62, 0.014, 0.5, 0, 0, 0, mats.canvas, { ease: 0.005 });
  for (const side of [-1, 1]) fine(board(cloth, 0.62, 0.16, 0.012, 0, -0.155, side * 0.246, mats.canvas, { ease: 0.004 }));
}

/** The pantry's rack: rounds of cheese, a cut one among them, pies under their crusts and crocks tied down. */
function larder(node: Node, mats: CastleMats): void {
  rack(node, mats, 1.7, 0.46, [0.34, 0.76, 1.18, 1.6], (y, shelf) => {
    if (shelf === 2) {
      for (const [k, x] of [-0.56, -0.19, 0.19, 0.56].entries()) pie(node, mats, x, y, 0.24, 0.14, k + 2);
      return;
    }
    if (shelf === 0) {
      for (const [k, x] of [-0.6, -0.3, 0.02, 0.33, 0.62].entries()) {
        crock(node, mats, x, y, 0.24, 0.1 + (k % 3) * 0.012, 0.22 + (k % 2) * 0.07, k % 2 ? mats.glazed : mats.clay, k % 3 ? 'cloth' : 'lid');
      }
      return;
    }
    for (const [k, x] of [-0.58, -0.2, 0.2, 0.58].entries()) {
      cheese(node, mats, 0.15 + (k % 2) * 0.02, 0.11, x, y, 0.24, shelf === 3 && k === 2 ? 0.8 : 0);
      if ((k + shelf) % 2) cheese(node, mats, 0.12, 0.08, x + 0.01, y + 0.11, 0.24);
    }
  });
}

function* bakery(yard: Yard, shell: Shell): Generator<void> {
  const { mats } = yard;
  const { west, east, north, south } = KEEP_ROOMS.bakery;
  // (its back to the hall's wall, where the great hearth's chimney goes up)
  stood(yard, 'bakery oven', east - 0.72, -1.3, WEST, (node) => ovenOf(node, mats, KEEP_FLUE));
  yield;
  stood(yard, "the baker's bench", west + 0.43, -1.3, EAST, (node) => {
    workbench(node, mats, 2.5, 0.8, 0.9);
    bakingThings(node, mats, 0.9, true);
    // (the next batch shaped, on a floured board)
    board(framed(node, 0.12, 0.9, -0.2, 0.05), 0.72, 0.016, 0.34, 0, 0, 0, mats.planks, { ease: 0.005 });
    for (let k = 0; k < 8; k++) {
      const round = add(node, shapes.sphere(1, 12, 7).scale(0.062, 0.04, 0.062), mats.canvas, -0.12 + (k % 4) * 0.16, 0.945, -0.28 + Math.floor(k / 4) * 0.15);
      fine(round);
    }
  });
  hungOn(shell.inner.between, 'bakery peels', west, -1.3, EAST, 0, mats, (node) => peels(node, mats, 2.25));
  yield;
  stood(yard, 'bakery bread rack', -9.85, north, SOUTH, (node) => breadRack(node, mats, 2.1));
  stood(yard, 'bakery flour', east - 0.42, north + 0.42, 0, (node) => { sack(node, mats, 0, 0, 0, 1.05); sack(node, mats, -0.6, 0, 0.02, 0.95); });
  yield;
  stood(yard, 'dough trough', west + 0.32, 0.75, EAST, doughTrough);
  stood(yard, 'bakery water', east - 0.36, south - 0.42, 0, (node) => { barrel(node, mats, 0, 0, 0.9); bucket(node, mats, 0.03, 0, -0.55); });
  yield;
  for (const x of [-10.72, -7.12]) hungOn(shell.inner.between, 'bakery sconce', x, south, NORTH, 0, mats, (node) => sconce(node, mats, 0, 1.95));
  passed(yard, 'bakery mat', -9.35, -1.3, EAST, (node) => rushMat(node, mats, 2.4, 1.15));
}

function* pantry(yard: Yard, shell: Shell): Generator<void> {
  const { mats } = yard;
  const { west, east, north, south } = KEEP_ROOMS.pantry;
  stood(yard, 'tuns', -13.15, north + 0.72, 0, tuns);
  yield;
  hungOn(shell.inner.between, 'crocks', -13.15, north, SOUTH, 0, mats, (node) => crockShelves(node, mats, 2.7, 1.72));
  stood(yard, 'pantry sacks', west + 0.4, north + 0.42, 0, (node) => {
    sack(node, mats, 0, 0, 0, 1.0);
    sack(node, mats, 0.05, 0, 0.6, 0.9);
  });
  yield;
  stood(yard, 'larder', west, 0.75, EAST, larder);
  stood(yard, 'peeling bench', west + 0.42, -1.4, EAST, peelingBench);
  yield;
  passed(yard, "peeler's stool", west + 1.02, -1.35, 0, (node) => stool(node, mats, 0, 0, 0.36));
  stood(yard, 'pantry barrels', east - 0.36, -1.75, 0, (node) => {
    barrel(node, mats, 0, 0, 0.95);
    barrel(node, mats, 0, 0.68, 0.95);
    openSack(node, mats, 0.02, 0, 1.3, 0.85, mats.straw);
  });
  // --- what the garden gave, in baskets on a rack, a light over it ---
  yield;
  stood(yard, 'pantry baskets', east, 0.36, WEST, (node) => {
    const held = [mats.red, mats.crumb, mats.leaf, mats.bread, mats.straw, mats.red];
    rack(node, mats, 1.02, 0.44, [0.3, 0.76, 1.22], (y, shelf) => {
      for (const side of [-1, 1]) basket(node, mats, side * 0.24, y, 0.22, held[shelf * 2 + (side + 1) / 2], 0.86);
    });
  });
  hungOn(shell.inner.between, 'pantry sconce', east, -1.05, WEST, 0, mats, (node) => sconce(node, mats, 0, 2.0));
  yield;
  stood(yard, 'pantry crates', east - 0.38, south - 0.4, 0, (node) => {
    crate(node, mats, 0, 0, 0, 0.64, 0.06);
    crate(node, mats, 0.02, 0.665, -0.03, 0.46, -0.2);
  });
  // (what hangs, clear of his head on the way in)
  const hung = new Node();
  hung.name = 'pantry rail';
  hung.position.set((west + east) / 2, 0, 0.05);
  shell.storey.add(hung);
  hangingRail(hung, mats, HALL.sideHigh);
}

/** What's on the guards' table: a game of dice left as the watch changed, cups, a jug, a candle and half a loaf. */
function guardsTable(node: Node, mats: CastleMats): void {
  const top = 0.78;
  table(node, mats, 1.6, 0.66, top);
  chamberstick(node, mats, -0.05, top, 0.12, 0.13);
  jug(node, 0.52, top, 0.1, mats.clay, 2.3, 1);
  for (const [x, z] of [[-0.42, -0.1], [0.24, -0.16], [0.36, 0.14]]) vessel(node, CUP, x, top, z, mats.pewter, 12);
  loaf(node, mats, -0.56, top, 0.12, 0.4, 0.85);
  for (const [x, z, turn] of [[-0.12, -0.1, 0.4], [-0.05, -0.16, 1.1], [0.03, -0.07, 0.1]]) fine(board(framed(node, x, top, z, turn), 0.019, 0.019, 0.019, 0, 0, 0, mats.page, { ease: 0.002 }));
  for (let k = 0; k < 5; k++) fine(drum(node, 0.012, 0.012, 0.004, -0.2 + (k % 3) * 0.028, top, -0.2 + (k % 2) * 0.03, mats.steel, 10));
  openHelm(node, mats, 0.66, top, -0.14, 2.6);
}

/** The keep's keys on their board, a hook each, and one hook bare. */
export function keyBoard(node: Node, mats: CastleMats): void {
  board(node, 0.52, 0.42, 0.024, 0, 1.44, 0.012, mats.timber);
  board(node, 0.56, 0.03, 0.06, 0, 1.86, 0.03, mats.planks);
  for (let k = 0; k < 8; k++) {
    const [x, y] = [-0.18 + (k % 4) * 0.12, 1.79 - Math.floor(k / 4) * 0.19];
    fine(pole(node, V(x, y, 0.024), V(x, y + 0.008, 0.05), 0.0035, mats.iron, 5));
    if (k === 6) continue;
    const long = 0.085 + ((k * 3) % 4) * 0.009;
    const bow = fine(add(node, shapes.torus(0.016, 0.0034, 5, 12), mats.iron, x, y - 0.012, 0.042));
    bow.rotation.y = 0.2;
    fine(pole(node, V(x, y - 0.028, 0.042), V(x, y - 0.028 - long, 0.04), 0.0036, k % 3 ? mats.iron : mats.wornGold, 6));
    fine(board(node, 0.021, 0.022, 0.005, x + 0.012, y - 0.026 - long, 0.04, k % 3 ? mats.iron : mats.wornGold, { ease: 0.001 }));
  }
}

/** Two berths one over the other, a ladder's rungs up the foot. */
function bunk(node: Node, mats: CastleMats): void {
  const over = 1.02;
  // (theirs, not his to lie on; the boots on the room's side of it, or they stood through the wall)
  cot(node, mats, 'blue', false, true);
  boots(framed(node, -0.68, 0, 0.45, -1.1), mats, 0, 0, 0.3);
  const upper = framed(node, 0, over, 0);
  cot(upper, mats, 'red', false, true);
  for (const side of [-1, 1]) {
    for (const z of [-0.98, 0.98]) board(node, 0.062, over - 0.3, 0.062, side * 0.44, 0.42, z, mats.timber);
  }
  for (const y of [0.72, 0.98]) pole(node, V(-0.44, y, 1.0), V(0.44, y, 1.0), 0.017, mats.timber, 7);
}

function* guardRoom(yard: Yard, shell: Shell): Generator<void> {
  const { mats } = yard;
  const { west, east, north, south } = KEEP_ROOMS.guardRoom;
  hungOn(shell.inner.between, "the guards' pole arms", 8.32, north, SOUTH, 0, mats, (node) => poleArms(node, mats, 1.75, ['partisan', 'partisan', 'glaive', 'halberd']));
  // --- the berths of those off watch, a shield by them ---
  yield;
  stood(yard, "the guards' berths", east - 0.55, north + 1.1, SOUTH, (node) => bunk(node, mats));
  hungOn(shell.inner.between, "a guard's shield", 10.5, north, SOUTH, 0, mats, (node) => {
    for (const side of [-1, 1]) sword(node, mats, side * 0.1, 2.92, side < 0 ? 0.03 : 0.052, side * -0.85);
    shield(node, mats, 0, 2.8, 0.09, 0.29, 'bars');
  });
  // --- what each of them keeps here, under the pole arms ---
  yield;
  stood(yard, "the guards' chests", 8.1, north + 0.36, SOUTH, (node) => {
    chest(node, mats, -0.66, 0, 1.12);
    chest(node, mats, 0.6, 0, 1.0, -0.04);
    openHelm(node, mats, 0.72, 0.68, 0, 0.5);
  });
  // --- their table, out from the wall so it's seen from above past the records' cases ---
  stood(yard, "the guards' table", 8.7, 0.5, NORTH, guardsTable);
  yield;
  for (const [x, z] of [[8.35, -0.12], [9.15, -0.1], [8.75, 1.14]]) passed(yard, "a guard's stool", x, z, 0, (node) => stool(node, mats, 0, 0));
  hungOn(shell.inner.between, "the guards' bows", 8.75, south, NORTH, 0, mats, (node) => bowRack(node, mats, 5, 1.2));
  yield;
  hungOn(shell.inner.between, 'the keys', 10.36, south, NORTH, 0, mats, (node) => keyBoard(node, mats));
  hungOn(shell.inner.between, "the guards' sconce", 7.2, south, NORTH, 0, mats, (node) => sconce(node, mats, 0, 1.95));
  yield;
  hungOn(shell.inner.east, "the guards' cloaks", west, 0.95, EAST, 0, mats, (node) => cloakPegs(node, mats, 1.3, 1.9, [mats.blue, mats.leather, mats.blue]));
  stood(yard, 'drum', west + 0.55, south - 0.5, 0.4, warDrum, { one: true });
  yield;
  passed(yard, "the guards' rug", 8.6, -1.4, 0, (node) => rug(node, mats, 0, 0, 2.9, 1.7, 'madder'));
}

function* treasury(yard: Yard, shell: Shell): Generator<void> {
  const { mats } = yard;
  const { west, east, north, south } = KEEP_ROOMS.treasury;
  // --- its gate, both leaves thrown back while a guard stands by it (data/castleKeep.ts) ---
  for (const side of [1, -1] as const) {
    hungOn(shell.inner.between, "the treasury's gate", west, -0.4, EAST, 0, mats, (node) => {
      gateLeaf(framed(node, side * 0.98, 0, 0.225), mats, 0.88, DOOR_SPRING, side);
    });
  }
  yield;
  stood(yard, "the treasury's shelves", 13.75, north, SOUTH, strongShelves);
  // --- the strongboxes, one open on what's in it across from the gate ---
  stood(yard, 'a strongbox', east - 0.42, -2.75, WEST, (node) => chest(node, mats, 0, 0, 1.15));
  yield;
  stood(yard, 'an open strongbox', east - 0.68, -0.55, WEST, (node) => openCoffer(node, mats, 1.2));
  passed(yard, 'bags of coin', east - 0.4, 0.42, 0, (node) => {
    for (const [x, z, size] of [[0, 0, 0.62], [-0.3, 0.14, 0.52], [-0.06, 0.33, 0.56]]) sack(node, mats, x, 0, z, size);
  });
  yield;
  stood(yard, 'strongboxes', 13.85, south - 0.34, NORTH, (node) => {
    chest(node, mats, -0.62, 0, 1.05);
    chest(node, mats, 0.62, 0, 1.1, 0.03);
  });
  for (const z of [-1.75, 1.2]) hungOn(shell.sides.east, "the treasury's sconce", east, z, WEST, 0, mats, (node) => sconce(node, mats, 0, 1.95));
  // --- over the strongboxes, whose it is: her arms, two shields of her house's under them ---
  yield;
  hungOn(shell.inner.between, "the treasury's arms", 13.85, south, NORTH, 0, mats, (node) => {
    arms(node, mats, 0, 2.3, 0.0, 0.42);
    for (const side of [-1, 1]) shield(node, mats, side * 1.12, 2.12, 0.05, 0.35, side < 0 ? 'quarters' : 'star');
  });
  // --- the table it's counted at ---
  passed(yard, "the treasury's carpet", 13.4, -1.1, 0, (node) => rug(node, mats, 0, 0, 2.5, 1.8, 'indigo'));
  yield;
  stood(yard, 'counting table', 13.4, -1.3, 0, (node) => {
    table(node, mats, 1.5, 0.76);
    openBook(node, mats, 0.42, 0.3, -0.36, 0.78, -0.14, NORTH + 0.08, 'letter');
    scales(node, mats, 0.42, 0.78, 0.12);
    coins(node, mats, 0.0, 0.78, 0.08, 24);
    coins(node, mats, -0.62, 0.78, 0.14, 12);
    sack(node, mats, -0.32, 0.78, 0.2, 0.36);
    casket(node, mats, 0.3, 0.17, 0.2, 0.55, 0.78, -0.2, 0.2);
    chamberstick(node, mats, 0.1, 0.78, -0.24, 0.18);
  });
  passed(yard, "the treasurer's stool", 13.2, -2.1, 0, (node) => stool(node, mats, 0, 0));
}

/** how high the bakery's flue is carried, into the floor over it (m), and where the treasury's gate begins to round (m) */
const KEEP_FLUE = HALL.sideHigh;
const DOOR_SPRING = 2.0;

/** The four small rooms furnished, a room a step. */
export function* furnishSmall(yard: Yard, shell: Shell): Generator<void, void, undefined> {
  yield* bakery(yard, shell);
  yield;
  yield* pantry(yard, shell);
  yield;
  yield* guardRoom(yard, shell);
  yield;
  yield* treasury(yard, shell);
}
