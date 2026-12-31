// Brother Hollis's hands on his thighs as he gets up and sits down (`lab scholar`): how much of each is under the coat
// he's seen in. Laid by the coat he was built with, hidden and standing still, his left hand was in his own coat to its
// cuff for half a second of each rise, and every reading of his round passed.
import { Mat4, Vec3 } from './sceneApi.ts';
import type { Scholar } from '../../../src/entities/models/scholar';

/** the squares the coat is read in over his thigh (m: its points lie 2 cm
 * apart), and how far over his skin it hides it */
const NEARBY = 0.022;
const HIDDEN_UNDER = 0.004;
/** a hand with an aim is on his thigh from this share of the way there (`HandAim.lap`); one with none is held there by
 *  his pose while he's at least this far down (`act.sit`: `scholarOnThighs.until`) */
const LAID = 0.9;
const HELD_DOWN = 0.3;
const SIDES = [{ side: 'L', name: 'left' }, { side: 'R', name: 'right' }] as const;

/** How much of hand `arm`'s skin his coat lies over (a share), and how far the hand is over the coat where it's nearest
 *  (m; `Infinity` with no coat under it): the skin and the coat of his own body, as last drawn. */
export function handOverCoat(scholar: Scholar, arm: 0 | 1): { share: number; off: number } {
  const { root } = scholar;
  const body = scholar.worn.real!.body!;
  const coat = body.overLap();
  const toRoot = new Mat4().copy(root.matrixWorld).invert();
  const placeOf = (name: string): Vec3 =>
    root.getObjectByName(`scholar ${name}`)!.getWorldPosition(new Vec3()).applyMatrix4(toRoot);
  const { side } = SIDES[arm];
  const along = placeOf(`knee${side}`).sub(placeOf(`thigh${side}`)).normalize();
  const out = new Vec3(-1, 0, 0).cross(along).normalize();
  const across = new Vec3().crossVectors(along, out);
  // (the coat laid out on his thigh in squares: how far off its bone it stands in each)
  const over = new Map<string, number>();
  const squareOf = (place: Vec3): string =>
    `${Math.floor(place.dot(across) / NEARBY)},${Math.floor(place.dot(along) / NEARBY)}`;
  const point = new Vec3();
  for (let at = 0; at < coat.length; at += 3) {
    const square = squareOf(point.fromArray(coat, at));
    over.set(square, Math.max(over.get(square) ?? -Infinity, point.dot(out)));
  }
  let read = 0;
  let hidden = 0;
  let off = Infinity;
  for (const { bone, at } of body.skinOfHand(arm)) {
    const boneToRoot = new Mat4().multiplyMatrices(toRoot, bone.matrixWorld);
    for (const skin of at) {
      point.copy(skin).applyMatrix4(boneToRoot);
      read++;
      const highest = over.get(squareOf(point)) ?? -Infinity;
      if (highest > point.dot(out) + HIDDEN_UNDER) hidden++;
      off = Math.min(off, point.dot(out) - highest);
    }
  }
  return { share: read ? hidden / read : 0, off };
}

/** The share of the more hidden hand's skin that his coat lies over, and
 * which hand, and how far the one farther off the
 *  coat hangs over it (m, where it's nearest); none laid on a thigh, or no body of his own worn, reads 0. */
export function handsOnCoat(scholar: Scholar): { share: number; hand: string; off: number; offHand: string } {
  const worst = { share: 0, hand: '', off: 0, offHand: '' };
  if (!scholar.worn.real?.body || scholar.act.sit <= 0 || scholar.act.sit >= 1) return worst;
  scholar.root.updateMatrixWorld(true);
  for (const [arm, { name }] of SIDES.entries()) {
    const aim = arm === 0 ? scholar.act.handL : scholar.act.handR;
    const laid = aim ? (aim.lap ?? 0) >= LAID : scholar.act.sit >= HELD_DOWN;
    if (!laid) continue;
    const { share, off } = handOverCoat(scholar, arm as 0 | 1);
    if (share > worst.share) {
      worst.share = share;
      worst.hand = name;
    }
    if (off > worst.off && off < Infinity) {
      worst.off = off;
      worst.offHand = name;
    }
  }
  return worst;
}
