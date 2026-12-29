// How deep one hand's fingers are in the other's (#1799): as he changed a book from hand to hand, the fingertips of the
// one round its spine went into the little finger of the one behind its board, each hand on the book as it should be.
// Each finger is read as its bones, thick as a finger is; the palms are left out, as no finger of his reaches one.
import { Vec3 } from './sceneApi.ts';
import type { HandJoints } from '../../../src/entities/models/hands';
import type { Scholar } from '../../../src/entities/models/scholar';

/** half a finger's thickness (m) */
export const FINGER_ROUND = 0.0075;
/** how deep a finger of one hand may be in one of the other's (m): fingers side by side press together */
export const FINGERS_MOST = 0.004;

/** A stretch of a finger, from one of its joints to the next. */
export interface Stretch { from: Vec3; to: Vec3 }

/** The least way between two stretches (m), by the nearest points on the two. */
export function wayBetween(a: Stretch, b: Stretch): number {
  const along = a.to.clone().sub(a.from), other = b.to.clone().sub(b.from), gap = a.from.clone().sub(b.from);
  const [aa, bb, ab] = [along.lengthSq(), other.lengthSq(), along.dot(other)];
  const [ag, bg] = [along.dot(gap), other.dot(gap)];
  const skew = aa * bb - ab * ab;
  const held = (share: number) => Math.max(0, Math.min(1, share));
  let onA = skew > 1e-12 ? held((ab * bg - ag * bb) / skew) : 0;
  let onB = bb > 0 ? (ab * onA + bg) / bb : 0;
  if (onB < 0 || onB > 1) {
    onB = held(onB);
    onA = aa > 0 ? held((ab * onB - ag) / aa) : 0;
  }
  return a.from.clone().addScaledVector(along, onA).distanceTo(b.from.clone().addScaledVector(other, onB));
}

/** World-space palm axes from the two outside knuckles. Thumb joints and finger curls can move independently. */
export function palmAxes(hand: HandJoints, wrist: Vec3): { knuckles: Vec3; across: Vec3 } {
  const index = hand.f[0].j[0].getWorldPosition(new Vec3());
  const little = hand.f[3].j[0].getWorldPosition(new Vec3());
  return {
    knuckles: index.clone().lerp(little, 0.5).sub(wrist).normalize(),
    across: little.sub(index).normalize(),
  };
}

/** The stretches of a hand's fingers (0 his left, 1 his right; world), its bones from the wrist left out. */
export function fingersOf(s: Scholar, hand: number): Stretch[] {
  const { f, thumb } = s.hands[hand];
  return [...f, thumb].flatMap(({ j }) => {
    const points = j.map(bone => bone.getWorldPosition(new Vec3()));
    return points.slice(1).map((to, i) => ({ from: points[i], to }));
  });
}

/** How deep the fingers of one hand are in the other's at the deepest (m; 0 for clear). */
export function deepInFingers(left: readonly Stretch[], right: readonly Stretch[]): number {
  let least = Infinity;
  for (const one of left) for (const other of right) least = Math.min(least, wayBetween(one, other));
  return Math.max(0, FINGER_ROUND * 2 - least);
}
