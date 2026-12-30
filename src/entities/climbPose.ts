// A ladder climbed rung by rung, by anyone on the heroes' rig: the player's hero, a partner's, Odo. Each hand and foot
// holds a rung of the real ladder while the body rises past it, then goes two rungs up as its opposite does the same
// (left foot with right hand), so three of the four are never all in the air. Everything follows from how far up he is
// (`up`), so a climb held, slowed or turned round holds, slows or turns every limb with it.
import { Quat, Vec3, type Node } from '../engine/api/index.ts';
import { graspHandle, type HandAction } from '../game/handAction';
import { clamp, lerp, smooth } from '../util';
import { RUNG } from '../data/ladders';
import { FOOT_H } from './models/ik';
import { reachArm, updateJoints } from './models/rig';

/** A ladder: the middle of its foot (world), the way its climber faces (rad), how far it leans that way (rad), its
 *  rungs' spacing and the first one's height (m, along the ladder), and where its rungs end: past `top` the hands go to
 *  the two rails, `rail` either side of its middle, which stand `over` higher. */
export interface Ladder {
  x: number; y: number; z: number; facing: number; lean: number;
  rung: number; first: number; top: number; rail: number; over: number;
}

/** What a climb looks like, in the climber's own units (m, a hero of size 1). */
export const CLIMB = {
  /** his hips' and feet's way out from the rungs */
  back: 0.42,
  /** a boot's ankle short of the rung its arch stands on, and either side of the middle */
  ankle: 0.075, feet: 0.115,
  /** hands either side of the middle, and how many rungs over the foot that goes with it a hand
   *  holds: his chest to over his face (5, and it was 15 cm out of his reach at the top of each cycle; nearer the rungs
   *  than `back`, his elbows folded past their range as his body rose to his hands) */
  hands: 0.2, over: 4,
  /** the share of a cycle a hand and a foot are in the air */
  foot: 0.4, hand: 0.34,
  /** how far out a limb swings to clear the rung between (m) */
  footOut: 0.15, handOut: 0.09,
  /** what a hand closes round */
  grip: RUNG,
};

/** One limb's rung at `cycles` climbed: whole while it holds, going to the next by `air`. */
function limb(cycles: number, airShare: number): { hold: number; air: number } {
  const n = Math.floor(cycles), into = cycles - n;
  return into < airShare ? { hold: n, air: into / airShare } : { hold: n + 1, air: 0 };
}

const _fwd = new Vec3(), _side = new Vec3(), _up = new Vec3(), _at = new Vec3(), _to = new Vec3();
const _pole = new Vec3(), _axis = new Vec3(), _wrist = new Vec3(), _q = new Quat(), _inv = new Quat(), _toe = new Quat();
const vertical = new Vec3(0, 1, 0), across = new Vec3(1, 0, 0);

/** The ladder's own directions (world): ahead level, his left, and up along the rails. */
function directions(l: Ladder): void {
  _fwd.set(Math.sin(l.facing), 0, Math.cos(l.facing));
  _side.crossVectors(vertical, _fwd);
  _up.copy(vertical).multiplyScalar(Math.cos(l.lean)).addScaledVector(_fwd, Math.sin(l.lean));
}

/** Where his feet's ground point is when he's `up` along ladder `l` (m), `size` his rig's scale. */
export function climbSpot(l: Ladder, up: number, size: number, out: Vec3): Vec3 {
  directions(l);
  return out.set(l.x, l.y, l.z).addScaledVector(_up, up).addScaledVector(_fwd, -CLIMB.back * size);
}

export interface Climber extends HandAction {
  /** how far up the ladder his soles are (m), eased by whoever moves him */
  up: number;
  ladder: Ladder;
  /** 0: his own pose, 1: on the ladder */
  weight: number;
}

/** The four holds of a climber now, for a harness: each hand's and foot's place and whether it is on its rung. */
export interface Hold { limb: 'footL' | 'footR' | 'handL' | 'handR'; at: Vec3; holding: boolean }

/** The place of one limb (world): on its rung, or between two. `side` 1 his left. */
function hold(c: Climber, foot: boolean, side: number, size: number, out: Vec3): number {
  const l = c.ladder, pace = l.rung * 2;
  // (his left foot and right hand together, the other two half a cycle on)
  const pair = (foot ? side : -side) > 0 ? 0 : 0.5;
  const cycles = (c.up - l.first) / pace + pair;
  const { hold: n, air } = limb(cycles, foot ? CLIMB.foot : CLIMB.hand);
  const over = foot ? 0 : CLIMB.over * l.rung;
  const rungAt = (k: number) => l.first + (k - pair) * pace + over;
  const from = rungAt(n), k = smooth(air), h = Math.max(0, lerp(from, from + pace, air ? k : 0));
  const swing = Math.sin(air * Math.PI);
  directions(l);
  out.set(l.x, l.y, l.z);
  // (past the last rung his hands take the rails, up to their tops; his feet the floor)
  const last = foot ? l.top : l.top + l.over;
  const rails = foot ? 0 : smooth(clamp((h - l.top + l.rung * 0.5) / l.rung, 0, 1));
  const height = Math.min(h, last);
  const wide = foot ? CLIMB.feet * size : lerp(CLIMB.hands * size, l.rail, rails);
  out.addScaledVector(_up, height).addScaledVector(_side, side * wide);
  out.addScaledVector(_fwd, -(foot ? CLIMB.footOut : CLIMB.handOut) * size * swing);
  return foot ? air : rails;
}

