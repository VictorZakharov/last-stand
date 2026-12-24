// How the keeper's hands meet what they hold with his wrists as a wrist goes (keeper.ts, #1689). A fist held every
// handle square across its palm, so a handle in line with his forearm (the broom at his side, the poker at his hip, a
// mug on a table he bends to) folded the wrist by the whole angle between them, up to 90 degrees. A hand holds such a
// handle slantwise across its palm, and its elbow swings out till the forearm comes across the handle.
import { Quat, Vec3 } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';
import { clamp, lerp, smooth } from '../../util';
import { SLANT } from './hands';

const RAD = Math.PI / 180;
const wrapped = (angle: number): number => Math.atan2(Math.sin(angle), Math.cos(angle));

/** `on` 0 holds every handle square with the elbow at its own place, as before #1689's last fault (a canary's).
 *  `thumbUp` 0 closes his fist round a stick that hangs from it with the thumb's side towards its foot, his forearm
 *  wrung half round to it (a canary's too); `asLaid` 0 closes it round a tool along the way it was sent and not as it
 *  was laid on the floor. `share`: how much of the angle between hand and handle the slant takes, up
 *  to `SLANT`; `little` and `thumb`: the most of it left to a hold, towards each side of the hand (degrees: the slant's
 *  and the wrist's together), `cloth` to a bunched cloth and `reaching` to a hand on its way to a handle. What an
 *  elbow's turn about its arm's line costs, to a radian of it: `folded` a radian the wrist is left past those, `stays` a
 *  radian from last frame's turn, `low` a rise of the elbow by its whole stand off that line; `turnEase` how fast it
 *  turns (1/s). `flatLittle` and `flatThumb`: how far a hand laid flat points off its forearm (degrees). */
export const KEEPER_WRISTS = tunable('keeperWrists', {
  on: 1, thumbUp: 1, asLaid: 1, share: 0.55, little: 48, thumb: 34, cloth: 25, reaching: 34, folded: 5, stays: 0.5, low: 1,
  turnEase: 9, flatLittle: 22, flatThumb: 14,
});

/** How far a handle along `dir` leans from square across a hand whose length runs along `up` (towards the wrist; both
 *  unit, one space): the wrist's bend towards the thumb with no slant (rad, towards the little finger below 0). */
export const leansFrom = (dir: Vec3, up: Vec3): number => Math.asin(clamp(dir.dot(up), -1, 1));

/** The slant `hold` takes (hands.ts) for a handle that leans `lean` from square: `side` the hand's own (`Hand.s`). */
export const slantFor = (lean: number, side: number): number =>
  (KEEPER_WRISTS.on ? side * clamp(lean * KEEPER_WRISTS.share, -SLANT, SLANT) : 0);

/** The way a fist closes for a handle along `dir`, its lean from square across the hand (`up`, towards the wrist) no more
 *  than `most` degrees: for a bunched cloth, which gives. Written to `out`. */
export function wayWithin(dir: Vec3, up: Vec3, most: number, out: Vec3): Vec3 {
  out.copy(dir).normalize();
  const lean = leansFrom(out, up), kept = clamp(lean, -most * RAD, most * RAD);
  if (!KEEPER_WRISTS.on || kept === lean) return out;
  out.addScaledVector(up, -out.dot(up));
  if (out.lengthSq() < 1e-6) return out.copy(dir);
  return out.normalize().multiplyScalar(Math.cos(kept)).addScaledVector(up, Math.sin(kept));
}

/** The way a fist closes for a bunched cloth along `dir` (world), turned with its forearm (`hand`: the hand's joint, in
 *  the world) where that would ask for more of a turn than it has: gathered up as he moved on along the bar, his cloth
 *  wrung his forearm 34 degrees past its end. Written to `dir`. */
export function turnWithin(dir: Vec3, hand: Quat, left: boolean): Vec3 {
  if (!KEEPER_WRISTS.on || !KEEPER_WRISTS.thumbUp) return dir;
  const { x, z } = across.copy(dir).applyQuaternion(back.copy(hand).invert());
  if (Math.hypot(x, z) < 1e-3) return dir;
  const over = overOf(left ? Math.atan2(z, -x) : Math.atan2(-z, x), left), [least, most] = CLOTH_TURN;
  const kept = clamp(over, least * RAD, most * RAD);
  if (kept === over) return dir;
  return dir.applyAxisAngle(across.set(0, 1, 0).applyQuaternion(hand), left ? over - kept : kept - over);
}
/** how far a forearm turns over for a cloth in its fist (degrees; 0 the thumb up, 90 the palm down) */
const CLOTH_TURN = [-70, 80] as const;
const across = new Vec3(), back = new Quat();
/** A forearm's turn over (rad; 0 the thumb up, 90 degrees the palm down) for a hand rolled `roll` about its length from
 *  how it hangs, and the roll for a turn: the end neither side reaches lies at half a turn. */
