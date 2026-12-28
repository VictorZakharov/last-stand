// How much of his view an upper arm's sleeve hides, seen through his own eyes: read by the lab's films (cutInView.ts)
// and by the pose studio (tools/pose), which has no game.
import { Vec3, type PerspectiveCamera } from '../../../src/engine/api/index.ts';

/** points down each upper arm, and how thick its sleeve is taken to be (m) */
const ALONG_ARM = [0, 0.2, 0.4, 0.6, 0.8, 1], SLEEVE = 0.075;
/** how much of the view a sleeve may cover (1 its whole height): more, and it's a sleeve across his eyes */
export const COVERS = 1;
/** how long it may for all that (60ths of a second): one passing as a cut follows through isn't seen, one that stays
 * is */
export const PASSES = 2;
/** and how much it may cover for even one of them, as the pose studio reads it: a return cut threw his whole upper arm
 *  over the view for a frame with four weapons of six, let by as passing */
export const FLASHES = 0.6;

const place = new Vec3();

/** The widest the sleeve from `shoulder` to `elbow` (in the lens's own space) stands in the view, of its height. */
export function sleeveShare(shoulder: Vec3, elbow: Vec3,
  { fov, aspect }: Pick<PerspectiveCamera, 'fov' | 'aspect'>): number {
  const tall = Math.tan((fov * Math.PI) / 360);
  let worst = 0;
  for (const along of ALONG_ARM) {
    const { x, y, z } = place.lerpVectors(shoulder, elbow, along);
    const ahead = Math.max(-z, 0.03);
    const wide = SLEEVE / (ahead * tall);
    const low = Math.abs(y) / (ahead * tall) < 1 + wide / 2;
    const inside = z < 0 && low && Math.abs(x) / (ahead * tall * aspect) < 1;
    if (inside && wide > worst) worst = wide;
  }
  return worst;
}
