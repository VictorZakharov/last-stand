// Wood grown as roots grow: strands winding round one another along a limb, round a chest, over a hip. Each is a shape
// for a body's form (form/bodyForm.ts), laid with a small blend so the furrow between two of them stays.
import { Vec3, type Vec3Tuple } from '../../../engine/api/index.ts';
import type { Brush, Tone } from './bodyForm';
import { strand } from './strand';
import type { Shape } from '../sdf';

export interface Braid {
  /** the limb's middle line (m) and its radius at each point */
  along: Vec3Tuple[];
  radii: number[];
  /** how many strands, how many turns each makes from end to end, and where the first starts (turns) */
  count: number;
  turns: number;
  from?: number;
  /** a strand's radius, a share of the limb's (the rest is how far off the middle it winds) */
  thick?: number;
  steps?: number;
}

/** The strands of a braided limb. */
export function braid({ along, radii, count, turns, from = 0, thick = 0.5, steps = 9 }: Braid): Shape[] {
  const points = along.map((p) => new Vec3(...p));
  const last = points.length - 1;
  const way = points[last].clone().sub(points[0]).normalize();
  const across = new Vec3(Math.abs(way.x) < 0.8 ? 1 : 0, 0, Math.abs(way.x) < 0.8 ? 0 : 1).addScaledVector(way, 0);
  across.addScaledVector(way, -across.dot(way)).normalize();
  const up = new Vec3().crossVectors(way, across);
  return Array.from({ length: count }, (_, k) => {
    const line: Vec3Tuple[] = [];
    const wide: number[] = [];
    // (each its own thickness: a cable's are alike, a root's never)
    const own = thick * (0.86 + ((k * 7) % 5) * 0.075);
    for (let s = 0; s <= steps; s++) {
      const t = (s / steps) * last;
      const span = Math.min(last - 1, Math.floor(t));
      const r = radii[span] + (radii[span + 1] - radii[span]) * (t - span);
      const turn = (from + k / count + (s / steps) * turns) * Math.PI * 2;
      const at = points[span].clone().lerp(points[span + 1], t - span)
        .addScaledVector(across, Math.cos(turn) * r * (1 - own)).addScaledVector(up, Math.sin(turn) * r * (1 - own));
      line.push(at.toArray() as Vec3Tuple);
      wide.push(r * own);
    }
    return strand(line, wide);
  });
}

/** Strands wound round a barrel (a chest, a hip) of half sizes `half` about `middle`, from `low` to `high` (-1 its foot,
 *  1 its top), each its own way round. */
export function basket(middle: Vec3Tuple, half: Vec3Tuple, { count, turns, low, high, r, from = 0, steps = 10 }:
{ count: number; turns: number; low: number; high: number; r: number; from?: number; steps?: number }): Shape[] {
  return Array.from({ length: count }, (_, k) => {
    const line: Vec3Tuple[] = [];
    for (let s = 0; s <= steps; s++) {
      const up = low + (high - low) * (s / steps);
      const round = Math.sqrt(Math.max(0.05, 1 - up * up));
      const turn = (from + k / count + (s / steps) * turns) * Math.PI * 2;
      line.push([middle[0] + Math.sin(turn) * half[0] * round, middle[1] + up * half[1], middle[2] + Math.cos(turn) * half[2] * round]);
    }
    const own = r * (0.82 + ((k * 7) % 5) * 0.09);
    return strand(line, [own, own * 0.9]);
  });
}

/** Strands laid each in its own shade of `tones`. */
export function wound(brush: Brush, strands: Shape[], tones: Tone[], blend: number): void {
  strands.forEach((shape, i) => brush.in(tones[i % tones.length]).hide(shape, blend));
}