const overOf = (roll: number, left: boolean): number => wrapped(Math.PI / 2 + (left ? -roll : roll));
const rollFor = (over: number, left: boolean): number => (left ? -1 : 1) * (over - Math.PI / 2);

/** A hand turns to a handle it reaches for from `hand` metres off it to `there`, its elbow swinging out for it from
 *  `elbow`: turned to a mug on a table as he set out for it, his fist was folded at his hip. */
export const KEEPER_REACHES = tunable('keeperReaches', { there: 0.04, hand: 0.2, elbow: 0.4, flat: 0.7, laid: 0.45 });
const nearFrom = (off: number, { there }: typeof KEEPER_REACHES, from: number): number =>
  1 - smooth(clamp((off - there) / (from - there), 0, 1));
/** How far an elbow swings out for a hand `off` metres from what it reaches for: 0 not yet, 1 the whole of it. */
export const elbowNear = (off: number): number => nearFrom(off, KEEPER_REACHES, KEEPER_REACHES.elbow);
/** How far that hand may lean to the handle (degrees). */
export const leanNear = (off: number): number => lerp(KEEPER_WRISTS.reaching, 90, nearFrom(off, KEEPER_REACHES, KEEPER_REACHES.hand));

/** A hand to be laid flat (`flat`, its turn then on its forearm), `off` metres from where it lies: hung open till
 *  `KEEPER_REACHES.flat` from there, and opened onto it by `laid`. Cocked flat as he set out for a table, it was
 *  carried there from his hip bent back 60 degrees, his forearm wrung 51 past its end. */
export function comesFlat(flat: Quat, off: number, left: boolean): Quat {
  const { flat: from, laid } = KEEPER_REACHES;
  const near = 1 - smooth(clamp((off - laid) / (from - laid), 0, 1));
  if (!KEEPER_WRISTS.on || !KEEPER_WRISTS.thumbUp || near === 1) return flat;
  return easeHand(hung.copy(handHangs(left)), flat, near, Infinity, left);
}
/** How a hand with nothing to do hangs on his arm: its palm to his thigh and a little back (`over`, degrees), its
 *  fingers `curl`ed and side by side. With no turn of its own its palm looked straight back and its fingers were out. */
export const HANGING = tunable('keeperHangs', { over: 30, curl: 0.62, spread: 0.02 });
export function handHangs(left: boolean): Quat {
  if (!KEEPER_WRISTS.on) return hangsAs.identity();
  return hangsAs.setFromAxisAngle(ALONG_HAND, rollFor(HANGING.over * RAD, left));
}
const hangsAs = new Quat(), ALONG_HAND = new Vec3(0, 1, 0);
const hung = new Quat();

/** An elbow's turns about the line from its shoulder to its wrist (rad, as `Vec3.applyAxisAngle` turns), each with what
 *  it asks of the arm: how far it leaves the wrist folded round a handle along `dir`, the turn itself, a rise of the
 *  elbow, and a move from last frame's turn `was`. */
export class ElbowSwing {
  private still = 0;
  private swing = 0;
  private middle = 0;
  private stands = 0;
  private aside = 0;
  private was = 0;
  private near = 1;

  /** For a forearm along `fore` (elbow to wrist) with no turn, `out` the way its elbow stands off `axis` then and `up`
   *  the world's: all unit vectors in one space; its hand `near` the handle (`elbowNear`). */
  set(fore: Vec3, axis: Vec3, dir: Vec3, out: Vec3, up: Vec3, was: number, near: number): this {
    // (the lean's sine as the elbow turns by t: still + swing * cos(t - middle))
    this.still = -dir.dot(axis) * fore.dot(axis);
    const cosine = -dir.dot(fore) - this.still, sine = -dir.dot(crossed.crossVectors(axis, fore));
    this.swing = Math.hypot(cosine, sine);
    this.middle = Math.atan2(sine, cosine);
    this.stands = up.dot(out);
    this.aside = up.dot(crossed.crossVectors(axis, out));
    this.was = was;
    this.near = near;
    return this;
  }

