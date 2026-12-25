// Oak settles on the paving between the roads, each its rows of parts (`propRows.ts`): its circles, its seat and the
// way it's sat on (toward the basin, away from its back) follow from them. One mesh per bench for the seat's ray and
// outline.
import { Material, Mesh, Node } from '../engine/api/index.ts';
import type { Obstacle } from '../types';
import { SETTLE } from '../data/joinery';
import { geometryOfProp, laidProp } from './propRows';
import type { Seat } from './seats';

// Follow each bend of the curb so both back feet stay on the cobbles, clear of the signpost to the east and of every
// path's end (the first stood across the library's way in, from Kenneth's play: "bench in the way of path fix").
const places = [
  { x: 0.36, z: 6.52, yaw: -3.09 },
  { x: 7.23, z: 1.44, yaw: -1.99 },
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
