// The castle's library, over the great hall's roof (data/castleHigh.ts): cases round three of its walls under two rings of
// candles, reading tables down its middle, seats in its three north windows.
// (The frame is highWatch.ts'.)
import { HIGH_CEILING, HIGH_ROOMS } from '../../data/castleHigh';
import { Node } from '../../engine/api/index.ts';
import { mulberry } from '../../util';
import { shelfOfBooks, shelveAsOne, shelvingOf } from '../books';
import { bookPile, openBook } from './bound';
import { bookBays, bookcase, ladder } from './casework';
import { windowSeat } from './chamberPieces';
import { chair, lectern, roundTable, stool, table } from './furniture';
import { candleRing } from './hallPieces';
import { board, framed, frieze, relief } from './joinery';
import type { FloorShell } from './keep';
import type { Yard } from './kit';
import { passed, stood } from './place';
import { deedBoxes, pigeonholes } from './records';
import { besideAReader, readingPress } from './readingPress';
import { rug } from './rugs';
import { chartChest, librarySteps } from './starWork';
import { basket, candelabrum, chamberstick, globe, mug, rolls, sheetOf } from './wares';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
/** its cases: along which wall, their middle on it and how wide (m) */
export const CASES = [
  // sorted
  { side: 'east', at: -5.05, wide: 4.6 }, { side: 'east', at: -0.32, wide: 4.2 },
  { side: 'south', at: -3.86, wide: 3.3 }, { side: 'south', at: 0, wide: 3.5 }, { side: 'south', at: 3.86, wide: 3.3 },
  { side: 'west', at: -8.0, wide: 5.6 }, { side: 'west', at: 0.05, wide: 3.5 },
] as const;
/** the rings of candles (z), and how high they hang (m) */
export const RINGS = { z: [-8.3, -1.9], y: 2.95 } as const;

/** What a bay's shelf holds, by its case: books mostly, rolls and boxes among them. */
function keptOn(nth: number, bay: number, shelf: number): 'books' | 'rolls' | 'deeds' {
  if (shelf === 0) return (nth + bay) % 3 ? 'deeds' : 'books';
  if (shelf === 4) return (nth * 2 + bay) % 3 === 0 ? 'deeds' : 'rolls';
  return (nth + bay * 2 + shelf) % 5 === 0 ? 'rolls' : 'books';
}

