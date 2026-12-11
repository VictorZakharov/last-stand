// A foe swallowed by a Hollow Star (the mage's black hole, combat/skills/hollowStar.ts): dragged off its feet towards
// it, lifted and tipped feet first onto a spiral that tightens and quickens as it nears the core, turning over, and
// only in its last metres drawn out long and thin along the way in, its arms trailing out over its head, then shrunk
// into the point. Its death in place of a ragdoll: the foe is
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
const FALL = { least: 1.1, most: 2, perMetre: 0.12 }, SPIN = 2.2, QUICKEN = 0.85;
/** the seconds its stages ease in over from where it was caught */
const EASE_IN = 0.35;
/** a man's height (m): a bigger foe's stages below begin further out by its height against it */
const MAN = 1.8;
/** each stage by its feet's distance from the core (m, a man's): lifted from the ground between `from` and `until`
 *  (the radius along the floor), tipped feet first, drawn out, shrunk into the point (the core's sphere is about
 *  1.1 m round, so most of the shrinking is inside it) */
const LIFT = { from: 5.5, until: 1.4 }, TIP = { from: 3.8, until: 1.6 };
const STRETCH = { from: 2.6, until: 1 }, SHRINK = { from: 2, until: 0.35 };
/** how far it leans back against the pull while dragged (a share of the way to lying along it), its stumble's pace
 *  (rad/s) and height (m), and how far it's bent back along the spin as it's drawn in (round the core) */
const LEAN = 0.22, STUMBLE = { pace: 9, high: 0.08 }, WRAP = 0.45;
/** how fast it turns over about its length, dragged and once tipped in (times its own `tumble`) */
const ROLL = { far: 0.15, near: 1.2 };
/** how long it's drawn at most (its height times this, less for a big foe), thin about its bulk (`long`'s root) */
const LONG = 2.1;
/** its arms trailing out over its head once it's tipped in (rad from hanging), reaching back while dragged, and
 *  their flail */
const ARMS_UP = Math.PI - 0.35, ARMS = { dragged: 0.9 }, FLAIL = 0.35;

/** A foe's fall into the hole. */
export interface Swallowed {
  cx: number; cy: number; cz: number;
  /** its way round (1 or -1), the seconds so far and in all, where it began (m from the core), its angle round */
  spin: number; t: number; dur: number; r0: number; a: number; y0: number;
  /** its root's own scale and its turn as it was caught, and its arms' rest (null: it has no arms to raise) */
  s0: number; facing: number; tumble: number; roll: number;
  arms: { l: number; r: number } | null;
}

/** `e` caught by the hole at (x, y, z). */
export function swallowFoe(e: Enemy, x: number, y: number, z: number, spin: number): void {
  if (e.swallowed || (!e.alive && e.deadT > 0.05)) return;
  const dx = e.pos.x - x, dz = e.pos.z - z, r0 = Math.max(0.3, Math.hypot(dx, dz));
  e.swallowed = {
    cx: x, cy: y, cz: z, spin: spin < 0 ? -1 : 1, t: 0, r0, a: Math.atan2(dz, dx), y0: e.worldY,
    dur: Math.min(FALL.most, FALL.least + r0 * FALL.perMetre),
    s0: 0, facing: e.facing, tumble: rand(-4, 4), roll: 0, arms: null,
  };
}

foeFx({
  swallow(id, x, y, z, spin) {
    const e = enemyById(id);
    if (e) swallowFoe(e, x, y, z, spin);
  },
});

const _up = new Vec3(0, 1, 0), _out = new Vec3(), _q = new Quat(), _roll = new Quat();

/**
 * One frame of `e`'s fall in: moves it along its way (its place, its height) and poses `body` (its rig's node, null
 * where it has none: drawn in its kind's crowd, the share it's shrunk to is all that's drawn of it). Returns that
 * share, or -1 once it's gone into the point.
 *
 * Every stage is read off how far its feet are from the core, never off the clock, so each foe goes through them in
 * turn wherever it was caught, and each eases into the next: far out it keeps its shape, dragged off its feet towards
 * the hole, stumbling and leaning back against it; nearer it's lifted and tipped feet first towards the core, turning
 * over on a tightening spiral; only in its last metres (`STRETCH`) is it drawn out along the way into the core, thinned
 * all round to keep its bulk, its arms trailing out behind it, bent round the core by the spin, and shrunk into the
 * point inside it. (Stretched by the clock, a foe caught far out lay flat and long metres from the hole: "mobs
 * stretching while still far from it look flat and odd".)
 */
