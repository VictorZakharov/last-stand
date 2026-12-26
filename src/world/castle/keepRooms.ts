// What stands in the keep (data/castleKeep.ts `KEEP_PLACES`): the great hall's seat, tables, hearth and banners, Bram's
// armoury, the kitchen, Perrin's muniment room and the Marshal's chamber, kept ready for her. Its ten lights, two of them
// casting, are all here (arena.ts' `checkLights`).
import { Node, Vec3, type PointLight } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { HALL, INSIDE, KEEP_PLACES, STAIR, UPPER } from '../../data/castleKeep';
import { mulberry } from '../../util';
import { shelfOfBooks, shelveAsOne, shelvingOf } from '../books';
import { buildFire } from '../fire';
import { keepApart } from '../rooms';
import { standing, walkedPast } from '../solids';
import { armourBench, brazier, harness, spearRack } from './armouryPieces';
import { ridersPegs } from './armouryWalls';
import { bookBays, bookcase, dresser, ladder as ladderOf } from './casework';
import { greatBed, letters, linenThings, writingDesk } from './chamberPieces';
import { boots } from './clothing';
import { chest, roundTable, table as joined } from './furniture';
import { canopy } from './canopy';
import { LANDING } from './sweepLine';
import { candleRing, hallBench, hallTable, marshalsSeat } from './hallPieces';
import { breast, fireplace } from './hearths';
import { board, frieze, relief, turned } from './joinery';
import type { Shell } from './keep';
import { banner, cage } from './fittings';
import { add, at, block, light, pole, type Yard } from './kit';
import { barrel, bucket, crate, sack } from './stores';
import { bakingThings, cauldron, hangingRail, workbench } from './kitchenPieces';
import type { CastleMats } from './mats';
import { stood } from './place';
import { registerRest } from './rest';
import { rug, runnerRug } from './rugs';
import { bookPile, candelabrum, sheetOf, shield } from './wares';

const HEARTH_LIGHT = { color: 0xff9148, intensity: 17, reach: 12 };
const OVEN_LIGHT = { color: 0xff9a54, intensity: 14, reach: 9 };
const COALS_LIGHT = { color: 0xff8238, intensity: 12, reach: 7 };
const CANDLES = { color: 0xffc682, intensity: 20, reach: 14 };
const LAMP = { color: 0xffd69d, intensity: 14, reach: 16 };
/** how high a room's lantern hangs, and its light under it, far enough from it and the joists not to burn them white (m) */
const LANTERN = { cage: 3.6, light: 2.45 };
/** how much higher the rooms' lamps burn with him upstairs (m) */
export const LAMPS_UP = UPPER.top - 0.5;

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A light of the keep's that burns still. */
const lamp = (yard: Yard, spec: typeof LAMP, x: number, y: number, z: number, casts = false): PointLight =>
  light(yard, spec, x, y, z, casts);

/** The Marshal's seat on the great stair's landing, under its canopy: high-backed, carved, her blue on it, her gloves on its arm as she left them. */
function seat(yard: Yard, shell: Shell): void {
  const { mats, group } = yard;
  const [x, z] = KEEP_PLACES.seat;
  const floor = LANDING;
  const node = at(yard, "the Marshal's seat", x, z);
  node.position.y = floor;
  marshalsSeat(node, mats);
  registerRest(yard, node, standing(node, group, yard.obstacles, { h: 2, one: true, floor }));
  // --- a tall candlestand either side of it ---
  for (const side of [-1, 1]) {
    const stand = at(yard, 'candlestand', side * 1.45, z - 0.05);
    stand.position.y = floor;
    candelabrum(stand, mats);
    standing(stand, group, yard.obstacles, { one: true, floor });
  }
  lamp(yard, { ...CANDLES, intensity: 15, reach: 8 }, 0, 4.4, z + 1.9);
  canopy(shell.sides.north, mats, floor);
  banner(shell.sides.north, 0, 8.2, 0.1, 1.9, 2.3, mats, yard.updaters);
}

/** One of the hall's long tables with a bench either side of it. */
function longTable(yard: Yard, name: string, [x, z]: readonly [number, number], seed: number): void {
  const long = 6.4;
  stood(yard, name, x, z, 0, (node, mats) => hallTable(node, mats, long, seed));
  for (const side of [-1, 1]) stood(yard, 'hall bench', x + side * 0.92, z, 0, (node, mats) => hallBench(node, mats, long - 0.3));
}

