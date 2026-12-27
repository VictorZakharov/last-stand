// What the keep's ground floor is for (data/castleKeep.ts `KEEP_PLACES`): the great hall's seat, tables, hearth and banners,
// the kitchen, Bram's armoury and Perrin's muniment room. Its ten lights, two of them casting, are all begun here
// (arena.ts' `checkLights`), four of them the rooms' lamps (keepLamps.ts).
import { HALL, INSIDE, KEEP_PLACES, STAIR, UPPER } from '../../data/castleKeep';
import { KEEP_ROOMS } from '../../data/castleRooms';
import { Node, Vec3, type PointLight } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry } from '../../util';
import { shelfOfBooks, shelveAsOne, shelvingOf, type Shelving } from '../books';
import { buildFire } from '../fire';
import { keepApart } from '../rooms';
import { standing, walkedPast } from '../solids';
import { rollingPin } from './acts';
import { bookPile } from './bound';
import { armourBench, brazier, spearRack } from './armouryPieces';
import { canopy } from './canopy';
import { bookBays, bookcase, dresser, ladder as ladderOf } from './casework';
import { writingDesk } from './chamberPieces';
import { banner } from './fittings';
import { roundTable } from './furniture';
import { candleRing, hallBench, hallTable, marshalsSeat } from './hallPieces';
import { breast, fireplace } from './hearths';
import { LEFT } from './innerWalls';
import { board, framed, frieze, relief, turned } from './joinery';
import type { Shell } from './keep';
import { KeepLamps } from './keepLamps';
import { add, at, light, type Yard } from './kit';
import { bakingThings, cauldron, hangingRail, rollerHooks, workbench } from './kitchenPieces';
import { stood } from './place';
import { deedBoxes, pigeonholes } from './records';
import { registerRest, rest } from './rest';
import { ridersBench, ridersPlaces } from './ridersPlaces';
import { runnerRug } from './rugs';
import { barrel, bucket, sack } from './stores';
import { suit } from './suits';
import { LANDING } from './sweepLine';
import { candelabrum, sheetOf, shield } from './wares';

const HEARTH_LIGHT = { color: 0xff9148, intensity: 17, reach: 12 };
const OVEN_LIGHT = { color: 0xff9a54, intensity: 14, reach: 9 };
const COALS_LIGHT = { color: 0xff8238, intensity: 12, reach: 7 };
const CANDLES = { color: 0xffc682, intensity: 20, reach: 14 };

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A light of the keep's that burns still. */
const lamp = (yard: Yard, spec: typeof CANDLES, x: number, y: number, z: number, casts = false): PointLight =>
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
  banner(shell.sides.north, 0, 8.2, 0.1, 1.2, 2.3, mats, yard.updaters);
}

/** One of the hall's long tables with a bench either side of it. */
function longTable(yard: Yard, name: string, [x, z]: readonly [number, number], seed: number): void {
  const long = 6.4;
  stood(yard, name, x, z, 0, (node, mats) => hallTable(node, mats, long, seed));
  for (const side of [-1, 1]) stood(yard, 'hall bench', x + side * 0.92, z, 0, (node, mats) => {
    hallBench(node, mats, long - 0.3);
    rest(node, { kind: 'bench', height: 0.48, span: long / 2 - 0.39, yaw: side * Math.PI / 2 });
  });
}

/** A ring of candles hung from the hall's beams at z, its light under it. */
function chandelier(yard: Yard, shell: Shell, z: number): void {
  const node = new Node();
  node.position.set(0, 5.7, z);
  shell.ceiling.add(node);
  candleRing(node, yard.mats, HALL.high - 5.7);
  lamp(yard, CANDLES, 0, 5.08, z, true);
}

