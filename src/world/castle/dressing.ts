// What fills the keep's great rooms below stairs besides what each is for (keepRooms.ts): the hall's sideboards, arms and
// logs, the kitchen's sink, pans and baskets, the armoury's swords, wheel and arrows, the muniment room's lectern, globe
// and maps. The small rooms are smallRooms.ts', the council's councilRoom.ts'. The ways the folk walk and the doors are
// kept clear.
import { HALL, INSIDE } from '../../data/castleKeep';
import { KEEP_ROOMS } from '../../data/castleRooms';
import { Node, Vec3 } from '../../engine/api/index.ts';
import { bookPile, openBook } from './bound';
import { arrow, arrowCask, crossbow, grindstone, helmShelf, spearRack, swordRack } from './armouryPieces';
import { mailShirts, poleArms } from './armouryWalls';
import { sideboard } from './casework';
import { council } from './councilRoom';
import { portiere } from './drapery';
import { cheese, loaf, onions, pan } from './food';
import { chest, lectern, roundTable, settle, stool, table } from './furniture';
import { tapestry } from './hangings';
import { board, framed, frieze } from './joinery';
import { hallBench } from './hallPieces';
import type { Shell as KeepShell } from './keep';
import { pole, type Yard } from './kit';
import { churn, dressingThings, workbench } from './kitchenPieces';
import { overSink, sink, toolRail } from './kitchenWalls';
import type { CastleMats } from './mats';
import { hungOn, passed, stood } from './place';
import { deedBoxes } from './records';
import { rest } from './rest';
import { groupsBelow } from './roomGroups';
import { choppingBlock } from './roomPieces';
import { rug } from './rugs';
import { rushMat } from './rushMat';
import { furnishSmall } from './smallRooms';
import { barrel, crate } from './stores';
import { suit } from './suits';
import { basket, candelabrum, chamberstick, CUP, FLASK, globe, jug, logs, rolls, sconce, shield, sword, vessel } from './wares';

export type Shell = Pick<KeepShell, 'inner' | 'sides' | 'storey'>;

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const EAST = Math.PI / 2, WEST = -Math.PI / 2, NORTH = Math.PI, SOUTH = 0;
/** the hall's walls' faces to the rooms off it (m) */
const INNER = HALL.half + INSIDE.thick;
/** how the hall's two long walls are filled between their doorways: a sideboard with a trophy over it, and the sconces (z);
 *  the guard room's door takes the middle of the east one (m) */
const SIDEBOARDS = [{ side: -1, z: -3.5, wide: 1.8, sconces: [-4.4, 1.95] }, { side: 1, z: -3.7, wide: 1.6, sconces: [-4.4, -3.0] }] as const;

/** Two swords crossed behind a shield. */
function trophy(node: Node, mats: CastleMats): void {
  for (const s of [-1, 1]) sword(node, mats, 0, 2.38, 0.05 + s * 0.016, s * 0.8);
  shield(node, mats, 0, 2.3, 0.13, 0.3);
}

function* hall(yard: Yard, shell: Shell): Generator<void> {
  const { mats } = yard;
  for (const { side, z: at, wide, sconces } of SIDEBOARDS) {
    const wall = side < 0 ? shell.inner.west : shell.inner.east;
    const out = side < 0 ? EAST : WEST;
    const x = side * HALL.half;
    stood(yard, 'sideboard', x, at, out, (node) => sideboard(node, mats, wide));
    yield;
    hungOn(wall, 'trophy of arms', x, at, out, 0, mats, trophy);
    for (const z of sconces) hungOn(wall, 'sconce', x, z, out, 0, mats, (node) => sconce(node, mats, 0, 1.95));
    yield;
    // (either side of the door, under its windows)
    stood(yard, 'harness', side * 2.5, INSIDE.z - 0.55, NORTH, (node) => suit(node, mats, side < 0 ? 'mail' : 'plate'), { one: true });
    yield;
  }
  stood(yard, 'logs', -HALL.half, 1.92, EAST, (node) => logs(node, mats, 0.75, 4));
  hungOn(shell.inner.east, 'hall tapestry', HALL.half, 1.05, WEST, 0, mats, (node) => tapestry(node, mats, 0, 3.6, 1.9, 1.64, 'riders'));
  yield;
  stood(yard, 'ale', 5.35, 1.3, 0, (node) => { barrel(node, mats, 0, 0, 0.95); barrel(node, mats, 0.02, -0.62, 0.8); });
  // (before the great stair)
  for (const side of [-1, 1]) {
    stood(yard, 'candelabrum', side * 3.2, -5.6, 0, candelabrum, { one: true });
  }
}

