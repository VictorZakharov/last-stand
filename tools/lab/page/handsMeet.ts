// How deep one hand's fingers are in the other's (#1799): as he changed a book from hand to hand, the fingertips of the
// one round its spine went into the little finger of the one behind its board, each hand on the book as it should be.
// Each finger is read as its bones, thick as a finger is; the palms are left out, as no finger of his reaches one.
import { Node, Vec3 } from './sceneApi.ts';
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

/** The stretches of a hand's fingers (0 his left, 1 his right; world), its bones from the wrist left out. */
export function fingersOf(s: Scholar, hand: number): Stretch[] {
  const bones: Node[] = [s.hands[hand].thumb, ...s.hands[hand].f].flatMap(d => d.j);
  const ofHand = (node: Node | null) => !!node && bones.includes(node);
  const jointed = bones.filter(({ parent }) => ofHand(parent) && ofHand(parent!.parent));
  const at = (node: Node) => node.getWorldPosition(new Vec3());
  return jointed.map((bone) => ({ from: at(bone.parent!), to: at(bone) }));
}

/** How deep the fingers of one hand are in the other's at the deepest (m; 0 for clear). */
export function deepInFingers(left: readonly Stretch[], right: readonly Stretch[]): number {
  let least = Infinity;
  for (const one of left) for (const other of right) least = Math.min(least, wayBetween(one, other));
  return Math.max(0, FINGER_ROUND * 2 - least);
}
