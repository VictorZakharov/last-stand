// Turn the stops of each round into timed work. The clock stops with a conversation.
// During supper and on the walk home the shift, not the workbench, owns both hands.
import type { CastleSpeaker, Deed, Livery, Stop } from '../../data/castle';
import { ARCH_WORK } from '../../data/castleGarden';
import { duty as shiftAt } from '../../data/castleHours';
import { Vec3 } from '../../engine/api/index.ts';
import { hourNow } from '../../game/clock';
import { clamp, TAU } from '../../util';
import { act, BLOW, LINEN } from './acts';
import type { Doing } from './folk';
import { JOBS, type Action, type Job } from './jobs';
import { perform, signalPath } from './movement';
import { WASH } from './pailWater';
import { NAPKIN } from './serving';
import { WATCH, type WatchTask } from './watch';

const tools: Partial<Record<Action, Deed>> = {
  write: 'ledger', stir: 'stir', hammer: 'hammer', prune: 'prune', fold: 'fold', serve: 'lay',
  groom: 'groom', polish: 'polish', knead: 'knead', falcon: 'falcon', warm: 'warm',
};
const engaged = new Set<Action>(['write', 'stir', 'hammer', 'prune', 'fold', 'serve', 'polish', 'knead', 'groom']);
/** where an idle hand waits between two tasks (its x the other way for the right) */
const IDLE = new Vec3(0.21, 1.04, 0.18);
/** who has something in that hand all day, and can't let it hang */
const HOLDS: Record<'left' | 'right', ReadonlySet<string>> = {
  left: new Set(['gardener', 'page', 'quartermaster', 'smith']),
  right: new Set(['castellan', 'chronicler', 'cook', 'gardener', 'quartermaster', 'smith', 'stablehand']),
};
const smooth = (t: number) => { const v = clamp(t, 0, 1); return v * v * (3 - 2 * v); };

export class Routine {
  private readonly jobs?: readonly (readonly Job[])[];
  private readonly sentry?: readonly WatchTask[];
  private readonly l = new Vec3();
  private readonly r = new Vec3();
  readonly gaze = new Vec3();
  name = '';
  action: Action | null = null;
  elapsed = 0;
  duration = 0;
  u = 0;
  reach = 0;
  focus = false;
  onArch = false;
  putAway = 0;
  tilt = 0;
  sign: WatchTask[1] | null = null;
  palm = 0;
  curl = 0.32;
  /** how far a hand is laid to the brow, flat under the hat's brim (0 to 1) */
  brow = 0;
  /** how far a hand is cupped beside the mouth to call (0 to 1) */
  cup = 0;
  /** Open the hand as the forearm rises to signal. */
  greeting?: number;
  pointing?: number;
  private hail?: boolean;

  constructor(readonly id: CastleSpeaker | Livery, post: number, private readonly inside: boolean) {
    if (id === 'guard') this.sentry = WATCH[post];
    else if (id !== 'recruit') this.jobs = JOBS[id === 'page' && post ? 'valet' : id === 'cook' && !post ? 'baker' : id];
  }

  /** Keep the cutting edge and the hot shoe on their work when a visitor speaks.
   * The gap between stops is safe to leave the job, even if a tool is still carried. */
  get loaded(): boolean {
    return this.action !== null && (this.id === 'gardener' || this.id === 'smith');
  }

