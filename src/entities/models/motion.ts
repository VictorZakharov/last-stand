// Tools for the heroes' authored motion: keyframed curves (a move written as keys over its progress, with a
// smooth monotone cubic between them, so it eases in and out of each key without overshooting what isn't
// keyed) and a pose crossfade that hides every cut between poses (an action starting, restarting or ending).
import { Node, Quat, Vec3 } from '../../engine/api/index.ts';
import type { Joints } from './rig';

/** a keyframed curve: [progress, value] pairs, progress rising; held flat before the first and after the last */
export type Keys = readonly (readonly [number, number])[];

/**
 * The value of `keys` at `k`: a monotone cubic (Fritsch-Carlson) through the keys, so a curve between two
 * keys never leaves their range (an overshoot is written as a key of its own).
 */
export function curve(keys: Keys, k: number): number {
  const n = keys.length;
  if (k <= keys[0][0]) return keys[0][1];
  if (k >= keys[n - 1][0]) return keys[n - 1][1];
  let i = 0;
  while (k > keys[i + 1][0]) i++;
  const [x0, y0] = keys[i], [x1, y1] = keys[i + 1], h = x1 - x0, d = (y1 - y0) / h;
  const tan = (j: number): number => {
    if (j <= 0 || j >= n - 1) return 0;
    const a = (keys[j][1] - keys[j - 1][1]) / (keys[j][0] - keys[j - 1][0]), b = (keys[j + 1][1] - keys[j][1]) / (keys[j + 1][0] - keys[j][0]);
    // (a key where the curve turns back is held: its tangent is flat)
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  let m0 = tan(i), m1 = tan(i + 1);
  // (the tangents limited so the piece stays monotone)
  if (d === 0) m0 = m1 = 0;
  else { m0 = Math.min(Math.abs(m0), 3 * Math.abs(d)) * Math.sign(d); m1 = Math.min(Math.abs(m1), 3 * Math.abs(d)) * Math.sign(d); }
  const t = (k - x0) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * m1;
}

const JOINTS = ['body', 'hips', 'spine', 'chest', 'neck', 'head', 'shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR', 'thighL', 'thighR', 'kneeL', 'kneeR', 'ankleL', 'ankleR'] as const;
const ARMS = ['shoulderL', 'shoulderR', 'elbowL', 'elbowR', 'handL', 'handR'] as const;
const LEGS: readonly string[] = ['thighL', 'thighR', 'kneeL', 'kneeR', 'ankleL', 'ankleR'];

/** how long a pose that goes on through a fade does (s), and its turn this frame */
const GOES_ON = 0.06;
const _on = new Quat();

/**
 * A crossfade over the cuts between poses: each frame `apply` is given the new pose and whether it cut from
 * the last one (an action began, restarted or ended); after a cut the pose shown eases from the one shown
 * just before it to the new one over `dur` seconds, the new one moving on beneath it. Run after the pose
 * and before the leg IK (whatever the IK and the hands do afterwards stays exact).
 */
export class PoseFade {
  private readonly js: Node[];
  /** which of them are the legs, and whether the fade under way leaves them be */
  private readonly legs: boolean[];
  private legsKept = false;
  private readonly shown: Quat[];
  private readonly from: Quat[];
  private readonly shownP = new Vec3();
  private readonly fromP = new Vec3();
  private w = 0;
  private dur = 0.2;
  /** the pose shown the frame before, how long that frame was, and how far the pose faded from still goes on as it was turning
   *  (in frames of it; 0: it stands still) */
  private readonly earlier: Quat[];
  private readonly turns: Quat[];
  private step = 0;
  private goesOn = false;
  private gone = 0;
  private primed = false;

  // (a field of its own: Node runs this file as it is in the lab's tests, and takes no field from a parameter)
  private readonly j: Joints;

  constructor(j: Joints) {
    this.j = j;
    this.js = JOINTS.map((k) => j[k]);
    this.legs = JOINTS.map((k) => LEGS.includes(k));
    this.shown = this.js.map(() => new Quat());
    this.from = this.js.map(() => new Quat());
    this.earlier = this.js.map(() => new Quat());
    this.turns = this.js.map(() => new Quat());
  }

  /** start a fade from the pose shown last frame (a cut), over `dur` seconds; `legs` false leaves the legs out of it,
   *  a cut between two moves run on the same legs (Bull Rush's charge, and a skill cast as it runs: faded from the
   *  stride frozen at the cut, a foot lagged 45 cm behind the charge's own). `goesOn`: the old pose goes on a moment as it
   *  was turning (out of a cut still followed through, he stopped dead and set off again) */
  cut(dur = 0.2, legs = true, goesOn = false): void {
    if (!this.primed) return;
    this.goesOn = goesOn && this.step > 0;
    this.gone = 0;
    if (this.goesOn) for (let i = 0; i < this.js.length; i++) this.turns[i].copy(this.earlier[i]).invert().premultiply(this.shown[i]);
    for (let i = 0; i < this.js.length; i++) this.from[i].copy(this.shown[i]);
    this.fromP.copy(this.shownP);
    this.w = 1; this.dur = dur; this.legsKept = !legs;
  }

  apply(dt: number): void {
    const js = this.js;
    if (this.w > 0) {
      this.w = Math.max(0, this.w - dt / this.dur);
      // (eased: it leaves the old pose gently and settles into the new one)
      const e = this.w * this.w * (3 - 2 * this.w);
      if (this.goesOn) this.turnOn(dt);
      for (let i = 0; i < js.length; i++) if (!(this.legsKept && this.legs[i])) js[i].quaternion.slerp(this.from[i], e);
      this.j.body.position.lerp(this.fromP, e);
    }
    for (let i = 0; i < js.length; i++) {
      this.earlier[i].copy(this.shown[i]);
      this.shown[i].copy(js[i].quaternion);
    }
    this.step = this.primed ? dt : 0;
    this.shownP.copy(this.j.body.position);
    this.primed = true;
  }

  /** The pose faded from turned on as it was turning, less and less, over some `GOES_ON` seconds. (Its legs stand: the feet are
   *  planted.) */
  private turnOn(dt: number): void {
    this.gone += dt;
    const frames = GOES_ON * (Math.exp(-(this.gone - dt) / GOES_ON) - Math.exp(-this.gone / GOES_ON)) / this.step;
    for (let i = 0; i < this.js.length; i++) if (!this.legs[i]) this.from[i].premultiply(_on.identity().slerp(this.turns[i], frames));
  }

  /** how much of the pose shown is still the old one (eased, 0 once the fade is over): read after `apply` */
  get weight(): number { return this.w * this.w * (3 - 2 * this.w); }

  /** the arms as drawn this frame, once what comes after the fade has placed them (the arms fitted, a weapon
   *  turned or stopped by the floor): a cut fades from these. (Faded from the pose before them, Thunder Crescent's
   *  weapon, turned to the floor after the fade, was back at rest in a frame, its tip 1.3 m away.) */
  drawnArms(): void {
    for (const name of ARMS) this.shown[JOINTS.indexOf(name)].copy(this.j[name].quaternion);
  }

  /** forget the last pose (a rebuild, a teleport): the next cut does nothing */
  reset(): void { this.primed = false; this.w = 0; }
}
