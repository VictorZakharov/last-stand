// Cracks in a creature's hide with light in them: each drawn as a line round a limb, laid where the hide really is, a
// groove cut along it and a thread of light at its foot.
import { mergeGeometries, Vec3, type Geometry, type Vec3Tuple } from '../../../engine/api/index.ts';
import { taperTube } from '../shapes';
import type { Field } from '../surfaceNets';
import type { Brush, Tone } from './bodyForm';
import { litAt } from './eyes';
import { met } from './laid';
import { tinted } from './pieces';
import { smoothed, strand } from './strand';

/** A crack: the points it runs through, each a turn round `about` (rad, from ahead towards its left) and a height (m). */
export interface Seam {
  about: Vec3Tuple;
  reach: number;
  points: [turn: number, y: number][];
  /** half its width at its widest (m) */
  r: number;
  /** broken straight from point to point, as rock splits (else a smooth curve) */
  sharp?: boolean;
}

/** `points` joined by straight breaks, each turned aside a little on its way. */
function broken(points: [turn: number, y: number][]): Vec3Tuple[] {
  return points.flatMap(([turn, y], i): Vec3Tuple[] => {
    if (!i) return [[turn, y, 0]];
    const [fromTurn, fromY] = points[i - 1];
    const aside = i % 2 ? 0.13 : -0.13;
    const [across, up] = [(turn - fromTurn) * 0.3, y - fromY];
    const on = (share: number, off: number): Vec3Tuple => (
      [fromTurn + (turn - fromTurn) * share - up * off * 3, fromY + up * share + across * off, 0]
    );
    return [on(0.36, aside), on(0.7, -aside * 0.7), on(1, 0)];
  });
}

/** Where a crack lies on `field`, in the space of the joint that stands at `joint` (the field's own space, at rest). */
export function seamOn(field: Field, { about, reach, points, sharp }: Seam, joint: Vec3): Vec3Tuple[] {
  const line = sharp ? broken(points) : smoothed(points.map(([turn, y]): Vec3Tuple => [turn, y, 0]), 3);
  return line.flatMap(([turn, y]) => {
    const middle = new Vec3(about[0], about[1] + y, about[2]).add(joint);
    const from = middle.clone().add(new Vec3(Math.sin(turn) * reach, 0, Math.cos(turn) * reach));
    const on = met(field, from, middle, 0.004);
    return on ? [on.sub(joint).toArray() as Vec3Tuple] : [];
  });
}

/** how wide a crack stands along it, thin at both ends (`ends` a share of its widest) */
const width = (t: number, ends = 0.35): number =>
  ends + (1 - ends) * Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.6;

/** The groove of a crack along `line`, cut with `b` and dark inside (`own`: `Brush.stain`'s). */
export function cutSeam(b: Brush, line: Vec3Tuple[], r: number, inside: Tone, own = false): void {
  const radii = line.map((_, k) => r * 1.5 * width(k / (line.length - 1)));
  b.cut(strand(line, radii), r * 0.8);
  b.stain(strand(line, radii.map((radius) => radius * 1.5)), inside, r, own);
}

/** The light in the cracks along `lines` (of half-widths `r`), sunk under the hide by `deep` towards `about` (x, z);
 *  `ends` how wide it is at a crack's ends, `per` its rings to each point of a line. */
export function seamLight(lines: { line: Vec3Tuple[]; r: number; about: Vec3Tuple }[],
  deep: number, tone: Tone, glow: number,
  { ends = 0.35, per = 2 }: { ends?: number; per?: number } = {}): Geometry {
  const threads = lines.map(({ line, r, about }) => {
    const sunk = line.map(([x, y, z]) => {
      const inward = new Vec3(about[0] - x, 0, about[2] - z).normalize();
      return new Vec3(x, y, z).addScaledVector(inward, deep);
    });
    const thread = tinted(taperTube(sunk, (t) => r * width(t, ends), Math.round(sunk.length * per), 5), tone);
    const { uv } = thread.attributes;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0, litAt(glow));
    return thread.index ? thread.toNonIndexed() : thread;
  });
  return mergeGeometries(threads)!;
}
