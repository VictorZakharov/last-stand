// Fingers, toes and claws for a body sculpted whole (form/bodyForm.ts): a digit of bones in their skin, each bent
// towards the palm from the last, its joints a little proud, its nail or claw rooted on the back of its last bone.
import { Vec3, type Vec3Tuple } from '../../../engine/api/index.ts';
import { ellipsoid } from '../sdf';
import type { Brush, Tone } from './bodyForm';
import { strand } from './strand';

/** What a digit's parts are coloured. */
export interface DigitTones { skin: Tone; joint: Tone; nail: Tone }

/** Its claw: how far it reaches past the fingertip (m), its radius at its root, and how far its tip drops towards the
 *  palm (m). */
export interface Claw { long: number; r: number; drop: number }

/** A digit: where its knuckle is and which way it leaves it (its joint's own space, the palm to -z), its bones'
 *  lengths, its radius at the knuckle (m), and each joint's bend towards the palm (rad). */
export interface Digit {
  from: Vec3Tuple;
  way: Vec3Tuple;
  bones: number[];
  r: number;
  bend: number[];
  claw?: Claw;
  /** each bone's radius against the last's (0.87), and how much thinner a bone is at its middle (0.78 of its root) */
  taper?: number;
  waist?: number;
  /** how proud each joint stands of the skin (1.12 of its radius) */
  knuckle?: number;
  /** how far it melts into what it's laid on (m; half its radius): little, for thick digits side by side to stay
   *  apart */
  soft?: number;
}

/** The digit laid by `brush`; where its last bone ends. */
export function digit(brush: Brush, spec: Digit, tones: DigitTones): Vec3 {
  const { bones, bend, claw, taper = 0.87, waist = 0.78, knuckle = 1.12, soft = spec.r * 0.5 } = spec;
  const at = new Vec3(...spec.from);
  const dir = new Vec3(...spec.way).normalize();
  const axis = new Vec3(0, 0, 1).cross(dir).normalize();
  let thick = spec.r;
  bones.forEach((long, i) => {
    dir.applyAxisAngle(axis, bend[i]);
    const end = at.clone().addScaledVector(dir, long);
    const middle = at.clone().lerp(end, 0.5);
    brush.in(tones.skin).hide(strand([at.toArray(), middle.toArray(), end.toArray()], [thick, thick * waist, thick * 0.92]), soft);
    brush.in(tones.joint).hide(ellipsoid(at.x, at.y, at.z, thick * knuckle, thick * knuckle, thick * knuckle), soft);
    at.copy(end);
    thick *= taper;
  });
  if (!claw) return at;
  // (rooted on the back of the last bone, curving on past its end towards the palm)
  const back = new Vec3().crossVectors(axis, dir).normalize().multiplyScalar(-1);
  const root = at.clone().addScaledVector(dir, -claw.long * 0.3).addScaledVector(back, thick * 0.45);
  const middle = at.clone().addScaledVector(dir, claw.long * 0.4).addScaledVector(back, thick * 0.35);
  const tip = at.clone().addScaledVector(dir, claw.long).addScaledVector(back, -claw.drop);
  brush.in(tones.nail).hide(strand([root.toArray(), middle.toArray(), tip.toArray()], [claw.r, claw.r * 0.88, claw.r * 0.25]), claw.r * 0.2);
  return at;
}

/** A toe: where it leaves the foot's top, its ball on the ground, how far it reaches ahead of it, its radius (m), and
 *  its claw. In its ankle's space, +z ahead. */
export interface Toe { from: Vec3Tuple; ball: Vec3Tuple; long: number; r: number; claw: Claw }

/** The toe laid by `brush`, arched over its knuckle, its claw reaching ahead and down. */
export function toe(brush: Brush, { from, ball, long, r, claw }: Toe, tones: DigitTones): void {
  const aside = (ball[0] - from[0]) * 0.35;
  const knuckle: Vec3Tuple = [ball[0] + aside * 0.5, ball[1] + r * 0.9, ball[2] + long * 0.45];
  const tip: Vec3Tuple = [ball[0] + aside, ball[1] - r * 0.1, ball[2] + long];
  brush.in(tones.skin).hide(strand([from, [(from[0] + ball[0]) / 2, (from[1] * 0.4 + ball[1] * 0.6), (from[2] + ball[2]) / 2], ball],
    [r * 1.25, r * 1.05, r * 1.15]), r * 1.4);
  brush.hide(strand([ball, knuckle, tip], [r * 1.12, r, r * 0.92]), r * 0.5);
  brush.in(tones.joint).hide(ellipsoid(...knuckle, r * 1.14, r * 1.08, r * 1.14), r * 0.5);
  brush.in(tones.nail).hide(strand([
    [tip[0], tip[1] + r * 0.55, tip[2] - claw.long * 0.15], [tip[0] + aside * 0.2, tip[1] + r * 0.6, tip[2] + claw.long * 0.5],
    [tip[0] + aside * 0.4, tip[1] + r * 0.4 - claw.drop, tip[2] + claw.long],
  ], [claw.r, claw.r * 0.8, claw.r * 0.22]), claw.r * 0.2);
}