/** A ring of candles hung from the hall's beams at z, its light under it. */
function chandelier(yard: Yard, shell: Shell, z: number, casts: boolean): void {
  const node = new Node();
  node.position.set(0, 5.7, z);
  shell.ceiling.add(node);
  candleRing(node, yard.mats, HALL.high - 5.7);
  lamp(yard, CANDLES, 0, 5.08, z, casts);
}

/** The great hall. */
function hall(yard: Yard, shell: Shell): void {
  const { mats, group } = yard;
  // (the runner from the door up to the great stair)
  const from = STAIR.head + STAIR.steps * STAIR.run + 0.05;
  runnerRug(group, mats, 0, from, INSIDE.z - 1.2, 1.8);
  seat(yard, shell);
  longTable(yard, 'west table', KEEP_PLACES.tableWest, 5);
  longTable(yard, 'east table', KEEP_PLACES.tableEast, 9);
  const [hx, hz] = KEEP_PLACES.hearth;
  fireplace(yard, 'great hearth', -HALL.half, hz, Math.PI / 2, 1.9, lamp(yard, HEARTH_LIGHT, hx + 1.75, 2.05, hz, true), HEARTH_LIGHT.intensity);
  breast(shell.inner.west, 0, 1.9, HALL.high, mats);
  chandelier(yard, shell, 8.2, true);
  chandelier(yard, shell, -2.6, false);
  // (hung from the galleries' edges over the tables, and high on the walls between the doors up there)
  for (const side of [-1, 1]) {
    for (const z of [-5.6, -3.4, -0.6, 1.6]) {
      const edge = new Node();
      edge.position.set(side * (UPPER.edge - 0.1), 0, z);
      edge.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      shell.storey.add(edge);
      banner(edge, 0, UPPER.top - 0.3, 0.04, 0.8, 1.35, mats, yard.updaters);
    }
    // (between the roof's posts)
    for (const z of [-8, 8]) {
      banner(side < 0 ? shell.above.west : shell.above.east, side * z, 7.9, 0.12, 1.25, 2.7, mats, yard.updaters);
    }
  }
}

/** The kitchen: the oven's hearth and its spit, the table the bread's made on, the crocks, the stores, and what hangs. */
function kitchen(yard: Yard, shell: Shell): Node {
  const { mats, group } = yard;
  const [ox, oz] = KEEP_PLACES.oven;
  const lit = lamp(yard, OVEN_LIGHT, ox + 2.1, 1.5, oz + 1.1);
  const hearth = fireplace(yard, 'kitchen hearth', -INSIDE.x, oz, Math.PI / 2, 2.1, lit, OVEN_LIGHT.intensity);
  cauldron(hearth, mats, 0.95, mats.crumb);
  breast(shell.sides.west, -oz, 2.1, HALL.sideHigh, mats);
  const [tx, tz] = KEEP_PLACES.kitchenTable;
  const table = at(yard, 'kitchen table', tx, tz);
  workbench(table, mats, 2.6, 1.05, 0.92);
  bakingThings(table, mats, 0.92);
  const dough = add(table, shapes.sphere(0.17, 16, 10), mats.canvas, 0, 0.95, -0.27);
  dough.name = 'dough';
  keepApart(dough);
  dough.scale.set(1.15, 0.5, 0.95);
  standing(table, group, yard.obstacles);
  // --- the dresser against the armoury's wall ---
  stood(yard, 'dresser', -11.2, INSIDE.thick / 2, 0, (node) => dresser(node, mats, 3.2));
  const stores = at(yard, 'stores', -14.6, 10.7);
  for (const [bx, bz] of [[-0.6, 0.5], [0.15, 0.6], [0.9, 0.55]]) barrel(stores, mats, bx, bz);
  sack(stores, mats, 0.1, 0, -0.2, 1.05);
  sack(stores, mats, 0.8, 0, -0.3, 0.95);
  crate(stores, mats, -0.75, 0, -0.45, 0.7, 0.15);
  standing(stores, group, yard.obstacles);
  const pail = at(yard, 'pail', -8.0, 10.6);
  bucket(pail, mats, 0, 0, 0);
  bucket(pail, mats, 0.42, 0, 0.15);
  standing(pail, group, yard.obstacles, { one: true });
  return dough;
}