/** A climber's holds now (a harness's). */
export function holdsOf(c: Climber): Hold[] {
  const size = c.hero.model.root.scale.x;
  return (['footL', 'footR', 'handL', 'handR'] as const).map((name) => {
    const at = new Vec3(), foot = name.startsWith('foot'), side = name.endsWith('L') ? 1 : -1;
    hold(c, foot, side, size, at);
    const pair = (foot ? side : -side) > 0 ? 0 : 0.5;
    const cycles = (c.up - c.ladder.first) / (c.ladder.rung * 2) + pair;
    return { limb: name, at, holding: cycles - Math.floor(cycles) >= (foot ? CLIMB.foot : CLIMB.hand) };
  });
}

/** One leg onto its rung: the thigh and knee solved, the boot level across it with its heel a little down. */
function leg(c: Climber, side: number, size: number): void {
  const j = c.hero.model.joints!, P = j.P;
  const [thigh, knee, ankle] = side > 0 ? [j.thighL, j.kneeL, j.ankleL] : [j.thighR, j.kneeR, j.ankleR];
  const was = [thigh, knee, ankle].map((n) => n.quaternion.clone());
  const air = hold(c, true, side, size, _at);
  const swing = Math.sin(air * Math.PI);
  _at.y += (FOOT_H + 0.012) * size;
  _at.addScaledVector(_fwd, -CLIMB.ankle * size);
  j.hips.worldToLocal(_to.copy(_at));
  _pole.copy(_fwd).addScaledVector(_side, side * 0.42).addScaledVector(vertical, 0.2);
  _pole.applyQuaternion(j.hips.getWorldQuaternion(_inv).invert());
  reachArm(thigh, knee, P.thighL, P.shinL, _to, _pole, -1, 0.04);
  thigh.updateWorldMatrix(false, true);
  // (the boot's turn: the way he faces, toes out a little; toe up as it lands, down as it leaves)
  _q.setFromAxisAngle(vertical, c.ladder.facing + side * 0.14);
  _q.multiply(_toe.setFromAxisAngle(across, -0.1 + 0.34 * swing));
  ankle.quaternion.copy(knee.getWorldQuaternion(_inv).invert()).multiply(_q);
  if (c.weight < 1) [thigh, knee, ankle].forEach((n, i) => n.quaternion.slerp(was[i], 1 - c.weight));
}

/** One hand round its rung, or the rail beside it past the last. */
function arm(c: Climber, side: number, size: number): void {
  const j = c.hero.model.joints!;
  const rails = hold(c, false, side, size, _at);
  const pair = -side > 0 ? 0 : 0.5;
  const { air } = limb((c.up - c.ladder.first) / (c.ladder.rung * 2) + pair, CLIMB.hand);
  // (thumbs in, palms to the ladder; round a rail, thumbs up)
  _axis.copy(_side).multiplyScalar(-side).lerp(_up, rails).normalize();
  // (his hand's length runs from the rung toward his shoulder)
  (side > 0 ? j.shoulderL : j.shoulderR).getWorldPosition(_wrist).sub(_at).normalize();
  _wrist.lerp(_to.copy(vertical).negate(), 0.35).normalize();
  const open = Math.sin(air * Math.PI) ** 0.6;
  graspHandle(c, side > 0, _at, _axis, CLIMB.grip, c.ladder.facing, c.weight, 1 - 0.7 * open, _wrist);
}

/** Lays the climb over whatever pose his model has this frame, in the world his root stands in. */
export function climbLimbs(c: Climber): void {
  const j = c.hero.model.joints, w = c.weight;
  if (!j || w <= 0) return;
  const size = c.hero.model.root.scale.x, l = c.ladder;
  const cycle = ((c.up - l.first) / (l.rung * 2)) * Math.PI * 2;
  const ease = (n: Node, x: number, y: number, z: number) => {
    n.rotation.x += (x - n.rotation.x) * w;
    n.rotation.y += (y - n.rotation.y) * w;
    n.rotation.z += (z - n.rotation.z) * w;
  };
  // (his weight goes over the foot that stands, his hips turning with the leg that comes up)
  const sway = Math.sin(cycle - 0.5), lean = l.lean;
  j.body.position.x += (-0.022 * sway - j.body.position.x) * w;
  j.body.position.y += (-0.02 + 0.012 * Math.cos(2 * cycle) - j.body.position.y) * w;
  ease(j.body, lean * 0.8, 0, 0);
  ease(j.hips, 0.06, 0.07 * sway, 0.045 * sway);
  ease(j.spine, 0.05, -0.05 * sway, -0.04 * sway);
  ease(j.chest, -0.02, -0.06 * sway, -0.03 * sway);
  // (looking where his hands go next, up the ladder)
  const near = clamp((l.top - c.up) / 1.5, 0, 1);
  ease(j.neck, -0.16 * near - 0.05, 0, 0);
  ease(j.head, -0.24 * near - 0.04, -0.05 * sway, 0);
  updateJoints(c.hero.model.root);
  leg(c, 1, size);
  leg(c, -1, size);
  arm(c, 1, size);
  arm(c, -1, size);
  j.body.updateMatrixWorld(true);
}
