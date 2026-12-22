// The bones of a skeleton sculpted whole (form/bodyForm.ts), a little stouter and rounder than a man's so they read from
// the run's camera and stay friendly close up: each laid by a brush in its joint's own space, the limb's bones down -y.
// The Hollow Husk's body and the Rift Witch's arms are made of them; a real skeleton's bones at their own sizes are
// ossuary.ts's.
import type { Vec3Tuple } from '../../../engine/api/index.ts';
import { ellipsoid } from '../sdf';
import type { Brush, Tone } from './bodyForm';
import { smoothed, strand } from './strand';

/** What bones are coloured: their shafts, their worn ends, and the gristle between a rib and the breastbone. */
export interface BoneTones { bone: Tone; end: Tone; gristle: Tone }

const mid = (a: Vec3Tuple, b: Vec3Tuple, t: number): Vec3Tuple => [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * t) as Vec3Tuple;

/** A long bone's shaft from `a` to `b`, `r` thick at its middle and half as thick again where it runs into its ends. */
export function shaft(b: Brush, from: Vec3Tuple, to: Vec3Tuple, r: number, bow: Vec3Tuple = [0, 0, 0]): void {
  const bowed = mid(from, to, 0.5).map((value, i) => value + bow[i]) as Vec3Tuple;
  const points = smoothed([from, mid(mid(from, to, 0.22), bowed, 0.25), bowed, mid(mid(from, to, 0.78), bowed, 0.25), to], 3);
  const last = points.length - 1;
  b.hide(strand(points, points.map((_, i) => r * (1 + 0.55 * Math.abs((i / last) * 2 - 1) ** 3))), r * 0.5);
}

/** An upper arm's bone, `long` m from the shoulder to the elbow: a round head, a shaft, the two knuckles of the elbow. */
export function upperArm(b: Brush, long: number, r: number, { bone, end }: BoneTones): void {
  shaft(b.in(bone), [0.004, -r * 0.8, 0], [0, -long + r * 1.4, 0], r, [0.004, 0, 0.004]);
  b.in(end).hide(ellipsoid(-r * 0.2, 0, -r * 0.1, r * 1.85, r * 1.8, r * 1.8), r * 0.5);
  b.hide(ellipsoid(r * 1.0, -r * 1.0, r * 0.6, r * 0.95, r * 1.2, r * 0.95), r * 0.6);
  for (const side of [1, -1]) b.hide(ellipsoid(side * r * 1.05, -long + r * 0.75, 0, r * 1.05, r * 1.15, r * 1.2), r * 0.45);
}

/** A forearm's two bones, `long` m from the elbow to the wrist, apart in the middle; `turn` how far the wrist's two ends
 *  are turned round the arm from the elbow's (rad: the hand's own turn). */
export function forearm(b: Brush, long: number, r: number, turn: number, { bone, end }: BoneTones): void {
  const aside = r * 1.35;
  const wrist = (side: number, y: number): Vec3Tuple => [side * aside * Math.cos(turn), y, -side * aside * Math.sin(turn)];
  // (the inner bone hooks up behind the elbow)
  b.in(end).hide(strand([[-aside * 0.4, r * 1.1, -r * 1.7], [-aside * 0.6, -r * 1.2, -r * 0.9]], [r * 1.0, r * 1.15]), r * 0.5);
  b.hide(ellipsoid(aside, -r * 1.7, r * 0.2, r * 1.25, r * 0.8, r * 1.2), r * 0.4);
  for (const side of [1, -1]) {
    shaft(b.in(bone), [side * aside * 0.95, -r * 2.2, side > 0 ? r * 0.2 : -r * 0.6], wrist(side, -long + r * 1.4), r * 0.82,
      [side * r * 0.55, 0, 0]);
    b.in(end).hide(ellipsoid(...wrist(side, -long + r * 0.8), r * 1.12, r * 1.05, r * 1.12), r * 0.4);
  }
}

/** A thighbone from the hip to the knee: its ball on a slanting neck, the knob outside it, a stout shaft leaning in, two
 *  knuckles at the knee and the kneecap before them. */
export function thighbone(b: Brush, long: number, r: number, { bone, end }: BoneTones): void {
  b.in(end).hide(ellipsoid(0, 0, 0, r * 1.45, r * 1.45, r * 1.45), r * 0.3);
  b.in(bone).hide(strand([[0, 0, 0], [r * 1.9, -r * 0.9, 0]], [r * 0.85, r * 1.0]), r * 0.5);
  b.in(end).hide(ellipsoid(r * 2.2, -r * 0.7, -r * 0.1, r * 1.05, r * 1.45, r * 1.1), r * 0.6);
  shaft(b.in(bone), [r * 1.9, -r * 1.6, 0], [0, -long + r * 1.9, 0], r, [0, 0, r * 0.35]);
  for (const side of [1, -1]) b.in(end).hide(ellipsoid(side * r * 0.95, -long + r * 0.95, -r * 0.1, r * 1.05, r * 1.25, r * 1.4), r * 0.5);
  b.hide(ellipsoid(0, -long + r * 0.9, r * 1.75, r * 1.05, r * 1.2, r * 0.6), r * 0.2);
}

