// A measured coat's surface: its left half given row by row (person/hollisCoat.json, mm in the joint's own frame), read
// anywhere between its points, and its skirt's pleats.
import { Vec3 } from '../../../engine/api/index.ts';
import { clamp, lerp } from '../../../util';
import coat from './hollisCoat.json';

/** Points round the left half from the front to the back: [x, y, z], mm. */
type HalfRow = number[][];

const MM = 0.001;

/** Between the middle two of four numbers, smoothly through them all. */
function between(before: number, from: number, to: number, after: number, t: number): number {
  const [slope, next] = [(to - before) / 2, (after - from) / 2];
  const [square, cube] = [t * t, t * t * t];
  return (2 * cube - 3 * square + 1) * from + (cube - 2 * square + t) * slope + (3 * square - 2 * cube) * to + (cube - square) * next;
}

/** A row's point at `round` of the way from its front to its back (its other half's points carry on past either end). */
function onRow(row: HalfRow, round: number, axis: number): number {
  const last = row.length - 1;
  const at = clamp(round, 0, 1) * last;
  const k = Math.min(last - 1, Math.floor(at));
  const value = (index: number): number => {
    const over = index < 0 ? -index : index > last ? 2 * last - index : index;
    return axis === 0 && over !== index ? -row[over][0] : row[over][axis];
  };
  return between(value(k - 1), value(k), value(k + 1), value(k + 2), at - k);
}

/** The surface through `rows` at a share `up` of them and `round` it (-1 to 1: the back by his right, the front, the
 *  back by his left), in metres. */
function onSurface(rows: HalfRow[], up: number, round: number, into: Vec3): Vec3 {
  const last = rows.length - 1;
  const at = clamp(up, 0, 1) * last;
  const k = Math.min(last - 1, Math.floor(at));
  const [x, y, z] = [0, 1, 2].map((axis) => {
    const value = (index: number): number => onRow(rows[clamp(index, 0, last)], Math.abs(round), axis);
    return between(value(k - 1), value(k), value(k + 1), value(k + 2), at - k);
  });
  return into.set(Math.sign(round) * x * MM, y * MM, z * MM);
}

/** His coat over his trunk (the chest's frame): its waist at `up` 0, its neck at 1. */
export const coatChest = (up: number, round: number, into: Vec3): Vec3 => onSurface(coat.chest, up, round, into);

/** The place on his coat's front nearest `x` aside and `y` up (the chest's frame, m), `off` out of its cloth. */
export function onCoat(x: number, y: number, off: number, into: Vec3): Vec3 {
  let [near, up, round] = [Infinity, 0, 0];
  for (let row = 0; row <= 60; row++) for (let step = 0; step <= 40; step++) {
    const at = coatChest(row / 60, step / 80, into);
    const far = Math.hypot(at.x - Math.abs(x), at.y - y);
    if (far < near) [near, up, round] = [far, row / 60, step / 80];
  }
  coatChest(up, round, into);
  const out = 1 + off / Math.max(Math.hypot(into.x, into.z), 0.02);
  return into.set(Math.sign(x) * into.x * out, y, into.z * out);
}

/** How far the skirt's cloth stands in (or, on a crest, out) at a place round it (m). */
function pleated(down: number, round: number, radius: number): number {
  let into = 0;
  for (const pleat of coat.pleats) {
    const at = down * (pleat.deep.length - 1);
    const k = Math.min(pleat.deep.length - 2, Math.floor(at));
    const deep = lerp(pleat.deep[k], pleat.deep[k + 1], at - k);
    const middle = lerp(pleat.round[k], pleat.round[k + 1], at - k);
    const aside = ((Math.abs(round) - middle) * Math.PI * radius) / (0.36 * pleat.wide * MM);
    into += deep * MM * (Math.exp(-aside * aside) - 0.35 * Math.exp(-((Math.abs(aside) - 2.1) ** 2)));
  }
  return into;
}

/** His coat's skirt as it hangs (the hips' frame): its waist at `down` 0, its hem at 1. */
export function coatSkirt(down: number, round: number, into: Vec3): Vec3 {
  onSurface(coat.hips, down, round, into);
  const radius = Math.hypot(into.x, into.z);
  const kept = 1 - pleated(down, round, radius) / Math.max(radius, 0.05);
  return into.set(into.x * kept, into.y, into.z * kept);
}
