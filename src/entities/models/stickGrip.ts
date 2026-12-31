// How a hand closes round a stick or a mug it holds, as the keeper's does (keeper.ts, #1750). `hold` (hands.ts) lays each
// finger's joints on one circle round the handle and swings the thumb half a turn over it from its root. On a poker as
// thin as a pencil the fingers hooked round an empty space, on a slanted broom the handle went up into the web of the
// thumb and out of the little finger's reach, and on a mug the thumb arched over its rim. Here each finger closes till it
// meets the handle or the palm, joint by joint, and the thumb comes round the near side onto the handle or the fingers.
// Solved once for each thickness at a few slants (`SLANTS`), and eased between them as he holds it.
import { Euler, Quat, Vec3 } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';
import { clamp } from '../../util';
import { GRIP_GAP, hold, poseHand, SLANT, THUMB_ROLL, type Digit, type HandJoints } from './hands';
import { MUG } from './mugDetail';

/** `on` 0 closes his hands as the heroes' (a canary's). `crosses`: how far down the hand from its wrist a handle square across it runs, and `slides` how much further for a
 *  slant (of its tangent: at the index finger or the little one, whichever it would leave nearer the wrist, it stays put);
 *  `most` each finger joint's furthest bend, and `thumb` the thumb's two (rad); `press` how far flesh gives (m);
 *  `palm` how far the palm's skin stands before the knuckles' plane. `opened`: the round an open hand stands
 *  out for, coming to a mug (m). `across`: how far the thumb lies over the palm before
 *  it's solved (`poseHand`'s), and what its solve weighs: `free` its root's turn from there (and past `root` rad, its second number), `pad` its pad's facing what it
 *  touches, `lies` where along the handle its tip comes, `web` the skin from it to the palm kept off the handle, `deep`
 *  how much worse a millimetre in the handle is than one off it. */
export const STICK = tunable('stickGrip', {
  on: 1, crosses: 0.095, slides: 0.034, most: [1.5, 1.85, 1.15], thumb: [0.95, 1.2], press: 0.0008, palm: 0.0115,
  across: 1.2, opened: 0.037, free: 0.6, root: [0.72, 6000], pad: 30, lies: 1.5, web: 0.007, deep: 4,
});

/** how many slants a thickness is solved at, from `-SLANT` to `SLANT` */
const SLANTS = 9;
/** a digit's thickness at each segment, of its root's */
const TAPER = [1, 0.95, 0.86];
/** how finely a finger's closing is stepped, and how many times its last step is halved */
const CLOSING = { steps: 40, halvings: 12 };

/** A hand closed on a handle: each digit's joints' turns (index to little, then the thumb), in their parents' frames. */
interface Closed { digits: readonly (readonly Quat[])[]; thumbAt: readonly number[] }
/** a digit's joints and tip in the hand's frame, and each segment's turn there */
interface Chain { points: Vec3[]; frames: Quat[] }

/** A handle as it runs across a hand: `y` down it from the wrist at the hand's middle, `z` before its knuckles' plane, `r`
 *  its radius (the hand's own units), `slant` its lean (rad). */
class Across {
  private readonly cos: number;
  private readonly sin: number;
  constructor(readonly r: number, slant: number) {
    this.cos = Math.cos(slant);
    this.sin = Math.sin(slant);
    this.y = -crossesAt(slant);
    this.z = -(r + GRIP_GAP);
  }
  readonly y: number;
  readonly z: number;

  /** how far from the handle's axis the segment from `a` to `b` passes, from `from` of the way along it */
  off(a: Vec3, b: Vec3, from = 0): number {
    const u0 = this.aside(a), v0 = a.z - this.z, du = this.aside(b) - u0, dv = b.z - a.z;
    const long = du * du + dv * dv;
    const t = long < 1e-12 ? from : clamp(-(u0 * du + v0 * dv) / long, from, 1);
    return Math.hypot(u0 + du * t, v0 + dv * t);
  }
  /** the way from `p` to the axis, written to `out` (unit) */
  towards(p: Vec3, out: Vec3): Vec3 {
    const u = this.aside(p);
    return out.set(-u * this.sin, -u * this.cos, this.z - p.z).normalize();
  }
  private aside(p: Vec3): number {
    return p.x * this.sin + (p.y - this.y) * this.cos;
  }
}