/** The hall's lower end, inside the door: where a caller sits till he's sent for, and where he leaves his arms and his name. */
function* lowerHall(yard: Yard): Generator<void> {
  const { mats } = yard;
  const z = 8.3;
  passed(yard, "the callers' rug", -4.5, z, EAST, (node) => rug(node, mats, 0, 0, 2.9, 2.1, 'madder'));
  yield;
  stood(yard, "the callers' settle", -HALL.half, z, EAST, (node) => settle(node, mats, 2.2, mats.crimson));
  yield;
  // (a body's room between it and the settle, or he couldn't come to sit)
  stood(yard, "the callers' table", -3.98, z + 0.1, 0, (node) => {
    roundTable(node, mats, 0.52, 0.72);
    jug(node, 0.05, 0.72, -0.16, mats.clay, 0.6, 1);
    for (const [x, along] of [[-0.24, 0.08], [0.2, 0.16]]) vessel(node, CUP, x, 0.72, along, mats.pewter, 12);
    chamberstick(node, mats, -0.1, 0.72, -0.05, 0.12);
    loaf(node, mats, 0.24, 0.72, -0.06, 0.5, 0.75);
  }, { one: true });
  yield;
  for (const [x, along, turn] of [[-3.16, z - 0.35, 0.4], [-3.4, z + 1.0, 1.1]]) passed(yard, "a caller's stool", x, along, turn, (node) => stool(node, mats, 0, 0));
  stood(yard, "the callers' arms", HALL.half, z, WEST, (node) => spearRack(node, mats, 2.0, 5));
  yield;
  passed(yard, "the waiting riders' rug", 3.75, z, EAST, (node) => rug(node, mats, 0, 0, 2.9, 1.8, 'indigo'));
  stood(yard, "the waiting riders' bench", 3.9, z, 0, (node) => { hallBench(node, mats, 2.3); rest(node, { kind: 'bench', height: 0.48, span: 0.8, yaw: -Math.PI / 2 }); });
  yield;
  stood(yard, "the porter's table", 4.45, INSIDE.z - 0.42, NORTH, (node) => {
    table(node, mats, 1.5, 0.66);
    openBook(node, mats, 0.42, 0.3, 0.1, 0.78, 0.02, NORTH + 0.05, 'letter');
    chamberstick(node, mats, -0.42, 0.78, -0.12, 0.17);
    vessel(node, FLASK, -0.24, 0.78, -0.16, mats.dark, 10);
    const left = framed(node, 0.5, 0.8, 0.22, 0);
    left.rotation.set(-Math.PI / 2, 0, 0);
    sword(left, mats, 0, 0, 0, Math.PI / 2 - 0.1);
  });
  passed(yard, "the porter's stool", 4.4, INSIDE.z - 1.15, 0, (node) => stool(node, mats, 0, 0));
  yield;
  stood(yard, 'the dole', -4.5, INSIDE.z - 0.4, NORTH, (node) => {
    chest(node, mats, 0, 0, 1.25);
    basket(node, mats, -1.02, 0, 0, mats.crumb, 1.1);
  });
}