  pose(stop: Stop, index: number, time: number, active: boolean, base: Deed, doing: Doing, duty = false): Deed {
    const hailing = this.hail;
    this.hail = undefined;
    this.greeting = undefined;
    this.pointing = undefined;
    this.name = '';
    this.action = null;
    this.sign = null;
    this.focus = false;
    this.onArch = false;
    this.putAway = 0;
    this.curl = 0.32;
    this.palm = this.brow = this.cup = 0;
    doing.roll = doing.nod = doing.glance = 0;
    this.elapsed = time;
    this.u = this.reach = 0;
    const tasks = this.jobs?.[index];
    if (!active || (!this.sentry && !tasks?.length)) {
      act(base, time, doing, this.inside);
      return base;
    }
    const phase = time % stop.secs;
    if (this.sentry) {
      const patrol = stop.secs < 60;
      const offset = patrol ? [0, 3, 5, 8][index] : 0;
      const count = patrol ? [3, 2, 3, 2][index] : this.sentry.length;
      const part = phase * count / stop.secs, n = Math.floor(part);
      this.u = part - n;
      this.signal(this.sentry[offset + n], doing, time);
      return 'guard';
    }
    const list = tasks!;
    // A single quiet inspection between two periods of watching. Leave time to
    // settle after the walk and have the hand back at rest before setting off.
    if (duty) {
      act('stand', time, doing);
      const length = 6, elapsed = phase - (stop.secs - length) / 2;
      if (elapsed < 0 || elapsed >= length) return 'stand';
      const check = list.find(job => job[1] === 'inspect');
      if (!check) return 'stand';
      [this.name, this.action, this.reach] = check;
      this.duration = length;
      this.elapsed = elapsed;
      this.u = elapsed / length;
      return this.checkBelt(doing);
    }
    // Allow a full series of tool strokes before moving to the next part of the job.
    const allot = Math.min(stop.secs * 0.55, this.inside ? 5.8 : 8.6);
    const first = engaged.has(list[0][1]) && list.length > 1 ? Math.max(allot, stop.secs / list.length)
      : stop.secs / list.length;
    // A job can reserve time to fetch and put away its tools. Share the remaining time
    // between later jobs without moving the departure or shortening the first one.
    let n = 0, start = 0;
    this.duration = list[0][4] ?? first;
    while (n + 1 < list.length && phase >= start + this.duration) {
      start += this.duration;
      n++;
      this.duration = list[n][4] ?? (stop.secs - start) / (list.length - n);
    }
    const [name, task, amount, marks] = list[n];
    let action = task;
    if (this.jobs === JOBS.valet && task === 'wave') {
      // Keep a greeting already underway. The bridge watch leaves at
      // six, four hours before the page, so don't start one after that.
      this.hail = hailing ?? (shiftAt('guard', hourNow()) === 'work');
      if (!this.hail) action = 'survey';
    }
    this.name = action === task ? name : 'Look down into the hall';
    this.action = action;
    this.elapsed = phase - start;
    this.u = this.elapsed / this.duration;
    this.reach = amount;
    if (this.id === 'gateSergeant' && action === 'inspect') return this.checkBelt(doing);
    if (stop.at === ARCH_WORK && (action === 'prune' || action === 'snip')) {
      // On the trellis cut from the side. Keep the two wrists at the
      // same level and follow a stem upwards before changing height.
      this.onArch = this.focus = true;
      const beat = Math.sin(this.elapsed * 4.8);
      const gap = 0.116 + 0.034 * beat;
      const drift = 0.064 * Math.sin(this.elapsed * 1.1);
      const y = 1.1 + 0.115 * Math.sin(this.u * Math.PI) * (action === 'snip' ? -1 : 1);
      doing.right = this.r.set(drift - gap, y, 0.388);
      doing.left = this.l.set(drift + gap, y, 0.388);
      doing.lean = 0.11;
      doing.turn = 0.09 * drift;
      this.gaze.set(drift, y, 0.86);
      return 'prune';
    }
    const deed = tools[action];
    if (deed) {
      if (action === 'hammer') {
        // Finish on the anvil before lifting the work. Leave the wrist time to
        // come back from the preceding inspection before raising the hammer.
        const time = this.duration - 0.52;
        const count = Math.round(time * (amount || 1) / BLOW);
        this.elapsed = clamp((this.elapsed - 0.34) / time, 0, 1) * count * BLOW;
      } else if (engaged.has(action) && amount) this.elapsed *= amount;
      act(deed, this.elapsed, doing, this.inside);
      if (action === 'warm') doing.turn += amount;
      perform(marks, this.u, action, doing);
      return deed;
    }
    act('stand', 0, doing);
    if (this.id === 'cook' && this.inside && action === 'call') {
      // Let the arm swing finish before lifting the hand to call across
      // to the servery. Clear the apron on the way up and back down.
      const lift = smooth((Math.min(this.u, 1 - this.u) - 0.08) / 0.31);
      this.cup = lift;
      doing.right = this.r.set(-0.26 + 0.101 * lift, 0.96 + 0.552 * lift,
        0.12 - 0.03 * lift + 0.167 * Math.sin(Math.PI * lift));
      doing.turn = -0.2 * lift;
      doing.lean = -0.05 * lift;
      doing.nod = -0.07 * lift;
      this.focus = true;
      this.gaze.set(-1.76, 1.53, 4.75);
      return 'stand';
    }
    this.gesture(action, amount, doing);
    perform(marks, this.u, action, doing);
    if (this.id === 'cook' && !this.inside && index === 0) {
      // Work low over the broth. The pot needs a single pass of the
      // hand to test the steam, then a small pinch of dried leaves.
      const arc = Math.sin(Math.PI * this.u) ** 2;
      doing.roll = doing.turn = doing.glance = 0;
      doing.nod = 0.055 * arc;
      doing.lean = 0.18 + 0.086 * arc;
      this.gaze.set(0.12, 0.82, 0.89);
      if (action === 'inspect') {
        doing.left = doing.right = null;
      } else if (action === 'season' || action === 'fan') {
        const fan = action === 'fan';
        this.l.set(0.27 - arc * (fan ? 0.11 : 0.14), 1.06 + (fan ? 0.126 : 0.084) * arc,
          0.19 + (fan ? 0.29 : 0.37) * arc);
      }
    }
    if (action === 'wave' && (this.id === 'castellan' || this.id === 'gateSergeant')) {
      // She signals with her left hand, Joss drills with his right.
      // Lift from the side only after turning square to the road.
      const sign = Math.sign(amount);
      const lift = smooth((Math.min(this.u, 1 - this.u) - 0.055) / 0.285);
      const hand = sign > 0 ? this.l : this.r;
      const sweep = 0.082 * Math.sin(TAU * this.u * 1.75);
      hand.set(sign * (0.304 + 0.07 * lift + sweep * lift), 0.98 + 0.562 * lift,
        0.12 + 0.164 * lift + 0.105 * Math.sin(Math.PI * lift));
      if (sign > 0) doing.right = null;
      this.greeting = lift;
    }
    if (this.id === 'carrier' && action === 'lift') {
      // Watch the two streams with the head, keeping the shoulders level.
      doing.lean = doing.turn = doing.roll = 0;
      doing.glance = 0.29 * Math.sin(this.u * TAU);
      doing.nod = 0.13 * Math.sin(this.u * Math.PI);
    }
    if (this.id === 'gateSergeant') {
      // Joss rests the left hand at his waist. Give the orders with the right
      // and turn towards the road instead of reaching across the player.
      this.l.set(0.262, 1.075 + 0.014 * Math.sin(Math.PI * this.u), 0.06);
      this.r.x = clamp(this.r.x, -0.41, -0.04);
      this.r.z = Math.min(this.r.z, 0.34);
      doing.left = this.l;
      doing.roll! *= 0.52;
    }
    if (this.jobs === JOBS.valet) this.gallery(action, doing);
    else if (this.id === 'page') {
      // The bearing arm carries both the pitcher and the linen.
      this.r.lerp(NAPKIN, 0.82);
      doing.right = this.r;
      this.curl = 0.58;
    }
    if (action === 'hone' || action === 'sight' || action === 'test') return 'polish';
    if (action === 'snip' || action === 'level' || action === 'clean') return 'prune';
    if (this.id === 'cook' && (action === 'roll' || action === 'press' || action === 'flour' || action === 'pin')) return 'knead';
    return 'stand';
  }

