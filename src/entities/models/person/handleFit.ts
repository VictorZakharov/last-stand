// A man's own hand closed on a handle as the hand the game built him with closes on it (`hold`): his palm is deeper and his
// fingers are other lengths, so the handle ran 14 mm inside his palm and his fingers' ends came out through it.
import { type Bone, Vec3 } from '../../../engine/api/index.ts';
import type { SkinOn } from './handSkin';

/** What a hand held round a handle is moved and bent by, past the rig's: off it towards its back (m), and each digit's three
 *  joints (his thumb first; rad, more bent than the rig's), each on top of the one before. */
export interface HandleFit { off: number; more: number[][] }

/** how deep in his flesh a handle lies in his palm and under his fingers (m), and the most his palm is moved off it for that */
const DEEP = { palm: 0.004, finger: 0.001 }, OFF = 0.012;
/** the bends tried at a joint (rad), and what a radian more counts as (m): of two as near, the less bent */
const TRIED = { from: -0.8, to: 0.6, step: 0.04 }, COUNTS = 0.001;
/** how far along its first bone a digit is free of the palm */
const FREE = 0.4;
const DIGITS = 5, BONES = 3;

/** A handle in the frame a hand's bones stand in: a point on its middle, its way and its radius. */
export interface Handle { at: Vec3; way: Vec3; r: number }

const point = new Vec3();
/** How deep in `handle` the skin on `bone` goes (m; less than nothing: how far off it is), but for what's nearer its root than `from`. */
function deepest({ at: points }: SkinOn, bone: Bone, handle: Handle, from: number): number {
  let most = -Infinity;
  for (const own of points) {
    if (from > 0 && own.lengthSq() < from * from) continue;
    point.copy(own).applyQuaternion(bone.quaternion).add(bone.position).sub(handle.at);
    const along = point.dot(handle.way);
    most = Math.max(most, handle.r - Math.sqrt(Math.max(0, point.lengthSq() - along * along)));
  }
  return most;
}

/** `skin`'s hand fitted to `handle`: `digits` are its fingers' bones, `long` how long the first of each is, and `pose` stands it by a fit. */
export function fitHandle(skin: readonly SkinOn[], digits: readonly (readonly Bone[])[], long: readonly number[], handle: Handle, pose: (fit: HandleFit) => void): HandleFit {
  const on = new Map(skin.map((part) => [part.bone, part])), fit: HandleFit = { off: 0, more: Array.from({ length: DIGITS }, () => Array<number>(BONES).fill(0)) };
  pose(fit);
  const palm = skin.find(({ digit }) => !digit);
  if (palm) fit.off = Math.min(OFF, Math.max(0, deepest(palm, palm.bone, handle, 0) - DEEP.palm));
  for (let bone = 0; bone < BONES; bone++) {
    const best = digits.map(() => ({ bend: 0, off: Infinity }));
    for (let bend = TRIED.from; bend <= TRIED.to; bend += TRIED.step) {
      for (const more of fit.more) more[bone] = bend;
      pose(fit);
      for (const [digit, bones] of digits.entries()) {
        const part = on.get(bones[bone]);
        if (!part) continue;
        const off = Math.abs(deepest(part, bones[bone], handle, bone ? 0 : FREE * long[digit]) - DEEP.finger) + COUNTS * Math.abs(bend);
        if (off < best[digit].off) best[digit] = { bend, off };
      }
    }
    for (const [digit, { bend }] of best.entries()) fit.more[digit][bone] = bend;
  }
  return fit;
}
