// The shaft of light over the Waking Stone let go as the camera stands in it (from play, from above over the chamber's
// floor: "also found some geometry poking my eyes", "its the beam from above, we need to hide it too, when its
// directly in the eye"): its crossed planes run from the floor to the roof, and an eye among them looked through
// them at a slant, a pale veil over a quarter of the frame. Faded by how far the eye stands from its axis, past its
// widest half width, so it eases out as the eye comes in and back as it leaves.
import { type Mesh, Vec3 } from '../../engine/api/index.ts';
import { G } from '../../state';
import { SHAFT } from './stoneBuild';

/** how near the eye comes past the shaft's foot's half width before it starts to go (m), and over how far it goes;
 *  `on` false, a harness's canary (`lab trialzoom --spots`): drawn whole wherever the eye stands, as before */
export const SHAFT_IN_EYE = { near: 1.5, over: 2.5, on: true };

const _eye = new Vec3();
const _axis = new Vec3();

/** How much of the shaft is drawn (0 to 1) with the camera where it stands now. */
export function shaftShown(shaft: Mesh): number {
  if (!SHAFT_IN_EYE.on || !G.camera) return 1;
  G.camera.getWorldPosition(_eye);
  shaft.getWorldPosition(_axis);
  const apart = Math.hypot(_eye.x - _axis.x, _eye.z - _axis.z) - SHAFT.foot - SHAFT_IN_EYE.near;
  const share = Math.min(1, Math.max(0, apart / SHAFT_IN_EYE.over));
  return share * share * (3 - 2 * share);
}