  /** what a turn costs (rad of turn) */
  cost(turn: number): number {
    const { little, thumb, folded, stays, low } = KEEPER_WRISTS;
    const lean = Math.asin(clamp(this.still + this.swing * Math.cos(turn - this.middle), -1, 1));
    const past = Math.max(0, -little * RAD - lean, lean - thumb * RAD);
    const rises = this.stands * (Math.cos(turn) - 1) + this.aside * Math.sin(turn);
    return folded * this.near * past + Math.abs(turn) + stays * Math.abs(turn - this.was) + low * Math.max(0, rises);
  }

  /** The turn that costs the least between `from` and `to`, one least lying there. */
  least(from: number, to: number): number {
    let [a, b] = [from, to];
    for (let k = 0; k < LEAST_PASSES; k++) {
      const third = (b - a) / 3;
      if (this.cost(a + third) < this.cost(b - third)) b -= third;
      else a += third;
    }
    return (a + b) / 2;
  }

  /** The turns tried, the cheapest first (one array, sorted again at each call). */
  tries(): readonly number[] {
    for (const turn of TURNS) costs.set(turn, this.cost(turn));
    return sorted.sort((a, b) => costs.get(a)! - costs.get(b)!);
  }
}
/** how far apart the turns tried are, and how many each way (rad) */
export const TURN_STEP = 0.13;
const TURNS = Array.from({ length: 21 }, (_, k) => (k - 10) * TURN_STEP);
const sorted = [...TURNS], costs = new Map<number, number>();
/** how many times the span between two tries is cut by a third to its least (to a third of a degree) */
const LEAST_PASSES = 10;
const crossed = new Vec3();

/** A hand's turn on its forearm (`was`, its `vis`) eased towards `want` by `share` of the way, `most` rad at most: its
 *  forearm's roll and its wrist's bend each on their own. Eased as one turn, a fist rolling a quarter round on its way to
 *  a mug bent 42 degrees between two holds that bend 12 and 16. The roll goes the way a forearm turns, never round by
 *  the half turn none makes: letting go of the cask's tap his hand went that way, the back of it to his elbow. */
export function easeHand(was: Quat, want: Quat, share: number, most: number, left: boolean): Quat {
  if (!KEEPER_WRISTS.on) {
    const apart = was.angleTo(want);
    return was.slerp(want, apart > 1e-6 ? Math.min(share, most / apart) : 1);
  }
  partsOf(was, rollWas, bendWas);
  partsOf(want, rollWant, bendWant);
  const over = overOf(2 * Math.atan2(rollWas.y, rollWas.w), left);
  const further = overOf(2 * Math.atan2(rollWant.y, rollWant.w), left) - over;
  const apart = Math.hypot(further, bendWas.angleTo(bendWant));
  const by = apart > 1e-6 ? Math.min(share, most / apart) : 1;
  const half = rollFor(over + further * by, left) / 2;
  return was.set(0, Math.sin(half), 0, Math.cos(half)).multiply(bendWas.slerp(bendWant, by));
}
/** `turn` as a roll about the forearm's length, then a bend across it */
function partsOf(turn: Quat, roll: Quat, bend: Quat): void {
  roll.set(0, turn.y, 0, turn.w).normalize();
  bend.copy(roll).invert().multiply(turn);
}
const rollWas = new Quat(), rollWant = new Quat(), bendWas = new Quat(), bendWant = new Quat();

/** how level a forearm is (the share of its length over the ground) that begins to say which way a hand laid flat
 *  points, and that says it wholly */
const PLUMB = { from: 0.15, to: 0.4 };
/** Which way a hand laid flat points: `way` turned (level, in place) to lie within a wrist's reach of its forearm's own
 *  way over the top (`fore`, elbow to wrist, world): the thumb's side on the right for a left hand laid palm down. A
 *  forearm hanging plumb has no way over a top: held to it all the same, a free hand lifted over a table by his hip was
 *  wrung 23 degrees past its forearm's end (`lab keeperday --parts takes`). */
export function flatWithin(way: Vec3, fore: Vec3, left: boolean): Vec3 {
  const level = smooth(clamp((Math.hypot(fore.x, fore.z) - PLUMB.from) / (PLUMB.to - PLUMB.from), 0, 1));
  if (!KEEPER_WRISTS.on || level === 0) return way;
  const heads = Math.atan2(fore.x, fore.z), off = wrapped(Math.atan2(way.x, way.z) - heads);
  const { flatLittle, flatThumb } = KEEPER_WRISTS;
  // (a heading grows towards his left: a left hand's little finger's side, a right one's thumb's)
  const [least, most] = left ? [-flatThumb, flatLittle] : [-flatLittle, flatThumb];
  const kept = heads + lerp(off, clamp(off, least * RAD, most * RAD), level);
  return way.set(Math.sin(kept), 0, Math.cos(kept));
}
