// The star room, on the second floor's west side (data/castleHigh.ts): the glass at its window over the walls, the orrery in
// the middle of a floor laid as the sky, the charts, and a wall of what's been written of them.
// (The frame is highWatch.ts'.)
import { HIGH_ROOMS } from '../../data/castleHigh';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { shelfOfBooks, shelveAsOne, shelvingOf } from '../books';
import { bookPile } from './bound';
import { bookBays, bookcase } from './casework';
import { windowSeat } from './chamberPieces';
import { arras } from './curtains';
import { chair, stool, table } from './furniture';
import { tapestry } from './hangings';
import type { FloorShell } from './keep';
import { add, drum, type Yard } from './kit';
import { hungOn, passed, stood } from './place';
import { roundRug, rug } from './rugs';
import { orrery, telescope } from './starPieces';
import { chartChest, librarySteps, quadrant, starFloor } from './starWork';
import { candelabrum, chamberstick, globe, rolls, sheetOf, vessel } from './wares';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
/** the orrery's place (m) */
export const ORRERY = { x: -11.3, z: -1.9 };
/** the window the glass is turned to (z) */
const GLASS = 0.75;

/** The star room. */
export function starRoom(yard: Yard, shell: FloorShell): void {
  const { mats, group } = yard;
  const { west, east, north, south } = HIGH_ROOMS.star;
  passed(yard, "the star room's carpet", ORRERY.x, ORRERY.z, 0, (node) => {
    roundRug(node, mats, 1.95, 'indigo');
    starFloor(node, mats);
  });
  stood(yard, 'orrery', ORRERY.x, ORRERY.z, 0, (node) => orrery(yard, node, mats), { one: true });
  // --- the glass at the window, and who watches by it ---
  stood(yard, 'telescope', west + 1.35, GLASS, WEST + 0.12, telescope, { one: true });
  passed(yard, "the watcher's stool", west + 2.4, GLASS - 0.3, 0, (node) => stool(node, mats, 0, 0, 0.5));
  stood(yard, 'window seat', west, -3.55, EAST, (node) => windowSeat(node, mats, mats.crimson));
  // --- the watcher's desk under the chart of the sky ---
  stood(yard, "the watcher's desk", -14.1, north + 0.5, SOUTH, (node) => {
    table(node, mats, 2.2, 0.75);
    sheetOf(node, mats, 'chart', 0.8, 0.56, -0.2, 0.78, 0.02, 0.05);
    add(node, shapes.torus(0.13, 0.008, 5, 24).rotateX(Math.PI / 2), mats.gold, -0.2, 0.795, 0.02);
    rolls(node, mats, 0.6, 0.78, -0.2, 8);
    bookPile(node, mats, -0.85, 0.78, 0, 4, 21);
    chamberstick(node, mats, 0.35, 0.78, 0.2, 0.18);
    // (an hourglass)
    for (const y of [0.78, 0.97]) drum(node, 0.05, 0.05, 0.012, 0.95, y, 0.15, mats.timber, 12);
    vessel(node, [[0.036, 0.012], [0.03, 0.06], [0.006, 0.1], [0.03, 0.14], [0.036, 0.19]], 0.95, 0.78, 0.15, mats.straw, 12);
  });
  passed(yard, "the watcher's chair", -14.2, north + 1.35, NORTH, (node) => chair(node, mats, 0, 0, 0));
  hungOn(shell.inner.between, 'the chart of the sky', -14.1, north, SOUTH, 0, mats, (node) => tapestry(node, mats, 0, 3.5, 2.1, 2.1, 'star'));
  // --- its books along the wall to the maids', the steps to them ---
  const rng = mulberry(91);
  const shelving = shelvingOf();
  for (const x of [-14.35, -11.09]) stood(yard, 'star books', x, south, NORTH, (node) => {
    const wide = 3.0;
    bookcase(node, mats, wide, 0.12, 0.46, 5);
    node.updateMatrix();
    for (let k = 0; k < 4; k++) for (const [from, to] of bookBays(wide)) shelfOfBooks(group, { oak: mats.planks }, shelving, node, from, to, 0.17 + k * 0.46, 0.41, rng);
  }, { h: 2.1 });
  shelveAsOne(group, shelving);
  passed(yard, "the shelves' carpet", -11.9, south - 1.15, 0, (node) => rug(node, mats, 0, 0, 2.6, 1.2, 'madder'));
  stood(yard, 'the steps', -10.1, south - 0.95, 0, librarySteps);
  // --- by the hall's wall: what's measured by, the charts' chest, the pass as it was ---
  stood(yard, 'the chart chest', -8.55, north + 0.005, SOUTH, chartChest);
  hungOn(shell.inner.between, 'the arras of the pass', east, -0.35, WEST, 0, mats, (node) => arras(node, mats, 2.3, mats.pass));
  stood(yard, 'the quadrant', east - 0.85, -0.35, -1.9, quadrant, { one: true });
  stood(yard, 'star globe', east - 0.65, -1.75, 0, globe, { one: true });
  stood(yard, 'candelabrum', west + 0.5, -2.2, 1.2, candelabrum, { one: true });
}
