import type { Node } from '../../engine/api/index.ts';
import type { Obstacle } from '../../types';
import { supplyRound } from './bayQueue';
import { reserved, WaterCrossing } from './freightCrossing';

const water = new WaterCrossing();
export const waterBrake = water.brake;
export function waterLane(x: number, z: number, crossing: boolean, ramp = false) {
  water.observe(x, z, crossing, ramp);
}

/** A moving disc, removed when a shutter rises or a load comes to rest. */
export function staffBlock(obstacles: Obstacle[], r: number, h: number) {
  const stop: Obstacle = { x: 0, z: 0, r, h, aloft: false, moves: true };
  let inRoom = false;
  return (position: { x: number; z: number }, here = true) => {
    if (inRoom !== here) {
      if (here) obstacles.push(stop);
      else {
        const k = obstacles.indexOf(stop);
        if (k >= 0) obstacles.splice(k, 1);
      }
      inRoom = here;
    }
    stop.x = position.x;
    stop.z = position.z;
  };
}

/** Keep a full yoke at the pipes or the wash trough if its next trip would
 * cross a delivery. A pail is already nearly a metre out from the walker.
 * Reserve the approach as well as the crossing so anyone already on the way
 * can finish. The returning team rounds the oven and passes the well again. */
export function waterWait(hour: number, well: boolean): boolean {
  const { time, open } = supplyRound(hour);
  return open && reserved(time, well);
}

/** Walkers meet the actual moving train. Leave the lane open to navigation
 * and remove every collision volume while the train is off duty. */
export function trainObstacles(obstacles: Obstacle[], donkey: Node, driver: Node, bed: Node) {
  const parts: { node: Node; x: number; z: number; body: Obstacle }[] = [];
  function add(node: Node, x: number, z: number, r: number, h: number) {
    const body: Obstacle = { x: 0, z: 0, r, h, moves: true, aloft: false };
    parts.push({ node, x, z, body });
  }
  add(driver, 0, 0, 0.27, 1.8);
  add(donkey, 0, 0.7, 0.245, 1.48);
  add(donkey, 0, 0.2, 0.36, 1.2);
  add(donkey, 0, -0.34, 0.38, 1.14);
  for (const side of [-1, 1]) {
    add(bed, side * 0.3, -0.84, 0.18, 0.72);
    add(bed, side * 0.256, -1.245, 0.315, 1.14);
    add(bed, side * 0.39, -1.6, 0.306, 1.2);
    add(bed, side * 0.256, -1.935, 0.315, 1.14);
  }
  let live = false;
  return (visible: boolean) => {
    if (live !== visible) {
      for (const { body } of parts) {
        if (visible) obstacles.push(body);
        else {
          const i = obstacles.indexOf(body);
          if (i >= 0) obstacles.splice(i, 1);
        }
      }
      live = visible;
    }
    if (!visible) return;
    for (const { node, x, z, body } of parts) {
      const e = node.matrixWorld.elements;
      body.x = e[12] + e[0] * x + e[8] * z;
      body.z = e[14] + e[2] * x + e[10] * z;
    }
  };
}
