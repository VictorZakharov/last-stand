// What fills the keep's rooms below stairs besides what each is for (keepRooms.ts): the hall's sideboards, arms and logs,
// the kitchen's tuns, pans and baskets, the armoury's swords, wheel and arrows, the muniment room's lectern, globe and
// maps, the Marshal's hearth, press and washstand. The ways the folk walk and the doors are kept clear.
import { HALL, INSIDE } from '../../data/castleKeep';
import { Node, PointLight, Vec3 } from '../../engine/api/index.ts';
import { bookPile } from './bound';
import { arrow, arrowCask, crossbow, grindstone, helmShelf, swordRack } from './armouryPieces';
import { bowRack, mailShirts, poleArms, rushMat } from './armouryWalls';
import { breadRack, sideboard } from './casework';
import { washing } from './chamberPieces';
import { arras } from './curtains';
import { cheese, onions, pan } from './food';
import { chair, chest, lectern, press, stool, table } from './furniture';
import { tapestry } from './hangings';
import { breast, fireplace } from './hearths';
import { board, frieze } from './joinery';
import type { Shell } from './keep';
import { pole, type Yard } from './kit';
import { churn, dressingThings, tuns, workbench } from './kitchenPieces';
import { crockShelves, overSink, peelingBench, peels, sink, toolRail } from './kitchenWalls';
import type { CastleMats } from './mats';
import { hungOn, passed, stood } from './place';
import { groupsBelow } from './roomGroups';
import { choppingBlock, foldingScreen, warDrum } from './roomPieces';
import { rug } from './rugs';
import { barrel, crate, sack } from './stores';
import { paradeHarness, suit } from './suits';
import { cloakRail, dressingTable } from './wardrobe';
import { basket, candelabrum, chamberstick, FLASK, globe, logs, rolls, sconce, shield, sword, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
/** the faces of the walls the rooms off the hall share, away from the hall and from the middle (m) */
const INNER = HALL.half + INSIDE.thick, BETWEEN = INSIDE.thick / 2;

/** Two swords crossed behind a shield. */
function trophy(node: Node, mats: CastleMats): void {
  for (const s of [-1, 1]) sword(node, mats, 0, 2.38, 0.05 + s * 0.016, s * 0.8);
  shield(node, mats, 0, 2.3, 0.13, 0.3);
}

function hall(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  for (const side of [-1, 1]) {
    const wall = side < 0 ? shell.inner.west : shell.inner.east;
    const out = side < 0 ? EAST : WEST;
    const x = side * HALL.half;
    stood(yard, 'sideboard', x, -3.5, out, (node) => sideboard(node, mats, 1.8));
    hungOn(wall, 'trophy of arms', x, -3.5, out, 0, mats, trophy);
    for (const z of side < 0 ? [-4.75, 1.95] : [-4.75, -2.2, 1.95]) hungOn(wall, 'sconce', x, z, out, 0, mats, (node) => sconce(node, mats, 0, 1.95));
    // (either side of the door, under its windows)
    stood(yard, 'harness', side * 2.5, INSIDE.z - 0.55, NORTH, (node) => suit(node, mats, side < 0 ? 'mail' : 'plate'), { one: true });
  }
  stood(yard, 'logs', -HALL.half, 1.92, EAST, (node) => logs(node, mats, 0.75, 4));
  stood(yard, 'east sideboard', HALL.half, -0.1, WEST, (node) => sideboard(node, mats, 2.4));
  hungOn(shell.inner.east, 'hall tapestry', HALL.half, -0.1, WEST, 0, mats, (node) => tapestry(node, mats, 0, 3.6, 2.2, 1.9, 'riders'));
  stood(yard, 'ale', 5.35, 1.7, 0, (node) => { barrel(node, mats, 0, 0, 0.95); barrel(node, mats, 0.02, -0.62, 0.8); });
  // (before the great stair)
  for (const side of [-1, 1]) {
    stood(yard, 'candelabrum', side * 3.2, -5.6, 0, candelabrum, { one: true });
  }
}

function kitchen(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  stood(yard, 'tuns', -15.2, 2.35, EAST, tuns);
  stood(yard, 'kitchen logs', -INSIDE.x, 8.3, EAST, (node) => logs(node, mats, 1.5, 5));
  // --- the board along the south wall: cheeses, a cleaver in its block, baskets of what the garden gave ---
  stood(yard, 'dressing board', -10.6, 11.6, NORTH, (node) => {
    table(node, mats, 2.7, 0.7, 0.86);
    dressingThings(node, mats, 0.86, (x, y) => {
      cheese(node, mats, 0.17, 0.12, x, y, 0);
      cheese(node, mats, 0.13, 0.09, x, y + 0.12, 0, 0.8);
      cheese(node, mats, 0.13, 0.1, x + 0.33, y, 0.02);
    });
  });
  stood(yard, 'chopping block', -12.9, 8.7, 0.3, choppingBlock, { one: true });
  passed(yard, 'kitchen stool', -9.2, 9.9, 0, (node) => stool(node, mats, 0, 0));
  stood(yard, 'churn', -7.05, 11.5, 0, churn, { one: true });
  // --- the armoury's wall: the crocks' shelves over the peeling bench, and the sink past the dresser ---
  hungOn(shell.inner.between, 'crocks', -14.4, BETWEEN, SOUTH, 0, mats, (node) => crockShelves(node, mats, 2.7, 1.62));
  stood(yard, 'peeling bench', -13.6, 0.72, 0, (node) => peelingBench(node, mats));
  passed(yard, "peeler's stool", -13.3, 1.5, 0, (node) => stool(node, mats, 0, 0, 0.36));
  stood(yard, 'sink', -8.55, BETWEEN, 0, (node) => sink(node, mats));
  hungOn(shell.inner.between, 'over the sink', -8.4, BETWEEN, SOUTH, 0, mats, (node) => overSink(node, mats, 1.78));
  hungOn(shell.sides.west, 'peels', -INSIDE.x, 2.35, EAST, 0, mats, (node) => peels(node, mats, 2.3));
  hungOn(shell.sides.south, "the cook's tools", -9.6, INSIDE.z, NORTH, 0, mats, (node) => toolRail(node, mats, 1.5, 2.05));
  // --- the bread's rack, and the pans on their rail over it ---
  stood(yard, 'bread rack', -INNER, 8.2, WEST, (node) => breadRack(node, mats, 2.1));
  hungOn(shell.inner.west, 'pans', -INNER, 8.2, WEST, 0, mats, (node) => {
    board(node, 2.6, 0.1, 0.04, 0, 2.46, 0.02, mats.timber);
    frieze(node, mats, 'braid', 2.54, 0.066, 0, 2.51, 0.04);
    for (let k = 0; k < 8; k++) pan(node, mats, -1.13 + k * 0.323, 2.48, 0.06, [0.15, 0.1, 0.125, 0.085][k % 4], k % 3 === 1 ? mats.iron : mats.copper);
  });
  hungOn(shell.sides.south, 'garlic', -8.1, INSIDE.z, NORTH, 0, mats, (node) => {
    board(node, 0.9, 0.07, 0.035, 0, 2.6, 0.0175, mats.timber);
    for (const x of [-0.3, 0, 0.3]) onions(node, mats, x, 2.63, 0.08, 9, x ? mats.canvas : mats.madder);
  });
  stood(yard, 'flour', -7.35, 5.9, 0, (node) => { sack(node, mats, 0, 0, 0, 1.0); sack(node, mats, 0.05, 0, 0.55, 0.85); });
}

function armoury(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  passed(yard, 'rush mat', -11.3, -7.5, 0, (node) => rushMat(node, mats, 3.4, 1.9));
  hungOn(shell.sides.west, 'pole arms', -INSIDE.x, -6.1, EAST, 0, mats, (node) => poleArms(node, mats, 2.35));
  hungOn(shell.inner.west, 'longbows', -INNER, -2.75, WEST, 0, mats, (node) => bowRack(node, mats, 5, 1.2));
  for (const [x, count] of [[-15.27, 2], [-7.6, 3]]) hungOn(shell.inner.between, 'mail', x, -BETWEEN, NORTH, 0, mats, (node) => mailShirts(node, mats, count, 2.35));
  hungOn(shell.inner.between, 'swords', -11.6, -BETWEEN, NORTH, 0, mats, (node) => {
    swordRack(node, mats, 6.0, 14);
  });
  hungOn(shell.inner.west, 'crossbows', -INNER, -9.4, WEST, 0, mats, (node) => {
    board(node, 3.2, 0.12, 0.05, 0, 1.68, 0.025, mats.timber);
    frieze(node, mats, 'vine', 3.14, 0.085, 0, 1.74, 0.05);
    for (let k = 0; k < 4; k++) crossbow(node, mats, -1.2 + k * 0.8, 1.68, 0.1);
  });
  // --- the wheel the points are ground on ---
  stood(yard, 'grindstone', -14.3, -2.9, 0.5, grindstone);
  passed(yard, "grinder's stool", -13.6, -2.2, 0, (node) => stool(node, mats, 0, 0, 0.4));
  // --- arrows by the barrel, and the bench they're fletched at ---
  stood(yard, 'arrows', -7.5, -1.2, 0, (node) => {
    for (const [x, z] of [[0, 0], [-0.75, 0.1]]) {
      barrel(node, mats, x, z, 0.8);
      arrowCask(node, mats, x, z, 11);
    }
  });
  stood(yard, "fletcher's bench", -7.15, -3.35, WEST, (node) => {
    workbench(node, mats, 1.7, 0.7, 0.78, 2);
    for (let k = 0; k < 7; k++) arrow(node, mats, V(0.2, 0.79, -0.18 + k * 0.045), V(-0.5, 0.81, -0.2 + k * 0.055), k % 3 ? mats.canvas : mats.blue);
    for (let k = 0; k < 5; k++) pole(node, V(-0.62, 0.79, 0.24 + k * 0.014), V(0.1, 0.79, 0.23 + k * 0.014), 0.0055, mats.planks, 5);
    basket(node, mats, 0.55, 0.78, 0.02, mats.canvas, 0.7);
  });
  // --- the helms on their shelf, over a chest and two shields leant by it ---
  hungOn(shell.sides.west, 'helms', -INSIDE.x, -3.0, EAST, 0, mats, (node) => {
    helmShelf(node, mats);
  });
  stood(yard, 'drum', -7.6, -9.3, 0.4, warDrum, { one: true });
  stood(yard, 'harness', -15.1, -9.1, 1.5, (node) => suit(node, mats, 'brigandine'), { one: true });
  stood(yard, 'crates of points', -10.95, -11.35, 0, (node) => {
    crate(node, mats, 0, 0, 0, 0.62, 0.1);
    crate(node, mats, 0.02, 0.63, 0.02, 0.46, -0.2);
  });
}

function muniments(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  passed(yard, "the desk's rug", 11.4, 6.8, 0, (node) => rug(node, mats, 0, 0, 3.8, 3.0, 'madder'));
  stood(yard, 'lectern', 7.3, 7.0, WEST, lectern, { one: true });
  stood(yard, 'globe', 13.7, 10.6, 0, globe, { one: true });
  stood(yard, 'rolls to be filed', 13.9, 4.2, 0, (node) => {
    for (const [x, z] of [[0, 0], [0.45, 0.25]]) {
      vessel(node, [[0.16, 0], [0.2, 0.5], [0.18, 0.5], [0.14, 0.02]], x, 0, z, mats.straw, 14);
      for (let k = 0; k < 7; k++) {
        const angle = k * 2.4, r = Math.sqrt(k / 7) * 0.11;
        pole(node, V(x + Math.cos(angle) * r, 0.1, z + Math.sin(angle) * r), V(x + Math.cos(angle) * r * 1.5, 0.72 + (k % 3) * 0.06,
          z + Math.sin(angle) * r * 1.5), 0.022,
          mats.page, 8);
      }
    }
  });
  stood(yard, "copyist's table", 12.4, 11.55, NORTH, (node) => {
    table(node, mats, 1.6, 0.66);
    bookPile(node, mats, -0.55, 0.78, 0, 4, 31);
    rolls(node, mats, 0.1, 0.78, -0.12, 7);
    chamberstick(node, mats, 0.6, 0.78, 0, 0.2);
    vessel(node, FLASK, 0.42, 0.78, 0.12, mats.dark, 10);
  });
  passed(yard, "copyist's stool", 12.4, 10.95, 0, (node) => stool(node, mats, 0, 0));
  stood(yard, 'books in heaps', 7.2, 9.0, 0, (node) => {
    bookPile(node, mats, 0, 0, 0, 9, 3);
    bookPile(node, mats, 0.05, 0, 0.4, 6, 8);
    bookPile(node, mats, 0.33, 0, 0.18, 4, 14);
  });
  stood(yard, 'muniment chest', 7.05, 5.2, EAST, (node) => chest(node, mats, 0, 0, 0.95));
  stood(yard, 'candelabrum', 9.3, 4.7, 0.3, candelabrum, { one: true });
  hungOn(shell.inner.east, 'map of the valley', INNER, 8.1, EAST, 0, mats, (node) => tapestry(node, mats, 0, 3.6, 2.6, 1.7, 'map'));
}

function chamber(yard: Yard, shell: Shell): void {
  const { mats } = yard;
  // --- her hearth, lit every evening: its flames alone (the room's light is its lamp's) ---
  fireplace(yard, "the Marshal's hearth", 9.0, -INSIDE.z, SOUTH, 1.5, new PointLight(0xff9148, 0, 1, 2), 0, 'hers');
  breast(shell.sides.north, 9.0, 1.5, HALL.sideHigh, mats);
  passed(yard, 'hearth rug', 9.2, -9.7, 0, (node) => rug(node, mats, 0, 0, 2.2, 1.5, 'madder'));
  passed(yard, 'her chair', 10.6, -9.9, 0, (node) => chair(node, mats, 0, 0, -0.9 + NORTH, mats.crimson));
  stood(yard, 'her press', INSIDE.x, -2.4, WEST, (node) => press(node, mats, 1.7, 2.3));
  stood(yard, 'washstand', INSIDE.x - 0.34, -5.2, WEST, (node) => {
    table(node, mats, 1.0, 0.55, 0.8);
    washing(node, mats, 0.8);
  });
  stood(yard, 'bedside table', 14.9, -10.9, 0, (node) => {
    table(node, mats, 0.55, 0.5, 0.62);
    bookPile(node, mats, -0.08, 0.62, 0, 2, 5);
    chamberstick(node, mats, 0.17, 0.62, 0.08, 0.14);
  });
  hungOn(shell.inner.between, 'the tapestry of the hills', 12.4, -BETWEEN, NORTH, 0, mats, (node) => tapestry(node, mats, 0, 3.75, 3.0, 1.95, 'hills'));
  // (her parade harness under it, which stayed at home; her cloak airing by the fire, and the table she dressed at)
  stood(yard, 'her parade harness', 11.5, -0.82, NORTH, (node) => paradeHarness(node, mats), { one: true });
  stood(yard, 'her cloak', 11.35, -11.15, -0.18, cloakRail);
  stood(yard, 'her dressing table', INNER, -3.95, EAST, dressingTable);
  stood(yard, 'her screen', 13.0, -10.85, -0.35, (node) => foldingScreen(node, mats, mats.velvet));
  hungOn(shell.sides.east, 'the arras of the stag', INSIDE.x, -5.55, WEST, 0, mats, (node) => arras(node, mats, 2.5, mats.stag));
  stood(yard, 'her saddle chest', 13.4, -0.75, NORTH, (node) => chest(node, mats, 0, 0, 1.2));
  stood(yard, 'candelabrum', 7.35, -11.1, 0.5, candelabrum, { one: true });
}

/** The keep's rooms below stairs filled, a room a step. */
export function* dress(yard: Yard, shell: Shell): Generator<void, void, undefined> {
  hall(yard, shell);
  yield;
  kitchen(yard, shell);
  yield;
  armoury(yard, shell);
  yield;
  muniments(yard, shell);
  yield;
  chamber(yard, shell);
  yield;
  yield* groupsBelow(yard);
}
