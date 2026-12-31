// The hall and armoury pieces with no live lights or animation. Keep the
// placement order identical on the worker and in keepRooms.ts.
import { HALL, INSIDE, KEEP_PLACES } from '../../data/castleKeep';
import { KEEP_ROOMS } from '../../data/castleRooms';
import { Node } from '../../engine/api/index.ts';
import { armourBench, brazier, spearRack } from './armouryPieces';
import { ISSUE_RACK, issueRack } from './armouryRack';
import { canopy } from './canopy';
import { dresser } from './casework';
import { candleRing, hallBench, laidTable, marshalsSeat, servingPieces } from './hallPieces';
import type { Shell } from './keep';
import type { Yard } from './kit';
import { buildPiece, stood } from './place';
import { rest } from './rest';
import { ridersBench, ridersPlaces } from './ridersPlaces';
import { suit } from './suits';
import { stoneKnight } from './warden';
import { LANDING } from './sweepLine';
import { candelabrum, shield } from './wares';

/** Keep the chair and its collision circles on the landing's raised floor. */
export function* landingPieces(yard: Yard, north: Node): Generator<void> {
  const [x, z] = KEEP_PLACES.seat;
  stood(yard, "the Marshal's seat", x, z, 0, marshalsSeat, { h: 2, one: true, floor: LANDING });
  yield;
  for (const side of [-1, 1]) {
    stood(yard, 'candlestand', side * 1.45, z - 0.05, 0, candelabrum, { one: true, floor: LANDING });
    yield;
  }
  const crown = new Node();
  crown.name = 'seat canopy';
  north.add(crown);
  buildPiece(crown, yard.mats, (node, mats) => canopy(node, mats, LANDING));
}

/** The ring moves with the ceiling. Its light stays in the live room. */
export function ringAt(node: Node, yard: Yard): void {
  node.name = 'candle ring';
  buildPiece(node, yard.mats, (part, mats) => candleRing(part, mats, HALL.high - 5.7));
}

/** One of the hall's long tables with a bench either side of it. */
function* longTable(yard: Yard, name: string, [x, z]: readonly [number, number], seed: number): Generator<void> {
  const long = 6.4;
  const table = stood(yard, name, x, z, 0, (node, mats) => laidTable(node, mats, long, seed));
  if (table) servingPieces(table, yard.mats);
  yield;
  for (const side of [-1, 1]) stood(yard, 'hall bench', x + side * 0.92, z, 0, (node, mats) => {
    hallBench(node, mats, long - 0.3);
    rest(node, { kind: 'bench', height: 0.48, span: long / 2 - 0.39, yaw: side * Math.PI / 2 });
  });
}

export function* tables(yard: Yard): Generator<void> {
  yield* longTable(yard, 'west table', KEEP_PLACES.tableWest, 5);
  yield;
  yield* longTable(yard, 'east table', KEEP_PLACES.tableEast, 9);
}

export function kitchenDresser(yard: Yard): void {
  stood(yard, 'dresser', KEEP_ROOMS.kitchen.east, 6.7, -Math.PI / 2, (node, mats) => dresser(node, mats, 3.2));
}

export function* armouryStock(yard: Yard, shell: Pick<Shell, 'sides'>): Generator<void> {
  const { mats } = yard;
  const north = -INSIDE.z;
  stood(yard, 'watch rack', ISSUE_RACK.x, ISSUE_RACK.z, 0, issueRack);
  stood(yard, 'spear rack', -7.43, north, 0, (node) => spearRack(node, mats, 0.78, 3));
  // (the garrison's shields on the wall, and the riders' nine places under them)
  const wall = new Node();
  const [places] = KEEP_PLACES.ridersPlaces;
  wall.position.set(places, 0, 0);
  shell.sides.north.add(wall);
  yield;
  for (let k = 0; k < 5; k++) shield(wall, mats, -1.72 + k * 0.86, 3.42, 0.08, 0.34, (['star', 'quarters', 'bars'] as const)[(k * 2) % 3]);
  yield;
  buildPiece(wall, mats, ridersPlaces);
  yield;
  stood(yard, "the riders' bench", places, north, 0, ridersBench);
  for (const [x, z, turn, which] of [[-15.1, -7.5, 1.4, 'mail'], [-15.2, -4.95, 1.9, 'plate']] as const) {
    yield;
    stood(yard, 'harness', x, z, turn, (node) => suit(node, mats, which), { one: true });
  }
  const [bx, bz] = KEEP_PLACES.armourBench;
  yield;
  stood(yard, 'armour bench', bx, bz, 0, node => armourBench(node, mats, 0.92));
  yield;
  const [cx, cz] = KEEP_PLACES.brazier;
  stood(yard, 'brazier', cx, cz, 0, brazier, { one: true });
  yield;
}

export function stairKnight(foot: Node, yard: Yard): void {
  const knight = new Node();
  knight.position.y = 2.05;
  foot.add(knight);
  buildPiece(knight, yard.mats, stoneKnight);
}
