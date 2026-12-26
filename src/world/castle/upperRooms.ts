// The keep's rooms up the stairs (data/castleKeep.ts `UPPER`), over the four below: the solar over the kitchen, with its
// loom, its harp and its window seats; the riders' long room over the armoury, nine beds made up every morning for the
// nine who rode north with the Marshal; the council chamber over hers, its ten chairs round a model of Highwarden; the
// star room over the rolls, with the glass, the orrery and the charts. And the galleries between them.
//
// Its frame: the keep's, its floor at y = 0 (`yard.group` stands on the upper floor); what's on a wall is hung on the
// wall itself (place.ts `hungOn`), so it's cut away with it.
import { HALL, INSIDE, KEEP_PLACES, UPPER } from '../../data/castleKeep';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { shelfOfBooks, shelveAsOne, shelvingOf } from '../books';
import { gamesTable } from '../chessFurniture';
import { bookPile } from './bound';
import { bookBays, bookcase } from './casework';
import { windowSeat } from './chamberPieces';
import { cloakPegs, standard } from './clothing';
import { arras } from './curtains';
import { banner } from './fittings';
import { fruitBowl } from './food';
import { chair, chest, cot, press, roundTable, settle, stool, table } from './furniture';
import { tapestry } from './hangings';
import type { Shell } from './keep';
import { add, drum, type Yard } from './kit';
import { hungOn, passed, stood } from './place';
import { groupsAbove } from './roomGroups';
import { ridersTable, spinningWheel } from './roomPieces';
import { roundRug, rug } from './rugs';
import { harp, loom } from './solarPieces';
import { broideryFrame, finchCage, musicStand, swift, woolRack } from './solarWork';
import { model, orrery, telescope } from './starPieces';
import { chartChest, librarySteps, quadrant, starFloor } from './starWork';
import { suit } from './suits';
import { basket, candelabrum, chamberstick, CUP, FLASK, globe, jug, rolls, sconce, sheetOf, shield, vessel } from './wares';

const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
const INNER = HALL.half + INSIDE.thick, BETWEEN = INSIDE.thick / 2;
const { top } = UPPER;

function solar(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  passed(yard, "the solar's carpet", -11.2, 6.0, 0, (node) => rug(node, mats, 0, 0, 4.6, 3.2, 'indigo'));
  const [lx, lz] = KEEP_PLACES.loom;
  stood(yard, 'loom', lx, lz, 0.35, loom);
  passed(yard, "the weaver's stool", lx + 0.45, lz + 1.1, 0, (node) => stool(node, mats, 0, 0, 0.55));
  stood(yard, 'yarn', lx + 1.7, lz + 1.3, 0, (node) => { basket(node, mats, 0, 0, 0, mats.madder); basket(node, mats, 0.5, 0, 0.2, mats.ochre, 0.9); }, { one: true });
  const [hx, hz] = KEEP_PLACES.harp;
  stood(yard, 'harp', hx, hz, -0.6, harp);
  passed(yard, "the harper's rug", hx - 0.25, hz + 0.35, -0.6, (node) => rug(node, mats, 0, 0, 2.7, 1.9, 'madder'));
  stood(yard, "the harper's music", hx - 1.25, hz - 0.15, 0.95, musicStand, { one: true });
  passed(yard, "the harper's stool", hx - 0.55, hz + 0.75, 0, (node) => stool(node, mats, 0, 0, 0.5));
  for (const z of [3.4, 8.6]) stood(yard, 'window seat', -INSIDE.x, z, EAST, (node) => windowSeat(node, mats));
  // The same board, two chairs and game picker as the village tables, at gallery height.
  gamesTable({ g: yard.group, M: { oak: mats.planks, timber: mats.timber, pewter: mats.steel, brass: mats.gold },
    obstacles: yard.obstacles, seats: yard.seats! }, 'castleKeep');
  hungOn(shell.above.between, "the solar's tapestry", -11.6, BETWEEN, SOUTH, top, mats, (node) => tapestry(node, mats, 0, 3.42, 3.6, 2.28, 'hills'));
  hungOn(shell.sides.west, 'the arras of the valley', -INSIDE.x, 6.0, EAST, top, mats, (node) => arras(node, mats, 2.3, mats.valley));
  stood(yard, 'spinning wheel', -14.5, 5.3, 1.1, spinningWheel);
  passed(yard, "the spinner's stool", -13.6, 4.75, 0, (node) => stool(node, mats, 0, 0, 0.42));
  stood(yard, 'linen press', -14.9, BETWEEN, SOUTH, (node) => press(node, mats, 1.5, 2.2));
  stood(yard, 'settle', -11.1, INSIDE.z, NORTH, (node) => settle(node, mats, 2.2, mats.crimson));
  stood(yard, "the solar's sideboard", -8.0, BETWEEN, SOUTH, (node) => {
    node.position.z += 0.32;
    table(node, mats, 1.5, 0.55, 0.82);
    fruitBowl(node, mats, -0.4, 0.82, 0);
    jug(node, 0.15, 0.82, 0, mats.pewter, 0.5, 1.1);
    chamberstick(node, mats, 0.5, 0.82, 0.05, 0.2);
  });
  stood(yard, 'candelabrum', -8.4, 7.4, 0.4, candelabrum, { one: true });
  // (wool dyed for the loom, a hank being wound, a hanging half worked, a finch for company)
  stood(yard, 'dyed wool', -15.55, 6.1, EAST, woolRack);
  stood(yard, 'yarn swift', -12.85, 5.55, 0.3, swift, { one: true });
  stood(yard, 'broidery', -12.9, 2.6, 0.35, broideryFrame);
  passed(yard, "the broiderer's carpet", -12.8, 2.85, 0.35, (node) => rug(node, mats, 0, 0, 2.5, 1.7, 'madder'));
  passed(yard, "the finch's carpet", -8.9, 1.75, 0, (node) => rug(node, mats, 0, 0, 2.2, 1.3, 'indigo'));
  passed(yard, "the broiderer's stool", -12.65, 3.4, 0, (node) => stool(node, mats, 0, 0, 0.42));
  stood(yard, "the finch's cage", -9.35, 1.0, 0.3, finchCage, { one: true });
}

