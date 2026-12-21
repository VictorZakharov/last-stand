// Oak settles on the paving between the roads. One mesh per bench for the seat's ray and outline. Its circles and
// seat follow from its boards as drawn (`footprint.ts`).
import { Material, mergeGeometries, Mesh, Node } from '../engine/api/index.ts';
import type { Obstacle } from '../types';
import { boxWithUV } from './props';
import { circlesOver, extentOf, seatOver } from './footprint';
import type { Seat } from './seats';

// Follow each bend of the curb so both back feet stay on the cobbles, clear of the signpost to the east.
const places = [
  { x: -5.22, z: 5.87, yaw: 2.42 },
  { x: 7.23, z: 1.44, yaw: -1.99 },
] as const;

/** sat on facing the basin, between its arms */
const SAT = { sit: 0.15, ends: 0.33, faces: { x: 0, z: 1 } };

export function squareBenches(scene: Node, oak: Material, obstacles: Obstacle[]): Seat[] {
  const board = (w: number, h: number, d: number, x: number, y: number, z: number) =>
    boxWithUV(w, h, d, 0.85, true).translate(x, y, z);
  const seatBoards = [board(1.94, 0.09, 0.21, 0, 0.435, 0.115), board(1.94, 0.09, 0.23, 0, 0.435, -0.115)];
  const parts = [
    ...seatBoards,
    board(1.6, 0.1, 0.12, 0, 0.225, 0),
    board(1.85, 0.18, 0.065, 0, 0.8, -0.23), board(1.92, 0.075, 0.09, 0, 0.942, -0.23),
  ];
  for (const x of [-0.78, 0.78]) {
    parts.push(board(0.12, 0.39, 0.12, x, 0.195, 0.14), board(0.12, 1.02, 0.12, x, 0.51, -0.29),
      board(0.15, 0.09, 0.55, x, 0.345, -0.06), board(0.15, 0.05, 0.15, x, 1.03, -0.29));
  }
  const geometry = mergeGeometries(parts);
  const whole = extentOf([geometry]);
  const top = extentOf(seatBoards);
  for (const part of parts) part.dispose();
  return places.map(({ x, z, yaw }) => {
    const mesh = new Mesh(geometry, oak);
    mesh.name = 'fountain bench';
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(x, 0.012, z);
    mesh.rotation.y = yaw;
    scene.add(mesh);
    const at = { x, z, yaw, y: 0.012 };
    const circles = circlesOver(whole, at);
    obstacles.push(...circles);
    return seatOver(top, at, SAT, circles, [mesh]);
  });
}
