// Where a piece of the keep's furniture stands (dressing.ts, upperRooms.ts): on the floor, stood round or walked past, or
// on a wall, hidden with it as the camera cuts the wall away.
import { Node } from '../../engine/api/index.ts';
import type { Obstacle } from '../../types';
import { standing, walkedPast, type Standing } from '../solids';
import { at, type Yard } from './kit';
import type { CastleMats } from './mats';
import { registerRest } from './rest';

/** What builds a piece into its own node. */
export type Builds = (node: Node, mats: CastleMats) => void;

/** A worker can collect the detached woodwork, or the page can supply it
 *  before placement. The two builds never share a materials object. */
export const furnishings = new WeakMap<CastleMats,
  (node: Node, builds: Builds, solid?: Standing) => 'collected' | 'placed' | undefined>();

export function buildPiece(node: Node, mats: CastleMats, builds: Builds, solid?: Standing): boolean {
  const result = furnishings.get(mats)?.(node, builds, solid);
  if (!result) builds(node, mats);
  return result !== 'collected';
}

/** A piece on the floor at (x, z), turned `turn`, a body kept off what's drawn of it. */
export function stood(yard: Yard, name: string, x: number, z: number, turn: number, builds: Builds, how?: Standing): Node | undefined {
  const node = at(yard, name, x, z, turn);
  if (how?.floor !== undefined) node.position.y = how.floor;
  if (!buildPiece(node, yard.mats, builds, how ?? {})) return;
  const circles: Obstacle[] | undefined = node.userData.keepCircles;
  if (circles) {
    delete node.userData.keepCircles;
    yard.obstacles.push(...circles);
  }
  registerRest(yard, node, circles ?? standing(node, yard.group, yard.obstacles, how));
  return node;
}

/** A piece on the floor walked over or past: a rug, a stool. */
export function passed(yard: Yard, name: string, x: number, z: number, turn: number, builds: Builds): void {
  const node = at(yard, name, x, z, turn);
  if (!buildPiece(node, yard.mats, builds)) return;
  walkedPast(node);
  registerRest(yard, node, []);
}

/** A piece on the face of a wall drawn by `wall`, the face's point (x, z) in the keep's frame and its way out `turn`
 *  (0 to the south), at a floor `floor` high. */
export function hungOn(wall: Node, name: string, x: number, z: number, turn: number, floor: number, mats: CastleMats, builds: Builds): Node {
  const node = new Node();
  node.name = name;
  const { x: wx, y: wy, z: wz } = wall.position;
  const by = wall.rotation.y;
  const [dx, dz] = [x - wx, z - wz];
  node.position.set(dx * Math.cos(by) - dz * Math.sin(by), floor - wy, dx * Math.sin(by) + dz * Math.cos(by));
  node.rotation.y = turn - by;
  wall.add(node);
  buildPiece(node, mats, builds);
  return node;
}