function* kitchen(yard: Yard, shell: Shell): Generator<void> {
  const { mats } = yard;
  const { north } = KEEP_ROOMS.kitchen;
  stood(yard, 'kitchen logs', -INSIDE.x, 3.85, EAST, (node) => logs(node, mats, 1.3, 5));
  // --- the board along the south wall: cheeses, a cleaver in its block, baskets of what the garden gave ---
  yield;
  stood(yard, 'dressing board', -10.6, 11.6, NORTH, (node) => {
    table(node, mats, 2.7, 0.7, 0.86);
    dressingThings(node, mats, 0.86, (x, y) => {
      cheese(node, mats, 0.17, 0.12, x, y, 0);
      cheese(node, mats, 0.13, 0.09, x, y + 0.12, 0, 0.8);
      cheese(node, mats, 0.13, 0.1, x + 0.33, y, 0.02);
    });
  });
  stood(yard, 'chopping block', -12.9, 8.7, 0.3, choppingBlock, { one: true });
  yield;
  passed(yard, 'kitchen stool', -9.2, 9.9, 0, (node) => stool(node, mats, 0, 0));
  stood(yard, 'churn', -7.05, 11.5, 0, churn, { one: true });
  // --- the sink between the bakery's door and the pantry's ---
  yield;
  stood(yard, 'sink', -11.4, north, 0, (node) => sink(node, mats));
  hungOn(shell.inner.between, 'over the sink', -11.35, north, SOUTH, 0, mats, (node) => overSink(node, mats, 1.78));
  yield;
  hungOn(shell.sides.south, "the cook's tools", -10.35, INSIDE.z, NORTH, 0, mats, (node) => toolRail(node, mats, 1.5, 2.05));
  // --- the pans on their rail, past the dresser ---
  hungOn(shell.inner.west, 'pans', -INNER, 9.95, WEST, 0, mats, (node) => {
    board(node, 2.6, 0.1, 0.04, 0, 2.46, 0.02, mats.timber);
    frieze(node, mats, 'braid', 2.54, 0.066, 0, 2.51, 0.04);
    for (let k = 0; k < 8; k++) pan(node, mats, -1.13 + k * 0.323, 2.48, 0.06, [0.15, 0.1, 0.125, 0.085][k % 4], k % 3 === 1 ? mats.iron : mats.copper);
  });
  yield;
  hungOn(shell.sides.south, 'garlic', -8.7, INSIDE.z, NORTH, 0, mats, (node) => {
    board(node, 0.9, 0.07, 0.035, 0, 2.6, 0.0175, mats.timber);
    for (const x of [-0.3, 0, 0.3]) onions(node, mats, x, 2.63, 0.08, 9, x ? mats.canvas : mats.madder);
  });
}

function* armoury(yard: Yard, shell: Shell): Generator<void> {
  const { mats } = yard;
  passed(yard, 'rush mat', -11.3, -7.05, 0, (node) => rushMat(node, mats, 2.7, 1.25));
  yield;
  hungOn(shell.sides.west, 'pole arms', -INSIDE.x, -6.1, EAST, 0, mats, (node) => poleArms(node, mats, 2.35));
  const { south } = KEEP_ROOMS.armoury;
  for (const [x, count] of [[-15.27, 2], [-7.6, 3]]) {
    hungOn(shell.inner.between, 'mail', x, south, NORTH, 0, mats, (node) => mailShirts(node, mats, count, 2.35));
    yield;
  }
  hungOn(shell.inner.between, 'swords', -11.6, south, NORTH, 0, mats, (node) => {
    swordRack(node, mats, 6.0, 14);
  });
  hungOn(shell.inner.west, 'crossbows', -INNER, -9.4, WEST, 0, mats, (node) => {
    board(node, 3.2, 0.12, 0.05, 0, 1.68, 0.025, mats.timber);
    frieze(node, mats, 'vine', 3.14, 0.085, 0, 1.74, 0.05);
    for (let k = 0; k < 4; k++) crossbow(node, mats, -1.2 + k * 0.8, 1.68, 0.1);
  });
  // --- the wheel the points are ground on ---
  yield;
  stood(yard, 'grindstone', -13.75, -5.1, 0.5, grindstone);
  passed(yard, "grinder's stool", -13.95, -6.05, 0, (node) => stool(node, mats, 0, 0, 0.4));
  // --- arrows by the barrel, and the bench they're fletched at ---
  yield;
  stood(yard, 'arrows', -7.1, south - 0.42, 0, (node) => {
    for (const [x, z] of [[0, 0], [-0.75, 0.1]]) arrowCask(node, mats, x, z, 11);
  });
  stood(yard, "fletcher's bench", -INNER - 0.42, -9.6, WEST, (node) => {
    workbench(node, mats, 1.7, 0.7, 0.78, 2);
    for (let k = 0; k < 7; k++) arrow(node, mats, V(0.2, 0.79, -0.18 + k * 0.045), V(-0.5, 0.81, -0.2 + k * 0.055), k % 3 ? mats.canvas : mats.blue);
    for (let k = 0; k < 5; k++) pole(node, V(-0.62, 0.79, 0.24 + k * 0.014), V(0.1, 0.79, 0.23 + k * 0.014), 0.0055, mats.planks, 5);
    basket(node, mats, 0.55, 0.78, 0.02, mats.canvas, 0.7);
  });
  yield;
  hungOn(shell.sides.west, 'helms', -INSIDE.x, -10.45, EAST, 0, mats, (node) => {
    helmShelf(node, mats);
  });
  stood(yard, 'harness', -15.1, -9.1, 1.5, (node) => suit(node, mats, 'brigandine'), { one: true });
  yield;
  stood(yard, 'crates of points', -10.95, -11.35, 0, (node) => {
    crate(node, mats, 0, 0, 0, 0.62, 0.1);
    crate(node, mats, 0.02, 0.63, 0.02, 0.46, -0.2);
  });
}

