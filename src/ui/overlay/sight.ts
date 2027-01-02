import type { Enemy } from '../../entities/enemy';
import type { Obstacle } from '../../types';

/** Don't hide a label or partner behind their own stand or post. */
export const OWN_PROP = 0.4;

type Eye = { x: number; y: number; z: number };

/** A label has one height and a partner has three. All rays share the same horizontal segment.
 *  Intersect each column once, then test only heights that no earlier column has hidden.
 *  Props cover everything below their top. A foe can also pass above a lower ray. */
export function hiddenSamples(eye: Eye, x: number, base: number, z: number, heights: readonly number[],
  props: readonly Obstacle[], ground: (x: number, z: number) => number, foes?: readonly Enemy[], own = 0): number {
  const ex = eye.x, ey = eye.y, ez = eye.z;
  const dx = x - ex, dz = z - ez, a = dx * dx + dz * dz;
  if (a < 1e-6) return 0;
  let mask = 0, count = 0;
  const n = props.length, end = n + (foes?.length ?? 0);
  for (let i = 0; i < end; i++) {
    const foe = i < n ? undefined : foes![i - n];
    if (foe && (foe.deadT >= 0 || !foe.obj.visible)) continue;
    const centre = foe ? foe.pos : props[i];
    const cx = centre.x, cz = centre.z, r = foe ? foe.radius : props[i].r;
    const ox = ex - cx, oz = ez - cz;
    const b = ox * dx + oz * dz;
    if (b >= 0) continue;
    const c = ox * ox + oz * oz - r * r;
    const disc = b * b - a * c;
    if (disc <= 0) continue;
    const root = Math.sqrt(disc);
    const t0 = Math.max(0, (-b - root) / a), t1 = Math.min(1, (-b + root) / a);
    if (t0 >= t1) continue;
    // Only columns that the segment actually enters need the two endpoint exclusions.
    if (foe ? c < 0 : Math.hypot(ox, oz) < r) continue;
    if (Math.hypot(x - cx, z - cz) < r + (foe ? own : OWN_PROP)) continue;
    const bottom = foe ? foe.worldY : -Infinity;
    const top = foe ? bottom + foe.height : ground(cx, cz) + props[i].h;
    for (let j = 0; j < heights.length; j++) {
      const bit = 1 << j;
      if (mask & bit) continue;
      const dy = base + heights[j] - ey;
      const y0 = ey + dy * t0, y1 = ey + dy * t1;
      if (Math.min(y0, y1) < top && Math.max(y0, y1) > bottom) {
        mask |= bit;
        if (++count === heights.length) return count;
      }
    }
  }
  return count;
}
