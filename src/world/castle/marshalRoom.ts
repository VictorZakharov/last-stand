// The Marshal's chamber, up the stairs over the council's (data/castleRooms.ts), kept ready for her since she rode out: her
// bed turned down between its two windows, her hearth lit every evening, her letters unopened, the table she dressed at,
// where callers sat, and the linen Nell folds.
//
// Its frame is the upper rooms' (upperRooms.ts): the keep's, its floor at y = 0.
import { HALL, INSIDE, KEEP_PLACES, UPPER } from '../../data/castleKeep';
import { KEEP_ROOMS } from '../../data/castleRooms';
import { Node, PointLight } from '../../engine/api/index.ts';
import { keepApart } from '../rooms';
import { standing } from '../solids';
import { bookPile, openBook } from './bound';
import { greatBed, letters, linenThings, washing } from './chamberPieces';
import { boots } from './clothing';
import { arras } from './curtains';
import { chair, chest, press, roundTable, settle, table } from './furniture';
import { tapestry } from './hangings';
import { breast, fireplace } from './hearths';
import type { Shell } from './keep';
import { at, type Yard } from './kit';
import { hungOn, passed, stood } from './place';
import { registerRest } from './rest';
import { foldingScreen } from './roomPieces';
import { rug } from './rugs';
import { paradeHarness } from './suits';
import { cloakRail, dressingTable } from './wardrobe';
import { candelabrum, chamberstick, CUP, vessel } from './wares';
import { foldedUp } from './woollens';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
const { top } = UPPER;
/** where her hearth is along the north wall (x), and how wide (m) */
const HEARTH = { x: 9.0, wide: 1.5 };

/** The linen table, with the corner of the sheet Nell turns up. */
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

/** Her bed, her chest at its foot, a table by it. */
function bedside(yard: Yard): void {
  const { mats, group } = yard;
  const [x, z] = KEEP_PLACES.bed;
  const bed = at(yard, "the Marshal's bed", x, z, WEST);
  greatBed(bed, mats);
  registerRest(yard, bed, standing(bed, group, yard.obstacles));
  stood(yard, 'her chest', x - 2.1, z, WEST, (node) => chest(node, mats, 0, 0, 1.15));
  stood(yard, 'bedside table', INSIDE.x - 0.42, z - 1.5, 0, (node) => {
    table(node, mats, 0.55, 0.5, 0.62);
    bookPile(node, mats, -0.08, 0.62, 0, 2, 5);
    chamberstick(node, mats, 0.17, 0.62, 0.08, 0.14);
  });
}

/** Where she sat with whoever came, a book open on it still. */
function callers(yard: Yard, south: number): void {
  const { mats } = yard;
  passed(yard, "the callers' carpet", 9.05, south - 1.48, 0, (node) => rug(node, mats, 0, 0, 2.6, 1.75, 'indigo'));
  stood(yard, "the callers' settle", 9.05, south, NORTH, (node) => settle(node, mats, 1.7, mats.crimson));
  stood(yard, "the callers' table", 9.05, south - 1.45, 0, (node) => {
    roundTable(node, mats, 0.46, 0.7);
    openBook(node, mats, 0.34, 0.24, -0.06, 0.7, 0.06, 0.4);
    chamberstick(node, mats, 0.2, 0.7, -0.2, 0.13);
    vessel(node, CUP, 0.27, 0.7, 0.12, mats.gold, 14);
  }, { one: true });
  // (clear of the way round the linen table to the bed's far side)
  stood(yard, "a caller's chair", 10.1, south - 1.3, -1.5, (node) => chair(node, mats, 0, 0, 0), { one: true });
}

/** The room furnished. Gives the corner of the linen that Nell folds. */
export function marshalRoom(yard: Yard, shell: Shell): Node {
  const { mats } = yard;
  const { west, north, south } = KEEP_ROOMS.chamber;
  const [bedX, bedZ] = KEEP_PLACES.bed;
  // --- her hearth, lit every evening: its flames alone (the room's light is its lamp's) ---
  fireplace(yard, "the Marshal's hearth", HEARTH.x, north, SOUTH, HEARTH.wide, new PointLight(0xff9148, 0, 1, 2), 0, 'hers');
  breast(shell.sides.north, HEARTH.x, HEARTH.wide, HALL.high - top, mats, { floor: top });
  passed(yard, 'hearth rug', 9.2, -9.7, 0, (node) => rug(node, mats, 0, 0, 2.2, 1.5, 'madder'));
  passed(yard, 'her chair', 10.6, -9.9, 0, (node) => chair(node, mats, 0, 0, -0.9 + NORTH, mats.crimson));
  stood(yard, 'her boots', 10.55, -11.35, 0.3, (node) => boots(node, mats, 0, 0, 0.4), { one: true });
  stood(yard, 'her cloak', 11.45, -11.15, -0.18, cloakRail);
  stood(yard, 'candelabrum', 7.35, -11.1, 0.5, candelabrum, { one: true });
  // --- her bed, and what she'd want on rising ---
  bedside(yard);
  passed(yard, "the bed's rug", bedX - 3.1, bedZ - 1.3, 0, (node) => rug(node, mats, 0, 0, 3.6, 2.6, 'indigo'));
  stood(yard, 'her screen', 14.7, -11.05, -0.35, (node) => foldingScreen(node, mats, mats.velvet));
  stood(yard, 'washstand', INSIDE.x - 0.34, -9.5, WEST, (node) => {
    table(node, mats, 1.0, 0.55, 0.8);
    washing(node, mats, 0.8);
  });
  // --- along the hall's wall: her letters under the stag, and past the door the table she dressed at ---
  stood(yard, 'her table', west + 0.5, -9.7, EAST, (node) => {
    table(node, mats, 1.3, 0.65, 0.82);
    letters(node, mats, 0.82);
  });
  hungOn(shell.above.east, 'the arras of the stag', west, -7.5, EAST, top, mats, (node) => arras(node, mats, 2.5, mats.stag));
  stood(yard, 'her dressing table', west, -2.05, EAST, dressingTable);
  // --- along the south wall: the callers' settle, her harness under the hills, her chest and her press ---
  callers(yard, south);
  hungOn(shell.above.between, 'the tapestry of the hills', 12.4, south, NORTH, top, mats, (node) => tapestry(node, mats, 0, 3.55, 3.0, 1.95, 'hills'));
  stood(yard, 'her parade harness', 11.6, south - 0.52, NORTH, (node) => paradeHarness(node, mats), { one: true });
  stood(yard, 'her saddle chest', 13.2, south - 0.45, NORTH, (node) => chest(node, mats, 0, 0, 1.2));
  stood(yard, 'her press', INSIDE.x, -1.2, WEST, (node) => press(node, mats, 1.7, 2.3));
  const [lx, lz] = KEEP_PLACES.linen;
  passed(yard, "the linen's rug", lx, lz - 0.1, 0, (node) => rug(node, mats, 0, 0, 3.0, 1.9, 'madder'));
  return linenTable(yard);
}
