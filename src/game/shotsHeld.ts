// A harness's hold on the cutscenes' cameras (round 23, `lab ruinswake` and `lab chamberwake`'s shot frames):
// `away` turns each shot's camera to look the other way from where it stands, so its subject goes out of the frame,
// which the shots' read must catch. Nothing in play sets it.
import type { Vec3 } from '../engine/api/index.ts';

/** what a harness holds of the cutscenes' cameras */
export const SHOTS_HELD = { away: false };

/** `look` turned to the other side of `eye` where a harness asks (`SHOTS_HELD.away`). */
export function heldLook(eye: Vec3, look: Vec3): Vec3 {
  if (!SHOTS_HELD.away) return look;
  return look.set(2 * eye.x - look.x, 2 * eye.y - look.y, 2 * eye.z - look.z);
}
