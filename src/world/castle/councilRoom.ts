// The council's chamber, on the ground floor by the great stair (data/castleRooms.ts): ten chairs round a model of
// Highwarden, hers higher than the nine captains', the map of the road on its south wall, and what a council needs by it:
// wine for ten, the despatches in their press, a table for the clerk under the window.
import { KEEP_PLACES } from '../../data/castleKeep';
import { KEEP_ROOMS } from '../../data/castleRooms';
import { TAU } from '../../util';
import { bookPile } from './bound';
import { sideboard } from './casework';
import { standard } from './clothing';
import { portiere } from './drapery';
import { chair, chest, press, roundTable, settle, stool, table } from './furniture';
import { tapestry } from './hangings';
import type { Shell } from './dressing';
import type { Yard } from './kit';
import { hungOn, passed, stood } from './place';
import { roundRug, rug } from './rugs';
import { model } from './starPieces';
import { chamberstick, FLASK, rolls, sconce, sheetOf, vessel } from './wares';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
/** how far a captain's chair stands from the table's middle (m) */
const ROUND = 2.05;

export function* council(yard: Yard, shell: Shell): Generator<void> {
  const { mats } = yard;
  const { west, east, north, south } = KEEP_ROOMS.council;
  const [x, z] = KEEP_PLACES.council;
  passed(yard, "the council's carpet", x, z, 0, (node) => roundRug(node, mats, 2.75, 'madder'));
  passed(yard, "the council's second carpet", west + 1.1, -6, EAST, (node) => rug(node, mats, 0, 0, 2.2, 1.5, 'indigo'));
  stood(yard, "the council's table", x, z, 0, (node) => {
    roundTable(node, mats, 1.5);
    model(node, mats, 0.78);
    for (let k = 0; k < 5; k++) {
      const angle = (TAU * k) / 5 + 0.5;
      const [px, pz] = [Math.sin(angle) * 1.18, Math.cos(angle) * 1.18];
      if (k % 2) chamberstick(node, mats, px, 0.78, pz, 0.15);
      else sheetOf(node, mats, k ? 'letter' : 'chart', k ? 0.21 : 0.32, k ? 0.29 : 0.23, px, 0.78, pz, angle);
    }
  });
  for (let k = 0; k < 10; k++) {
    if (k % 2 === 0) yield;
    const angle = Math.PI + (TAU * k) / 10;
    stood(yard, "a captain's chair", x + Math.sin(angle) * ROUND, z + Math.cos(angle) * ROUND, angle + Math.PI,
      (node) => { chair(node, mats, 0, 0, 0, k ? mats.velvet : mats.crimson); if (!k) node.scale.set(1.15, 1.2, 1.1); }, { one: true });
  }
  // --- the map of the road, a light either side of it, and a settle for who waits to be heard ---
  yield;
  hungOn(shell.inner.between, 'the map of the road', x, south, NORTH, 0, mats, (node) => tapestry(node, mats, 0, 3.42, 3.5, 2.27, 'map'));
  for (const side of [-1, 1]) {
    hungOn(shell.inner.between, 'council sconce', x + side * 2.4, south, NORTH, 0, mats, (node) => sconce(node, mats, 0, 2.0));
  }
  // (either side of the window: the first of the room seen from the hall)
  hungOn(shell.sides.north, 'a hanging by the window', 8.95, north, SOUTH, 0, mats, (node) => tapestry(node, mats, 0, 3.4, 1.6, 1.24, 'riders'));
  hungOn(shell.sides.north, 'a hanging by the window', 13.28, north, SOUTH, 0, mats, (node) => tapestry(node, mats, 0, 3.4, 1.4, 0.92, 'hills'));
  stood(yard, 'a standard', west + 0.7, north + 0.75, 0.5, (node) => standard(node, mats, 'tree', 0.94), { one: true });
  stood(yard, 'settle', 8.45, south, NORTH, (node) => settle(node, mats, 1.7));
  // (drawn over the doorway while they sit: what's said here isn't the hall's to hear)
  yield;
  hungOn(shell.inner.east, "the council's door curtains", west, -6, EAST, 0, mats, (node) => portiere(node, mats, mats.velvet));
  stood(yard, 'the war chest', 14.75, south - 0.36, NORTH, (node) => chest(node, mats, 0, 0, 1.3));
  stood(yard, "the council's sideboard", west, -8.9, EAST, (node) => sideboard(node, mats, 1.8));
  stood(yard, 'the despatch press', east, -9.3, WEST, (node) => press(node, mats, 1.8, 2.3));
  yield;
  stood(yard, "the clerk's table", east - 0.45, -6.6, WEST, (node) => {
    table(node, mats, 1.6, 0.7);
    rolls(node, mats, -0.45, 0.78, -0.1, 6);
    bookPile(node, mats, 0.45, 0.78, 0, 3, 12);
    vessel(node, FLASK, 0.1, 0.78, 0.1, mats.dark, 10);
    chamberstick(node, mats, 0.16, 0.78, -0.16, 0.2);
  });
  passed(yard, "the clerk's stool", east - 1.1, -6.6, 0, (node) => stool(node, mats, 0, 0));
  // (what they swore to, on the wall the door faces them from)
  hungOn(shell.inner.east, 'the arms of the council', west, -8.9, EAST, 0, mats, (node) => tapestry(node, mats, 0, 3.62, 1.5, 1.9, 'star'));
}