  /** At the west-facing stop, look along the lane for the full pails.
   * Save the nod and directions for a carrier actually approaching. */
  wash(doing: Doing, stop: Stop, carrier: { x: number; z: number } | null): void {
    const [x, z] = stop.at;
    const across = carrier ? carrier.z - z : 0, ahead = carrier ? x - carrier.x : 0;
    const near = carrier ? smooth((5 - Math.hypot(across, ahead)) / 1.25) * smooth((ahead + 0.5) / 1.1) : 0;
    const arc = Math.sin(Math.PI * this.u);
    const lift = near * smooth(Math.min(this.u, 1 - this.u) / 0.42);
    doing.lean = doing.nod = doing.turn = doing.roll = doing.glance = 0;
    doing.left = doing.right = null;
    this.focus = true;
    this.gaze.set(WASH.z - z, WASH.top, x - WASH.x);
    if (this.action === 'scan') {
      this.gaze.set(1.6, 1.32, 2.6);
      doing.turn = 0.17 * arc;
      doing.nod = 0.09 * near * arc;
    } else if (this.action === 'point') {
      doing.lean = 0.068 * arc;
      this.pointing = lift;
      if (near) doing.right = this.r.set(-0.255 - 0.072 * lift, 0.95 + 0.112 * lift, 0.1 + 0.36 * lift);
    } else if (this.action === 'survey') {
      this.gaze.set(0.54, 1.11, 2.45);
    } else {
      doing.lean = 0.115 * arc;
      this.gaze.x += 0.23 * arc;
    }
    if (near && (this.action === 'scan' || this.action === 'survey')) {
      this.gaze.x += (across - this.gaze.x) * near;
      this.gaze.z += (ahead - this.gaze.z) * near;
      this.gaze.y = 1.56;
    }
  }