/** A shin's two bones from the knee to the ankle: the great one before, the thin one beside it. */
export function shin(b: Brush, long: number, r: number, { bone, end }: BoneTones): void {
  b.in(end).hide(ellipsoid(0, -r * 1.25, -r * 0.1, r * 1.9, r * 0.8, r * 1.45), r * 0.6);
  shaft(b.in(bone), [0, -r * 1.7, r * 0.15], [-r * 0.25, -long + r * 1.5, 0], r, [0, 0, r * 0.45]);
  shaft(b.in(bone), [r * 1.65, -r * 2.2, -r * 0.5], [r * 1.35, -long + r * 1.0, -r * 0.1], r * 0.55, [r * 0.3, 0, -r * 0.2]);
  b.in(end).hide(ellipsoid(-r * 0.4, -long + r * 0.9, 0, r * 1.35, r * 1.15, r * 1.25), r * 0.5);
  b.hide(ellipsoid(r * 1.35, -long + r * 0.55, -r * 0.1, r * 0.8, r * 1.1, r * 0.85), r * 0.35);
}

/** the toes from the great one out: each one's ball (across, ahead), its length and radius, in shares of the foot */
const TOES: [number, number, number, number][] = [
  [-0.030, 0.108, 0.05, 0.0135], [-0.009, 0.118, 0.044, 0.0105], [0.0105, 0.114, 0.04, 0.0102], [0.029, 0.104, 0.036, 0.0098],
  [0.046, 0.088, 0.032, 0.0095],
];

/** A foot's bones, standing on the ground `down` m under its joint, its great toe to -x: the heel, the ankle's block, and
 *  five long bones running to the toes. */
export function bonyFoot(b: Brush, down: number, { bone, end }: BoneTones): void {
  b.in(end).hide(ellipsoid(0, -0.006, 0.0, 0.026, 0.024, 0.032), 0.01);
  b.hide(strand([[0, -0.014, -0.008], [0, -down + 0.024, -0.05]], [0.022, 0.023]), 0.012);
  b.hide(ellipsoid(0.002, -down * 0.5, 0.036, 0.034, 0.02, 0.028), 0.012);
  for (const [x, ahead, long, r] of TOES) {
    const ball: Vec3Tuple = [x, -down + r * 1.15, ahead];
    b.in(bone).hide(strand([[x * 0.62, -down * 0.52, 0.045], mid([x * 0.62, -down * 0.52, 0.045], ball, 0.55), ball], [r * 1.05, r * 0.8, r * 1.0]), 0.0035);
    b.in(end).hide(ellipsoid(...ball, r * 1.25, r * 1.2, r * 1.25), 0.003);
    const [knuckle, tip]: Vec3Tuple[] = [[x * 1.04, -down + r * 1.9, ahead + long * 0.5], [x * 1.08, -down + r * 0.95, ahead + long]];
    b.in(bone).hide(strand([ball, knuckle], [r * 0.82, r * 0.78]), 0.003).hide(strand([knuckle, tip], [r * 0.82, r * 0.72]), 0.003);
    b.in(end).hide(ellipsoid(...knuckle, r * 1.05, r * 1.0, r * 1.05), 0.002).hide(ellipsoid(...tip, r * 0.95, r * 0.9, r * 1.15), 0.002);
  }
}

/** One bone of the back round its middle `at`, leaning `lean` (rad): a drum, the spine sticking out behind, two wings. */
export function vertebra(b: Brush, at: Vec3Tuple, r: number, high: number, { bone, end }: BoneTones, lean = 0): void {
  const own = b.placed(at, [lean, 0, 0]);
  // (a fat ring on a thinner core: two lips a drum were finer than a net's cells, and came out crumpled)
  own.in(bone).hide(ellipsoid(0, 0, 0, r * 0.84, high * 0.62, r * 0.78), 0.003);
  own.in(end).hide(ellipsoid(0, 0, 0, r * 1.08, high * 0.33, r), 0.004);
  own.in(bone).hide(strand([[0, 0, -r * 0.6], [0, -high * 0.35, -r * 2.0]], [r * 0.42, r * 0.34]), 0.005);
  for (const side of [1, -1]) own.hide(strand([[side * r * 0.4, high * 0.1, -r * 0.6], [side * r * 1.5, high * 0.05, -r * 1.0]], [r * 0.36, r * 0.34]), 0.005);
}

/** A rib of a cage: how high it leaves the spine and meets the breastbone, how far out and ahead it goes (m), and where
 *  its front end is (across). */
export interface Rib { back: number; front: number; wide: number; ahead: number; end: number; r: number }

/** A cage's rib on the left (`BodyForm.pair` mirrors it), from the spine at depth `spine` round to its front end. */
export function rib(b: Brush, { back, front, wide, ahead, end, r }: Rib, spine: number, { bone, gristle }: BoneTones): void {
  const drop = back - front;
  const points = smoothed([
    [0.018, back, spine], [wide * 0.5, back + 0.008, spine - 0.026], [wide * 0.93, back - drop * 0.24, spine * 0.52],
    [wide, back - drop * 0.52, ahead * 0.18], [wide * 0.83, back - drop * 0.84, ahead * 0.72], [Math.max(end, wide * 0.46), front, ahead],
  ], 4);
  const last = points.length - 1;
  // (a little flat, broadest at the side)
  b.in(bone).hide(strand(points, points.map((_, i) => r * (0.82 + 0.26 * Math.sin((i / last) * Math.PI)))), 0.0025);
  const tip = points[last];
  if (tip[0] > end + 0.004) b.in(gristle).hide(strand([tip, [end, front + 0.012, ahead + 0.004]], [r * 0.92, r * 0.8]), 0.004);
}
