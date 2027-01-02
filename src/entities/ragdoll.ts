// A body gone limp: a fallen foe's rig as points joined by its bones (verlet, after Jakobsen's), thrown by the blow
// that killed it and falling under gravity onto the floor, onto and against the props and against the arena's wall.
// Each frame the rig's joints are posed from the points, so whatever the body wears falls with it. Every foe but the
// training dummy is built on the shared rig (models/rig.ts), so one body serves them all.
import { Mat4, Quat, Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { constraintGround, stepChains } from '../engine/crowd';
import { groundHeight, GROUND_EDGES, GROUND_LEVELS, reliefNow, reliefStamp } from '../world/ground';
import type { Joints } from './models/rig';
import type { Obstacle } from '../types';

/** Something moving the fallen while it lasts (a storm's whirl, a beam's push): adds the acceleration it gives a point
 *  at `p` moving at `v` into `out` (m/s²), and says whether it reached it. */
export interface Field { accel(p: Vec3, v: Vec3, out: Vec3): boolean }

/** the rig's joints the points are at, in this order (the head's is its middle, above its joint). The trunk bends off
 *  the pelvis at the spine's joint, as the rig does: the pelvis is the spine's point and the thighs', held at their
 *  lengths, so its turn is theirs. (With a point at the hips' joint instead, 2 cm over the thighs', the pelvis rolled
 *  round its thighs as the trunk bent, and drawn by the trunk, a body folded at the waist lay 5 cm into the floor.) */
const POINTS = ['spine', 'thighL', 'thighR', 'kneeL', 'kneeR', 'ankleL', 'ankleR', 'chest', 'neck', 'head',
  'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR'] as const;
type Point = typeof POINTS[number];
/** the points' joints in order, for what measures the body (tools/lab `death`) */
export const RAGDOLL_POINTS: readonly Point[] = POINTS;
const N = POINTS.length;
const I = Object.fromEntries(POINTS.map((name, i) => [name, i])) as Record<Point, number>;

/** the joints posed from the points, parents first */
const POSED = ['hips', 'spine', 'chest', 'neck', 'head', 'thighL', 'kneeL', 'ankleL', 'thighR', 'kneeR', 'ankleR',
  'shoulderL', 'elbowL', 'handL', 'shoulderR', 'elbowR', 'handR'] as const;
type Posed = typeof POSED[number];

/** the step (s): fixed, so a fall comes out the same at any frame rate; at most this many a frame (a stall drops time).
 *  (At 120 a second, a hard landing stretched a leg's bones 4% and put a drawn foot 5 cm into the floor.) */
const STEP = 1 / 240, MOST_STEPS = 12;
/** gravity (m/s²): over the Earth's, as foes a head taller than a man falling at 9.8 read as floating */
export const GRAVITY = 15;
/** passes over the joins a step (at 4, a hard landing stretched a leg's bones 6%); fewer in the air, clear of anything
 *  it could strike this step (a body's own swing stretches it little: the passes are a body's cost, and a crowd killed
 *  at once is most of it in the air), clear meaning no point nearer the floor than `CLEAR` (m) and no prop near */
const PASSES = 6, FLYING_PASSES = 3, CLEAR = 0.1;
/** the floor's grip: the speed it takes from a point sliding on it a second, as a share of gravity (Coulomb's), and a
 *  little more by its speed (rolling); how much of its speed into the floor a point keeps, bouncing off it (at 0.55, a
 *  body Bull Rush threw slid 5 m on, as on ice) */
const GRIP = 0.8, ROLL = 1.5, BOUNCE = 0.22;
/** the air's drag, the share of the speed it takes a second */
const DRAG = 0.12;
/** how fast a body's limbs stop swinging on their own once its trunk lies on something: the share of the speeds
 *  between each bone's ends a second (a joint's own friction; the air alone left an arm hanging from a shoulder on a
 *  rock swinging for five seconds, and the body never lay still) */
const LIMP = 5;
/** a blow off a body's middle turns it about its upright: this share of the turn it would give the body held rigid
 *  (the rest lost in its give), at most `MOST_TURN` (rad/s); and the part it struck takes this much more of its throw,
 *  within `KICK_REACH` of where it landed (m at a man's size), so an arm shot is knocked back */
const TWIST = 0.15, MOST_TURN = 7, KICK = 0.6, KICK_REACH = 0.3;
/** a body is still once no point has moved faster than this (m/s) from frame to frame for this long (s) (read by the
 *  step, the joins' corrections back and forth within it counted as speed, and a body lying still never was) */
const STILL = 0.15, STILL_FOR = 0.3;
/** a point running into a step's riser this far under the step's top is held back by it (m): less is stepped over */
const RISER = 0.06;

/** How each point is weighted (inverse mass: the trunk's heavier, so the limbs flail round it) and its size, as a share
 *  of the rig's proportions (models/rig.ts `Proportions`). */
const LIGHT = 1, TRUNK = 0.4, HEAD = 0.7;

/** Bones: joins kept at their length. */
const BONES: [Point, Point][] = [
  ['spine', 'thighL'], ['spine', 'thighR'], ['thighL', 'thighR'], ['thighL', 'kneeL'], ['kneeL', 'ankleL'],
  ['thighR', 'kneeR'], ['kneeR', 'ankleR'], ['spine', 'chest'], ['chest', 'neck'], ['neck', 'head'],
  ['chest', 'shoulderL'], ['chest', 'shoulderR'], ['shoulderL', 'shoulderR'], ['neck', 'shoulderL'],
  ['neck', 'shoulderR'], ['shoulderL', 'elbowL'], ['elbowL', 'handL'], ['shoulderR', 'elbowR'], ['elbowR', 'handR'],
];
/** Braces: joins kept within shares of their length at the fall, so the trunk bends and twists only so far, and the
 *  head on its neck. */
const BRACES: [Point, Point, number, number][] = [
  ['thighL', 'chest', 0.85, 1.05], ['thighR', 'chest', 0.85, 1.05],
  ['shoulderL', 'spine', 0.85, 1.05], ['shoulderR', 'spine', 0.85, 1.05],
  ['thighL', 'shoulderR', 0.85, 1.08], ['thighR', 'shoulderL', 0.85, 1.08],
  ['head', 'shoulderL', 0.8, 1.1], ['head', 'shoulderR', 0.8, 1.1], ['head', 'chest', 0.85, 1.02],
];
/** Limbs folding no further than a body's (the hip to the ankle, the shoulder to the hand: their least reach as a
 *  share of the limb's whole length), and the knees kept apart (a share of the hips' width). */
const FOLDS: [Point, Point, Point, number][] = [
  ['thighL', 'kneeL', 'ankleL', 0.35], ['thighR', 'kneeR', 'ankleR', 0.35],
  ['shoulderL', 'elbowL', 'handL', 0.3], ['shoulderR', 'elbowR', 'handR', 0.3],
];
const KNEES_APART = 0.6;
/** how far a knee may go behind the line from its hip to its ankle before it's put back (m) */
const HINGE_SLACK = 0.005;
/** the most a knee is put forward a pass (m): put back at once from far behind its line (a body dropped onto its knees,
 *  the hips coming down past them), the shin's bone pulled its ankle after it at 44 m/s and the leg flew up to 1.2 m,
 *  stretched 26 to 39% (`lab death`, Hailfletch's kills, #259) */
const HINGE_STEP = 0.01;
/** a hip folds the thigh up to the trunk no closer than this angle between them (rad) */
const HIP_FOLD = 0.9;

const LEGS = [[I.thighL, I.kneeL, I.ankleL], [I.thighR, I.kneeR, I.ankleR]] as const;
const HEADER = 9, FORCES = HEADER + N * 8, LINKS = FORCES + N * 3;
const links = BONES.length + BRACES.length + FOLDS.length + 1 + LEGS.length;
const tuning = new Float64Array([STEP, DRAG, LIMP, PASSES, FLYING_PASSES, CLEAR, GRAVITY, GRIP, ROLL, BOUNCE, RISER, 0]);
const levels = new Float64Array(GROUND_EDGES.flatMap((edge, i) => [edge, GROUND_LEVELS[i]]));
const noLevels = new Float64Array(), flat = new Float32Array();
let floorStamp = -1, packet = new Float64Array();

/** The bones' points by name, for what measures the body (tools/lab `death`: how far each is stretched). */
export const RAGDOLL_BONES: readonly (readonly [Point, Point])[] = BONES;

const _a = new Vec3(), _b = new Vec3(), _c = new Vec3(), _d = new Vec3();
const _v = new Vec3(), _acc = new Vec3(), _p = new Vec3();
const _m = new Mat4(), _q = new Quat(), _s = new Quat();
const _x = new Vec3(), _y = new Vec3(), _z = new Vec3();

/** Lengths, as `Math.hypot` gives them, for what runs for every point every pass (hypot is several times slower). */
const length3 = (x: number, y: number, z: number): number => Math.sqrt(x * x + y * y + z * z);


/** The rotation of a frame whose up is `up` and whose left (+x, the rig's) is `left` as near as square to it. */
function frameOf(up: Vec3, left: Vec3, out: Quat): Quat {
  _y.copy(up).normalize();
  _x.copy(left).addScaledVector(_y, -left.dot(_y));
  if (_x.lengthSq() < 1e-10) _x.set(1, 0, 0).addScaledVector(_y, -_y.x);
  _x.normalize();
  _z.crossVectors(_x, _y);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

/** The rotation of a frame whose left (+x) is `left` and whose up is `up` as near as square to it. */
function frameAcross(left: Vec3, up: Vec3, out: Quat): Quat {
  _x.copy(left).normalize();
  _y.copy(up).addScaledVector(_x, -up.dot(_x));
  if (_y.lengthSq() < 1e-10) _y.set(0, 1, 0).addScaledVector(_x, -_x.y);
  _y.normalize();
  _z.crossVectors(_x, _y);
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

export interface RagdollOpts {
  /** frozen stiff: every point held where it is against every other, the body falling as one piece */
  stiff?: boolean;
}

/** What `pose` works out afresh for each body, one set for them all: a set a body was a tenth of a late crowd's save on
 *  the Patch server. The joints' turn in the world, the trunk's turns since the fall, a limb's and the root's, and where
 *  the hips' and the chest's joints are drawn, and an arm's. */
const posing = {
  world: new Map<Posed, Quat>(POSED.map((name) => [name, new Quat()])),
  dHips: new Quat(), dChest: new Quat(), turn: new Quat(), rootTurn: new Quat(),
  hipsAt: new Vec3(), chestAt: new Vec3(), jointAt: new Vec3(),
};

/** A fallen body's points, joins and pose. */
export class Ragdoll {
  /** the points: where each is and where it was a step ago (verlet), its inverse mass and size (m) */
  private readonly row: Float64Array;
  private readonly p: Float64Array;
  private readonly q: Float64Array;
  private readonly w: Float64Array;
  private readonly r: Float64Array;
  private readonly framed = new Float64Array(N * 3);
  private steps = 0;
  private offset = 0;
  /** each point's height on the body as it fell, the feet 0 and the top 1 (where a blow lands), the feet's height and
   *  the body's then (m), and the rig's size against a man's */
  readonly heights = new Float64Array(N);
  private low = 0;
  private tall = 1;
  private readonly size: number;
  /** the joints' turn in the world as it fell, the trunk's frames then and each limb's way then */
  private readonly q0 = new Map<Posed, Quat>();
  private readonly hips0Inv = new Quat();
  private readonly chest0Inv = new Quat();
  private readonly way0 = new Map<Posed, Vec3>();
  /** each posed joint's parent among the posed (none for the hips, whose parent is the body) */
  private readonly parentOf = new Map<Posed, Posed | undefined>();
  /** where the hips' joint was from the middle between the thighs' points at the fall, and the spine's joint from it
   *  and the chest's from that (the world's axes) */
  private readonly hipsFromMiddle = new Vec3();
  private readonly spineFromHips = new Vec3();
  private readonly chestFromSpine = new Vec3();
  /** each shoulder's point from the chest's at the fall (the world's axes, left then right), and each arm's bones'
   *  lengths (the upper arm, the forearm) */
  private readonly shoulderFromChest = [new Vec3(), new Vec3()];
  private readonly armLengths: [number, number][] = [];
  private left = 0;
  private stillFor = 0;
  /** whether it has been posed since it fell asleep */
  private posedAsleep = false;
  /** asleep: still, and stepped no more until something moves it */
  asleep = false;
  /** whether a field held it this frame (a storm whirling it) */
  held = false;
  /** the point that moved fastest from the last frame to this one, and how fast (m/s): what keeps it awake */
  fastest = { point: 0, speed: 0 };
  /** the hardest landing since it was last read (m/s into the floor) */
  impact = 0;
  /** the props near enough to be met this frame */
  private near: Obstacle[] = [];

  constructor(private readonly j: Joints, opts: RagdollOpts = {}) {
    const row = this.row = new Float64Array(LINKS + (opts.stiff ? N * (N - 1) * 2 : links * 4 + LEGS.length * 8));
    this.p = row.subarray(HEADER, HEADER + N * 3);
    this.q = row.subarray(HEADER + N * 3, HEADER + N * 6);
    this.w = row.subarray(HEADER + N * 6, HEADER + N * 7);
    this.r = row.subarray(HEADER + N * 7, FORCES);
    j.root.updateWorldMatrix(true, true);
    const P = j.P, scale = j.hips.getWorldScale(_p).x;
    this.size = scale;
    const size: Record<Point, number> = {
      spine: P.hipW * 0.6, thighL: P.thighR, thighR: P.thighR, kneeL: P.shinR * 1.1, kneeR: P.shinR * 1.1,
      ankleL: P.shinR * 1.2, ankleR: P.shinR * 1.2, chest: P.chestD, neck: P.headR * 0.5, head: P.headR,
      shoulderL: P.upperR * 1.2, shoulderR: P.upperR * 1.2, elbowL: P.foreR, elbowR: P.foreR, handL: P.handR,
      handR: P.handR,
    };
    const weight: Record<Point, number> = {
      spine: TRUNK, thighL: TRUNK, thighR: TRUNK, chest: TRUNK, neck: TRUNK, shoulderL: TRUNK, shoulderR: TRUNK,
      head: HEAD, kneeL: LIGHT, kneeR: LIGHT, ankleL: LIGHT, ankleR: LIGHT, elbowL: LIGHT, elbowR: LIGHT,
      handL: LIGHT, handR: LIGHT,
    };
    for (const name of POINTS) {
      const i = I[name];
      const at = j[name].getWorldPosition(_p);
      if (name === 'head') at.add(_a.set(0, P.headR * j.head.getWorldScale(_b).x, 0).applyQuaternion(j.head.getWorldQuaternion(_q)));
      this.set(i, at);
      this.w[i] = weight[name];
      this.r[i] = Math.max(0.03, size[name] * scale);
    }
    for (const name of POSED) {
      this.q0.set(name, j[name].getWorldQuaternion(new Quat()));
      this.parentOf.set(name, POSED.find((other) => j[other] === j[name].parent));
    }
    this.trunkFrames(this.hips0Inv, this.chest0Inv);
    this.hips0Inv.invert();
    this.chest0Inv.invert();
    const spine = j.spine.getWorldPosition(new Vec3());
    const hipsJoint = j.hips.getWorldPosition(new Vec3());
    this.hipsFromMiddle.copy(hipsJoint).sub(this.middleOfHips(_b));
    this.spineFromHips.copy(spine).sub(hipsJoint);
    this.chestFromSpine.copy(this.point(I.chest, _a)).sub(spine);
    for (const [side, [shoulder, elbow, hand]] of ARMS.entries()) {
      this.shoulderFromChest[side].copy(this.point(I[shoulder], _b)).sub(this.point(I.chest, _a));
      this.armLengths.push([this.between(I[shoulder], I[elbow], _c).length(), this.between(I[elbow], I[hand], _c).length()]);
    }
    const ways: [Posed, Point, Point][] = [
      ['neck', 'neck', 'head'], ['thighL', 'thighL', 'kneeL'], ['kneeL', 'kneeL', 'ankleL'],
      ['thighR', 'thighR', 'kneeR'], ['kneeR', 'kneeR', 'ankleR'], ['shoulderL', 'shoulderL', 'elbowL'],
      ['elbowL', 'elbowL', 'handL'], ['shoulderR', 'shoulderR', 'elbowR'], ['elbowR', 'elbowR', 'handR'],
    ];
    for (const [joint, from, to] of ways) this.way0.set(joint, this.between(I[from], I[to], new Vec3()));
    this.q.set(this.p);
    this.joinUp(opts.stiff ?? false);
    this.framed.set(this.p);
    let low = Infinity, high = -Infinity;
    for (let i = 0; i < N; i++) { low = Math.min(low, this.p[i * 3 + 1] - this.r[i]); high = Math.max(high, this.p[i * 3 + 1] + this.r[i]); }
    this.low = low;
    this.tall = Math.max(0.1, high - low);
    for (let i = 0; i < N; i++) this.heights[i] = (this.p[i * 3 + 1] - low) / this.tall;
  }

  /** Static distances and one-sided folds, built once at the pose of the fall. */
  private joinUp(stiff: boolean): void {
    const length = (a: number, b: number) => this.between(a, b, _a).length();
    const row = this.row;
    let at = LINKS;
    const add = (a: number, b: number, min: number, max = min) => {
      row[at++] = a; row[at++] = b; row[at++] = min; row[at++] = max;
    };
    if (stiff) {
      for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) add(a, b, length(a, b));
    } else {
      for (const [a, b] of BONES) add(I[a], I[b], length(I[a], I[b]));
      for (const [a, b, lo, hi] of BRACES) {
        const d = length(I[a], I[b]);
        add(I[a], I[b], d * lo, d * hi);
      }
      for (const [a, mid, b, share] of FOLDS) {
        add(I[a], I[b], (length(I[a], I[mid]) + length(I[mid], I[b])) * share, Infinity);
      }
      add(I.kneeL, I.kneeR, length(I.thighL, I.thighR) * KNEES_APART, Infinity);
      for (const [thigh, knee] of LEGS) {
        const trunk = length(thigh, I.chest), leg = length(thigh, knee);
        add(I.chest, knee, Math.sqrt(trunk * trunk + leg * leg - 2 * trunk * leg * Math.cos(HIP_FOLD)), Infinity);
      }
    }
    row.set([N, (at - LINKS) / 4, BONES.length, stiff ? 0 : LEGS.length, 0, 0, 0, I.spine, I.chest]);
    if (!stiff) for (const [hip, knee, ankle] of LEGS) {
      row.set([hip, knee, ankle, I.thighL, I.thighR, I.spine, HINGE_SLACK, HINGE_STEP], at);
      at += 8;
    }
    for (let i = 0; i < N; i++) row[FORCES + i * 3 + 1] = -GRAVITY;
  }

  private set(i: number, v: Vec3): void { this.p[i * 3] = v.x; this.p[i * 3 + 1] = v.y; this.p[i * 3 + 2] = v.z; }
  /** where point `i` is */
  point(i: number, out: Vec3): Vec3 { return out.set(this.p[i * 3], this.p[i * 3 + 1], this.p[i * 3 + 2]); }
  /** point `i`'s velocity (m/s) */
  velocity(i: number, out: Vec3): Vec3 {
    return out.set(this.p[i * 3] - this.q[i * 3], this.p[i * 3 + 1] - this.q[i * 3 + 1], this.p[i * 3 + 2] - this.q[i * 3 + 2]).divideScalar(STEP);
  }
  private between(a: number, b: number, out: Vec3): Vec3 {
    return out.set(this.p[b * 3] - this.p[a * 3], this.p[b * 3 + 1] - this.p[a * 3 + 1], this.p[b * 3 + 2] - this.p[a * 3 + 2]);
  }
  get count(): number { return N; }
  /** where the hips are (between the thighs' points), which the body is placed by */
  hips(out: Vec3): Vec3 { return this.middleOfHips(out); }
  /** the size of point `i` (m) */
  radius(i: number): number { return this.r[i]; }

  /** Speed added to point `i` (m/s), waking the body. */
  push(i: number, vx: number, vy: number, vz: number): void {
    this.q[i * 3] -= vx * STEP; this.q[i * 3 + 1] -= vy * STEP; this.q[i * 3 + 2] -= vz * STEP;
    this.asleep = false;
    this.stillFor = 0;
  }

  /** The whole body set going at (`vx`, `vy`, `vz`) m/s, each point keeping its own way about the body's (its turn,
   *  its limbs' swing), waking it. */
  drive(vx: number, vy: number, vz: number): void {
    let mx = 0, my = 0, mz = 0;
    for (let i = 0; i < N; i++) {
      this.velocity(i, _a);
      mx += _a.x / N; my += _a.y / N; mz += _a.z / N;
    }
    for (let i = 0; i < N; i++) this.push(i, vx - mx, vy - my, vz - mz);
  }

  /** Speed added to the whole body, each point by its height's nearness to `at` (0 the feet, 1 the top): a blow
   *  lands hardest where it strikes, so a body struck high topples over its feet. */
  throw(vx: number, vy: number, vz: number, at: number): void {
    for (let i = 0; i < N; i++) {
      const k = 0.4 + 0.6 * Math.exp(-(((this.heights[i] - at) / 0.35) ** 2));
      this.push(i, vx * k, vy * k, vz * k);
    }
  }

  /**
   * A blow's throw (`throw`'s), landing `ox`, `oz` across the body from its middle (m; both 0: through it): off its
   * middle it turns the body about its upright (`twist`) and knocks the part it struck on (`kick`), so a body shot in
   * the shoulder spins away from the shot.
   */
  strike(vx: number, vy: number, vz: number, at: number, ox: number, oz: number): void {
    this.throw(vx, vy, vz, at);
    if (ox === 0 && oz === 0) return;
    this.twist(vx, vz, ox, oz);
    this.kick(vx, vy, vz, at, ox, oz);
  }

  /** The body turned about its upright through its middle by a blow driving it at (`vx`, `vz`) m/s, landing `ox`, `oz`
   *  from its middle: by the turn the blow gives the body held rigid (its lever across the body over the body's own
   *  inertia about its upright), a share of it. Its momentum is kept. */
  twist(vx: number, vz: number, ox: number, oz: number): void {
    const p = this.p, w = this.w;
    let mass = 0, cx = 0, cz = 0;
    for (let i = 0; i < N; i++) {
      mass += 1 / w[i];
      cx += p[i * 3] / w[i];
      cz += p[i * 3 + 2] / w[i];
    }
    cx /= mass;
    cz /= mass;
    let inertia = 0;
    for (let i = 0; i < N; i++) inertia += ((p[i * 3] - cx) ** 2 + (p[i * 3 + 2] - cz) ** 2) / w[i];
    // (the blow's momentum about the upright through the middle, over the body's inertia about it: its turn, rad/s)
    const turn = (TWIST * (oz * vx - ox * vz) * mass) / Math.max(inertia, 1e-4);
    const spin = Math.max(-MOST_TURN, Math.min(MOST_TURN, turn));
    for (let i = 0; i < N; i++) this.push(i, spin * (p[i * 3 + 2] - cz), 0, -spin * (p[i * 3] - cx));
  }

  /** The part of the body a blow landed on (`at` up it, `ox`, `oz` across it from its middle) given `KICK` more of its
   *  throw, the rest of the body that much less (its momentum kept). */
  private kick(vx: number, vy: number, vz: number, at: number, ox: number, oz: number): void {
    const p = this.p, w = this.w, reach = KICK_REACH * this.size;
    this.middleOfHips(_a);
    const hit = _b.set(_a.x + ox, this.low + at * this.tall, _a.z + oz);
    const share = new Float64Array(N);
    let mass = 0, given = 0;
    for (let i = 0; i < N; i++) {
      const d2 = (p[i * 3] - hit.x) ** 2 + (p[i * 3 + 1] - hit.y) ** 2 + (p[i * 3 + 2] - hit.z) ** 2;
      share[i] = KICK * Math.exp(-d2 / (reach * reach));
      mass += 1 / w[i];
      given += share[i] / w[i];
    }
    // (what the struck part takes, the whole body gives back: as much less each, by its weight)
    const back = given / mass;
    for (let i = 0; i < N; i++) this.push(i, vx * (share[i] - back), vy * (share[i] - back), vz * (share[i] - back));
  }

  /** A body that just rose out of the ground, or a caller outside the enemy loop. */
  step(dt: number, fields: readonly Field[]): void { Ragdoll.advance([this], dt, fields); }

  /** One packet for the whole group. Without a changing force the engine can take every substep in one call. */
  static advance(bodies: readonly Ragdoll[], dt: number, fields: readonly Field[]): void {
    let max = 0, size = 0;
    for (const rd of bodies) {
      rd.steps = -1;
      if (rd.asleep) {
        for (const f of fields) if (f.accel(rd.hips(_a), _b.set(0, 0, 0), _c.set(0, 0, 0))) { rd.asleep = false; break; }
        if (rd.asleep) continue;
      }
      rd.held = false;
      rd.left = Math.min(rd.left + dt, STEP * MOST_STEPS);
      rd.steps = 0;
      while (rd.left >= STEP) { rd.left -= STEP; rd.steps++; }
      if (!rd.steps) continue;
      max = Math.max(max, rd.steps);
      rd.nearProps(dt);
      rd.offset = size;
      size += rd.row.length + rd.near.length * 4;
    }
    if (size) {
      if (floorStamp !== reliefStamp()) {
        const map = reliefNow();
        if (!constraintGround(map?.dais === false ? noLevels : levels, map?.half ?? 0, map?.cell ?? 1,
          map?.n ?? 0, map?.heights ?? flat)) throw Error('Invalid ragdoll floor');
        floorStamp = reliefStamp();
      }
      if (size > packet.length) packet = new Float64Array(Math.max(size, packet.length * 2));
      tuning[11] = G.arena.radius;
      const data = packet.subarray(0, size);
      let count = 0;
      for (const rd of bodies) {
        if (rd.steps < 1) continue;
        count++;
        const start = rd.offset;
        data.set(rd.row, start);
        data[start + 4] = rd.near.length;
        data[start + 5] = rd.impact;
        let k = start + rd.row.length;
        for (const o of rd.near) {
          data[k++] = o.x; data[k++] = o.z; data[k++] = o.r; data[k++] = groundHeight(o.x, o.z) + o.h;
        }
      }
      for (let pass = 0; pass < (fields.length ? max : 1); pass++) {
        for (const rd of bodies) {
          if (rd.steps < 1) continue;
          const start = rd.offset;
          data[start + 6] = fields.length ? Number(rd.steps > pass) : rd.steps;
          if (!fields.length || rd.steps <= pass) continue;
          let k = start + FORCES;
          for (let i = 0; i < N; i++) {
            const j = start + HEADER + 3 * i, old = j + 3 * N;
            _p.set(data[j], data[j + 1], data[j + 2]);
            _v.set(_p.x - data[old], _p.y - data[old + 1], _p.z - data[old + 2]).divideScalar(STEP);
            _acc.set(0, -GRAVITY, 0);
            for (const f of fields) if (f.accel(_p, _v, _acc)) rd.held = true;
            data[k++] = _acc.x; data[k++] = _acc.y; data[k++] = _acc.z;
          }
        }
        if (stepChains(data, tuning) !== count) throw Error('Invalid ragdoll batch');
      }
    }
    for (const rd of bodies) {
      if (rd.steps < 0) continue;
      if (rd.steps) {
        rd.impact = packet[rd.offset + 5];
        const start = rd.offset + HEADER;
        for (let i = 0; i < 6 * N; i++) rd.row[HEADER + i] = packet[start + i];
      }
      rd.stillFor = rd.fastestSince(dt).speed < STILL && !rd.held ? rd.stillFor + dt : 0;
      if (rd.stillFor >= STILL_FOR) rd.asleep = true;
    }
  }

  /** The point that moved fastest since the last frame, `dt` s ago, and how fast (m/s); this frame's places kept for
   *  the next. */
  private fastestSince(dt: number): { point: number; speed: number } {
    const p = this.p, was = this.framed, fastest = this.fastest;
    fastest.speed = 0;
    for (let i = 0, k = 0; i < N; i++, k += 3) {
      const moved = length3(p[k] - was[k], p[k + 1] - was[k + 1], p[k + 2] - was[k + 2]) / Math.max(dt, 1e-6);
      if (moved > fastest.speed) {
        fastest.speed = moved;
        fastest.point = i;
      }
    }
    was.set(p);
    return fastest;
  }

  /** The middle between the thighs' points (their sockets). */
  private middleOfHips(out: Vec3): Vec3 {
    this.point(I.thighL, out);
    return out.add(this.point(I.thighR, _p)).multiplyScalar(0.5);
  }


  /** The props near enough to the body to be met this frame. */
  private nearProps(dt: number): void {
    this.point(I.spine, _a);
    this.velocity(I.spine, _b);
    const reach = 2.5 + _b.length() * dt;
    // (squared, in a loop: `Math.hypot` over every prop of the arena, each body each frame, was 8% of the solver's time)
    const near = this.near;
    near.length = 0;
    for (const o of G.arena.obstacles) {
      const dx = o.x - _a.x, dz = o.z - _a.z, most = reach + o.r;
      if (dx * dx + dz * dz < most * most) near.push(o);
    }
  }


  /** The pelvis's frame (left across its thighs, up to its spine) and the chest's (up its neck, left across its
   *  shoulders), from the points. (Up first, with its left squared to it, the hips tilted off the line between the
   *  thighs' points as the trunk bent to the side, and the legs hung 6 cm off theirs.) */
  private trunkFrames(hips: Quat, chest: Quat): void {
    frameAcross(this.between(I.thighR, I.thighL, _b), this.point(I.spine, _a).sub(this.middleOfHips(_c)), hips);
    frameOf(this.between(I.chest, I.neck, _a), this.between(I.shoulderR, I.shoulderL, _b), chest);
  }

  /** The rig posed from the points: the trunk by its frames, each limb swung from its way at the fall onto its way
   *  now (carrying its parent's turn, so it twists with it), the hands and feet with their forearms and shins, and
   *  the body placed so its hips are on their point. */
  pose(): void {
    // (asleep, it lies as it was last posed)
    if (this.asleep && this.posedAsleep) return;
    this.posedAsleep = this.asleep;
    const j = this.j, W = posing.world, Q0 = this.q0;
    const dHips = posing.dHips, dChest = posing.dChest;
    this.trunkFrames(dHips, dChest);
    dHips.multiply(this.hips0Inv);
    dChest.multiply(this.chest0Inv);
    W.get('hips')!.copy(dHips).multiply(Q0.get('hips')!);
    // (the hips' joint placed by the pelvis's points)
    const hipsAt = posing.hipsAt.copy(this.hipsFromMiddle).applyQuaternion(dHips).add(this.middleOfHips(_a));
    // (the spine, on its point, swung from the pelvis's turn so the chest's joint lands on its point: turned halfway to
    // the chest's, the chest stood off its point by half the trunk's bend, and the head and arms with it)
    const spineAt = _c.copy(this.spineFromHips).applyQuaternion(dHips).add(hipsAt);
    const was = _a.copy(this.chestFromSpine).applyQuaternion(dHips).normalize();
    const now = this.point(I.chest, _b).sub(spineAt).normalize();
    posing.turn.setFromUnitVectors(was, now).multiply(dHips);
    W.get('spine')!.copy(posing.turn).multiply(Q0.get('spine')!);
    posing.chestAt.copy(now).multiplyScalar(this.chestFromSpine.length()).add(spineAt);
    W.get('chest')!.copy(dChest).multiply(Q0.get('chest')!);
    this.limb(dChest, ['neck', 'neck', 'head'], null, 'head');
    this.limb(dHips, ['thighL', 'thighL', 'kneeL'], ['kneeL', 'kneeL', 'ankleL'], 'ankleL');
    this.limb(dHips, ['thighR', 'thighR', 'kneeR'], ['kneeR', 'kneeR', 'ankleR'], 'ankleR');
    this.arm(dChest, 0);
    this.arm(dChest, 1);
    // the body unturned, placed so the hips land on their point
    j.body.quaternion.identity();
    j.body.position.set(0, 0, 0);
    j.root.updateWorldMatrix(true, false);
    j.body.position.copy(j.root.worldToLocal(_a.copy(hipsAt))).sub(j.hips.position);
    const rootTurn = j.root.getWorldQuaternion(posing.rootTurn);
    for (const name of POSED) {
      const joint = j[name], parent = this.parentOf.get(name);
      const parentTurn = parent ? W.get(parent)! : joint.parent === j.body ? rootTurn : joint.parent!.getWorldQuaternion(_q);
      joint.quaternion.copy(_s.copy(parentTurn).invert()).multiply(W.get(name)!);
    }
  }

  /** A limb's joints (`upper`, then `lower`) turned in the world: each swung from its way at the fall (turned on by
   *  its parent's turn since) onto its way now, the next carrying that on, and its `end` (the hand, the foot, the
   *  head) turned with the last. */
  private limb(parentTurn: Quat, upper: Link, lower: Link | null, end: Posed): void {
    const turn = posing.turn.copy(parentTurn);
    this.swing(turn, upper);
    if (lower) this.swing(turn, lower);
    posing.world.get(end)!.copy(turn).multiply(this.q0.get(end)!);
  }

  /** `turn` carried on through a link: swung from the link's way at the fall, as `turn` has it now, onto its way now
   *  (from its first point to its next, or from `at`, where its joint is drawn, to its next, `length` along: `arm`). */
  private swing(turn: Quat, [joint, from, to]: Link, at?: Vec3, length = 0): void {
    const was = _a.copy(this.way0.get(joint)!).applyQuaternion(turn).normalize();
    const now = at ? this.aimFrom(at, I[to], length, _b) : this.between(I[from], I[to], _b).normalize();
    turn.premultiply(_s.setFromUnitVectors(was, now));
    posing.world.get(joint)!.copy(turn).multiply(this.q0.get(joint)!);
  }

  /** The way from `at` to point `to`, raised so the end of a bone `length` long along it lies no lower than the point
   *  (into `out`, a unit vector): a point lying on the floor, its arm drawn from a shoulder a few centimetres off its
   *  own point, drew its elbow 2 to 4 cm under the floor (`lab death`, Briarflight's and Rending Cleave's kills). */
  private aimFrom(at: Vec3, to: number, length: number, out: Vec3): Vec3 {
    const point = this.point(to, _c);
    const target = _d.copy(point);
    for (let i = 0; i < AIM_LIFTS; i++) {
      out.copy(target).sub(at).normalize();
      const low = point.y - (at.y + out.y * length);
      if (low <= 1e-4) break;
      target.y += low;
    }
    return out.copy(target).sub(at).normalize();
  }

  /** An arm (`side` 0 the left) turned in the world, each bone aimed from where its joint is drawn at its next point:
   *  the shoulder drawn where the chest's turn puts it, the elbow along the upper arm from it. A landing bends the
   *  upper trunk's points a little, and with each bone swung onto the way between its points, the drawn shoulder's
   *  place off its point carried down the whole arm: an elbow or a hand lay 4 to 5 cm in the floor or a step's riser,
   *  the pose 3 to 6 cm off its points (`lab death`, every hero's kills). */
  private arm(chestTurn: Quat, side: 0 | 1): void {
    const [shoulder, elbow, hand] = ARMS[side];
    const [upper, forearm] = this.armLengths[side];
    const at = posing.jointAt.copy(this.shoulderFromChest[side]).applyQuaternion(posing.dChest).add(posing.chestAt);
    const turn = posing.turn.copy(chestTurn);
    this.swing(turn, [shoulder, shoulder, elbow], at, upper);
    at.addScaledVector(_b, upper);
    this.swing(turn, [elbow, elbow, hand], at, forearm);
    posing.world.get(hand)!.copy(turn).multiply(this.q0.get(hand)!);
  }
}

/** A limb's joint and the points its way runs between. */
type Link = [Posed, Point, Point];
/** how many times a bone's aim is raised towards its end's point (`aimFrom`): each takes most of what is left */
const AIM_LIFTS = 3;
/** each arm's shoulder, elbow and hand, the left then the right */
const ARMS = [['shoulderL', 'elbowL', 'handL'], ['shoulderR', 'elbowR', 'handR']] as const;
