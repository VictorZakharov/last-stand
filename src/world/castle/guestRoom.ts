// The guests' room on the first floor, by the musicians' gallery: two good beds for whoever comes by the road, and what the
// last to come over the pass before the slide left till it's dug. (The frame is ridersRooms.ts'.)
import { UPPER } from '../../data/castleKeep';
import { KEEP_ROOMS } from '../../data/castleRooms';
import type { Node } from '../../engine/api/index.ts';
import { bookPile } from './bound';
import { greatBed, washing, windowSeat } from './chamberPieces';
import { boots, cloakPegs } from './clothing';
import { fruitBowl } from './food';
import { chair, chest, press, settle, table } from './furniture';
import { tapestry } from './hangings';
import { framed } from './joinery';
import type { Shell } from './keep';
import type { Yard } from './kit';
import type { CastleMats } from './mats';
import { hungOn, passed, stood } from './place';
import { foldingScreen } from './roomPieces';
import { rug } from './rugs';
import { saddle } from './saddlery';
import { crate, sack } from './stores';
import { basket, candelabrum, chamberstick, jug, mug, rolls, sheetOf } from './wares';
import { foldedUp } from './woollens';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
const { top } = UPPER;

/** What a carrier couldn't take back over the slide: a saddle on a crate, a pack, a rolled bed. */
function leftBehind(node: Node, mats: CastleMats): void {
  crate(node, mats, 0, 0, 0, 0.72, 0.1);
  saddle(framed(node, 0, 0.9, 0, 0.5), mats, 'red');
  sack(node, mats, 0.72, 0, 0.12, 0.8);
  basket(node, mats, -0.68, 0, 0.1, mats.madder, 1.1);
}

/** The guests' room. */
export function* guestRoom(yard: Yard, shell: Pick<Shell, 'above'>): Generator<void> {
  const { mats } = yard;
  const { west, east, north, south } = KEEP_ROOMS.guests;
  for (const [k, x] of [9.3, 13.0].entries()) {
    stood(yard, "a guest's bed", x, north + 1.22, SOUTH, (node) => greatBed(node, mats));
    yield;
    stood(yard, "a guest's chest", x, north + 2.72, SOUTH, (node) => {
      chest(node, mats, 0, 0, 1.15);
      if (k) foldedUp(node, mats, 'red', 0.62, 0.36, 0.09, 3, 0, 0.56, 0, 0.06);
    });
    yield;
  }
  stood(yard, 'bedside table', 11.15, north + 0.36, 0, (node) => {
    table(node, mats, 0.8, 0.5, 0.66);
    chamberstick(node, mats, 0.22, 0.66, 0.05, 0.13);
    bookPile(node, mats, -0.18, 0.66, 0, 2, 17);
  });
  hungOn(shell.above.between, 'the tapestry of the tree', 11.15, north, SOUTH, top, mats, (node) => tapestry(node, mats, 0, 3.4, 1.1, 1.9, 'tree'));
  yield;
  passed(yard, "the guests' carpet", 11.2, 9.95, 0, (node) => rug(node, mats, 0, 0, 3.9, 1.7, 'indigo'));
  stood(yard, 'window seat', east, 8.0, WEST, (node) => windowSeat(node, mats, mats.crimson));
  // --- under the south window, where a letter home is written ---
  yield;
  stood(yard, "the guests' table", 10.6, south - 0.7, NORTH, (node) => {
    table(node, mats, 1.7, 0.7);
    sheetOf(node, mats, 'letter', 0.2, 0.28, 0.1, 0.782, 0.1, 0.12);
    sheetOf(node, mats, 'letter', 0.2, 0.28, -0.18, 0.784, 0.04, -0.3);
    rolls(node, mats, 0.6, 0.78, -0.12, 4, 0.3);
    fruitBowl(node, mats, -0.58, 0.78, 0);
    chamberstick(node, mats, 0.34, 0.78, -0.12, 0.17);
    jug(node, -0.28, 0.78, -0.2, mats.pewter, 0.5, 1);
    mug(node, -0.02, 0.78, -0.2, mats.pewter, -0.5);
  });
  passed(yard, "the guests' chair", 10.55, south - 1.4, 0, (node) => chair(node, mats, 0, 0, 0, mats.crimson));
  yield;
  stood(yard, "the guests' settle", 8.05, south, NORTH, (node) => settle(node, mats, 1.7));
  stood(yard, 'left till the road is dug', 13.0, south - 0.55, NORTH, leftBehind);
  // --- the hall's wall: a press this side of the door, their cloaks the other ---
  yield;
  stood(yard, "the guests' press", west, north + 0.85, EAST, (node) => press(node, mats, 1.35, 2.2));
  hungOn(shell.above.east, "the guests' cloaks", west, 10.95, EAST, top, mats, (node) => cloakPegs(node, mats, 1.2, 1.88, [mats.madder, null, mats.leather]));
  yield;
  passed(yard, "a guest's boots", west + 0.28, 10.75, EAST, (node) => boots(node, mats, 0, 0, 0.32));
  // --- the far corner: where they wash, behind a screen ---
  stood(yard, 'washstand', east - 0.36, south - 0.85, WEST, (node) => {
    table(node, mats, 1.0, 0.55, 0.8);
    washing(node, mats, 0.8);
  });
  yield;
  stood(yard, 'the screen', 14.45, 10.95, EAST - 0.12, (node) => foldingScreen(node, mats, mats.velvet));
  stood(yard, 'candelabrum', 8.5, north + 0.5, 0.6, candelabrum, { one: true });
}
