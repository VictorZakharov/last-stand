// Oak settles on the paving between the roads, each its rows of parts (`propRows.ts`): its circles, its seat and the
// way it's sat on (toward the basin, away from its back) follow from them. One mesh per bench for the seat's ray and
// outline.
import { Material, Mesh, Node } from '../engine/api/index.ts';
import type { Obstacle } from '../types';
import { SETTLE } from '../data/joinery';
import { geometryOfProp, laidProp } from './propRows';
import type { Seat } from './seats';

// Face the fountain from the two gaps either side of the carriage road.
// The library approach and the Crypt lane both need the southern mouth clear.
const places = [
  { x: 3.06, z: 5.57, yaw: -2.64 },
  { x: 3.15, z: -5.32, yaw: -0.54 },
] as const;

export function squareBenches(scene: Node, oak: Material, obstacles: Obstacle[]): Seat[] {
  const geometry = geometryOfProp(SETTLE);
  return places.map(({ x, z, yaw }) => {
    const mesh = new Mesh(geometry, oak);
    mesh.name = 'fountain bench';
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(x, 0.012, z);
    mesh.rotation.y = yaw;
    scene.add(mesh);
    return laidProp(SETTLE, { x, z, yaw, y: 0.012 }, obstacles, [mesh])!;
  });
}
