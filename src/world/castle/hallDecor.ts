// The hall and armoury pieces with no live lights or animation. Keep the
// placement order identical on the worker and in keepRooms.ts.
import { INSIDE, KEEP_PLACES } from '../../data/castleKeep';
import { KEEP_ROOMS } from '../../data/castleRooms';
import { Node } from '../../engine/api/index.ts';
import { armourBench, brazier, spearRack } from './armouryPieces';
import { dresser } from './casework';
import { hallBench, hallTable } from './hallPieces';
import type { Shell } from './keep';
import type { Yard } from './kit';
import { buildPiece, stood } from './place';
import { rest } from './rest';
import { ridersBench, ridersPlaces } from './ridersPlaces';
import { suit } from './suits';
import { stoneKnight } from './warden';
import { shield } from './wares';

/** One of the hall's long tables with a bench either side of it. */
function* longTable(yard: Yard, name: string, [x, z]: readonly [number, number], seed: number): Generator<void> {
  const long = 6.4;
  stood(yard, name, x, z, 0, (node, mats) => hallTable(node, mats, long, seed));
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
  stood(yard, 'spear rack', -8.6, north, 0, (node) => spearRack(node, mats, 3.0, 11));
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