/** the riders' beds: along the north wall, and along the wall between, their heads to it (x) */
const COTS = { north: [-15.3, -13.45, -11.6, -9.75, -7.75], south: [-15.3, -13.45, -11.6, -9.75] };

function longRoom(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  let k = 0;
  const bed = (x: number, z: number, turn: number): void => {
    const number = k++;
    stood(yard, "a rider's bed", x, z, turn, (node) => cot(node, mats, number % 2 ? 'red' : 'blue', number % 4 === 1));
    // (each one's stool at the head, with what was left on it, and a mat to put his feet down on)
    const by = turn ? -0.86 : 0.86;
    if (x + by > -7) return;
    passed(yard, "a rider's mat", x + by * 1.06, z + (turn ? -0.17 : 0.17), EAST, (node) => rug(node, mats, 0, 0, 1.15, 0.6, number % 2 ? 'indigo' : 'madder'));
    stood(yard, "a rider's stool", x + by, z + (turn ? 0.76 : -0.76), 0, (node) => {
      stool(node, mats, 0, 0);
      if (number % 3 === 0) bookPile(node, mats, 0, 0.46, 0, 1, number + 2);
      else if (number % 3 === 1) vessel(node, CUP, 0.03, 0.46, 0, mats.steel, 12);
      else chamberstick(node, mats, 0, 0.46, 0, 0.09);
    }, { one: true });
  };
  for (const x of COTS.north) bed(x, -INSIDE.z + 1.06, SOUTH);
  for (const x of COTS.south) bed(x, -BETWEEN - 1.06, NORTH);
  passed(yard, 'the long rug', -11.6, -6.1, 0, (node) => rug(node, mats, 0, 0, 4.3, 2.75, 'madder'));
  // --- their table: nine cups turned down, nine candles, and one lit ---
  stood(yard, "the riders' table", -11.9, -6.1, 0, (node) => ridersTable(node, mats));
  for (const x of [-13.2, -11.9, -10.6]) for (const z of [-5.35, -6.85]) passed(yard, "the riders' stool", x, z, 0, (node) => stool(node, mats, 0, 0));
  hungOn(shell.sides.west, "the riders' tapestry", -INSIDE.x, -6.0, EAST, top, mats, (node) => tapestry(node, mats, 0, 3.36, 2.6, 2.2, 'riders'));
  for (const x of COTS.south) hungOn(shell.above.between, "a rider's shield", x, -BETWEEN, NORTH, top, mats, (node) => shield(node, mats, 0, 1.9, 0.04, 0.3));
  hungOn(shell.above.west, 'cloaks', -INNER, -8.2, WEST, top, mats, (node) => {
    cloakPegs(node, mats, 2.6, 1.9, [mats.blue, mats.leather, null, mats.blue, mats.madder]);
  });
  stood(yard, 'kit chest', -7.1, -1.4, WEST, (node) => chest(node, mats, 0, 0, 1.3));
}