/** The armoury: the spears in their rack, the shields on their pegs and nine pegs bare, two harnesses on their stands,
 *  Bram's bench, chests of points and the brazier that keeps the damp off. */
function armoury(yard: Yard, shell: Shell): void {
  const { mats, group } = yard;
  const north = -INSIDE.z;
  stood(yard, 'spear rack', -8.6, north, 0, (node) => spearRack(node, mats, 3.0, 11));
  // (the garrison's shields on the wall, and the riders' nine pegs under them)
  const wall = new Node();
  wall.position.set(-13.6, 0, 0);
  shell.sides.north.add(wall);
  for (let k = 0; k < 5; k++) shield(wall, mats, -1.72 + k * 0.86, 3.32, 0.08, 0.36, (['star', 'quarters', 'bars'] as const)[(k * 2) % 3]);
  ridersPegs(wall, mats, 3.9, 2.3);
  for (const [x, z, turn] of [[-15.1, -7.4, 1.4], [-15.1, -5.6, 1.7]]) {
    const stand = at(yard, 'harness', x, z, turn);
    harness(stand, mats);
    standing(stand, group, yard.obstacles, { one: true });
  }
  const [bx, bz] = KEEP_PLACES.armourBench;
  const bench = at(yard, 'armour bench', bx, bz);
  armourBench(bench, mats, 0.92);
  standing(bench, group, yard.obstacles);
  const [cx, cz] = KEEP_PLACES.brazier;
  stood(yard, 'brazier', cx, cz, 0, brazier, { one: true });
  buildFire(group, {
    at: V(cx, 0.78, cz), radius: 0.26, height: 0.5, dish: 0.05, light: lamp(yard, COALS_LIGHT, cx + 0.2, 1.7, cz + 0.4),
    intensity: COALS_LIGHT.intensity, smoke: 0.25, smokeColour: 0x3a3634, embers: 1.5, glow: 0.8, bowl: [[-0.12, 0.05], [0, 0.26], [0.06, 0.36]],
  }, yard.updaters);
  const chests = at(yard, 'chests of points', -10.8, -0.85);
  for (const [x, turn] of [[-1.2, 0.05], [0, -0.04], [1.25, 0.08]]) chest(chests, mats, x, 0, 0.95, turn + Math.PI);
  standing(chests, group, yard.obstacles);
}

/** The muniment room: the rolls' shelves, a ladder to them, Perrin's desk, and a table with the pass road's map. */
function muniments(yard: Yard): void {
  const { mats, group } = yard;
  const rng = mulberry(77);
  const shelving = shelvingOf();
  const cases = [[15.65, 3.488, -Math.PI / 2, 3.8], [15.65, 7.962, -Math.PI / 2, 4.7], [11.4, 0.35, 0, 7.4]] as const;
  for (const [x, z, turn, wide] of cases) {
    const node = at(yard, 'rolls', x, z, turn);
    if (turn) node.position.x = INSIDE.x;
    else node.position.z = INSIDE.thick / 2;
    bookcase(node, mats, wide, 0.12, 0.46, 6);
    node.updateMatrix();
    for (let k = 0; k < 5; k++) for (const [from, to] of bookBays(wide)) shelfOfBooks(group, { oak: mats.planks }, shelving, node, from, to, 0.17 + k * 0.46, 0.41, rng);
    standing(node, group, yard.obstacles, { h: 2.4 });
  }
  shelveAsOne(group, shelving);
  // (the pilaster between the two along the outer wall)
  const between = at(yard, 'rolls', INSIDE.x, 5.5, -Math.PI / 2);
  board(between, 0.2, 2.44, 0.26, 0, 0, 0.13, mats.timber);
  relief(between, mats, 'tracery', 0.15, 0.5, 0, 1.9, 0.26);
  frieze(between, mats, 'vine', 1.2, 0.12, 0, 0.9, 0.26).rotation.z = Math.PI / 2;
  const ladder = at(yard, 'ladder', 9.2, 1.35, 0);
  ladderOf(ladder, mats, 2.6);
  standing(ladder, group, yard.obstacles, { one: true });
  const [dx, dz] = KEEP_PLACES.desk;
  const desk = at(yard, 'desk', dx, dz);
  writingDesk(desk, mats, 0.89);
  standing(desk, group, yard.obstacles);
  const table = at(yard, 'map table', 9.4, 10.7);
  roundTable(table, mats, 0.72);
  sheetOf(table, mats, 'chart', 1.05, 0.74, 0, 0.78, 0, 0.3);
  for (const [x, z] of [[-0.35, -0.33], [0.5, -0.12], [0.33, 0.36], [-0.5, 0.2]]) turned(table, 'knob', 0.03, 0.05, x, 0.79, z, mats.gold, 10);
  bookPile(table, mats, 0.02, 0.795, -0.5, 1, 4);
  standing(table, group, yard.obstacles, { one: true });
}