/** How far down the hand from its wrist a handle leant `slant` crosses its middle (the hand's own units). */
export const crossesAt = (slant: number): number => STICK.crosses + STICK.slides * Math.abs(Math.tan(slant));

/** A finger's bends (rad) closed on `handle`: all its joints bend together, each to its own `most`, till a segment meets the
 *  handle or the palm; the joints up to that one stay, and the rest go on. */
function closed(finger: Digit, handle: Across): number[] {
  const bends = [0, 0, 0];
  let from = 0;
  while (from < 3) {
    const begun = bends.slice();
    const to = (share: number): number => {
      for (let n = from; n < 3; n++) bends[n] = begun[n] + (STICK.most[n] - begun[n]) * share;
      return meets(finger, bends, handle, from);
    };
    let step = 0, met = -1;
    while (step < CLOSING.steps && met < 0) met = to(++step / CLOSING.steps);
    if (met < 0) break;
    let clear = (step - 1) / CLOSING.steps, into = step / CLOSING.steps;
    for (let k = 0; k < CLOSING.halvings; k++) {
      const middle = (clear + into) / 2, at = to(middle);
      if (at < 0) clear = middle;
      else [into, met] = [middle, at];
    }
    to(clear);
    from = met + 1;
  }
  return bends;
}

/** The first segment from `from` on that `finger`, bent by `bends`, has in the handle or the palm (-1: none). */
function meets(finger: Digit, bends: readonly number[], handle: Across, from: number): number {
  let { x, y, z } = start.copy(finger.j[0].position), bent = 0;
  const knuckle = y;
  for (let n = 0; n < 3; n++) {
    bent += bends[n];
    segA.set(x, y, z);
    y -= finger.len[n] * Math.cos(bent);
    z -= finger.len[n] * Math.sin(bent);
    segB.set(x, y, z);
    const thick = finger.r * TAPER[n];
    if (n >= from && handle.off(segA, segB) < handle.r + thick - STICK.press) return n;
    if (n >= from && n > 0 && y > knuckle && z > -(STICK.palm + thick * 0.8)) return n;
  }
  return -1;
}
const start = new Vec3(), segA = new Vec3(), segB = new Vec3();

/** `digit`'s chain in the hand's frame with its joints turned by `turns`, written to `out`. */
function chain(digit: Digit, turns: readonly Quat[], out: Chain): Chain {
  out.points[0].copy(digit.j[0].position);
  for (let n = 0; n < 3; n++) {
    if (n) out.frames[n].copy(out.frames[n - 1]).multiply(turns[n]);
    else out.frames[0].copy(turns[0]);
    out.points[n + 1].set(0, -digit.len[n], 0).applyQuaternion(out.frames[n]).add(out.points[n]);
  }
  return out;
}
const newChain = (): Chain => ({ points: [0, 1, 2, 3].map(() => new Vec3()), frames: [0, 1, 2].map(() => new Quat()) });

/** How far apart two segments pass. */
function apart(a: Vec3, b: Vec3, c: Vec3, d: Vec3): number {
  const u = apartU.subVectors(b, a), v = apartV.subVectors(d, c), w = apartW.subVectors(a, c);
  const uu = u.dot(u), uv = u.dot(v), vv = v.dot(v), uw = u.dot(w), vw = v.dot(w), det = uu * vv - uv * uv;
  let s = det > 1e-12 ? clamp((uv * vw - vv * uw) / det, 0, 1) : 0;
  const t = clamp((uv * s + vw) / vv, 0, 1);
  s = clamp((uv * t - uw) / uu, 0, 1);
  return w.addScaledVector(u, s).addScaledVector(v, -t).length();
}
const apartU = new Vec3(), apartV = new Vec3(), apartW = new Vec3();