function council(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  const [x, z] = KEEP_PLACES.council;
  passed(yard, "the council's carpet", x, z, 0, (node) => {
    roundRug(node, mats, 2.75, 'madder');
  });
  stood(yard, "the council's table", x, z, 0, (node) => {
    roundTable(node, mats, 1.5);
    model(node, mats, 0.78);
    for (let k = 0; k < 5; k++) {
      const angle = (TAU * k) / 5 + 0.5;
      const [px, pz] = [Math.sin(angle) * 1.18, Math.cos(angle) * 1.18];
      if (k % 2) chamberstick(node, mats, px, 0.78, pz, 0.15);
      else {
        sheetOf(node, mats, k ? 'letter' : 'chart', k ? 0.21 : 0.32, k ? 0.29 : 0.23, px, 0.78, pz, angle);
      }
    }
  });
  // (ten: hers, higher than the rest, and the nine captains')
  for (let k = 0; k < 10; k++) {
    const angle = Math.PI + (TAU * k) / 10;
    stood(yard, "a captain's chair", x + Math.sin(angle) * 2.05, z + Math.cos(angle) * 2.05, angle + Math.PI,
      (node) => { chair(node, mats, 0, 0, 0, k ? mats.velvet : mats.crimson); if (!k) node.scale.set(1.15, 1.2, 1.1); }, { one: true });
  }
  hungOn(shell.above.between, 'the map of the road', 11.6, -BETWEEN, NORTH, top, mats, (node) => tapestry(node, mats, 0, 3.38, 3.5, 2.27, 'map'));
  for (const s of [-1, 1]) {
    hungOn(shell.above.between, 'council sconce', 11.6 + s * 2.4, -BETWEEN, NORTH, top, mats, (node) => sconce(node, mats, 0, 2.0));
    // (the standards in the corners)
    stood(yard, 'a standard', s < 0 ? 7.35 : 15.2, -11.25, s * -0.5, (node) => standard(node, mats, 'tree', 0.94), { one: true });
  }
  stood(yard, 'the despatch press', INSIDE.x, -6.0, WEST, (node) => press(node, mats, 1.8, 2.3));
  stood(yard, "the clerk's table", 15.55, -1.8, WEST, (node) => {
    table(node, mats, 1.6, 0.7);
    rolls(node, mats, -0.45, 0.78, -0.1, 6);
    bookPile(node, mats, 0.45, 0.78, 0, 3, 12);
    vessel(node, FLASK, 0.1, 0.78, 0.1, mats.dark, 10);
    chamberstick(node, mats, 0.16, 0.78, -0.16, 0.2);
  });
  passed(yard, "the clerk's stool", 14.9, -1.8, 0, (node) => stool(node, mats, 0, 0));
  stood(yard, 'the war chest', 7.1, -1.6, EAST, (node) => chest(node, mats, 0, 0, 1.3));
  stood(yard, 'settle', 11.1, -INSIDE.z, SOUTH, (node) => settle(node, mats, 1.9));
}