/** The Marshal's chamber: her bed turned down under its blue canopy, her chest, her other boots by the hearth, the table
 *  with letters nobody has opened, and the linen Nell folds. */
function chamber(yard: Yard): Node {
  const { mats, group } = yard;
  const [bx, bz] = KEEP_PLACES.bed;
  const bed = at(yard, "the Marshal's bed", bx, bz, -Math.PI / 2);
  greatBed(bed, mats);
  registerRest(yard, bed, standing(bed, group, yard.obstacles));
  const foot = at(yard, 'her chest', bx - 2.1, bz, -Math.PI / 2);
  chest(foot, mats, 0, 0, 1.15);
  standing(foot, group, yard.obstacles);
  stood(yard, 'her boots', 10.55, -11.35, 0.3, (node) => boots(node, mats, 0, 0, 0.4), { one: true });
  const table = at(yard, 'her table', 7.1, -9.4, Math.PI / 2);
  joined(table, mats, 1.3, 0.65, 0.82);
  letters(table, mats, 0.82);
  standing(table, group, yard.obstacles);
  const [lx, lz] = KEEP_PLACES.linen;
  const linen = at(yard, 'linen table', lx, lz);
  joined(linen, mats, 1.7, 0.8, 0.86);
  linenThings(linen, mats, 0.86);
  block(linen, 0.31, 0.014, 0.46, -0.155, 0.861, -0.14, mats.canvas);
  const corner = new Node();
  corner.name = 'linen fold';
  corner.position.set(0, 0.88, -0.14);
  linen.add(corner);
  block(corner, 0.285, 0.012, 0.46, 0.143, -0.014, 0, mats.canvas);
  block(corner, 0.016, 0.016, 0.458, 0.248, -0.016, 0, mats.blue);
  keepApart(corner);
  standing(linen, group, yard.obstacles);
  rug(group, mats, 11.2, -7.6, 3.6, 2.6, 'indigo');
  return corner;
}

/** where a lantern hangs in each of the rooms off the hall, and over it in the one above (x, z) */
const LANTERNS = [[-10.2, 6.8], [-10.4, -6.8], [KEEP_PLACES.desk[0] - 0.32, KEEP_PLACES.desk[1] - 0.24], [11, -6.6]] as const;

/** The lamps hung from the rooms' joists, over their lights, cut away with them: below, and above in the same places. */
function lanterns(shell: Shell, mats: CastleMats): void {
  for (const [x, z] of LANTERNS) {
    for (const [from, floor, ceiling] of [[shell.storey, 0, HALL.sideHigh], [shell.ceiling, UPPER.top, HALL.high]] as const) {
      cage(from, mats, x, floor + LANTERN.cage - (floor ? 0.35 : 0), z);
      pole(from, V(x, floor + LANTERN.cage + (floor ? -0.05 : 0.3), z), V(x, ceiling, z), 0.012, mats.iron, 5);
    }
  }
}

/** The keep furnished: every one of its ten lights, two of them casting. Gives the rooms' four lamps, which burn on the
 *  floor he's on (`LAMPS_UP` higher upstairs): a place has ten lights and no more, and no one sees both floors' rooms. */
export function* furnish(yard: Yard, shell: Shell): Generator<void, { lamps: PointLight[]; dough: Node; linen: Node }, undefined> {
  hall(yard, shell);
  yield;
  const dough = kitchen(yard, shell);
  const rail = new Node();
  rail.position.set(-11.2, 0, 8.4);
  shell.storey.add(rail);
  hangingRail(rail, yard.mats, HALL.sideHigh);
  yield;
  armoury(yard, shell);
  yield;
  muniments(yard);
  yield;
  const linen = chamber(yard);
  lanterns(shell, yard.mats);
  walkedPast(shell.ceiling);
  const lamps = LANTERNS.map(([x, z]) => lamp(yard, LAMP, x, LANTERN.light, z));
  return { lamps, dough, linen };
}
