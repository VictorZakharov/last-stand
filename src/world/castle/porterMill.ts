// The two ward hands grind fresh meal in the kitchen yard between deliveries.
import { COURT } from '../../data/castlePlan';
import { type Node, Vec3 } from '../../engine/api/index.ts';
import type { Obstacle } from '../../types';
import { keepApart, mergeRoom } from '../rooms';
import { board, fine, framed } from './joinery';
import { drum, pole } from './kit';
import type { CastleMats } from './mats';
import { HANDLE_RADIUS } from './porterCargo';
import { vessel } from './wares';

export const MILL_POSTS = [-24.57, -26.24].map(x => ({ x, z: -25.88, yaw: Math.PI, floor: COURT }));
export const MILL_REACH = 0.547;

/** The quern benches are permanent even while the men are unloading. */
export function addMillStops(obstacles: Obstacle[]) {
  for (const post of MILL_POSTS) {
    for (const x of [-0.23, 0.24]) {
      obstacles.push({ x: post.x + x, z: post.z - MILL_REACH, r: 0.31, h: 1.18, aloft: false });
    }
  }
}

/** A runner on a fixed bedstone. The vertical handle is set into the
 * runner itself. Steady the bench by the crossbar beside the meal tray. */
export function porterMill(parent: Node, mats: CastleMats, index: number) {
  const { x, z } = MILL_POSTS[index];
  const bench = framed(parent, x, COURT, z - MILL_REACH);
  bench.name = 'kitchen quern ' + index;
  const fixed = framed(bench, 0, 0, 0);
  for (const s of [-1, 1]) {
    for (const e of [-1, 1]) board(fixed, 0.084, 0.75, 0.084, 0.41 * s, 0, e * 0.215, mats.beams);
    board(fixed, 0.066, 0.096, 0.466, 0.41 * s, 0.15, 0, mats.planks);
    board(fixed, 0.9, 0.078, 0.055, 0, 0.675, s * 0.211, mats.planks);
    board(fixed, 0.97, 0.062, 0.298, 0, 0.748, s * 0.15, mats.timber);
    board(fixed, 0.031, 0.28, 0.045, -0.193 + s * 0.108, 0.81, 0.107, mats.beams);
  }
  board(fixed, 0.8, 0.08, 0.06, 0, 0.174, 0, mats.beams);
  vessel(fixed, [[0, 0], [0.08, 0], [0.12, 0.12], [0.106, 0.12], [0.071, 0.018], [0, 0.018]],
    -0.236, 0.81, -0.12, mats.clay);
  drum(fixed, 0.101, 0.072, 0.082, -0.236, 0.828, -0.12, mats.crumb);
  const left = pole(bench, new Vec3(-0.07, 1.061, 0.107), new Vec3(-0.316, 1.061, 0.107),
    HANDLE_RADIUS, mats.timber, 12);
  left.name = 'quern brace';
  drum(fixed, 0.223, 0.228, 0.093, 0.2, 0.81, 0.038, mats.stone, 28);
  drum(fixed, 0.222, 0.222, 0.009, 0.2, 0.903, 0.038, mats.crumb, 28);
  const wheel = framed(bench, 0.2, 0.912, 0.038);
  wheel.name = 'upper millstone';
  vessel(wheel, [[0.057, 0], [0.216, 0], [0.211, 0.076], [0.081, 0.103], [0.057, 0]],
    0, 0, 0, mats.stone, 28);
  drum(fixed, 0.067, 0.056, 0.072, 0.2, 0.91, 0.038, mats.crumb);
  const right = pole(wheel, new Vec3(0, 0.283, 0.124), new Vec3(0, 0.069, 0.124),
    HANDLE_RADIUS, mats.timber, 12);
  right.name = 'quern crank';
  fine(drum(wheel, 0.025, 0.028, 0.02, 0, 0.093, 0.124, mats.iron));
  fine(drum(wheel, 0.022, 0.022, 0.013, 0, 0.278, 0.124, mats.copper));
  mergeRoom(fixed);
  keepApart(bench);
  return { wheel, handles: { L: left, R: right } };
}