function starRoom(yard: Yard, shell: Shell): void {
  const { mats, group } = yard;
  const [ox, oz] = KEEP_PLACES.orrery;
  passed(yard, "the star room's carpet", ox, oz, 0, (node) => {
    roundRug(node, mats, 1.95, 'indigo');
    starFloor(node, mats);
  });
  stood(yard, 'orrery', ox, oz, 0, (node) => orrery(yard, node, mats), { one: true });
  const [tx, tz] = KEEP_PLACES.telescope;
  // (turned to the window over the pass)
  stood(yard, 'telescope', tx, tz, 1.75, telescope, { one: true });
  passed(yard, "the watcher's stool", tx - 1.12, tz + 0.2, 0, (node) => stool(node, mats, 0, 0, 0.5));
  stood(yard, 'the quadrant', 14.6, 6.05, 1.15, quadrant, { one: true });
  stood(yard, 'the chart chest', INNER + 0.005, 5.0, EAST, chartChest);
  stood(yard, 'the steps', 11.35, 1.35, 0, librarySteps);
  passed(yard, "the shelves' carpet", 13.75, 1.75, 0, (node) => rug(node, mats, 0, 0, 2.6, 1.4, 'indigo'));
  // --- its books, along the wall between ---
  const rng = mulberry(91);
  const shelving = shelvingOf();
  for (const x of [9.2, 13.6]) {
    stood(yard, 'star books', x, BETWEEN, SOUTH, (node) => {
      const wide = 3.0;
      bookcase(node, mats, wide, 0.12, 0.46, 5);
      node.updateMatrix();
      for (let k = 0; k < 4; k++) for (const [from, to] of bookBays(wide)) shelfOfBooks(group, { oak: mats.planks }, shelving, node, from, to,
        0.17 + k * 0.46, 0.41, rng);
    }, { h: 2.1 });
  }
  shelveAsOne(group, shelving);
  hungOn(shell.above.east, 'the chart of the sky', INNER, 8.3, EAST, top, mats, (node) => tapestry(node, mats, 0, 3.4, 2.3, 2.3, 'star'));
  stood(yard, "the watcher's desk", 11.1, 11.55, NORTH, (node) => {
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
  passed(yard, "the watcher's chair", 11.0, 10.75, 0, (node) => chair(node, mats, 0, 0, 0));
  stood(yard, 'star globe', 7.4, 10.9, 0, globe, { one: true });
  for (const z of [3.4, 8.6]) stood(yard, 'window seat', INSIDE.x, z, WEST, (node) => windowSeat(node, mats, mats.crimson));
  hungOn(shell.sides.east, 'the arras of the pass', INSIDE.x, 6.0, WEST, top, mats, (node) => arras(node, mats, 2.3, mats.pass));
  stood(yard, 'candelabrum', 7.4, 6.2, 1.2, candelabrum, { one: true });
}

function galleries(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  for (const side of [-1, 1]) {
    const wall = side < 0 ? shell.above.west : shell.above.east;
    const out = side < 0 ? EAST : WEST;
    const x = side * HALL.half;
    for (const z of [-5.95, -3.05, 1.35]) hungOn(wall, 'gallery sconce', x, z, out, top, mats, (node) => sconce(node, mats, 0, 1.95));
    stood(yard, 'gallery settle', x, -0.75, out, (node) => settle(node, mats, 1.2, mats.crimson));
    stood(yard, 'gallery harness', side * 5.5, 1.95, out, (node) => suit(node, mats, side < 0 ? 'plate' : 'brigandine'), { one: true });
    hungOn(wall, "the garrison's shield", x, -0.75, out, top, mats, (node) => shield(node, mats, 0, 2.2, 0.04, 0.34, side < 0 ? 'bars' : 'star'));
  }
  hungOn(shell.above.east, 'gallery tapestry', HALL.half, 0.5, WEST, top, mats, (node) => tapestry(node, mats, 0, 3.4, 1.3, 2.3, 'star'));
  banner(shell.sides.south, 4.8, 8.0, 0.1, 1.2, 2.6, mats, yard.updaters);
  banner(shell.sides.south, -4.8, 8.0, 0.1, 1.2, 2.6, mats, yard.updaters);
}

/** The upper rooms furnished, a room a step. */
export function* furnishAbove(yard: Yard, shell: Shell): Generator<void, void, undefined> {
  solar(yard, shell);
  yield;
  longRoom(yard, shell);
  yield;
  council(yard, shell);
  yield;
  starRoom(yard, shell);
  yield;
  yield* groupsAbove(yard, COTS);
  galleries(yard, shell);
}