/** The thumb's solve for one hand closed on one handle: its root's turn about its own three axes from where it lies across
 *  the palm, and its two joints' bends, each stepped in turn while it lies better (`miss`). */
class ThumbRound {
  private readonly at: number[];
  private readonly turns = [new Quat(), new Quat(), new Quat()];
  private readonly thumb = newChain();
  private readonly rest = new Quat();
  private readonly web = new Vec3();
  private readonly unbound = new Quat();

  constructor(private readonly hand: HandJoints, private readonly handle: Across, private readonly fingers: readonly Chain[], from: readonly number[]) {
    this.at = from.slice();
    const s = hand.s, over = STICK.across;
    lies(this.rest, s, over, 0);
    lies(this.unbound, s, 0, SCULPT_SPREAD).invert();
    this.web.set(-s * 0.043 * hand.build.wide, -0.078, -0.003).sub(hand.thumb.j[0].position);
  }

  solve(): { turns: Quat[]; at: number[] } {
    let best = this.miss();
    for (let step = 0.3; step > 0.004; step /= 2) {
      for (let n = 0; n < this.at.length; n++) {
        for (const way of [step, -step]) {
          for (;;) {
            this.at[n] += way;
            const missed = this.miss();
            if (missed < best) best = missed;
            else {
              this.at[n] -= way;
              break;
            }
          }
        }
      }
    }
    this.miss();
    return { turns: this.turns.map((turn) => turn.clone()), at: this.at.slice() };
  }

  /** what the thumb as it's turned now does wrong (about a millimetre's worth each, squared) */
  private miss(): number {
    const { hand: { thumb }, handle, at, turns } = this;
    turns[0].copy(this.rest);
    AXES.forEach((axis, n) => turns[0].multiply(turnOf.setFromAxisAngle(axis, at[n])));
    turns[1].setFromAxisAngle(AXES[0], at[3]);
    turns[2].setFromAxisAngle(AXES[0], at[4]);
    const { points, frames } = chain(thumb, turns, this.thumb);
    let cost = 0;
    for (let n = 0; n < 3; n++) {
      const thick = thumb.r * TAPER[n];
      cost += STICK.deep * into(handle.r + thick - STICK.press, handle.off(points[n], points[n + 1], n ? 0 : 0.5));
    }
    // (its pad: where it touches the handle, or a finger lying over it)
    const pad = padAt.copy(points[2]).lerp(points[3], 0.65), thick = thumb.r * TAPER[2];
    let gap = handle.off(pad, pad) - handle.r - thick;
    handle.towards(pad, faces);
    this.fingers.forEach((finger, i) => {
      for (let n = 0; n < 3; n++) {
        const [a, b] = [finger.points[n], finger.points[n + 1]], other = this.hand.f[i].r * TAPER[n];
        for (let k = 1; k < 3; k++) cost += into((thumb.r * TAPER[k] + other) * 0.93, apart(points[k], points[k + 1], a, b));
        const off = apart(pad, padEnd.copy(pad).addScaledVector(AXES[1], 1e-4), a, b) - thick - other;
        if (off >= gap) continue;
        gap = off;
        faces.copy(a).add(b).multiplyScalar(0.5).sub(pad).normalize();
      }
    });
    cost += (Math.max(0, gap) * MM) ** 2 * 0.5;
    const facing = faces.dot(padWay.set(0, 0, -1).applyQuaternion(frames[2]));
    cost += STICK.pad * (1 - facing) ** 2;
    // (over the gap between the index finger and the middle one)
    const [index, middle] = this.hand.f, over = (index.j[0].position.x + middle.j[0].position.x) / 2;
    cost += STICK.lies * ((pad.x - over) / 0.01) ** 2;
    cost += STICK.free * ((at[0] / 0.5) ** 2 + (at[1] / 0.5) ** 2 + (at[2] / 0.4) ** 2);
    // (and never past what a thumb's root turns: round a mug it was solved 150 to 178 degrees round, out of sight behind
    // the mug, and the skin beside it a torn sheet as he opened his hand)
    const root = 2 * Math.acos(Math.min(1, Math.abs(rootTurn.copy(this.rest).invert().multiply(turns[0]).w)));
    cost += STICK.root[1] * past(root, 0, STICK.root[0]);
    cost += 60 * (past(at[3], 0, STICK.thumb[0]) + past(at[4], -0.1, STICK.thumb[1]));
    // (the web of skin goes four tenths of the way with the thumb)
    const skin = webAt.copy(this.web).applyQuaternion(turnOf.copy(turns[0]).multiply(this.unbound));
    skin.lerp(this.web, 0.6).add(thumb.j[0].position);
    return cost + into(handle.r + STICK.web, handle.off(skin, skin));
  }
}
const MM = 1000;
const into = (need: number, off: number): number => (Math.max(0, need - off) * MM) ** 2;
const past = (value: number, least: number, most: number): number => Math.max(0, least - value, value - most) ** 2;
const AXES = [new Vec3(1, 0, 0), new Vec3(0, 1, 0), new Vec3(0, 0, 1)];
const turnOf = new Quat(), rootTurn = new Quat(), euler = new Euler(), padAt = new Vec3(), padEnd = new Vec3(), padWay = new Vec3(), faces = new Vec3();
const webAt = new Vec3();
/** how far apart the hand's fingers stand as its skin is bound to them (hands.ts') */
const SCULPT_SPREAD = 0.6;
/** a thumb's root turned as an open hand's lies `over` the palm, spread `spread` (hands.ts' `thumbAcross`) */
const lies = (out: Quat, s: number, over: number, spread: number): Quat =>
  out.setFromEuler(euler.set(0.25 + over * 0.45, s * (0.3 + over * 0.5), -s * (0.75 - spread * 0.45 - over * 0.4)))
    .multiply(turnOf.setFromAxisAngle(AXES[1], s * THUMB_ROLL));

