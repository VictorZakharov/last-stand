// `lab trialzoom --spots`' read of the shaft of light over the Waking Stone: how far the camera stands from its axis
// and how much of it is drawn (from play, the camera in it from above: "its the beam from above, we need to hide it
// too, when its directly in the eye"). An eye within its foot's half width looks through its planes at a slant, a
// veil over the frame, so the shaft must be all but gone there. Its canary draws it whole wherever the eye stands.
import { type Mesh, type UnlitMaterial, Vec3 } from '../../../src/engine/api/index.ts';
import { G } from '../../../src/state';
import * as shaftInEye from '../../../src/world/trials/shaftInEye';
import { SHAFT } from '../../../src/world/trials/stoneBuild';
import { builtRoom } from './roomFrame';

/** the switch of the shaft let go round the eye, where the commit has it (an A/B's other side may not) */
const SHAFT_IN_EYE = (shaftInEye as { SHAFT_IN_EYE?: { on: boolean } }).SHAFT_IN_EYE ?? { on: false };
/** the most of its own strength the shaft may be drawn at with the eye inside it */
const SHOWN_MOST = 0.05;
/** how far past its foot's half width the eye still stands among its planes (m): from play, the eye 3.0 m from
 *  its axis looked through them, a veil over a quarter of the frame */
const AMONG = 1;

/** What the shaft read: a line, and the problem where the eye stands in it with it drawn. */
export interface ShaftRead {
  line: string;
  problem: string | null;
}

/** The chamber's shaft of light. */
function shaftMesh(): Mesh {
  let found: Mesh | null = null;
  builtRoom('trials').group.traverse((node) => {
    if (node.name === 'shaft') found = node as Mesh;
  });
  if (!found) throw new Error('lab: the chamber has no shaft of light named "shaft"');
  return found;
}

/** How far the camera stands from the shaft's axis and how much of it is drawn, as the last frame drew it. */
export function shaftRead(): ShaftRead {
  const shaft = shaftMesh();
  const eye = G.camera.getWorldPosition(new Vec3());
  const axis = shaft.getWorldPosition(new Vec3());
  const apart = Math.hypot(eye.x - axis.x, eye.z - axis.z);
  const shown = (shaft.material as UnlitMaterial).opacity / SHAFT.opacity;
  const line = `the eye ${apart.toFixed(1)} m from the shaft's axis, the shaft drawn at ${shown.toFixed(2)}`;
  const inIt = apart < SHAFT.foot + AMONG && shaft.visible;
  const problem = inIt && shown > SHOWN_MOST ? `the eye in the shaft of light, drawn at ${shown.toFixed(2)}` : null;
  return { line, problem };
}

/** The shaft's canary: drawn whole wherever the eye stands, as before. */
export function shaftCanary(): () => void {
  const was = SHAFT_IN_EYE.on;
  SHAFT_IN_EYE.on = false;
  return () => {
    SHAFT_IN_EYE.on = was;
  };
}
