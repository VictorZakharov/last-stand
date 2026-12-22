// Things laid on a body sculpted whole: where a ray meets its surface, and a strap wound round it, lying on what's there.
import { Vec3, type Geometry, type Vec3Tuple } from '../../../engine/api/index.ts';
import type { Field } from '../surfaceNets';
import { woven, type Sheet } from './cloth';

/** The first point of `field`'s surface met from `from` towards `to` (null where none is). */
export function met(field: Field, from: Vec3, to: Vec3, step = 0.006): Vec3 | null {
  const way = to.clone().sub(from);
  const long = way.length();
  way.divideScalar(long);
  const at = from.clone();
  let gone = 0;
  while (gone < long) {
    const d = field(at.x, at.y, at.z);
    if (d <= 0) return at;
    const move = Math.max(step * 0.25, Math.min(step * 4, d * 0.6));
    at.addScaledVector(way, move);
    gone += move;
  }
  return null;
}

/** A strap wound round a body: the middle it goes round, the two ways its loop is laid out (ahead first), its width, how
 *  far it lies off the skin, how far out it's looked for, and the part of the loop it covers (turns, from ahead). */
export interface Strap {
  middle: Vec3Tuple;
  ahead: Vec3Tuple;
  up: Vec3Tuple;
  wide: number;
  off: number;
  reach: number;
  from?: number;
  to?: number;
  cols: number;
  /** how taut it's drawn: the passes that bridge the grooves it crosses (3) */
  taut?: number;
}

/** The strap on `field`, skinned by `hung` (a point's joints by its height). */
export function strapped(field: Field, strap: Strap, tone: Sheet['tone'], hung: (y: number) => [number, number][]): Geometry {
  const { from = 0, to = 1, cols, wide, off, reach, taut = 3 } = strap;
  const middle = new Vec3(...strap.middle);
  const ahead = new Vec3(...strap.ahead).normalize();
  const up = new Vec3(...strap.up).normalize();
  const across = new Vec3().crossVectors(ahead, up).normalize();
  const rows = 4;
  // (its two edges turned in to the skin: a thickness)
  const profile = [[-0.5, 0], [-0.46, 1], [0, 1.25], [0.46, 1], [0.5, 0]];
  const point = (u: number, row: number): Vec3 => {
    const turn = (from + (to - from) * u) * Math.PI * 2;
    const way = ahead.clone().multiplyScalar(Math.cos(turn)).addScaledVector(up, Math.sin(turn));
    const base = middle.clone().addScaledVector(across, -profile[row][0] * wide);
    const on = met(field, base.clone().addScaledVector(way, reach), base) ?? base.clone().addScaledVector(way, reach * 0.5);
    return on.addScaledVector(way, off * profile[row][1]);
  };
  const points = Array.from({ length: (cols + 1) * (rows + 1) }, (_, i) => point(Math.floor(i / (rows + 1)) / cols, i % (rows + 1)));
  // (bridging the grooves it crosses: each point as far out as those beside it, nearly)
  // (a whole turn's two ends beside each other's neighbours: left alone, they drew apart into a gap)
  let smoothed = points;
  const step = rows + 1;
  const round = to - from === 1 ? cols * step : 0;
  for (let pass = 0; pass < taut; pass++) {
    smoothed = smoothed.map((p, i) => {
      const [before, after] = [smoothed[i - step] ?? smoothed[i - step + round], smoothed[i + step] ?? smoothed[i + step - round]].map((at) => at ?? p);
      return before.clone().add(after).multiplyScalar(0.25).addScaledVector(p, 0.5);
    });
  }
  // (and over whatever stands proud under it)
  smoothed.forEach((p, i) => {
    const under = Math.max(0.2, profile[i % (rows + 1)][1]) * off * 0.8 - field(p.x, p.y, p.z);
    if (under > 0) p.addScaledVector(p.clone().sub(middle).normalize(), Math.min(0.04, under * 1.25));
  });
  const at = (u: number, v: number): Vec3 => smoothed[Math.round(u * cols) * (rows + 1) + Math.round(v * rows)];
  return woven({
    cols, rows, at: (u, v, out) => out.copy(at(u, v)), hem: () => 1, hole: () => false, size: [2, wide], tone,
    hung: (u, v) => hung(at(u, v).y),
  });
}