export function swallowStep(e: Enemy, dt: number, body: Node | null): number {
  const s = e.swallowed!;
  s.t += dt;
  const k = Math.min(1, s.t / s.dur);
  // (it holds out at first, then gives: the way's radius falls off with the square of the fall's share)
  const r = s.r0 * (1 - k * k);
  s.a += s.spin * dt * SPIN * (s.r0 / Math.max(0.12, r)) ** QUICKEN;
  // (everything eases in over its first moments, so a foe caught close to the core doesn't snap into its stage)
  const begun = smooth(0, EASE_IN, s.t);
  // lifted off the ground as it nears, onto the core's height; a stumble while its feet still drag
  const lift = (1 - smooth(LIFT.until, LIFT.from, r)) * begun;
  const drag = 1 - lift;
  const stumble = Math.abs(Math.sin(s.t * STUMBLE.pace)) * STUMBLE.high * drag;
  const x = s.cx + Math.cos(s.a) * r, z = s.cz + Math.sin(s.a) * r;
  const y = s.y0 + (s.cy - s.y0) * lift + stumble;
  e.pos.x = x; e.pos.z = z;
  e.setWorldPos(x, y, z);
  const dx = x - s.cx, dy = y - s.cy, dz = z - s.cz;
  const d = Math.hypot(dx, dy, dz);
  // (a big foe's stages begin further out, by its height against a man's)
  const size = Math.max(1, e.height / MAN);
  if (k >= 1) return -1;
  const kept = smooth(SHRINK.until * size, SHRINK.from * size, d);
  const shown = 1 - (1 - kept) * begun;
  // dust and motes torn off it along the way, drawn on into the core
  if (Math.random() < 0.5) particles.glow.spawn({
    x, y: y + e.height * 0.5 * shown, z,
    vx: -dx * 2.5, vy: -dy * 2.5, vz: -dz * 2.5,
    life: 0.35, size: rand(0.08, 0.18), sizeEnd: 0.01, color: col(0xc8a0ff, 2), colorEnd: col(0x2a0a60, 0.3), drag: 1,
  });
  if (!body) return Math.max(0.02, shown);
  const root = e.model.root;
  if (!s.s0) {
    s.s0 = root.scale.x || 1;
    const j = e.model.joints;
    s.arms = j ? { l: j.shoulderL.rotation.z, r: j.shoulderR.rotation.z } : null;
  }
  // how far into its last stages it is: tipped feet first (`tip`), then drawn out (`near`)
  const tip = (1 - smooth(TIP.until * size, TIP.from * size, d)) * begun;
  const near = (1 - smooth(STRETCH.until * size, STRETCH.from * size, d)) * begun;
  // its up: leaning back from the hole as it's dragged, then turned onto the way out from the core (head out, feet
  // in), and bent back along the spin as it's drawn round the core
  const out = 1 / Math.max(1e-3, d);
  const lean = LEAN * begun + (1 - LEAN) * tip;
  const tx = -Math.sin(s.a) * s.spin, tz = Math.cos(s.a) * s.spin;
  _out.set(
    _up.x + (dx * out - _up.x) * lean - tx * WRAP * near,
    _up.y + (Math.max(-0.2, dy * out) - _up.y) * lean,
    _up.z + (dz * out - _up.z) * lean - tz * WRAP * near,
  ).normalize();
  _q.setFromUnitVectors(_up, _out);
  // turning over about its length, faster as it nears
  s.roll += s.tumble * dt * (ROLL.far + ROLL.near * tip);
  _roll.setFromAxisAngle(_up, s.facing + s.roll);
  root.quaternion.multiplyQuaternions(_q, _roll);
  // drawn out along the way in, thinned all round about its bulk (round, never a flat sheet), shrunk into the core
  const most = 1 + (LONG - 1) / Math.sqrt(size);
  const long = 1 + (most - 1) * near ** 1.3, thin = 1 / Math.sqrt(long);
  root.scale.set(s.s0 * thin * shown, s.s0 * long * shown, s.s0 * thin * shown);
  const j = e.model.joints;
  if (j && s.arms) {
    // arms reaching back against the pull while it's dragged, trailing out over its head once it's tipped in
    const up = ARMS.dragged * begun + (ARMS_UP - ARMS.dragged) * tip;
    const flail = Math.sin(s.t * 13) * FLAIL * (1 - near);
    j.shoulderL.rotation.z = s.arms.l + up + flail;
    j.shoulderR.rotation.z = s.arms.r - up + flail;
    j.elbowL.rotation.x = j.elbowR.rotation.x = 0;
  }
  body.updateMatrixWorld(true);
  return shown;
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

