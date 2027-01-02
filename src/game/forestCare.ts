import type { Obstacle } from '../types';
import { gap, type Mark } from '../data/forestTrails.ts';

export const AID_TIME = 2.25;
export const AID_REACH = 1.98;

// The patient faces the road. His trunk is behind him and the leaning
// wheel is to his local left. Keep each end of the luggage passable.
export function patientFootprint(obstacles: Obstacle[], home: Mark, side: number) {
  const occupied: Obstacle[] = [];
  function cover(left: number, forward: number, r: number, h: number) {
    const part = { x: home.x - forward * side, z: home.z + left * side, r, h, moves: true, aloft: false };
    occupied.push(part);
    obstacles.push(part);
  }
  cover(0, 0.02, 0.35, 1.38);
  for (const side of [-1, 1]) cover(0.22 * side, -0.11, 0.25, 0.43);
  cover(0.5, -0.14, 0.2, 0.71);
  cover(0.59, -0.36, 0.14, 0.62);
  cover(0.41, 0.08, 0.14, 0.62);
  cover(0.17, 0.42, 0.25, 0.58);
  cover(-0.17, 0.36, 0.23, 0.58);
  cover(0.21, 0.69, 0.15, 0.2);
  return () => {
    for (const part of occupied) {
      const i = obstacles.indexOf(part);
      if (i >= 0) obstacles.splice(i, 1);
    }
    occupied.length = 0;
  };
}

/** Stand by the traveller while he dresses his wound. Either control
 * starts the same treatment. A fight or stepping away interrupts it. */
export class RoadsideCare {
  progress = 0;
  active = false;
  get done() { return this.progress === 1; }

  start(hero: Mark, home: Mark) {
    if (this.active || this.done || gap(hero, home) > AID_REACH) return false;
    this.active = true;
    return true;
  }

  step(dt: number, hero: Mark, home: Mark, safe: boolean) {
    if (!this.active) return false;
    if (!safe || gap(hero, home) > AID_REACH + 0.22) {
      this.progress = 0;
      this.active = false;
      return false;
    }
    this.progress = Math.min(1, this.progress + dt / AID_TIME);
    if (!this.done) return false;
    this.active = false;
    return true;
  }
}
