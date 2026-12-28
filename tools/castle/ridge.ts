import { landHigh } from '../../src/world/castle/pass/lie.ts';

/** Greatest height of earth above the sightline, in metres. The ridge
 * curves away from the bridge, so its crest is at a different depth on
 * each ray. A single slice at z=51 missed the crest over the north road. */
export function ridgeCover(x: number, y: number, z: number, toX: number, toY: number, toZ: number) {
  let cover = -Infinity;
  for (let step = 15; step < 98; step++) {
    const u = step / 100;
    const hill = landHigh(x + (toX - x) * u, z + (toZ - z) * u);
    cover = Math.max(cover, hill - (y + (toY - y) * u));
  }
  return cover;
}