  /** Carry both tools between the anvil and fire. Keep the hot iron forward,
   *  with the hammer low on the other side of her apron. */
  forge(doing: Doing): void {
    if (this.action === 'hammer') return;
    const u = this.u;
    const lift = Math.sin(Math.PI * u) ** 2, sweep = Math.sin(TAU * u);
    const right = this.r.set(-0.34, 1.055, 0.19);
    const left = this.l.set(0.275, 1.265, 0.32);
    doing.left = left;
    doing.right = right;
    if (!this.action) return;
    if (this.action === 'weigh') {
      right.set(-0.34 + 0.08 * lift, 1.055 + 0.27 * lift, 0.19 + 0.16 * lift);
      this.gaze.copy(right);
    } else {
      const fire = this.action === 'temper' || this.action === 'warm';
      left.x += (0.072 * sweep - 0.085) * lift;
      left.y += this.reach * 0.65 * lift;
      left.z += (fire ? 0.2 : 0.097) * lift;
      this.gaze.set(left.x - 0.15, left.y - 0.23, left.z + 0.32);
    }
    this.focus = true;
  }

  // The gallery page leaves the jug on its shelf. Let the spare arm hang and
  // finish each greeting before taking the next step down the gallery.
  private gallery(action: Action, doing: Doing): void {
    if (action === 'toast' || action === 'scan') return;
    doing.left = null;
    const u = this.u, elapsed = Math.min(u, 1 - u);
    const lift = action === 'wave' ? smooth((elapsed - 0.058) / 0.31) : smooth(elapsed / 0.31);
    const hand = this.r;
    if (action === 'survey') {
      // Lean over the gallery, with both arms free to settle before walking.
      doing.lean += 0.35 * lift;
      doing.turn += 0.4 * lift;
      doing.right = null;
      return;
    }
    if (action === 'listen') {
      // Turn the ear to the bell, without bringing a hand up to his face.
      doing.turn += 0.19 * lift;
      doing.roll! -= 0.11 * lift;
      this.gaze.set(2.7, 1.97, 3);
      doing.right = null;
      return;
    }
    if (action === 'wave') {
      this.greeting = lift;
      hand.set(-0.38 + 0.056 * Math.sin(TAU * u * 1.5), 1.51, 0.316);
      this.gaze.set(-8.5, 1.55, 6.4);
      doing.turn -= 0.28 * lift;
    }
    if (action === 'salute') {
      // Hand over the heart as he inclines, clear of the collar.
      this.brow = 0;
      hand.set(-0.09, 1.29 - 0.07 * doing.lean, 0.224 + 0.38 * doing.lean);
      doing.lean *= 0.78;
    }
    if (action === 'point') {
      hand.set(-0.32 + 0.055 * Math.sin(TAU * u), 1.328, 0.48);
      this.gaze.set(-1.2, 1.43, 3);
      doing.turn *= 0.52;
    }
    hand.lerp(this.l.set(-0.244, 0.99, 0.132), 1 - lift);
    if (action === 'wave') hand.z += 0.082 * Math.sin(Math.PI * lift);
    doing.right = hand;
  }