/** each hand's and thickness's closings, a slant each, solved as first asked for */
const closings = new Map<string, (Closed | undefined)[]>();
let tuned = '';
/** the closings solved as a hand closed on a thing, not ahead (`readyStick`): some milliseconds of that frame each */
export const SOLVED_LATE = new Set<string>();

/** `h` closed on a handle of radius `r` (its own units) at the `k`th of the slants, solved `ahead` or as it's held. */
function closedAt(h: HandJoints, r: number, k: number, ahead = false): Closed {
  const now = import.meta.env?.DEV ? JSON.stringify(STICK) : '';
  if (now !== tuned) closings.clear();
  tuned = now;
  const key = `${h.s} ${h.build.name} ${r.toFixed(4)}`;
  let solved = closings.get(key);
  if (!solved) closings.set(key, solved = new Array<Closed | undefined>(SLANTS).fill(undefined));
  if (!solved[k] && !ahead) SOLVED_LATE.add(`${key} at slant ${k}`);
  // (his thumb solved on from its lie at the slant beside it, from square across outwards: each solved afresh, two
  // slants side by side had it over the handle and under it, and eased between them it went 17 mm through a broom)
  const square = (SLANTS - 1) / 2, opened = STICK.opened / h.vis.scale.x;
  const from = r === opened ? closedAt(h, WIDEST / h.vis.scale.x, k, ahead).thumbAt
    : k === square ? THUMB_FROM : closedAt(h, r, k + Math.sign(square - k), ahead).thumbAt;
  return solved[k] ??= solve(h, new Across(r, (k / (SLANTS - 1) * 2 - 1) * SLANT), from);
}
/** his thumb as its solve begins: across the palm, its joints a little bent */
const THUMB_FROM = [0, 0, 0, 0.3, 0.3];

