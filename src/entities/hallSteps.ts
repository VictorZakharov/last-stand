// On the Hall flight the ground grid smooths each riser. Use the stone
// dimensions for the boots and the grid only for moving the player.
import { HALL_RUN, HALL_STEPS as count, STEP_RISE, TERRACE } from '../data/hallTerrace.ts';
import { Vec3 } from '../engine/api/index.ts';
import type { Flat } from './movement';
import type { Joints } from './models/rig';

const walkSpeed = HALL_RUN * 2.5, runSpeed = HALL_RUN * 4;
const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Start braking before the bottom step. Keep stick magnitude, direction
 * and automatic walk goals together. Leave downhill and crossing alone. */
export function hallPace(pos: Flat, goal: Flat): void {
  if (goal.z >= -walkSpeed || pos.z < TERRACE.front || pos.z > TERRACE.stairFoot + 1.75) return;
  const x = pos.x + (Math.min(0, TERRACE.stairFoot - pos.z) / goal.z) * goal.x;
  const inside = ease((TERRACE.stairHalf - Math.abs(x - TERRACE.x)) / 0.27);
  if (!inside) return;
  // Map the requested pace before braking. A full stick should still
  // carry the hero up faster than a walk on the same flight.
  const run = ease((-goal.z - 1.8) / 2.8);
  const climb = walkSpeed + (runSpeed - walkSpeed) * run;
  const limit = climb + (-goal.z - climb) * ease((pos.z - TERRACE.stairFoot - 1.36) / 0.39);
  const k = 1 - inside * Math.max(0, 1 - limit / -goal.z);
  goal.x *= k;
  goal.z *= k;
}

export interface HallStride {
  weight: number;
  run: number;
  swing: number;
  shift: number;
  pitchL: number;
  pitchR: number;
  /** Height of the surface supporting the hips through the transfer, in world metres. */
  hip: number;
  left: Vec3;
  right: Vec3;
}

const height = (index: number) => Math.max(0, Math.min(count, index)) * STEP_RISE;
// Reserve 2 cm in front of the toe. The rig moves a longer boot back
// by its extra length so the same swing clears the riser for every hero.
export const HALL_TOE = 0.24;
const ankleZ = (index: number) => TERRACE.stairFoot - index * HALL_RUN + HALL_TOE + 0.02;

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
    data.hallStride = stride = { left: new Vec3(), right: new Vec3(), weight: 0, run: 0, hip: 0,
      swing: 0, shift: 0, pitchL: 0, pitchR: 0 };
  }
  const mix = ease((along + 2.8) / 1.6) * ease((count + 1.6 - along) / 1.6) * forward;
  stride.weight += Math.max(-dt * 6, Math.min(dt * 9, mix - stride.weight));
  if (!stride.weight) return;
  // Read actual speed here so local and remote heroes use the same form.
  const run = stride.run = ease((-velocity.z - walkSpeed) / (runSpeed - walkSpeed));
  const phase = along + 1.22, n = Math.floor(phase), u = phase - n;
  // Shoulders oppose the arriving thigh. Weight passes over that leg
  // half a beat later, while the other boot passes it.
  stride.swing = Math.cos(Math.PI * phase);
  stride.shift = Math.sin(Math.PI * phase);
  const support = n % 2 === 0 ? stride.left : stride.right;
  const swing = support === stride.left ? stride.right : stride.left;
  const dir = support === stride.left ? -1 : 1;
  const half = j.P.hipW * 0.46;
  support.set(pos.x + dir * half, height(n), ankleZ(n));
  // Roll off the toe, carrying the heel forward before the boot leaves
  // the stone. Unwind as the shin comes through, well before contact.
  const roll = 0.20 + 0.12 * run;
  const push = roll * ease((u - 0.65) / 0.35);
  const trail = roll * (1 - ease((u - 0.12) / 0.55));
  stride.pitchL = support === stride.left ? push : trail;
  stride.pitchR = support === stride.right ? push : trail;
  // The toe is only 2 cm short of the first riser. Lift early, but
  // keep moving forward as it clears the second edge.
  const rise = ease(u / (n === count ? 0.30 : 0.56));
  const reach = ease((u - 0.20) / 0.78);
  const clearance = 0.045 * Math.sin(Math.PI * u) ** 2;
  swing.set(pos.x - dir * half, height(n - 1) + (height(n + 1) - height(n - 1)) * rise + clearance,
    ankleZ(n - 1) - 2 * HALL_RUN * reach);
  // Keep rising across the handover. Starting each push from rest made
  // the head dip twice on every stone.
  const lift = u - 0.07 * Math.sin(2 * Math.PI * u);
  stride.hip = height(n - 1) + (height(n) - height(n - 1)) * lift;
}
