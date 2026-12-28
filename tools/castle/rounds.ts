import type { Stop } from '../../src/data/castle.ts';
import type { Obstacle } from '../../src/types.ts';

/** Count arrivals even when the same point occurs twice on a route. Walkers
 * can start halfway round, and stay at a workbench for hundreds of frames. */
export function visits(route: readonly Stop['at'][]) {
  const points: { x: number; z: number; left: number; near: boolean }[] = [];
  for (const [x, z] of route) {
    const point = points.find(p => p.x === x && p.z === z);
    if (point) point.left++;
    else points.push({ x, z, left: 1, near: false });
  }
  let reached = 0;
  return {
    get reached() { return reached; },
    total: route.length,
    sample(x: number, z: number) {
      for (const p of points) {
        if (!p.left) continue;
        const distance = Math.hypot(p.x - x, p.z - z);
        if (distance > 0.15) p.near = false;
        if (distance < 0.075 && !p.near) {
          p.near = true;
          p.left--;
          reached++;
        }
      }
    },
  };
}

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
      if (clear < gap) {
        gap = clear;
        leg = i;
        x = o.x;
        z = o.z;
      }
    }
  }
  return { gap, leg, x, z };
}
