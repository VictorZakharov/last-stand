// The trunk of a skeleton that stands on a rig of its own (the Ossuary Twins): a cage of ribs on its breastbone, a back
// of one bone on another from the hips to the skull with no gap between, shoulder blades and collarbones, and a pelvis.
// Its limbs are form/bones.ts's. Everything in a man's measures (m), each part in its joint's own space.
import { Vec3, type Node, type Vec3Tuple } from '../../../engine/api/index.ts';
import { ellipsoid } from '../sdf';
import type { BodyForm, Brush } from './bodyForm';
import { rib, vertebra, type BoneTones, type Rib } from './bones';
import { smoothed, strand } from './strand';

/** A cage of ribs on a joint. */
export interface Cage {
  /** its ribs, the left ones (each mirrored), and how deep behind the joint their back ends lie (m) */
  ribs: Rib[];
  back: number;
  /** its breastbone, from the top down, and how thick it is at each point */
  breast: Vec3Tuple[];
  breastR: number[];
}

export function ribCage(form: BodyForm, chest: Node, { ribs, back, breast, breastR }: Cage, tones: BoneTones): void {
  form.pair(chest, chest, (b) => { for (const one of ribs) rib(b, one, back, tones); }, tones.bone);
  const bone = form.on(chest, tones.end);
  bone.hide(strand(breast, breastR), breastR[0] * 0.4);
  // (broader than it's deep: a second strand either side of the first, its handle's shoulders)
  const wide = breastR[0] * 0.75;
  for (const side of [1, -1]) {
    bone.hide(strand(breast.slice(0, -1).map(
      ([x, y, z]) => [x + side * wide, y, z - wide * 0.35]
    ), breastR.slice(0, -1).map((r) => r * 0.82)), wide * 0.8);
  }
}

/** A back along `line` (from its foot up): `count` bones one on another, each leaning as the back does, their radius
 *  going from `r`'s first to its second. */
export function backbone(b: Brush, line: Vec3Tuple[], count: number, r: [number, number], tones: BoneTones): void {
  const way = smoothed(line, 8).map((point) => new Vec3(...point));
  const long = way.slice(1).reduce((sum, point, i) => sum + point.distanceTo(way[i]), 0);
  const high = long / count;
  let [gone, k] = [0, 0];
  for (let i = 0; i < count; i++) {
    const want = (i + 0.5) * high;
    while (k < way.length - 2 && gone + way[k].distanceTo(way[k + 1]) < want) gone += way[k].distanceTo(way[++k]);
    const [from, to] = [way[k], way[k + 1]];
    const at = from.clone().lerp(to, (want - gone) / from.distanceTo(to));
    const lean = Math.atan2(to.z - from.z, to.y - from.y);
    vertebra(b, at.toArray(), r[0] + (r[1] - r[0]) * (i / Math.max(1, count - 1)), high * 0.98, tones, lean);
  }
}

/** A shoulder's bones on the chest's joint, the left one's (the right's their mirror image). */
export interface Girdle {
  /** the collarbone from the breastbone out to the shoulder, `r` thick */
  collar: Vec3Tuple[];
  /** the shoulder blade: its middle, its turn, and its half sizes (across, up, deep) */
  blade: { at: Vec3Tuple; turn: Vec3Tuple; half: Vec3Tuple };
  /** the spine of the blade reaching over the arm */
  tip: Vec3Tuple[];
  r: number;
}

export function girdle(form: BodyForm, chest: Node, { collar, blade, tip, r }: Girdle, { bone, end }: BoneTones): void {
  form.pair(chest, chest, (b) => {
    const line = smoothed(collar, 3);
    b.in(bone).hide(
      strand(line, line.map((_, i) => r * (0.86 + 0.34 * Math.abs((i / (line.length - 1)) * 2 - 1) ** 2))), r * 0.3
    );
    b.in(end).hide(ellipsoid(...collar[0], r * 1.35, r * 1.3, r * 1.2), r * 0.35);
    b.in(end).hide(ellipsoid(...collar[collar.length - 1], r * 1.3, r * 1.15, r * 1.3), r * 0.35);
    const [wide, high, deep] = blade.half;
    const own = b.placed(blade.at, blade.turn);
    own.in(bone).hide(ellipsoid(0, 0, 0, wide, high, deep), deep * 0.8);
    own.hide(ellipsoid(wide * 0.25, -high * 0.62, 0, wide * 0.55, high * 0.5, deep), deep);
    own.in(end).hide(strand(
      [[-wide * 0.9, high * 0.42, -deep * 0.8], [wide * 0.95, high * 0.75, -deep * 1.2]], [r * 0.6, r * 0.85]
    ), r * 0.6);
    b.in(end).hide(strand(tip, [r * 0.95, r * 1.05]), r * 0.6);
  }, bone);
}

/** A pelvis whose hip sockets are at (±`x`, 0, 0) from `at` on `node`: two broad wings, the wedge between them behind,
 *  the bar joining them before. */
export function pelvis(form: BodyForm, node: Node, at: Vec3Tuple, x: number, { bone, end }: BoneTones): void {
  const size = x / 0.1;
  form.pair(node, node, (own) => {
    const b = own.placed(at, [0, 0, 0], size);
    const wing = b.placed([0.088, 0.046, -0.02], [0.15, 0.62, -0.32]);
    wing.in(bone).hide(ellipsoid(0, 0, 0, 0.062, 0.062, 0.014), 0.012);
    b.in(end).hide(strand([
      [0.048, 0.078, -0.082], [0.11, 0.108, -0.045], [0.148, 0.083, 0.012], [0.136, 0.05, 0.05],
    ], [0.0125, 0.0145, 0.0145, 0.0125]), 0.012);
    b.in(bone).hide(ellipsoid(0.1, -0.006, 0.0, 0.034, 0.034, 0.032), 0.014);
    b.hide(strand([[0.095, -0.01, 0.024], [0.05, -0.03, 0.058], [0.0, -0.04, 0.066]], [0.0165, 0.0135, 0.0165]), 0.01);
    b.hide(
      strand([[0.092, -0.025, -0.008], [0.064, -0.082, -0.012], [0.026, -0.058, 0.05]], [0.0175, 0.0165, 0.0115]), 0.01
    );
  }, bone);
  const middle = form.on(node, bone).placed(at, [0, 0, 0], size);
  middle.hide(strand([[0, 0.07, -0.062], [0, 0.0, -0.086], [0, -0.045, -0.076]], [0.042, 0.032, 0.014]), 0.016);
}
