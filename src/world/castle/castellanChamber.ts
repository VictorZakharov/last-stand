// The castellan's chamber on the first floor, Isolde Marrow's: where the castle's kept from when she isn't at the gate. Her
// desk with its back to her books, every key on its board, the strongbox, her harness stood ready, her bed and her fire.
// (The frame is ridersRooms.ts'.)
import { HALL, UPPER } from '../../data/castleKeep';
import { KEEP_ROOMS } from '../../data/castleRooms';
import type { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { shelfOfBooks, shelveAsOneSteps, shelvingOf } from '../books';
import { standing } from '../solids';
import { swordRack } from './armouryPieces';
import { bookPile, openBook } from './bound';
import { bookBays, bookcase, desk } from './casework';
import { greatBed, windowSeat } from './chamberPieces';
import { boots, cloakPegs } from './clothing';
import { chair, chest, press, stool, table } from './furniture';
import { tapestry } from './hangings';
import { breast, fireplace } from './hearths';
import { board, fine, framed, frieze, trim, SECTIONS } from './joinery';
import type { Shell } from './keep';
import { add, at, type Yard } from './kit';
import type { CastleMats } from './mats';
import { hungOn, passed, stood } from './place';
import { unlit } from './ridersRooms';
import { rug } from './rugs';
import { suit } from './suits';
import { candelabrum, casket, chamberstick, CUP, jug, rolls, sheetOf, vessel } from './wares';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
const { top } = UPPER;
/** her hearth along the east wall (z), and how wide (m) */
const HEARTH = { z: 1.35, wide: 1.5 };

/** A key hung from its bow: a ring, a stem, its bit. */
function key(node: Node, mats: CastleMats, x: number, y: number, long: number, brass: boolean): void {
  const of = brass ? mats.gold : mats.iron;
  fine(add(node, shapes.torus(long * 0.17, 0.0042, 5, 14), of, x, y - long * 0.17, 0));
  fine(add(node, shapes.cylinder(0.0046, 0.0046, long * 0.7, 6), of, x, y - long * 0.68, 0));
  for (const k of [0, 1]) fine(board(node, long * 0.17, 0.011, 0.006, x + long * 0.085, y - long * (0.98 - k * 0.13), 0, of, { ease: 0.001 }));
}

/** The board every key of the castle hangs on, five rows of them, two hooks bare. */
function keyBoard(node: Node, mats: CastleMats): void {
  const [wide, high, foot] = [1.3, 1.12, 1.1];
  board(node, wide, high, 0.026, 0, foot, 0.013, mats.planks);
  trim(node, SECTIONS.rail, wide, 0.02, 0.05, 0.07, 0, foot + high - 0.01, 0, mats.timber);
  trim(node, SECTIONS.rail, wide, 0.02, 0.05, 0.07, 0, foot - 0.06, 0, mats.timber);
  frieze(node, mats, 'braid', wide - 0.06, 0.07, 0, foot + high - 0.07, 0.027);
  for (let row = 0; row < 4; row++) for (let k = 0; k < 9; k++) {
    const [x, y] = [(k - 4) * 0.135, foot + high - 0.17 - row * 0.235];
    fine(add(node, shapes.cylinder(0.005, 0.005, 0.04, 6).rotateX(Math.PI / 2), mats.gold, x, y, 0.045));
    if (row === 2 && (k === 3 || k === 4)) continue;
    const held = framed(node, x, y, 0.05, ((k * 3 + row) % 5 - 2) * 0.12);
    key(held, mats, 0, 0, 0.1 + ((k * 7 + row * 5) % 5) * 0.018, (k + row) % 3 === 0);
  }
}

/** What's on her desk, its top at y. */
function castlesPapers(node: Node, mats: CastleMats, y: number): void {
  sheetOf(node, mats, 'chart', 0.62, 0.46, -0.42, y + 0.002, -0.08, 0.06);
  for (const [x, z] of [[-0.68, -0.27], [-0.14, 0.11]]) vessel(node, CUP, x, y, z, mats.pewter, 12);
  openBook(node, mats, 0.44, 0.3, 0.24, y + 0.002, -0.12, NORTH + 0.05);
  rolls(node, mats, 0.74, y + 0.002, 0.24, 6, 0.32);
  bookPile(node, mats, 0.78, y + 0.002, -0.2, 3, 9);
  casket(node, mats, 0.24, 0.13, 0.15, -0.8, y + 0.002, 0.26, 0.1);
  chamberstick(node, mats, 0.02, y, 0.26, 0.15);
}

/** The castellan's chamber. */
export function* castellanChamber(yard: Yard, shell: Shell): Generator<void> {
  const { mats, group } = yard;
  const { west, east, north, south } = KEEP_ROOMS.castellan;
  // --- her fire, and who's called to it ---
  fireplace(yard, "the castellan's hearth", east, HEARTH.z, WEST, HEARTH.wide, unlit(), 0, 'hers');
  yield;
  breast(shell.sides.east, HEARTH.z, HEARTH.wide, HALL.high - top, mats, { floor: top });
  passed(yard, 'hearth rug', east - 1.9, HEARTH.z, EAST, (node) => rug(node, mats, 0, 0, 2.3, 1.5, 'madder'));
  yield;
  for (const [z, turn] of [[-0.05, WEST - 0.6], [2.65, WEST + 0.6]] as const) {
    stood(yard, "the castellan's chair", east - 2.1, HEARTH.z + (z - 1.3) * 0.78, turn, (node) => chair(node, mats, 0, 0, NORTH, mats.crimson), { one: true });
  }
  // --- her desk, her books behind it ---
  passed(yard, "the desk's carpet", 9.4, -0.4, 0, (node) => rug(node, mats, 0, 0, 3.5, 2.3, 'indigo'));
  yield;
  stood(yard, "the castellan's desk", 9.4, -0.55, NORTH, (node) => {
    desk(node, mats, 2.0, 0.92, 0.79);
    castlesPapers(node, mats, 0.79);
  });
  passed(yard, "the castellan's seat", 9.4, -1.42, 0, (node) => chair(node, mats, 0, 0, 0));
  yield;
  for (const x of [8.8, 10.05]) passed(yard, "a caller's stool", x, 0.5, 0, (node) => stool(node, mats, 0, 0));
  const shelving = shelvingOf();
  const rng = mulberry(47);
  const shelves = at(yard, "the castellan's books", 9.3, north, SOUTH);
  const wide = 3.2;
  bookcase(shelves, mats, wide, 0.12, 0.46, 5);
  shelves.updateMatrix();
  for (let k = 0; k < 4; k++) {
    yield;
    for (const [from, to] of bookBays(wide)) {
      shelfOfBooks(group, { oak: mats.planks }, shelving, shelves, from, to, 0.17 + k * 0.46, 0.41, rng);
    }
  }
  yield;
  standing(shelves, group, yard.obstacles, { h: 2.1 });
  yield;
  yield* shelveAsOneSteps(group, shelving);
  yield;
  // --- every key, the strongbox under them, her arms ---
  hungOn(shell.above.between, 'the key board', 12.05, north, SOUTH, top, mats, (node) => keyBoard(node, mats));
  yield;
  stood(yard, 'the strongbox', 12.05, north + 0.42, SOUTH, (node) => chest(node, mats, 0, 0, 1.15));
  stood(yard, 'sword rack', 13.7, north, SOUTH, (node) => swordRack(node, mats, 1.35, 4));
  yield;
  stood(yard, 'her harness', east - 0.75, north + 0.7, -0.7, (node) => suit(node, mats, 'plate'), { one: true });
  stood(yard, 'window seat', east, -1.2, WEST, (node) => windowSeat(node, mats));
  // --- her bed, its head to the south wall ---
  yield;
  stood(yard, "the castellan's bed", 12.1, south - 1.22, NORTH, (node) => greatBed(node, mats, true));
  stood(yard, 'her chest', 12.1, south - 2.72, NORTH, (node) => chest(node, mats, 0, 0, 1.15));
  yield;
  stood(yard, 'bedside table', 13.55, south - 0.36, 0, (node) => {
    table(node, mats, 0.55, 0.5, 0.62);
    bookPile(node, mats, -0.08, 0.62, 0, 2, 31);
    chamberstick(node, mats, 0.17, 0.62, 0.08, 0.1);
  });
  passed(yard, "the bed's rug", 14.05, south - 1.55, EAST, (node) => rug(node, mats, 0, 0, 1.9, 1.15, 'madder'));
  yield;
  stood(yard, 'her press', 9.6, south, NORTH, (node) => press(node, mats, 1.7, 2.3));
  stood(yard, 'the washstand', east - 0.36, south - 0.85, WEST, (node) => {
    table(node, mats, 0.8, 0.5, 0.8);
    jug(node, 0.18, 0.8, 0, mats.glazed, 0.4, 1.2);
    vessel(node, [[0, 0], [0.09, 0], [0.16, 0.07], [0.17, 0.1], [0.155, 0.1], [0.085, 0.016], [0, 0.016]], -0.14, 0.8, 0.02, mats.glazed, 22);
  });
  // --- the hall's wall: the marches' map over her cloak and boots ---
  yield;
  hungOn(shell.above.east, 'the tapestry of the marches', west, -1.35, EAST, top, mats, (node) => tapestry(node, mats, 0, 3.45, 2.5, 1.65, 'map'));
  hungOn(shell.above.east, 'her cloaks', west, 0.95, EAST, top, mats, (node) => cloakPegs(node, mats, 1.3, 1.9, [mats.leather, mats.blue, null]));
  yield;
  passed(yard, 'her boots', west + 0.3, 1.35, EAST, (node) => boots(node, mats, 0, 0, 0.38));
  stood(yard, 'candelabrum', west + 0.5, -2.35, 0.5, candelabrum, { one: true });
}
