// On the Hall flight the ground grid smooths each riser. Use the stone
// dimensions for the boots and the grid only for moving the player.
import { HALL_RUN, HALL_STEPS as count, STEP_RISE, TERRACE } from '../data/hallTerrace.ts';
import { Vec3 } from '../engine/api/index.ts';
import type { Flat } from './movement';
import type { Joints } from './models/rig';

const climbSpeed = HALL_RUN * 4;
const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Start braking before the bottom step. Keep stick magnitude, direction
 * and automatic walk goals together. Leave downhill and crossing alone. */
export function hallPace(pos: Flat, goal: Flat): void {
  if (goal.z >= -climbSpeed || pos.z < TERRACE.front || pos.z > TERRACE.stairFoot + 1.75) return;
  const x = pos.x + (Math.min(0, TERRACE.stairFoot - pos.z) / goal.z) * goal.x;
  const inside = ease((TERRACE.stairHalf - Math.abs(x - TERRACE.x)) / 0.27);
  if (!inside) return;
  const limit = climbSpeed + 6 * ease((pos.z - TERRACE.stairFoot - 1.36) / 0.39);
  const k = 1 - inside * Math.max(0, 1 - limit / -goal.z);
  goal.x *= k;
  goal.z *= k;
}

export interface HallStride {
  weight: number;
  swing: number;
  hip: number;
  left: Vec3;
  right: Vec3;
}

const height = (index: number) => Math.max(0, Math.min(count, index)) * STEP_RISE;
// The Ranger's welt projects 24 cm ahead of the ankle on a 32 cm tread.
// Let the back of the heel overhang instead of driving the toe into stone.
const ankleZ = (index: number) => TERRACE.stairFoot - (index - 0.8125) * HALL_RUN;

/** The stance foot stays in one spot for a full tread. On the free side
 * lift the toe clear before coming forward, then lower onto the next stone.
 * Position supplies the phase for a remote player too. */
export function hallStride(j: Joints, pos: Flat, velocity: Flat, facing: number, dt: number, active: boolean) {
  const data = j.root.userData;
  let stride = data.hallStride as HallStride | undefined;
  const along = (TERRACE.stairFoot - pos.z) / HALL_RUN;
  if (!active || along < -3 || along > count + 2 || Math.abs(pos.x - TERRACE.x) > TERRACE.stairHalf) {
    if (stride) data.hallStride = undefined;
    return;
  }
  const forward = ease((-Math.cos(facing) - 0.64) / 0.30) * ease((-velocity.z - 0.08) / 0.51)
    * ease(1 - Math.abs(velocity.x) / (Math.abs(velocity.z) + 0.01));
  if (!stride) {
    if (!forward) return;
    data.hallStride = stride = { left: new Vec3(), right: new Vec3(), weight: 0, hip: 0, swing: 0 };
  }
  const mix = ease((along + 2.8) / 1.6) * ease((count + 1.6 - along) / 1.6) * forward;
  stride.weight += Math.max(-dt * 6, Math.min(dt * 9, mix - stride.weight));
  if (!stride.weight) return;
  const phase = along + 1.29, n = Math.floor(phase), u = phase - n;
  stride.swing = Math.cos(Math.PI * phase);
  const support = n % 2 === 0 ? stride.left : stride.right;
  const swing = support === stride.left ? stride.right : stride.left;
  const dir = support === stride.left ? -1 : 1;
  const half = j.P.hipW * 0.51;
  support.set(pos.x + dir * half, height(n), ankleZ(n));
  // The last swing clears the final riser before moving onto level
  // stone. It has only one rise left to gain, not two.
  const rise = ease((u - 0.015) / (n === count ? 0.35 : 0.54));
  const reach = ease((u - 0.27) / 0.66);
  const clearance = 0.044 * Math.sin(Math.PI * ease(u));
  swing.set(pos.x - dir * half, height(n - 1) + (height(n + 1) - height(n - 1)) * rise + clearance,
    ankleZ(n - 1) - 2 * HALL_RUN * reach);
  // Sink slightly as the leading boot receives the weight, then push up.
  stride.hip = height(n - 1) + (height(n) - height(n - 1)) * ease((u - 0.06) / 0.9)
    + (j.P.thighL + j.P.shinL) * 0.996 - 0.014 * Math.sin(2 * Math.PI * u);
}
