import type { Geometry } from '../engine/api/index.ts';
import { buildStumpGeos } from './stump';

/** the heights a sculpt's trunk is measured between for its girth (m: over its foot's flare, under its break) */
const STUMP_GIRTH_AT = [0.3, 0.5];

/** One of the pool's sculpts, with its trunk's girth and its height (m, at a scale of 1). */
export interface Sculpt {
  geometry: Geometry;
  girth: number;
  height: number;
}

/** The pool's sculpts, each measured: its trunk's farthest out between STUMP_GIRTH_AT, its top. */
export function stumpPool(): Sculpt[] {
  return buildStumpGeos().map((geometry) => {
    const pos = geometry.attributes.position;
    let girth = 0;
    let height = 0;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      height = Math.max(height, y);
      if (y > STUMP_GIRTH_AT[0] && y < STUMP_GIRTH_AT[1]) girth = Math.max(girth, Math.hypot(pos.getX(i), pos.getZ(i)));
    }
    return { geometry, girth, height };
  });
}