/** The great hall. */
function* hall(yard: Yard, shell: Shell): Generator<void> {
  const { mats, group } = yard;
  // (the runner from the door up to the great stair)
  const from = STAIR.head + STAIR.steps * STAIR.run + 0.05;
  runnerRug(group, mats, 0, from, INSIDE.z - 1.2, 1.8);
  yield;
  seat(yard, shell);
  yield;
  longTable(yard, 'west table', KEEP_PLACES.tableWest, 5);
  yield;
  longTable(yard, 'east table', KEEP_PLACES.tableEast, 9);
  yield;
  const [hx, hz] = KEEP_PLACES.hearth;
  fireplace(yard, 'great hearth', -HALL.half, hz, Math.PI / 2, 1.9, lamp(yard, HEARTH_LIGHT, hx + 1.75, 2.05, hz, true), HEARTH_LIGHT.intensity, 'plate');
  yield;
  breast(shell.inner.west, 0, 1.9, HALL.high, mats, { over: {
    wall: shell.above.west, stump: framed(shell.storey, -HALL.half, 0, 0, Math.PI / 2), from: UPPER.top, left: LEFT.inner,
  } });
  yield;
  chandelier(yard, shell, -2.6);
  // (hung from the galleries' edges over the tables, and high on the walls between the doors up there)
  yield;
  for (const side of [-1, 1]) {
    for (const z of [-5.6, -3.4, -0.6, 1.6]) {
      const edge = new Node();
      edge.position.set(side * (UPPER.edge - 0.1), 0, z);
      edge.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      shell.storey.add(edge);
      banner(edge, 0, UPPER.top - 0.3, 0.04, 0.72, 1.4, mats, yard.updaters);
    }
    banner(side < 0 ? shell.above.west : shell.above.east, side * -8, 7.9, 0.12, 1.25, 2.7, mats, yard.updaters);
  }
}

/** The kitchen: its hearth and its pot, the table the bread's made on, the dresser, the stores. */
function* kitchen(yard: Yard, shell: Shell): Generator<void, Node> {
  const { mats, group } = yard;
  const [ox, oz] = KEEP_PLACES.oven;
  const lit = lamp(yard, OVEN_LIGHT, ox + 2.1, 1.5, oz + 1.1);
  const hearth = fireplace(yard, 'kitchen hearth', -INSIDE.x, oz, Math.PI / 2, 2.1, lit, OVEN_LIGHT.intensity, 'crocks');
  yield;
  cauldron(hearth, mats, 0.95);
  breast(shell.sides.west, -oz, 2.1, HALL.sideHigh, mats, { bare: true });
  const [tx, tz] = KEEP_PLACES.kitchenTable;
  yield;
  const table = at(yard, 'kitchen table', tx, tz);
  workbench(table, mats, 2.6, 1.05, 0.92);
  yield;
  bakingThings(table, mats, 0.92);
  const roller = rollingPin(table, mats, 0.92);
  rollerHooks(table, mats, roller.position);
  keepApart(roller);
  const dough = add(table, shapes.sphere(0.17, 40, 32), mats.canvas, 0, 0.95, -0.27);
  dough.name = 'dough';
  keepApart(dough);
  dough.scale.set(1.15, 0.5, 0.95);
  yield;
  standing(table, group, yard.obstacles);
  yield;
  // --- the dresser against the hall's wall, by the door the dishes go out of ---
  stood(yard, 'dresser', KEEP_ROOMS.kitchen.east, 6.7, -Math.PI / 2, (node) => dresser(node, mats, 3.2));
  // (what's opened today: the rest is down the stair in the corner)
  yield;
  const stores = at(yard, 'stores', -8.35, 11.45);
  for (const [bx, bz] of [[-0.38, 0.05], [0.4, 0.1]]) barrel(stores, mats, bx, bz);
  sack(stores, mats, 0.05, 0, -0.62, 0.95);
  yield;
  standing(stores, group, yard.obstacles);
  const pail = at(yard, 'pail', -7.4, 9.7);
  bucket(pail, mats, 0, 0, 0);
  bucket(pail, mats, 0.42, 0, 0.15);
  yield;
  standing(pail, group, yard.obstacles, { one: true });
  return dough;
}

