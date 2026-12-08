// A foe swallowed by a Hollow Star (the mage's black hole, combat/skills/hollowStar.ts): drawn in along a spiral that
// tightens and quickens as it nears the core, its feet first, its body stretched long and thin away from the core and
// its arms flung up over its head, tumbling, then shrunk into the point. Its death in place of a ragdoll: the foe is
// slain as it's caught (where the fight is simulated: its kill, score and loot as any), and every game plays its fall
// in from the `swallow` fx, sent before the kill so a guest's copy has it as its death comes.
import { Quat, Vec3 } from '../engine/api/index.ts';
import { foeFx } from './foeKit';
import { enemyById } from './enemyAI';
import { particles, col } from '../fx/particles';
import { rand } from '../util';
import type { Enemy } from './enemy';
import type { Node } from '../engine/api/index.ts';

declare module './foeKit' {
  interface FoeFx {
    /** foe `id` caught by a Hollow Star whose core stands at (x, y, z), turning one way (`spin` 1 or -1) */
    swallow(id: number, x: number, y: number, z: number, spin: number): void;
  }
}

/** its fall in: the seconds it takes from where it was caught (more from further out), and the spin's pace there
 *  (rad/s), which grows as the way in narrows (by the radius's share to `QUICKEN`) */
const FALL = { least: 0.9, most: 1.6, perMetre: 0.09 }, SPIN = 2.2, QUICKEN = 0.85;
/** how long it's drawn at most (its height times this), how thin that leaves it (`long`'s root), and the share of
 *  the fall from which it's shrunk into the point */
const LONG = 3.2, SHRINK_FROM = 0.72;
/** its arms flung up over its head (rad from hanging), splayed a little; and their flail */
const ARMS_UP = Math.PI - 0.35, FLAIL = 0.35;

/** A foe's fall into the hole. */
export interface Swallowed {
  cx: number; cy: number; cz: number;
  /** its way round (1 or -1), the seconds so far and in all, where it began (m from the core), its angle round */
  spin: number; t: number; dur: number; r0: number; a: number; y0: number;
  /** its root's own scale and its turn as it was caught, and its arms' rest (null: it has no arms to raise) */
  s0: number; facing: number; tumble: number;
  arms: { l: number; r: number } | null;
}

/** `e` caught by the hole at (x, y, z). */
export function swallowFoe(e: Enemy, x: number, y: number, z: number, spin: number): void {
  if (e.swallowed || (!e.alive && e.deadT > 0.05)) return;
  const dx = e.pos.x - x, dz = e.pos.z - z, r0 = Math.max(0.3, Math.hypot(dx, dz));
  e.swallowed = {
    cx: x, cy: y, cz: z, spin: spin < 0 ? -1 : 1, t: 0, r0, a: Math.atan2(dz, dx), y0: e.worldY,
    dur: Math.min(FALL.most, FALL.least + r0 * FALL.perMetre),
    s0: 0, facing: e.facing, tumble: rand(-4, 4), arms: null,
  };
}

foeFx({
  swallow(id, x, y, z, spin) {
    const e = enemyById(id);
    if (e) swallowFoe(e, x, y, z, spin);
  },
});

const _up = new Vec3(0, 1, 0), _out = new Vec3(), _q = new Quat(), _yaw = new Quat();

/**
 * One frame of `e`'s fall in: moves it along its way (its place, its height) and poses `body` (its rig's node, null
 * where it has none: drawn in its kind's crowd, the share it's shrunk to is all that's drawn of it). Returns that
 * share, or -1 once it's gone into the point.
 */
export function swallowStep(e: Enemy, dt: number, body: Node | null): number {
  const s = e.swallowed!;
  s.t += dt;
  const k = Math.min(1, s.t / s.dur);
  // (in faster as it nears: the way's radius falls off as a power of what's left of the fall)
  const r = s.r0 * (1 - k) ** 1.7;
  s.a += s.spin * dt * SPIN * (s.r0 / Math.max(0.12, r)) ** QUICKEN;
  const x = s.cx + Math.cos(s.a) * r, z = s.cz + Math.sin(s.a) * r;
  const lift = k ** 1.3, y = s.y0 + (s.cy - s.y0) * lift;
  e.pos.x = x; e.pos.z = z;
  e.setWorldPos(x, y, z);
  const shrink = 1 - smooth(SHRINK_FROM, 1, k);
  if (k >= 1) return -1;
  // dust and motes torn off it along the way, drawn on into the core
  if (Math.random() < 0.5) particles.glow.spawn({
    x, y: y + e.height * 0.5 * shrink, z,
    vx: (s.cx - x) * 2.5, vy: (s.cy - y) * 2.5, vz: (s.cz - z) * 2.5,
    life: 0.35, size: rand(0.08, 0.18), sizeEnd: 0.01, color: col(0xc8a0ff, 2), colorEnd: col(0x2a0a60, 0.3), drag: 1,
  });
  if (!body) return Math.max(0.02, shrink * (1 - 0.35 * k));
  const root = e.model.root;
  if (!s.s0) {
    s.s0 = root.scale.x || 1;
    const j = e.model.joints;
    s.arms = j ? { l: j.shoulderL.rotation.z, r: j.shoulderR.rotation.z } : null;
  }
  // feet to the core: its up turned from upright onto the way out from the core as it's taken up
  _out.set(x - s.cx, Math.max(0.15, (y - s.cy) * 0.3 + 0.35), z - s.cz).normalize();
  const turn = smooth(0, 0.4, k);
  _out.set(_up.x + (_out.x - _up.x) * turn, _up.y + (_out.y - _up.y) * turn, _up.z + (_out.z - _up.z) * turn).normalize();
  _q.setFromUnitVectors(_up, _out);
  _yaw.setFromAxisAngle(_up, s.facing + s.tumble * s.t * (0.4 + k));
  root.quaternion.multiplyQuaternions(_q, _yaw);
  // drawn long and thin (about its volume), then shrunk whole into the point
  const long = 1 + (LONG - 1) * k ** 1.4, thin = 1 / Math.sqrt(long);
  root.scale.set(s.s0 * thin * shrink, s.s0 * long * shrink, s.s0 * thin * shrink);
  const j = e.model.joints;
  if (j && s.arms) {
    const up = smooth(0, 0.3, k) * ARMS_UP, flail = Math.sin(s.t * 13) * FLAIL * (1 - k);
    j.shoulderL.rotation.z = s.arms.l + up + flail;
    j.shoulderR.rotation.z = s.arms.r - up + flail;
    j.elbowL.rotation.x = j.elbowR.rotation.x = 0;
  }
  body.updateMatrixWorld(true);
  return shrink;
}

/** `e`'s body put back as its rig was before it fell in (a rig goes back to the pool and is lent again) */
export function swallowDone(e: Enemy): void {
  const s = e.swallowed;
  if (!s || !s.s0) return;
  e.model.root.scale.setScalar(s.s0);
  e.model.root.rotation.set(0, s.facing, 0, 'YXZ');
}

/** 0 to 1 between `a` and `b` (a < b), eased */
function smooth(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

