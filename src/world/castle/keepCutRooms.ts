// What stands in the keep's ground floor as it's seen cut through from over it (`keepCut.ts`): the hall's long tables along
// its runner, the foot of the great stair, the hearths, the armoury's racks, the council's table, the kitchen, the
// treasure. The walls alone read as a foundation nobody lived on. Each is a few boards where its own room has the thing
// itself: it's seen from 25 m over it, and only with the keep a ghost.
import { HALL, INSIDE, KEEP_PLACES } from '../../data/castleKeep';
import { KEEP_ROOMS } from '../../data/castleRooms';
import { Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { board, framed, type Paint } from './joinery';
import type { CastleMats } from './mats';
import { rug, runnerRug } from './rugs';
import { block, put } from './wallwork';

/** how high a table, a bench and a chair's back are (m) */
const HIGH = { table: 0.78, bench: 0.46, back: 0.95 };

/** a table `wide` by `long`, its top proud of its two trestles */
function trestled(node: Node, mats: CastleMats, wide: number, long: number): void {
  board(node, wide, 0.06, long, 0, HIGH.table - 0.06, 0, mats.planks);
  for (const end of [-1, 1]) board(node, wide * 0.8, HIGH.table - 0.06, 0.1, 0, 0, end * (long / 2 - 0.5), mats.timber);
}

function benched(node: Node, mats: CastleMats, x: number, long: number): void {
  board(node, 0.32, 0.05, long, x, HIGH.bench - 0.05, 0, mats.beams);
  for (const end of [-1, 1]) board(node, 0.26, HIGH.bench - 0.05, 0.07, x, 0, end * (long / 2 - 0.3), mats.timber);
}

/** a chair its back to -z */
function backed(node: Node, mats: CastleMats, velvet: Paint): void {
  board(node, 0.5, HIGH.bench, 0.46, 0, 0, 0, mats.timber);
  board(node, 0.42, 0.05, 0.4, 0, HIGH.bench, 0.01, velvet);
  board(node, 0.5, HIGH.back, 0.07, 0, 0, -0.24, mats.timber);
}

/** a hearth of `wide` with its back to -z, its mouth sooty */
function hearth(node: Node, mats: CastleMats, wide: number, high: number): void {
  for (const side of [-1, 1]) block(node, 0.4, high, 0.85, side * (wide / 2 + 0.2), 0, 0.42, mats.trim);
  block(node, wide, high, 0.2, 0, 0.003, 0.1, mats.cast);
  block(node, wide + 1.1, 0.07, 1.6, 0, 0, 0.8, mats.trim);
  for (const [x, turn] of [[-0.3, 0.2], [0.25, -0.15]] as const) {
    board(framed(node, x, 0.07, 0.5, turn), 0.7, 0.15, 0.16, 0, 0, 0, mats.timber);
  }
}

/** The rooms' things on `cut`, the plan, its floor at `floor` and its inner walls cut `high` over it. */
export function keepCutRooms(cut: Node, mats: CastleMats, floor: number, high: number): void {
  const rooms = new Node();
  // (a little into the floor: what stands on it has an underside, which the keep's own would lie level with)
  rooms.position.y = floor - 0.004;
  cut.add(rooms);
  const at = (x: number, z: number, turn = 0): Node => framed(rooms, x, 0, z, turn);
  // --- the hall: its runner, its tables, its hearth, the great stair's first steps ---
  runnerRug(framed(rooms, 0, 0.008, 0), mats, 0, -5.0, INSIDE.z - 1.0, 1.8);
  for (const [x, z] of [KEEP_PLACES.tableWest, KEEP_PLACES.tableEast]) {
    const table = at(x, z);
    trestled(table, mats, 1.05, 6.4);
    board(table, 0.4, 0.012, 6.0, 0, HIGH.table, 0, mats.velvet);
    for (const side of [-1, 1]) {
      benched(table, mats, side * 0.92, 6.1);
      for (let k = 0; k < 5; k++) {
        put(table, shapes.cylinder(0.13, 0.1, 0.03, 10), mats.trim, side * 0.36, HIGH.table + 0.015, -2.4 + k * 1.2);
      }
    }
  }
  hearth(at(-HALL.half, KEEP_PLACES.hearth[1], Math.PI / 2), mats, 1.9, high);
  const steps = 7;
  for (let k = 0; k < steps; k++) block(rooms, 3.9, (high * (k + 1)) / steps, 0.36, 0, 0, -5.4 - k * 0.35, mats.trim);
  // (what stands either side of the way in)
  for (const side of [-1, 1]) for (const z of [INSIDE.z - 1.5, 5.6]) {
    block(rooms, 0.8, 0.5, 0.8, side * (HALL.half - 0.7), 0, z, mats.trim);
    put(rooms, shapes.cylinder(0.22, 0.27, high - 0.5, 12), mats.wall, side * (HALL.half - 0.7), 0.5 + (high - 0.5) / 2, z);
  }
  // --- the kitchen: its hearth, its long table, its dresser; the bakery's oven by it ---
  const { kitchen, bakery, armoury, council, muniments, treasury, guardRoom, pantry } = KEEP_ROOMS;
  const middle = ({ west, east, north, south }: typeof kitchen): readonly [number, number] => [(west + east) / 2, (north + south) / 2];
  hearth(at(kitchen.west, 6.7, Math.PI / 2), mats, 2.1, high);
  const [cookX, cookZ] = middle(kitchen);
  trestled(at(cookX, cookZ), mats, 1.2, 3.4);
  board(rooms, 0.5, high, 3.2, kitchen.east - 0.27, 0, 6.7, mats.timber);
  put(rooms, shapes.cylinder(1.05, 1.1, high, 18), mats.rubble, bakery.east - 1.12, high / 2, -1.3);
  put(rooms, shapes.cylinder(0.34, 0.34, 0.03, 12), mats.cast, bakery.east - 1.12, high + 0.012, -1.3);
  for (const [x, z] of [[0.5, 0.6], [1.35, 0.5], [0.5, 1.45]] as const) {
    put(rooms, shapes.cylinder(0.32, 0.29, 0.85, 14), mats.planks, pantry.west + x, 0.425, pantry.north + z);
    put(rooms, shapes.cylinder(0.27, 0.27, 0.02, 14), mats.beams, pantry.west + x, 0.856, pantry.north + z);
  }
  // --- the armoury: racks down its walls and a bench ---
  const [armsX, armsZ] = middle(armoury);
  for (const x of [-3.1, 0, 3.1]) board(rooms, 2.2, high, 0.35, armsX + x, 0, armoury.north + 0.2, mats.timber);
  trestled(at(armsX, armsZ, Math.PI / 2), mats, 0.9, 3.0);
  // --- the council's round table and its chairs, on her rug ---
  const [roundX, roundZ] = middle(council);
  rug(framed(rooms, 0, 0.008, 0), mats, roundX, roundZ, 5.4, 4.6, 'indigo');
  put(rooms, shapes.cylinder(1.5, 1.5, 0.07, 28), mats.planks, roundX, HIGH.table - 0.035, roundZ);
  put(rooms, shapes.cylinder(0.3, 0.5, HIGH.table - 0.07, 12), mats.timber, roundX, (HIGH.table - 0.07) / 2, roundZ);
  for (let k = 0; k < 7; k++) {
    const angle = (k / 7) * Math.PI * 2 + 0.3;
    backed(at(roundX + Math.sin(angle) * 2.05, roundZ + Math.cos(angle) * 2.05, angle + Math.PI), mats, mats.velvet);
  }
  // --- the records' presses and desk; the treasury's chests; the guards' beds ---
  const [paperX, paperZ] = middle(muniments);
  for (let z = muniments.north + 1.2; z < muniments.south - 0.8; z += 1.7) board(rooms, 0.45, high, 1.5, muniments.east - 0.24, 0, z, mats.timber);
  rug(framed(rooms, 0, 0.008, 0), mats, paperX, paperZ, 3.0, 4.4, 'madder');
  trestled(at(paperX, paperZ), mats, 1.0, 2.4);
  for (const z of [-0.6, 0.5]) block(rooms, 0.42, 0.02, 0.56, paperX, HIGH.table, paperZ + z, mats.trim);
  backed(at(paperX - 0.9, paperZ, Math.PI / 2), mats, mats.velvet);
  for (const [k, z] of [-2.9, -1.4, 0.1].entries()) {
    board(rooms, 0.6, 0.55, 1.1, treasury.east - 0.4, 0, z, k % 2 ? mats.timber : mats.planks);
    for (const off of [-0.3, 0.3]) board(rooms, 0.62, 0.567, 0.06, treasury.east - 0.4, 0.003, z + off, mats.cast);
  }
  for (const x of [1.0, 2.5]) {
    board(rooms, 0.95, 0.42, 2.0, guardRoom.east - x, 0, guardRoom.north + 1.1, mats.timber);
    board(rooms, 0.85, 0.12, 1.4, guardRoom.east - x, 0.42, guardRoom.north + 1.35, mats.velvet);
    board(rooms, 0.7, 0.14, 0.4, guardRoom.east - x, 0.42, guardRoom.north + 0.4, mats.sack);
  }
}
