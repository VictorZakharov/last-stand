// How a hero's body moves over the ground: as a body moves itself, by pushing against the ground with its feet. Its
// velocity eases towards the one the controls ask for, but changes no faster than the feet can push it on (`PUSH`) or
// brake and turn it (`BRAKE`). Eased alone, the game reversed a run in four frames, which no legs can follow: a locked
// stride was left behind and the hips went 20 to 26 degrees past their ranges, or a foot stepped out of turn and the
// legs galloped. The leg IK plans its strides by the same motion (`predictMotion`).

import type { Obstacle } from '../types';
import type { Relaxed } from '../world/seatKit';

/** how quickly the velocity eases towards the one asked for (1/s) */
const EASE = 9;
/** the most the feet can speed the body up by along the way it goes (m/s²: a sprinter's start is 8 to 10) */
export const PUSH = 14;
/** the most they can slow it, or turn it across the way it goes (m/s²: a planted, braking foot's) */
export const BRAKE = 20;
/** How hard a body's feet push it on and brake or turn it (m/s²). */
export interface Footing {
  push: number;
  brake: number;
}
/** a hero's, and every strike's planned steps' */
export const QUICK: Footing = { push: PUSH, brake: BRAKE };
/** the Warrior's as he runs, a big man in armour: what boots on stone hold (a sprinter starts at 8 to 10), so he takes a
 *  few steps to get up to a run and to stop from one */
export const WEIGHTY: Footing = { push: 8.5, brake: 9.8 };
/** walking to a spot, how much of what his feet can brake by he slows with, and how quickly the last of it is eased (1/s:
 *  under half of `EASE`, so he isn't carried past and back) */
const STOPS = { share: 0.85, settles: 4 };
// A solid takes away the entire remaining normal speed on contact. Allow
// the velocity another 0.11 s to settle before reaching it.
const SOLID_SETTLE = 2.75;
/** the step the prediction moves on by (s: the game's own frame) */
const PREDICT_STEP = 1 / 60;

/** A velocity, or a place, over the ground. */
export interface Flat {
  x: number;
  z: number;
}


/** A remote foot target carries its own acceleration and braking profile. */
export interface StepGoal extends Flat {
  heavy: boolean;
}

/** A push out of a solid removes the inward speed. Wall friction also takes back the
 *  part of this step held along the wall. A predicted landing must respect both limits. */
export function slide(pos: Flat, v: Flat, px: number, pz: number, grip: number, dt: number, goal?: Flat): void {
  if (!px && !pz) return;
  const push = Math.hypot(px, pz);
  if (push < 1e-6) return;
  const nx = px / push, nz = pz / push;
  alongFace(v, nx, nz, grip, pos, dt);
  if (goal) alongFace(goal, nx, nz, grip);
}

function alongFace(v: Flat, nx: number, nz: number, grip: number, pos?: Flat, dt = 0): void {
  const into = v.x * nx + v.z * nz;
  if (into >= 0) return;
  v.x -= nx * into;
  v.z -= nz * into;
  if (!grip) return;
  const along = Math.hypot(v.x, v.z), held = -into * grip;
  const kept = along > held ? (along - held) / along : 0;
  if (pos) {
    pos.x -= v.x * (1 - kept) * dt;
    pos.z -= v.z * (1 - kept) * dt;
  }
  v.x *= kept;
  v.z *= kept;
}

/** Moves velocity `v` on by `dt` (s) towards `goal`, as the feet can push it (in place). */
export function stepVelocity(v: Flat, goal: Flat, dt: number, { push, brake }: Footing = QUICK): void {
  const k = 1 - Math.exp(-EASE * dt);
  let dx = (goal.x - v.x) * k, dz = (goal.z - v.z) * k;
  const speed = Math.hypot(v.x, v.z);
  if (speed > 1e-3) {
    // (along the way it goes, pushed on or braked; across it, turned as a braking foot turns it)
    const ux = v.x / speed, uz = v.z / speed;
    // (one grip for both: held each to its own, a drift of 10 cm/s swung a run turned back round in an arc)
    const along = dx * ux + dz * uz, across = dz * ux - dx * uz;
    const asked = Math.hypot(along / ((along > 0 ? push : brake) * dt), across / (brake * dt));
    if (asked > 1) {
      dx /= asked;
      dz /= asked;
    }
  } else {
    const change = Math.hypot(dx, dz), most = push * dt;
    if (change > most) {
      dx *= most / change;
      dz *= most / change;
    }
  }
  v.x += dx;
  v.z += dz;
}

/** The fastest a body goes with `left` m to the spot it is to stand on (m/s), or to go by at `speed`: what its feet can
 *  brake from by there, the velocity's own lag behind what's asked of it (`EASE`) allowed for. Slowed over the last metre
 *  whatever his speed and weight, the Warrior went a metre past the spot he was sent to and walked back, two in quicker
 *  boots. */
export function paceToStop(left: number, { brake }: Footing, speed = 0, settles = STOPS.settles): number {
  const slows = STOPS.share * brake, lags = slows / settles;
  // (to go by at `speed`, asked of him that much sooner than there: his own speed is a moment behind it)
  return Math.sqrt((speed + lags) ** 2 + 2 * slows * Math.max(0, left - speed / EASE)) - lags;
}