  private signal([name, move, x, y, z, path]: WatchTask, doing: Doing, t: number): void {
    this.name = name;
    this.sign = move;
    act('guard', t, doing);
    const p = this.u, hold = smooth(p * 4) * smooth((1 - p) * 4);
    const beat = Math.sin(TAU * p * 2), sweep = Math.sin(TAU * p);
    this.l.set(x, y, z);
    switch (move) {
      case 'halt': this.l.z += 0.06 * sweep; break;
      case 'beckon': this.l.z -= 0.13 * beat; this.l.y += 0.09 * sweep; break;
      case 'shade': doing.turn += sweep * 0.29; break;
      case 'point': this.l.x += sweep * 0.11; break;
      case 'salute': this.l.y -= 0.18 * smooth((p - 0.65) * 4); break;
      case 'listen': doing.lean = 0.14 * hold; break;
      case 'check': this.l.y += 0.04 * beat; doing.lean = 0.18 * hold; break;
      case 'wave': this.l.x += beat * 0.145; break;
      case 'report': this.l.y += 0.024 * beat; break;
      case 'brace': this.l.y += 0.08 * sweep; break;
    }
    signalPath(path, p, this.l, doing.left!, doing);
    // Keep the watch at ease with the elbow tucked. The folds of the cloak and the
    // breastplate leave room for a short signal, not a straight arm at shoulder height.
    const wrist = doing.left!;
    wrist.x = 0.19 + (wrist.x - 0.19) * 0.67;
    wrist.z = 0.139 + (wrist.z - 0.139) * 0.47;
    wrist.y = 1.11 + (wrist.y - 1.11) * 0.91;
    if (move === 'shade' || move === 'salute') {
      this.brow = hold;
      wrist.x += 0.155 * hold;
      wrist.y += 0.115 * hold;
    }
    this.curl = move === 'brace' ? 0.81 : move === 'beckon' ? 0.45 + beat * 0.36
      : move === 'check' ? 0.54 : move === 'point' ? 0.82 : 0.11;
    this.palm = 0.55 * hold * (move === 'halt' ? -0.94 : move === 'wave' ? -0.61 + 0.37 * beat
      : move === 'beckon' ? 0.54 + 0.35 * beat : move === 'salute' ? -0.41 : 0.09);
    doing.turn += hold * x * 0.6;
    this.focus = true;
    this.gaze.set(x * 3 + doing.left!.x * 2 + sweep * 0.53, move === 'check' ? y : 1.5 + (y - 1.4) * 1.9, move === 'check' ? 0.4 : 3);
  }

  private checkBelt(doing: Doing): Deed {
    act('stand', 0, doing);
    const bend = smooth(Math.min(this.u, 1 - this.u) / 0.21);
    doing.lean = 0.07 * bend;
    doing.turn = -0.08 * bend;
    // Carry the right hand in from beside the thigh. Leave the other arm at rest.
    doing.right = this.r.set(-0.32, 0.88, 0.10);
    return 'stand';
  }

  /** The beam rises and tips, its ropes still hanging under gravity. The fists follow it (`yoke`, acts.ts). */
  shoulder(): void {
    const load = Math.sin(Math.PI * this.u), a = this.reach;
    this.tilt = this.action === 'tip' ? -0.085 * a * load : this.action === 'checkRope' ? -0.12 * a * load
      : this.action === 'balance' ? a * Math.sin(TAU * this.u) : 0;
  }