/** The armoury: the spears in their rack, the shields on their pegs and nine pegs bare, two harnesses on their stands,
 *  Bram's bench, chests of points and the brazier that keeps the damp off. */
function* armoury(yard: Yard, shell: Shell): Generator<void> {
  const { mats, group } = yard;
  const north = -INSIDE.z;
  stood(yard, 'spear rack', -8.6, north, 0, (node) => spearRack(node, mats, 3.0, 11));
  // (the garrison's shields on the wall, and the riders' nine places under them)
  const wall = new Node();
  const [places] = KEEP_PLACES.ridersPlaces;
  wall.position.set(places, 0, 0);
  shell.sides.north.add(wall);
  yield;
  for (let k = 0; k < 5; k++) shield(wall, mats, -1.72 + k * 0.86, 3.42, 0.08, 0.34, (['star', 'quarters', 'bars'] as const)[(k * 2) % 3]);
  yield;
  ridersPlaces(wall, mats);
  yield;
  stood(yard, "the riders' bench", places, north, 0, ridersBench);
  for (const [x, z, turn, which] of [[-15.1, -7.5, 1.4, 'mail'], [-15.2, -4.95, 1.9, 'plate']] as const) {
    yield;
    stood(yard, 'harness', x, z, turn, (node) => suit(node, mats, which), { one: true });
  }
  const [bx, bz] = KEEP_PLACES.armourBench;
  yield;
  const bench = at(yard, 'armour bench', bx, bz);
  armourBench(bench, mats, 0.92);
  yield;
  standing(bench, group, yard.obstacles);
  yield;
  const [cx, cz] = KEEP_PLACES.brazier;
  stood(yard, 'brazier', cx, cz, 0, brazier, { one: true });
  yield;
  buildFire(group, {
    at: V(cx, 0.78, cz), radius: 0.26, height: 0.5, dish: 0.05, light: lamp(yard, COALS_LIGHT, cx + 0.2, 1.7, cz + 0.4),
    intensity: COALS_LIGHT.intensity, smoke: 0.25, smokeColour: 0x3a3634, embers: 1.5, glow: 0.8, bowl: [[-0.12, 0.05], [0, 0.26], [0.06, 0.36]],
  }, yard.updaters);
}

/** What a shelf of the muniments holds, by its case, its bay and how high it is. */
function keptOn(cased: number, bay: number, shelf: number): 'rolls' | 'deeds' | 'books' {
  // (mostly rolls and boxes of deeds: in books alone it was a gentleman's library)
  const even = (cased + bay) % 2 === 0;
  if (shelf === 0 || (shelf === 4 && (bay + cased) % 3 !== 1)) return 'deeds';
  if (shelf === 3 ? !even : even && shelf < 3) return 'rolls';
  return shelf === 2 && (bay * 2 + cased) % 3 === 0 ? 'deeds' : 'books';
}

/** Keep one upright volume free to slide without disturbing the seed or redrawing the entire shelf. */
function workingVolume(group: Node, shelving: Shelving): void {
  let best = Infinity, row = -1, index = -1;
  shelving.forEach(({ matrices }, design) => matrices.forEach(({ elements: m }, i) => {
    if (m[12] < INSIDE.x - 0.35 || m[13] < 1.55 || m[5] < 0.2 || Math.abs(m[1]) > 0.001) return;
    const gap = Math.abs(m[14] - 8.07);
    if (gap < best) { best = gap; row = design; index = i; }
  }));
  if (best > 0.32) return;
  const one = shelvingOf();
  one[row].matrices.push(shelving[row].matrices.splice(index, 1)[0]);
  one[row].colours.push(shelving[row].colours.splice(index, 1)[0]);
  const volume = shelveAsOne(group, one)!;
  volume.name = 'riders volume';
  keepApart(volume);
}