function solve(h: HandJoints, handle: Across, from: readonly number[]): Closed {
  const fingers = h.f.map((finger) => closed(finger, handle).map((bend) => new Quat().setFromAxisAngle(AXES[0], bend)));
  const near = fingers.slice(0, 3).map((turns, i) => chain(h.f[i], turns, newChain()));
  const thumb = new ThumbRound(h, handle, near, from).solve();
  return { digits: [...fingers, thumb.turns], thumbAt: thumb.at };
}

/** Every closing of a hand on handles of the radii `rs` (m) solved ahead, one a step, each after the one it's solved on
 *  from (square across first, then outwards). */
export function* readySticks(h: HandJoints, rs: readonly number[]): Generator<void, void, undefined> {
  for (const r of [...rs, STICK.opened]) {
    for (let n = 0; n < SLANTS; n++) {
      const square = (SLANTS - 1) / 2, out = Math.ceil(n / 2);
      closedAt(h, r / h.vis.scale.x, square + (n % 2 ? out : -out), true);
      yield;
    }
  }
}

/** The way what `h` last closed on runs through its fist, in the hand's own frame (unit; either way along it). */
export const fistWay = ({ slants = 0 }: HandJoints, out: Vec3): Vec3 => out.set(Math.cos(slants), -Math.sin(slants), 0);

/** Close the hand round a stick of radius `r` along `dir` (world), held `slant` across the palm: turned on its wrist as
 *  `hold` turns it, its fingers and thumb closed on it, and where the stick runs through it noted (`HandJoints.crosses`, for
 *  `seatHeld` and `fistAxisLocal`). */
export function holdStick(h: HandJoints, dir: Vec3, r: number, slant = 0): void {
  h.holds = null;
  hold(h, dir, r, undefined, slant);
  closeOnStick(h, r, slant);
}

/** the widest thing a hand closes on (m): an open hand's thumb is solved on from its thumb round that one, on the same
 *  side of it. Solved afresh it lay the other way round, and went 4 cm through a mug halfway shut. (Opened for a round
 *  of 6.2 cm where a mug is 4, his thumb stood 82 degrees off his fingers, a peg out of the side of his hand.) */
const WIDEST = MUG.gripR;

/** `h` open to take a thing of radius `r` lying `slant` across its palm: closed round one far wider, a stick's hand as
 *  wide as a mug's. Its thumb laid along the palm as an idle hand's went 4 cm through a mug as he came to it, and its
 *  little finger, nearly straight, through a leant one; opened for the broom as wide as for a mug, his thumb swung so
 *  far out that the skin beside it stood off his hand as a fin. */
export function openForStick(h: HandJoints, slant: number, r: number): void {
  h.holds = null;
  poseHand(h, 0.5, 0.14, 0, 0, 0);
  if (STICK.on) digitsRound(h, r < WIDEST ? WIDEST : STICK.opened, slant);
}

/** `h`'s fingers and thumb closed on a stick of radius `r` lying `slant` across its palm, its wrist left as it is. */
export function closeOnStick(h: HandJoints, r: number, slant: number): void {
  h.slants = slant;
  if (!STICK.on) {
    h.crosses = undefined;
    return;
  }
  h.crosses = crossesAt(slant);
  digitsRound(h, r, slant);
}

/** `h`'s fingers and thumb turned as they close round `r` lying `slant` across its palm. */
function digitsRound(h: HandJoints, r: number, slant: number): void {
  const [from, to, share] = besideSlant(h, r, slant);
  [...h.f, h.thumb].forEach((digit, i) => {
    digit.j.forEach((joint, n) => { joint.quaternion.copy(from[i][n]).slerp(to[i][n], share); });
  });
}

/** The closings of `h` round `r` at the solved slants either side of `slant`, and how far it is between them. */
function besideSlant(h: HandJoints, r: number, slant: number): [Closed['digits'], Closed['digits'], number] {
  const at = clamp((slant / SLANT + 1) / 2, 0, 1) * (SLANTS - 1), k = Math.min(SLANTS - 2, Math.floor(at));
  return [closedAt(h, r / h.vis.scale.x, k).digits, closedAt(h, r / h.vis.scale.x, k + 1).digits, at - k];
}