/** Inverse of paceToStop for a full stop. Include the time spent easing the velocity. */
export function stoppingRoom(speed: number, { brake }: Footing, settles = STOPS.settles): number {
  return speed * speed / (2 * STOPS.share * brake) + speed / settles;
}

export const roomForSolid = (speed: number, footing: Footing) => stoppingRoom(speed, footing, SOLID_SETTLE);
export const paceAtSolid = (room: number, footing: Footing) => paceToStop(room, footing, 0, SOLID_SETTLE);

/** Shorten the stride over a flight of steps. Look for successive changes
 * in the same direction so an isolated kerb or a drop to another floor
 * doesn't make him walk. Return whether a boot is on or near the flight. */
export function stairPace(goal: Flat, pos: Flat, footing: Footing, height: (x: number, z: number) => number): boolean {
  const speed = Math.hypot(goal.x, goal.z);
  if (speed < 0.01) return false;
  const ux = goal.x / speed, uz = goal.z / speed;
  const sample = (d: number) => height(pos.x + d * ux, pos.z + d * uz);
  const step = 0.4;
  // Count the rise underfoot only if another still lies ahead. Sampling
  // two changes behind him restarted the climb on level ground.
  let previous = sample(-step), last = 0, at = -10;
  const look = Math.min(6, stoppingRoom(speed, footing)) + 1.6;
  for (let i = 0; i * step < look; i++) {
    const here = sample(i * step), rise = here - previous;
    previous = here;
    if (Math.abs(rise) < 0.09) continue;
    if (Math.abs(rise) > 0.45) {
      last = 0;
      continue;
    }
    if (i - at <= 2 && rise * last > 0) {
      const left = Math.max(0, (at - 1) * step);
      // The short loft treads take about two thirds of a hall step.
      // Estimate the grade across both samples so one tall riser is
      // insufficient to switch to the slower climb.
      const steep = Math.abs(rise + last) > 0.68 * (i - at + 1) * step;
      const pace = steep ? 0.73 : rise > 0 ? 1.1 : 1.06;
      const factor = Math.min(1, paceToStop(left, footing, pace) / speed);
      goal.x *= factor;
      goal.z *= factor;
      return left < 1.6;
    }
    at = i;
    last = rise;
  }
  return false;
}

/** Sweep the player's circle along the requested path. Brake only into
 * the nearest solid, leaving the component along its face free to slide. */
export function slowForProps(goal: Flat, pos: Flat, girth: number, footing: Footing,
  obstacles: readonly Obstacle[], up: boolean, relaxed?: Relaxed | null): void {
  const speed = Math.hypot(goal.x, goal.z);
  if (speed < 1e-3) return;
  const ux = goal.x / speed, uz = goal.z / speed;
  let nearest = roomForSolid(speed, footing);
  let nx = 0, nz = 0, room = Infinity;
  for (const o of obstacles) {
    if (o.aloft !== undefined && o.aloft !== up) continue;
    const dx = o.x - pos.x, dz = o.z - pos.z;
    const radius = o.r + (relaxed?.circles.includes(o) ? Math.min(girth, relaxed.r) : girth);
    const along = dx * ux + dz * uz;
    if (along <= 0 || along > nearest + radius) continue;
    const across = dx * uz - dz * ux;
    if (Math.abs(across) >= radius) continue;
    const hit = along - Math.sqrt(radius * radius - across * across);
    if (hit >= nearest) continue;
    const distance = Math.hypot(dx, dz);
    nearest = hit;
    room = distance - radius;
    nx = dx / distance;
    nz = dz / distance;
  }
  if (room === Infinity) return;
  const into = goal.x * nx + goal.z * nz;
  const most = paceAtSolid(room, footing);
  if (into <= most) return;
  goal.x -= nx * (into - most);
  goal.z -= nz * (into - most);
}

/** Where a body moving at `v` and steered towards `goal` will be after `time` (s), from where it is now, and its
 *  velocity then (`out`), moved on a frame at a time as the game moves it. */
export function predictMotion(v: Flat, goal: Flat, time: number, out: { at: Flat; v: Flat }, footing = QUICK): void {
  out.at.x = 0;
  out.at.z = 0;
  out.v.x = v.x;
  out.v.z = v.z;
  let left = Math.max(0, time);
  while (left > 1e-6) {
    const dt = Math.min(PREDICT_STEP, left);
    stepVelocity(out.v, goal, dt, footing);
    out.at.x += out.v.x * dt;
    out.at.z += out.v.z * dt;
    left -= dt;
  }
}

/** How long a body moving at `v` and steered towards `goal` takes to slow to `speed` (m/s), and where it is then from
 *  where it is now (`at`); `most` (s) if it never does that soon. */
export function timeToSlow(v: Flat, goal: Flat, speed: number, most: number, at: Flat, footing = QUICK): number {
  const now = { x: v.x, z: v.z };
  at.x = 0;
  at.z = 0;
  let time = 0;
  while (time < most && Math.hypot(now.x, now.z) > speed) {
    stepVelocity(now, goal, PREDICT_STEP, footing);
    at.x += now.x * PREDICT_STEP;
    at.z += now.z * PREDICT_STEP;
    time += PREDICT_STEP;
  }
  return Math.min(time, most);
}