/** The muniment room: the rolls' shelves, a ladder to them, Perrin's desk, and a table with the pass road's map. */
function* muniments(yard: Yard): Generator<void> {
  const { mats, group } = yard;
  const rng = mulberry(77);
  const shelving = shelvingOf();
  const { east, north } = KEEP_ROOMS.muniments;
  const cases = [[east, 4.21, -Math.PI / 2, 2.6, 5], [east, 8.07, -Math.PI / 2, 4.7, 4], [11.4, north, 0, 7.4, 5]] as const;
  let cased = 0;
  for (const [x, z, turn, wide, shelves] of cases) {
    // (the second a shelf lower, under its window's sill)
    const node = at(yard, 'rolls', x, z, turn);
    bookcase(node, mats, wide, 0.12, 0.46, shelves + 1);
    node.updateMatrix();
    for (let k = 0; k < shelves; k++) {
      for (const [bay, [from, to]] of bookBays(wide).entries()) {
        // (rolls and deeds kept together, a bay's low shelves and its high ones, and books between)
        const kept = keptOn(cased, bay, k), y = 0.17 + k * 0.46;
        if (kept === 'rolls') pigeonholes(node, mats, { from, to, y }, cased * 40 + bay * 7 + k);
        else if (kept === 'deeds') deedBoxes(node, mats, { from, to, y }, cased * 40 + bay * 7 + k);
        else shelfOfBooks(group, { oak: mats.planks }, shelving, node, from, to, y, 0.41, rng);
        yield;
      }
    }
    cased++;
    standing(node, group, yard.obstacles, { h: 2.4 });
  }
  yield;
  workingVolume(group, shelving);
  shelveAsOne(group, shelving);
  // (the pilaster between the two along the outer wall)
  const between = at(yard, 'rolls', east, 5.615, -Math.PI / 2);
  board(between, 0.2, 2.44, 0.26, 0, 0, 0.13, mats.timber);
  relief(between, mats, 'tracery', 0.15, 0.5, 0, 1.9, 0.26);
  frieze(between, mats, 'vine', 1.2, 0.12, 0, 0.9, 0.26).rotation.z = Math.PI / 2;
  const ladder = at(yard, 'ladder', 10.4, north + 1.05, 0);
  ladderOf(ladder, mats, 2.6);
  standing(ladder, group, yard.obstacles, { one: true });
  const [dx, dz] = KEEP_PLACES.desk;
  yield;
  const desk = at(yard, 'desk', dx, dz);
  writingDesk(desk, mats, 0.89);
  standing(desk, group, yard.obstacles);
  yield;
  const table = at(yard, 'map table', 9.4, 10.7);
  roundTable(table, mats, 0.72);
  sheetOf(table, mats, 'chart', 1.05, 0.74, 0, 0.78, 0, 0.3);
  for (const [x, z] of [[-0.35, -0.33], [0.5, -0.12], [0.33, 0.36], [-0.5, 0.2]]) turned(table, 'knob', 0.03, 0.05, x, 0.79, z, mats.gold, 10);
  bookPile(table, mats, 0.02, 0.795, -0.5, 1, 4);
  standing(table, group, yard.obstacles, { one: true });
}

/** The ground floor's four great rooms furnished, with every one of the keep's ten lights. */
export function* furnish(yard: Yard, shell: Shell): Generator<void, { lamps: KeepLamps; dough: Node }, undefined> {
  yield* hall(yard, shell);
  yield;
  const dough = yield* kitchen(yard, shell);
  yield;
  const rail = new Node();
  rail.position.set(-11.2, 0, 8.4);
  shell.storey.add(rail);
  hangingRail(rail, yard.mats, HALL.sideHigh);
  yield;
  yield* armoury(yard, shell);
  yield;
  yield* muniments(yard);
  yield;
  const lamps = new KeepLamps(yard, shell, lamp(yard, CANDLES, 0, 2.5, 8.3), CANDLES.intensity);
  walkedPast(shell.ceiling);
  return { lamps, dough };
}