  private gesture(action: Action, a: number, doing: Doing): void {
    const p = this.u, hold = smooth(p * 4) * smooth((1 - p) * 4);
    const arc = Math.sin(Math.PI * p), wave = Math.sin(TAU * p), beat = Math.sin(TAU * p * 2);
    const l = this.l.copy(IDLE), r = this.r.set(-IDLE.x, IDLE.y, IDLE.z);
    const hand = a < 0 ? r : l;
    this.focus = true;
    this.gaze.set(a, 1.06, 0.49);
    doing.left = l;
    doing.right = r;
    switch (action) {
      case 'dip':
        r.set(-0.323, 1.222 - 0.142 * arc, 0.405 + 0.064 * arc); doing.lean = 0.17; break;
      case 'read':
        doing.lean = 0.26; this.gaze.x = a * wave; l.set(0.12 + wave * a * 0.55, 1.07, 0.43);
        r.set(-0.28, 1.26, 0.23); break;
      case 'trace':
        l.set(this.id === 'castellan' ? 0.37 + 0.112 * wave : a * wave, 1.042, 0.46 + 0.124 * arc); doing.lean = 0.25; doing.turn = wave * 0.14; break;
      case 'turnPage':
        l.set(0.213 * Math.cos(p * Math.PI), 1.064 + arc * 0.216, this.inside ? 0.521 : 0.472); doing.lean = 0.24; break;
      case 'stamp':
        r.set(a, 1.285 - 0.202 * hold, 0.486); doing.lean = 0.19 * hold; break;
      case 'dust': case 'wipe':
        hand.set(a * wave, (this.id === 'housekeeper' ? LINEN : 1.033) + 0.034 * Math.abs(beat), 0.44 + arc * 0.069); doing.lean = 0.22; break;
      case 'shelve':
        l.set(a, 1.23 + 0.55 * hold, 0.38 + 0.12 * arc); this.gaze.y = l.y; break;
      case 'measure':
        r.set(-0.095 - a * arc, 1.24, 0.31); l.set(-r.x, 1.24, 0.31); break;
      case 'knot':
        l.set(a + 0.036 * beat, 1.14, 0.29); r.set(a - 0.095, 1.15 + 0.06 * wave, 0.285); break;
      case 'call': case 'whistle':
        r.set(-0.17 + hold * 0.13, 1.16 + 0.395 * hold, 0.2); doing.lean = -0.05 * arc;
        this.gaze.set(wave * 1.1, 1.8, 4);
        if (action === 'whistle') r.z += Math.sin(TAU * p * a) * 0.042;
        // (beside the mouth, never before it)
        else { r.x -= 0.105 * hold; r.y -= 0.03 * hold; r.z -= 0.035 * hold; this.cup = hold; }
        break;
      case 'listen':
        // Bring the glove past the outside of the shoulder on the way to
        // the ear, then lower it before reaching across the belt.
        hand.set(a + Math.sign(a) * 0.065, 1.085 + 0.52 * hold,
          0.2 - 0.122 * hold + 0.164 * Math.sin(Math.PI * hold));
        doing.turn = -a * hold; doing.lean = 0.12 * arc; this.gaze.set(1.2, 1.56, 3); break;
      case 'scan':
        // Indoors, take in the room with a turn of the head. The scribe's
        // pen hand is still handled by the register on the walk to the window.
        doing.left = doing.right = null;
        doing.turn = -0.19 * wave;
        doing.lean = (a < 0 ? 0.16 : 0.045) * arc;
        this.gaze.set(-1.9 * Math.sin(TAU * p * 0.85), 1.52 + a * 3, 3);
        break;
      case 'point': case 'halt': case 'beckon': case 'wave':
        hand.set(a, 1.16 + arc * 0.3, 0.35 + (action === 'halt' ? 0.16 : 0.04) * hold);
        if (action === 'wave') { hand.x += 0.19 * beat; hand.y += 0.14; }
        if (action === 'beckon') hand.z += 0.12 * beat;
        doing.turn = a * arc * 0.57; this.gaze.set(4 * a, 1.51, 2.4); break;
      case 'shade':
        // (the wrist out by the temple and the hand flat across under the brim: held before him it hid his face)
        hand.set(Math.sign(a) * (0.15 + Math.abs(a) * 0.3), 1.2 + 0.44 * hold, 0.175);
        this.brow = hold; doing.turn = 0.34 * wave; this.gaze.set(2 * wave, 2, 3); break;
      case 'salute':
        hand.set(Math.sign(a) * (0.2 + Math.abs(a) * 0.3), 1.18 + hold * 0.45, 0.16);
        this.brow = hold; doing.lean = 0.21 * arc; this.gaze.set(0, 1.46, 2); break;
      case 'inspect':
        hand.set(a, 1.02 + arc * 0.38, 0.18 + arc * 0.14); this.gaze.copy(hand); doing.lean = 0.12; break;
      case 'tongs': case 'temper':
        l.set(0.14 + 0.06 * wave, 1.06 + a * arc, 0.29 + (action === 'temper' ? 0.21 : 0.05) * hold);
        r.set(-0.34, 1.16, 0.19); doing.lean = 0.205; this.gaze.y = l.y - 0.11; break;
      case 'weigh':
        hand.set(a, 1.22 + beat * 0.082, 0.31 + arc * 0.1); this.gaze.y = 1.35; break;
      case 'pat': case 'bridle':
        l.set(0.16, 1.23 + 0.13 * hold, 0.53);
        r.set(-0.14, 1.57 + a + wave * 0.045, 0.45 + (action === 'pat' ? 0.035 * beat : 0.06 * arc));
        this.gaze.copy(r); doing.lean = 0.136; break;
      case 'feed': case 'lure':
        l.set(a, 1.18 + arc * 0.195, 0.21 + hold * 0.275); this.gaze.copy(l);
        if (action === 'lure') { r.set(-0.21, 1.34, 0.33); this.gaze.set(wave, 3, 3); } break;
      case 'brush':
        l.set(0.135, 1.075 + 0.035 * hold, 0.30);
        this.gaze.copy(l);
        doing.lean = 0.1 * hold;
        break;
      case 'glove':
        l.set(0.12, 1.28, 0.33); r.set(-0.09 + a * arc, 1.245 + beat * 0.046, 0.264);
        this.gaze.copy(l); break;
      case 'snip': case 'level': case 'clean': {
        const gap = action === 'snip' ? 0.115 + beat * 0.032 : 0.083;
        l.set(gap + 0.085 * wave, action === 'snip' ? 0.736 + 0.016 * arc : 1.064 + a + 0.056 * arc, action === 'snip' ? 0.55 : 0.26);
        r.copy(l); r.x -= gap * 2; doing.lean = action === 'snip' ? 0.97 : 0.05;
        if (action === 'clean') l.z = r.z = 0.27 + 0.092 * beat;
        this.gaze.set(l.x - gap, l.y, l.z + 0.28); break;
      }
      case 'sight': case 'test': case 'hone':
        l.set(0.25, action === 'sight' ? 1.405 + a * 0.37 : 1.105, 0.325);
        r.set(0.075 - a * (action === 'test' ? 0.38 + beat * 0.17 : 0.81 + wave * 0.55),
          l.y + (action === 'sight' ? 0.068 : 0.022 * beat), 0.35);
        doing.turn = 0.13 * wave; this.gaze.copy(r); break;
      case 'press': case 'roll': case 'smooth': case 'pin': case 'flour': {
        const y = this.id === 'cook' ? 1.107 : this.id === 'housekeeper' ? LINEN : 1.058;
        const gap = action === 'roll' ? 0.2 : action === 'smooth' ? 0.04 + Math.abs(a) * arc : action === 'pin' ? 0.05 : 0.123;
        const z = action === 'roll' ? 0.537 + 0.092 * beat : 0.461;
        const x = action === 'pin' ? a * wave : 0;
        l.set(x + gap, y + 0.022 * beat, z); r.set(x - gap, y + 0.02 * wave, z); doing.lean = 0.27 + 0.041 * hold;
        if (action === 'flour') l.set(0.12 * wave, 1.31 + beat * 0.04, 0.508);
        if (action === 'press') { l.y += (1 - hold) * a - hold * 0.039; r.y = l.y; }
        if (this.id === 'chronicler') r.set(-0.28, 1.24, 0.22);
        break;
      }
      case 'season': case 'sample': case 'fan':
        l.set(a + 0.11 * wave, action === 'fan' ? 1.405 : 1.29 + 0.053 * beat, 0.43);
        r.set(-0.16, 1.205 + (action === 'sample' ? 0.22 * arc : 0), 0.41); doing.lean = 0.205;
        if (action === 'fan') l.z += 0.105 * beat; break;
      case 'toast':
        l.set(a, 1.08 + hold * 0.344, 0.22 + 0.116 * arc); this.gaze.set(0, 1.51, 2); break;
      case 'tip': case 'balance': case 'rest': case 'lift': case 'lower': case 'checkRope':
        doing.lean = action === 'lower' ? 0.29 * arc : action === 'rest' ? -0.06 : 0.12 * hold;
        doing.turn = (action === 'balance' ? a * beat : a * 0.16 * hold);
        this.gaze.set(a * 0.55, action === 'rest' ? 1.55 : 0.65, action === 'rest' ? 3 : 0.135); break;
    }
    // (a hand with nothing to do hangs at their side: held out before them, open, it read as limp)
    if (l.equals(IDLE) && !HOLDS.left.has(this.id)) doing.left = null;
    if (r.x === -IDLE.x && r.y === IDLE.y && r.z === IDLE.z && !HOLDS.right.has(this.id)) doing.right = null;
  }
}
