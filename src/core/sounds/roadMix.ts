// The same stream heard from the wooded bank, the bridge and the portcullis.
// Measure in castle coordinates even while the road owns the camera.
import { GATE } from '../../data/castlePlan.ts';
import { BANK, EAST_SILL, roadX, WAGON_END } from '../../data/wagon.ts';

const fade = (d: number, at: number, far: number) => {
  const k = Math.max(0, Math.min(1, (far - d) / (far - at)));
  return k * k * (3 - 2 * k);
};

export function roadsideMix(inCastle: boolean, x: number, z: number) {
  const dx = x - (inCastle ? GATE.x : roadX(WAGON_END));
  const dz = z - (inCastle ? BANK : WAGON_END);
  // A wash on either side of the central pier. The gate deadens the
  // stream in the yard, without cutting it off at the threshold.
  const along = dz + 5.68;
  const water = fade(Math.hypot(dx * 0.66, along), 3, 23) * fade(-dz, 13, 22);
  const trees = inCastle ? 0 : fade(z, EAST_SILL - 15, EAST_SILL) * fade(-dz, -16, 0);
  return { water, trees, dx, along };
}

export function donkeyMix(distance: number, right: number) {
  return { gain: fade(distance, 1.5, 13) / (1 + 0.024 * distance * distance),
    pan: 0.8 * Math.max(-1, Math.min(1, right / Math.max(1, distance))) };
}

/** The rig keeps a negative step while bearing weight. Listen for that
 * edge, including the last landing when the wagon stops to wait. */
export class Hoofbeats {
  private airborne = 0;
  landings(legs: readonly { step: number }[], fresh: boolean) {
    let up = 0;
    for (let i = 0; i < legs.length; i++) if (legs[i].step >= 0) up |= 1 << i;
    const down = fresh ? 0 : this.airborne & ~up;
    this.airborne = up;
    return down;
  }
}