/** The library. */
export function library(yard: Yard, shell: FloorShell): void {
  const { mats, group } = yard;
  const { west, east, north, south } = HIGH_ROOMS.library;
  const rng = mulberry(57);
  const shelving = shelvingOf();
  CASES.forEach(({ side, at, wide }, nth) => {
    const [x, z, turn] = side === 'south' ? [at, south, NORTH] as const : side === 'west' ? [west, at, EAST] as const : [east, at, WEST] as const;
    stood(yard, "the library's books", x, z, turn, (node) => {
      bookcase(node, mats, wide, 0.12, 0.46, 6);
      node.updateMatrix();
      for (let shelf = 0; shelf < 5; shelf++) bookBays(wide).forEach(([from, to], bay) => {
        const y = 0.17 + shelf * 0.46, kept = keptOn(nth, bay, shelf);
        if (kept === 'rolls') pigeonholes(node, mats, { from, to, y }, nth * 40 + bay * 7 + shelf);
        else if (kept === 'deeds') deedBoxes(node, mats, { from, to, y }, nth * 40 + bay * 7 + shelf);
        else shelfOfBooks(group, { oak: mats.planks }, shelving, node, from, to, y, 0.41, rng);
      });
    }, { h: 2.6 });
  });
  // (as wide as the gap it fills: narrower, a strip of bright wall stood up either side of it)
  for (const [x, z, turn, wide] of [[-1.98, south, NORTH, 0.44], [1.98, south, NORTH, 0.44], [east, -2.585, WEST, 0.32]] as const) stood(yard, "the cases' pilaster", x, z, turn, (node) => {
    board(node, wide, 2.5, 0.28, 0, 0, 0.14, mats.timber);
    relief(node, mats, 'tracery', 0.15, 0.5, 0, 1.9, 0.28);
    frieze(node, mats, 'vine', 1.2, 0.12, 0, 0.9, 0.28).rotation.z = Math.PI / 2;
  });
  // --- the reading tables down the middle, two chairs drawn up to each ---
  for (const [nth, z] of [-7.6, -2.5].entries()) {
    passed(yard, "the readers' carpet", 0, z, 0, (node) => rug(node, mats, 0, 0, 4.4, 3.0, nth ? 'madder' : 'indigo'));
    stood(yard, 'the reading table', 0, z, 0, (node) => {
      table(node, mats, 2.7, 1.05, 0.79);
      openBook(node, mats, 0.44, 0.31, nth ? 0.5 : -0.55, 0.79, 0.2, nth ? -0.08 : 0.1);
      openBook(node, mats, 0.36, 0.26, nth ? -0.6 : 0.35, 0.79, -0.22, Math.PI + 0.12);
      bookPile(node, mats, nth ? -0.15 : 0.95, 0.79, 0.24, 4, 6 + nth * 5);
      bookPile(node, mats, nth ? 1.1 : -1.12, 0.79, -0.2, 3, 15 + nth * 3);
      sheetOf(node, mats, nth ? 'chart' : 'letter', nth ? 0.56 : 0.24, nth ? 0.4 : 0.32, nth ? -0.95 : 0.02, 0.792, 0.18, 0.2);
      for (const x of [-0.12, 0.72]) chamberstick(node, mats, x * (nth ? -1 : 1), 0.79, 0, 0.17);
    });
    // (turned on its node and not on it: such a chair is drawn out from its table)
    for (const side of [-1, 1]) {
      passed(yard, "a reader's chair", side * 0.5 * (nth ? -1 : 1), z + side * 0.95, side > 0 ? NORTH : 0, (node) => chair(node, mats, 0, 0, 0));
    }
  }
  // --- between the tables a press to read at from either side, its best books on chains ---
  stood(yard, 'the reading press', 0, -5.05, 0, (node) => {
    readingPress(node, mats, 2.1, (turn, from, to, y, space) => {
      // (its books are laid with the cases', in the room's own frame)
      const side = framed(group, 0, 0, -5.05, turn);
      shelfOfBooks(group, { oak: mats.planks }, shelving, side, from, to, y, space, rng);
    });
  });
  shelveAsOne(group, shelving);
  // --- and by the cases of the south wall, two chairs across a rug ---
  passed(yard, "the south readers' rug", 3.4, 0.3, 0, (node) => rug(node, mats, 0, 0, 2.6, 1.7, 'indigo'));
  stood(yard, "the south readers' table", 3.4, 0.3, 0, (node) => {
    roundTable(node, mats, 0.4, 0.66);
    besideAReader(node, mats, 0.66, 77);
  }, { one: true });
  for (const side of [-1, 1]) {
    passed(yard, "a reader's chair", 3.4 + side * 0.96, 0.3, side > 0 ? WEST : EAST, (node) => chair(node, mats, 0, 0, 0, mats.crimson));
  }
  // --- by the cases: two chairs drawn up to one candle, and across from them the charts that go with the shelves ---
  passed(yard, "the readers' rug", -3.45, -5.75, 0, (node) => rug(node, mats, 0, 0, 2.4, 1.7, 'madder'));
  stood(yard, "the readers' round table", -3.45, -5.75, 0, (node) => {
    roundTable(node, mats, 0.42, 0.66);
    bookPile(node, mats, 0.14, 0.66, 0.1, 4, 41);
    chamberstick(node, mats, -0.14, 0.66, -0.12, 0.17);
    mug(node, -0.08, 0.66, 0.24, mats.pewter, 0.7);
  }, { one: true });
  for (const side of [-1, 1]) {
    passed(yard, "a reader's chair", -3.45 + side * 0.98, -5.75, side > 0 ? WEST : EAST, (node) => chair(node, mats, 0, 0, 0, mats.crimson));
  }
  stood(yard, 'the chart chest', 3.55, -5.6, WEST, chartChest);
  passed(yard, 'the books to go back', 3.1, -4.45, 0.4, (node) => {
    basket(node, mats, 0, 0, 0, mats.page, 1.2);
    bookPile(node, mats, 0.52, 0, 0.1, 6, 52);
    bookPile(node, mats, 0.3, 0, 0.5, 3, 61);
  });
  // --- the steps and the ladder to the top shelves ---
  stood(yard, 'the steps', west + 1.0, -9.6, EAST, librarySteps);
  stood(yard, 'the ladder', east - 0.95, -0.9, WEST, (node) => ladder(node, mats, 2.5), { one: true });
  // --- by the windows: a seat in each, the globe, the great book on its lectern ---
  for (const x of [-3.7, 0, 3.7]) stood(yard, 'window seat', x, north, SOUTH, (node) => windowSeat(node, mats, x ? mats.velvet : mats.crimson));
  stood(yard, 'the globe', -1.85, north + 0.65, 0, globe, { one: true });
  stood(yard, 'the lectern', 1.85, north + 0.75, 0, lectern, { one: true });
  passed(yard, "the map table's rug", -3.7, -0.35, 0, (node) => rug(node, mats, 0, 0, 2.2, 1.7, 'madder'));
  for (const [x, z] of [[-4.5, -0.1], [-3.35, -1.15]] as const) passed(yard, "a reader's stool", x, z, 0, (node) => stool(node, mats, 0, 0));
  stood(yard, 'the map table', -3.7, -0.35, 0, (node) => {
    roundTable(node, mats, 0.62);
    sheetOf(node, mats, 'chart', 0.86, 0.6, 0, 0.78, 0, 0.35);
    rolls(node, mats, 0.1, 0.785, -0.42, 4, 0.34);
  }, { one: true });
  stood(yard, 'candelabrum', east - 0.6, north + 0.65, 0.4, candelabrum, { one: true });
  stood(yard, 'candelabrum', west + 0.55, north + 0.6, 0.4, candelabrum, { one: true });
  for (const z of RINGS.z) {
    const ring = new Node();
    ring.position.set(0, RINGS.y, z);
    shell.ceiling.add(ring);
    candleRing(ring, mats, HIGH_CEILING - 0.5 - RINGS.y);
  }
}
