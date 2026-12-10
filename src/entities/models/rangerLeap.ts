// The ranger's body through Moonleap (combat/skills/moonleap.ts), posed as a person leaping in low gravity would hold
// it: sunk into the knees to spring, the lead knee driven up and the rear leg pushing off long behind, then floating
// gathered, the lead knee drawn up and the rear leg trailing bent, swaying slowly, the legs reaching down for the
// ground as she comes down, and landing low, the lead foot planted ahead and the rear knee down behind, the trunk
// leant over it, as a hero lands from on high. Her arms are left to the bow: she shoots through all of it.
import { lerp } from '../../util';
import { ramp, type Joints } from './rig';

/** the share of the leap's action that is in the air (the rest her landing's hold): the skill sets its hold by it */
export const LEAP_AIR = 0.92;

/** each phase's legs: [left thigh, left knee, right thigh, right knee] (rad; a thigh's -x forward, a knee's +x bent) */
const LEGS = {
  crouch: [-0.75, 1.35, -0.6, 1.25],
  launch: [-1.15, 1.05, 0.45, 0.25],
  float: [-0.85, 1.45, 0.25, 1.05],
  reach: [-0.45, 0.55, -0.15, 0.65],
  land: [-1.45, 2.1, 0.35, 1.9],
} as const;
type Phase = keyof typeof LEGS;
const _w: Record<Phase, number> = { crouch: 0, launch: 0, float: 0, reach: 0, land: 0 };

/**
 * The leap's pose at `k` of its action (0..1, the air then the landing's hold), `t` the game's clock for the float's
 * slow sway (none when `calm`). Returns how far the legs are the leap's own (0..1), for the leg IK's weight.
 */
export function moonLeapPose(j: Joints, k: number, t: number, calm = false): number {
  const p = k / LEAP_AIR, landed = (k - LEAP_AIR) / (1 - LEAP_AIR);
  _w.crouch = ramp(p, 0, 0.025) * (1 - ramp(p, 0.035, 0.07));
  _w.launch = ramp(p, 0.03, 0.07) * (1 - ramp(p, 0.14, 0.28));
  _w.float = ramp(p, 0.14, 0.28) * (1 - ramp(p, 0.76, 0.9));
  _w.reach = ramp(p, 0.76, 0.9) * (1 - ramp(p, 0.97, 1));
  _w.land = ramp(p, 0.97, 1) * (1 - ramp(landed, 0.55, 1));
  let sum = 0;
  for (const phase in _w) sum += _w[phase as Phase];
  if (sum <= 1e-4) return 0;
  const legs = [0, 0, 0, 0];
  for (const phase in _w) {
    const w = _w[phase as Phase] / sum;
    LEGS[phase as Phase].forEach((v, i) => { legs[i] += v * w; });
  }
  // (floating, a slow sway of the legs and trunk, as a body drifts with nothing under it: a cycle every 5.7 s)
  const sway = calm ? 0 : Math.sin(t * 1.1) * 0.1 * _w.float;
  const own = Math.min(1, sum);
  j.thighL.rotation.x = lerp(j.thighL.rotation.x, legs[0] + sway, own);
  j.kneeL.rotation.x = lerp(j.kneeL.rotation.x, legs[1], own);
  j.thighR.rotation.x = lerp(j.thighR.rotation.x, legs[2] - sway, own);
  j.kneeR.rotation.x = lerp(j.kneeR.rotation.x, legs[3] + sway * 0.5, own);
  // (the trunk: down into the knees to spring, leant into the launch, upright and open floating, leant over the
  // landing, the head held up against each lean)
  const { crouch, launch, float, land } = _w;
  j.body.position.y -= 0.18 * crouch + 0.34 * land;
  j.body.rotation.x += 0.1 * crouch + 0.2 * launch - 0.04 * float + 0.3 * land + sway * 0.3;
  j.spine.rotation.x += 0.12 * crouch + 0.05 * launch - 0.05 * float + 0.22 * land;
  j.neck.rotation.x -= 0.18 * crouch + 0.2 * launch - 0.05 * float + 0.38 * land;
  return own;
}
