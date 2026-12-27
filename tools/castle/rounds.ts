import type { Stop } from '../../src/data/castle.ts';
import type { Obstacle } from '../../src/types.ts';

/** Include the return walk and the corners walked without stopping. */
export function freeSpace(stops: readonly Pick<Stop, 'at' | 'via'>[], upper: boolean, obstacles: readonly Obstacle[]) {
  let gap = Infinity, leg = -1, x = 0, z = 0;
  const route = stops.flatMap(({ at, via }) => via ? [at, ...via] : [at]);
  for (let i = 0; i < route.length; i++) {
    const [ax, az] = route[i], [bx, bz] = route[(i + 1) % route.length];
    const dx = bx - ax, dz = bz - az, length2 = dx * dx + dz * dz;
    for (const o of obstacles) {
      if (o.moves || o.h < 0.15 || (o.aloft !== undefined && o.aloft !== upper)) continue;
      const t = length2 ? Math.min(1, Math.max(0, ((o.x - ax) * dx + (o.z - az) * dz) / length2)) : 0;
      const clear = Math.hypot(ax + t * dx - o.x, az + t * dz - o.z) - o.r;
      if (clear < gap) { gap = clear; leg = i; x = o.x; z = o.z; }
    }
  }
  return { gap, leg, x, z };
}
