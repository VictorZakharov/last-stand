// The Marshal's solar, past her guard on the second floor (data/castleHigh.ts): her household's own room, warm from its
// hearth, with the loom, the harp, a hanging half worked and wool dyed for it.
// (The frame is highWatch.ts'.)
import { HIGH_CEILING, HIGH_ROOMS } from '../../data/castleHigh';
import { sideboard } from './casework';
import { windowSeat } from './chamberPieces';
import { arras } from './curtains';
import { chair, settle, stool } from './furniture';
import { tapestry } from './hangings';
import { breast, fireplace } from './keepFire';
import type { FloorShell } from './keep';
import type { Yard } from './kit';
import { hungOn, passed, stood } from './place';
import { unlit } from './ridersRooms';
import { spinningWheel } from './roomPieces';
import { rug } from './rugs';
import { harp, loom } from './solarPieces';
import { broideryFrame, finchCage, musicStand, swift, woolRack } from './solarWork';
import { basket, candelabrum, logs } from './wares';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
/** its hearth along the east wall (z), and how wide (m) */
export const SOLAR_HEARTH = { z: -1.6, wide: 1.7 };

/** The solar. */
export function solar(yard: Yard, shell: FloorShell): void {
  const { mats } = yard;
  const { west, east, north, south } = HIGH_ROOMS.solar;
  const { z: fire, wide } = SOLAR_HEARTH;
  // --- the hearth, and who sits to it ---
  fireplace(yard, "the solar's hearth", east, fire, WEST, wide, unlit(), 0, 'plate');
  breast(shell.sides.east, fire, wide, HIGH_CEILING, mats);
  passed(yard, "the solar's carpet", 13.55, fire, EAST, (node) => rug(node, mats, 0, 0, 3.6, 2.7, 'indigo'));
  stood(yard, 'settle', 13.45, fire - 1.75, SOUTH, (node) => settle(node, mats, 1.7, mats.crimson));
  for (const [x, z, turn] of [[12.6, fire + 1.0, 0.95], [13.75, fire + 1.55, 0.3]] as const) {
    stood(yard, "the solar's chair", x, z, turn, (node) => chair(node, mats, 0, 0, NORTH, mats.velvet), { one: true });
  }
  stood(yard, 'log basket', east - 0.42, fire - 1.45, WEST, (node) => logs(node, mats, 0.6, 3));
  // --- the loom by the way in, its wool about it ---
  stood(yard, 'loom', 8.15, -4.35, 0.35, loom);
  passed(yard, "the weaver's stool", 8.55, -3.2, 0, (node) => stool(node, mats, 0, 0, 0.55));
  stood(yard, 'yarn', 7.35, -2.9, 0, (node) => {
    basket(node, mats, 0, 0, 0, mats.madder);
    basket(node, mats, 0.45, 0, 0.28, mats.ochre, 0.9);
  }, { one: true });
  stood(yard, 'dyed wool', west + 0.45, -1.55, EAST, woolRack);
  stood(yard, 'yarn swift', 8.35, -1.45, 0.3, swift, { one: true });
  stood(yard, 'spinning wheel', 8.0, -0.15, 1.1, spinningWheel);
  passed(yard, "the spinner's stool", 8.95, -0.6, 0, (node) => stool(node, mats, 0, 0, 0.42));
  // --- a hanging half worked, in the light of the south-east window; a finch for company ---
  passed(yard, "the broiderer's carpet", 8.0, 1.75, 0.2, (node) => rug(node, mats, 0, 0, 2.3, 1.6, 'madder'));
  stood(yard, 'broidery', 7.85, 1.55, 0.35, broideryFrame);
  passed(yard, "the broiderer's stool", 8.15, 2.35, 0, (node) => stool(node, mats, 0, 0, 0.42));
  stood(yard, "the finch's cage", east - 0.5, 0.25, -0.5, finchCage, { one: true });
  // --- the harp, and a seat in its window ---
  passed(yard, "the harper's rug", 13.45, 1.75, -0.4, (node) => rug(node, mats, 0, 0, 2.6, 1.7, 'madder'));
  stood(yard, 'harp', 13.75, 1.45, -0.6, harp);
  stood(yard, "the harper's music", 12.45, 1.3, 0.95, musicStand, { one: true });
  passed(yard, "the harper's stool", 13.15, 2.25, 0, (node) => stool(node, mats, 0, 0, 0.5));
  stood(yard, 'window seat', east, 2.05, WEST, (node) => windowSeat(node, mats));
  // --- the walls: the hills over the loom, the valley by the harp, what's poured for callers ---
  hungOn(shell.inner.between, "the solar's tapestry", west, -3.35, EAST, 0, mats, (node) => tapestry(node, mats, 0, 3.42, 3.2, 2.02, 'hills'));
  hungOn(shell.inner.between, 'the arras of the valley', 13.4, south, NORTH, 0, mats, (node) => arras(node, mats, 2.3, mats.valley));
  stood(yard, "the solar's sideboard", 13.6, north, SOUTH, (node) => sideboard(node, mats, 2.0));
  stood(yard, 'candelabrum', 11.95, north + 0.5, 0.4, candelabrum, { one: true });
}