function* muniments(yard: Yard, shell: Shell): Generator<void> {
  const { mats } = yard;
  passed(yard, "the desk's rug", 11.4, 6.8, 0, (node) => rug(node, mats, 0, 0, 3.8, 3.0, 'madder'));
  yield;
  stood(yard, 'lectern', 7.3, 7.0, WEST, lectern, { one: true });
  stood(yard, 'globe', 13.7, 10.6, 0, globe, { one: true });
  yield;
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
  yield;
  passed(yard, "copyist's stool", 12.4, 10.95, 0, (node) => stool(node, mats, 0, 0));
  stood(yard, 'books in heaps', 7.2, 9.0, 0, (node) => {
    bookPile(node, mats, 0, 0, 0, 9, 3);
    bookPile(node, mats, 0.05, 0, 0.4, 6, 8);
    bookPile(node, mats, 0.33, 0, 0.18, 4, 14);
  });
  yield;
  stood(yard, 'muniment chest', 7.05, 5.5, EAST, (node) => chest(node, mats, 0, 0, 0.95));
  stood(yard, 'muniment chests', 7.0, 10.95, EAST, (node) => { chest(node, mats, -0.56, 0, 1.05); chest(node, mats, 0.56, 0, 1.0, 0.03); });
  // --- where what comes in is sorted, before the cases it goes to ---
  yield;
  stood(yard, 'sorting table', 14.15, 7.3, EAST, (node) => {
    table(node, mats, 2.0, 0.72);
    deedBoxes(framed(node, 0, 0, -0.3), mats, { from: -0.92, to: -0.1, y: 0.78 }, 19);
    rolls(node, mats, 0.28, 0.78, -0.24, 9);
    openBook(node, mats, 0.4, 0.28, 0.02, 0.78, 0.17, 0.06, 'letter');
    bookPile(node, mats, 0.78, 0.78, 0.02, 4, 23);
    chamberstick(node, mats, 0.5, 0.78, 0.22, 0.15);
    vessel(node, FLASK, 0.36, 0.78, 0.24, mats.dark, 10);
  });
  for (const [x, z] of [[13.4, 6.85], [13.35, 7.8]]) passed(yard, "a sorter's stool", x, z, 0, (node) => stool(node, mats, 0, 0));
  yield;
  hungOn(shell.inner.east, "the records' door curtains", INNER, 3.5, EAST, 0, mats, (node) => portiere(node, mats, mats.crimson));
  stood(yard, 'candelabrum', 9.3, 4.7, 0.3, candelabrum, { one: true });
  yield;
  hungOn(shell.sides.south, 'the wheel of the sky', 14.35, INSIDE.z, NORTH, 0, mats, (node) => tapestry(node, mats, 0, 3.5, 1.75, 1.75, 'star'));
  hungOn(shell.inner.east, 'map of the valley', INNER, 8.1, EAST, 0, mats, (node) => tapestry(node, mats, 0, 3.6, 2.6, 1.7, 'map'));
}

/** The keep's rooms below stairs filled, a room a step. */
export function* dress(yard: Yard, shell: Shell): Generator<void, void, undefined> {
  yield* hall(yard, shell);
  yield;
  yield* lowerHall(yard);
  yield;
  yield* kitchen(yard, shell);
  yield;
  yield* armoury(yard, shell);
  yield;
  yield* muniments(yard, shell);
  yield;
  yield* council(yard, shell);
  yield;
  yield* furnishSmall(yard, shell);
  yield;
  yield* groupsBelow(yard);
}
