// Oak settles on the paving between the roads, each its rows of parts (`propRows.ts`): its circles, its seat and the
// way it's sat on (toward the basin, away from its back) follow from them. One mesh per bench for the seat's ray and
// outline.
import { Material, Mesh, Node } from '../engine/api/index.ts';
import type { Obstacle } from '../types';
import { geometryOfProp, laidProp, type Prop } from './propRows';
import type { Seat } from './seats';

// Follow each bend of the curb so both back feet stay on the cobbles, clear of the signpost to the east.
const places = [
  { x: -5.22, z: 5.87, yaw: 2.42 },
  { x: 7.23, z: 1.44, yaw: -1.99 },
] as const;

/** a backed settle, sat on between its arms' posts */
const SETTLE: Prop = {
  texel: 0.85,
  sat: { sit: 0.15, ends: 0.33 },
  rows: [
    { size: [1.94, 0.09, 0.21], at: [0, 0.39, 0.115], role: 'seat' },
    { size: [1.94, 0.09, 0.23], at: [0, 0.39, -0.115], role: 'seat' },
    { size: [1.6, 0.1, 0.12], at: [0, 0.175, 0], role: 'rail' },
    { size: [1.85, 0.18, 0.065], at: [0, 0.71, -0.23], role: 'back' },
    { size: [1.92, 0.075, 0.09], at: [0, 0.9045, -0.23], role: 'back' },
    { size: [0.12, 0.39, 0.12], at: [0.78, 0, 0.14], role: 'leg', mirror: 'x' },
    { size: [0.12, 1.02, 0.12], at: [0.78, 0, -0.29], role: 'leg', mirror: 'x' },
    { size: [0.15, 0.09, 0.55], at: [0.78, 0.3, -0.06], role: 'rail', mirror: 'x' },
    { size: [0.15, 0.05, 0.15], at: [0.78, 1.005, -0.29], role: 'leg', mirror: 'x' },
  ],
};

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
