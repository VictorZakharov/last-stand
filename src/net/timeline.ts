// A partner's reports played out on a timeline of its own. Every message carries its sender's clock, and what it
// reports (where its hero or the foes are, what they did) is shown a little behind the freshest report: far enough
// behind that the next report is nearly always in by the time it's needed, however irregularly the link brings them
// (a high ping is mostly fine; what shows is its jitter, a WebSocket's TCP holding every message up behind a late
// one). Positions are read between reports, events played when their time comes, so a foe's blow lands as its swing
// shows and a partner's shot leaves as its body turns to it. Shown on arrival instead, every copy jumped forward and
// stalled with each burst of reports, a jitter of 60 ms turning into speeds off by 1 to 1.4 m/s.

/** how long the link's lateness is judged over, ms (by time: a partner sending more messages, the host's fight every
 *  frame, judged over as many messages as another's, read it from a second's worth) */
const WINDOW = 8000;
/** the share of messages the play-out waits for (the latest of the rest are carried on along their way a moment) */
const WAIT_FOR = 0.98;
/** the least and most it plays behind the freshest report, beyond the reports' own spacing, ms */
const MARGIN_LEAST = 15;
/** A fast stream can cover a short delay within a frame. Keep the measured tail on uneven links. */
const FAST_MARGIN = 4;
export const COMBAT_HZ = 60;
const MARGIN_MOST = 250;
/** how quickly how far behind it plays may grow (the link got worse: quickly) and shrink (slowly), ms a second */
const GROW = 40;
const SHRINK = 10;
/** how quickly the quickest message's delay is forgotten, ms a second (each message as quick brings it back): a route
 *  that got longer is followed, slowly */
const FORGET = 2;
/** off its place by this, its clock runs 5% fast or slow to get back onto it (at most `CATCH_MOST`), ms; within
 *  `STEADY`, at its own rate: eased on at a fixed share of its rate whenever its place wobbled (the quickest message
 *  leaving its window, the lateness waited for changing), a copy ran 6 to 10% fast or slow, 0.5 m/s at a run */
const CATCH_UP = 4000;
const STEADY = 30;
const CATCH_MOST = 0.05;
/** how far past the newest report it may play, ms: a longer stall holds it there (held at once, a copy stopped dead
 *  in under 1% of frames, and that alone put its speed off its own by 0.6 m/s at a run) */
export const PAST_NEWEST = 150;
/** further off its place than this, it jumps there (a long stall, a reconnect), ms */
const JUMP = 600;
/** two messages sent further apart than this: the sender had nothing to say in between (an unseen hero's reports, one
 *  a second: net/unseenReports.ts), ms. A late link brings messages late, never stamped apart. */
const SILENT = 300;
/** the most a crowd's reports are taken to be apart, ms (one in four of them: net/villageReports.ts), and how many of
 *  the latest say how far apart they are */
const APART_MOST = 250;
const APART_OVER = 5;

/** Keep the fraction of a render frame when sending. A stall needs only the newest state. */
export class ReportClock {
  private readonly interval: number;
  private left = 0;

  constructor(hz: number) { this.interval = 1 / hz; }

  due(dt: number): boolean {
    if (this.left === 0 || dt >= this.interval) {
      this.left = this.interval;
      return true;
    }
    this.left -= dt;
    if (this.left > 1e-9) return false;
    this.left += this.interval;
    return true;
  }
}

/** Ascending rank of a gap, including duplicates. The window changes only on receive. */
function rank(values: number[], gap: number): number {
  let lo = 0, hi = values.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (values[mid] < gap) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** One partner's clock: the sender's time to show, a little behind its freshest report. */
export class Timeline {
  /** the latest messages: when each arrived here and its sender time less that (the larger, the quicker it came) */
  private heardAt: number[] = [];
  private gaps: number[] = [];
  private sorted: number[] = [];
  private fast = false;
  private previous = NaN;
  /** the quickest message's gap, forgotten slowly */
  private freshest = -Infinity;
  private newest = -Infinity;
  private playing = NaN;
  private last = NaN;
  /** how far behind the freshest report it plays, ms */
  behind = NaN;
  /** its clock's rate in the last frame (1: in step with ours), and whether a stall held it at the newest report */
  rate = 1;
  held = false;
  /** held through the sender's own silence, which has just ended */
  private spokeAgain = false;

  /** how far apart in time the partner's reports of where things are come, ms: usually, and now */
  private readonly usual: number;
  private spacing: number;
  /** when the latest of a crowd's reports were sent */
  private placedAt: number[] = [];

  // (plain fields: Node reads this file as it is, for `lab seats`)
  constructor(spacing: number) {
    this.usual = spacing;
    this.spacing = spacing;
  }

  /** A report of where he is, stamped `sent`, in the village: in a crowd they come further apart, and he's played that
   *  much further behind, to be read between two of them still. Carried on past each, he overshot every turn he took by
   *  some 30 cm at the middle, up to a metre. */
  placed(sent: number): void {
    this.fast = false;
    this.placedAt.push(sent);
    if (this.placedAt.length > APART_OVER) this.placedAt.shift();
    let widest = this.usual;
    for (let i = 1; i < this.placedAt.length; i++) widest = Math.max(widest, this.placedAt[i] - this.placedAt[i - 1]);
    this.spacing = Math.min(APART_MOST, widest);
  }

  /** Every report comes from now on, or he was somewhere else till now: played as close behind as they allow at
   *  once. */
  closeUp(sent?: number, hz?: number): void {
    if (!this.fast && this.spacing > this.usual) this.behind = this.playing = NaN;
    this.placedAt.length = 0;
    this.cadence(sent, hz);
  }

  /** Estimate what the source can sustain from its stamps. Arrival jitter is measured separately. */
  private cadence(sent?: number, hz?: number): void {
    const fast = hz === COMBAT_HZ;
    const period = fast ? 1000 / COMBAT_HZ : hz === 30 ? 1000 / 30 : this.usual;
    const gap = (sent ?? NaN) - this.previous;
    if (fast !== this.fast || !fast || !(gap > 0 && gap < SILENT)) {
      if (fast !== this.fast) this.behind = this.playing = NaN;
      this.spacing = period;
    } else {
      // Follow a slower sender quickly, let a single long frame age out.
      this.spacing += (Math.max(period, gap) - this.spacing) * (gap > this.spacing ? 0.35 : 0.12);
    }
    this.fast = fast;
    this.previous = sent ?? NaN;
  }

  /** Play one snapshot behind the dedicated server. Older workers and Patch use the usual spacing. */
  world(sent: number, hz: number | undefined, now: number): void {
    this.cadence(sent, hz);
    this.heard(sent, now);
  }

  /** A message stamped `sent` (the sender's clock, ms) arrived now. */
  heard(sent: number, now = performance.now()): void {
    if (!Number.isFinite(sent) || !Number.isFinite(now)) return;
    const gap = sent - now;
    this.sorted.splice(rank(this.sorted, gap), 0, gap);
    this.heardAt.push(now);
    this.gaps.push(gap);
    this.freshest = Math.max(this.freshest, gap);
    if (this.held && sent - this.newest > SILENT) this.spokeAgain = true;
    this.newest = Math.max(this.newest, sent);
    while (this.heardAt.length > 1 && now - this.heardAt[0] > WINDOW) {
      this.heardAt.shift();
      this.sorted.splice(rank(this.sorted, this.gaps.shift()!), 1);
    }
  }

  /** Whether anything has been heard yet. */
  get started(): boolean {
    return this.gaps.length > 0;
  }

  /** The sender's time to show now, ms: moving on with the clock, eased onto its place behind the freshest report. */
  advance(now = performance.now()): number {
    if (!this.gaps.length) return NaN;
    const step = Number.isNaN(this.last) ? 0 : now - this.last;
    this.last = now;
    this.freshest -= FORGET * step / 1000;
    this.behind = this.behindNow(step);
    const place = now + this.freshest - this.behind;
    const was = this.playing;
    // (held through a silence, it's behind by all of it, with nothing missed: caught up at 5%, a fight handed to a
    // player who had been watching was shown up to 0.6 s late for some 12 s)
    const missedNothing = this.spokeAgain && place > this.playing;
    this.spokeAgain = false;
    if (Number.isNaN(this.playing) || missedNothing || Math.abs(place - this.playing) > JUMP) this.playing = place;
    else {
      // A fast stream budgets just one report. Compare against where this frame would land,
      // or the render interval itself eats the reserve (a whole report at 60 fps).
      const off = place - this.playing - (this.fast ? step : 0);
      const steady = this.fast ? FAST_MARGIN : STEADY;
      // Build a missing jitter reserve promptly, without jumping over events or speeding a hero up.
      const ease = this.fast && off < 0 ? 400 : CATCH_UP;
      const rate = Math.abs(off) < steady ? 1 : 1 + Math.max(-CATCH_MOST, Math.min(CATCH_MOST, off / ease));
      this.playing += step * rate;
    }
    this.held = this.playing > this.newest + PAST_NEWEST;
    if (this.held) this.playing = this.newest + PAST_NEWEST;
    this.rate = step > 0 && !Number.isNaN(was) ? (this.playing - was) / step : 1;
    return this.playing;
  }

  /** How far behind the freshest report to play: the reports' spacing and the lateness most messages come within,
   *  grown quickly and shrunk slowly towards it. */
  private behindNow(step: number): number {
    // Subtracting from the same freshest timestamp reverses the order. Read the exact percentile in O(1).
    const n = this.sorted.length;
    const late = this.freshest - this.sorted[n - 1 - Math.floor(n * WAIT_FOR)];
    const margin = this.fast ? FAST_MARGIN : MARGIN_LEAST;
    // Leave room for the clock's dead band on either side of the measured tail.
    const guard = this.fast ? FAST_MARGIN : 0;
    const wanted = this.spacing + Math.min(MARGIN_MOST, Math.max(margin, late + guard));
    if (Number.isNaN(this.behind)) return wanted;
    const change = wanted - this.behind;
    return this.behind + Math.max(-SHRINK * step / 1000, Math.min(GROW * step / 1000, change));
  }
}

/** Where something is, the way it's going and the way it faces, at a moment of its sender's clock. */
export interface Pose {
  x: number;
  z: number;
  vx: number;
  vz: number;
  f: number;
}

interface Sample<T> extends Pose {
  t: number;
  data: T;
}

/** how many reports a track keeps */
const KEPT = 24;
/** past its last report, how long a track carries on along its way before it holds still, ms (where the next report
 *  has it instead is eased onto: `Smoother`) */
const CARRY_ON = 150;
/** two reports further apart than this were a jump (a respawn, a teleport): nothing is drawn between them, m */
const LEAP = 3;

const turnBetween = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));

/**
 * Something's reports of where it is (and whatever else it reports with them), read at any moment between them: a
 * cubic through each report's position and velocity (where a report carries none, the one its neighbours give), past
 * the last one carried on along its way a moment, then held.
 */
export class Track<T = undefined> {
  private readonly samples: Sample<T>[] = [];
  private oldest = 0;

  /** Logical index zero is the oldest retained report, including after wrapping. */
  private sample(i: number): Sample<T> {
    const slot = this.oldest + i;
    return this.samples[slot >= KEPT ? slot - KEPT : slot];
  }

  /** Index just past the requested time. Playback normally reads the newest two samples. */
  private upper(t: number): number {
    let next = this.samples.length;
    while (next && this.sample(next - 1).t > t) next--;
    return next;
  }

  /** the report the last read was carried on from, past it (none: the read was between reports) */
  carriedFrom = NaN;

  /** A report at `t` (the sender's clock, ms). `velocity` false: worked out from its neighbours. */
  add(t: number, pose: Pose, data: T, velocity = true): void {
    this.record(t, pose.x, pose.z, pose.f, data, velocity, pose.vx, pose.vz);
  }

  /** World reports carry only coordinates. Avoid building a temporary pose for each foe. */
  position(t: number, x: number, z: number, f: number, data: T): void {
    this.record(t, x, z, f, data, false, 0, 0);
  }

  private record(t: number, x: number, z: number, f: number, data: T, velocity: boolean, vx: number, vz: number): void {
    const n = this.samples.length;
    if (n) {
      const last = this.sample(n - 1);
      if (t <= last.t) return;
      if (!velocity) {
        const dt = (t - last.t) / 1000;
        vx = (x - last.x) / dt;
        vz = (z - last.z) / dt;
        if (n > 1) {
          const before = this.sample(n - 2);
          const span = (t - before.t) / 1000;
          last.vx = (x - before.x) / span;
          last.vz = (z - before.z) / span;
        }
      }
    }
    if (n < KEPT) {
      this.samples.push({ t, x, z, vx, vz, f, data });
      return;
    }
    const slot = this.samples[this.oldest];
    slot.t = t;
    slot.x = x;
    slot.z = z;
    slot.vx = vx;
    slot.vz = vz;
    slot.f = f;
    slot.data = data;
    if (++this.oldest === KEPT) this.oldest = 0;
  }

  get empty(): boolean {
    return this.samples.length === 0;
  }

  /** The latest report's own data at or before `t` (the first one's before any). */
  dataAt(t: number, adjacent?: { previous?: T; next?: T }): T | undefined {
    const i = Math.max(0, this.upper(t) - 1);
    if (adjacent) {
      adjacent.previous = i ? this.sample(i - 1).data : undefined;
      adjacent.next = i + 1 < this.samples.length ? this.sample(i + 1).data : undefined;
    }
    return this.samples.length ? this.sample(i).data : undefined;
  }

  /** A number read from the reports either side of `t` (`read`: the one before's data, the one after's, and how far
   *  `t` is from the first to the second, 0..1), so it moves evenly where `dataAt` steps. Past the last report it's
   *  read from the last two, further on than 1 for as long as he's carried on (`CARRY_ON`); 0 with no reports. */
  between(t: number, read: (before: T, after: T, share: number) => number): number {
    const last = this.samples.length - 1;
    if (last < 0) return 0;
    const i = Math.min(this.upper(t), last);
    const after = this.sample(i);
    const before = this.sample(Math.max(0, i - 1));
    const until = Math.min(t, this.sample(last).t + CARRY_ON);
    const share = after.t > before.t ? Math.max(0, (until - before.t) / (after.t - before.t)) : 0;
    return read(before.data, after.data, share);
  }

  /** Where it was at `t` (the sender's clock, ms), into `out`. Returns false with no reports. */
  at(t: number, out: Pose): boolean {
    this.carriedFrom = NaN;
    if (!this.samples.length) return false;
    const next = this.upper(t);
    if (!next) return copyPose(this.sample(0), out);
    const a = this.sample(next - 1);
    if (next === this.samples.length) {
      this.carriedFrom = a.t;
      return carryOn(a, t, out);
    }
    const b = this.sample(next);
    if (Math.hypot(b.x - a.x, b.z - a.z) > LEAP) return copyPose(a, out);
    between(a, b, t, out);
    return true;
  }
}

function copyPose(from: Pose, out: Pose): true {
  out.x = from.x;
  out.z = from.z;
  out.vx = from.vx;
  out.vz = from.vz;
  out.f = from.f;
  return true;
}

function carryOn(last: Sample<unknown>, t: number, out: Pose): true {
  const time = Math.min(CARRY_ON, t - last.t) / 1000;
  copyPose(last, out);
  out.x += last.vx * time;
  out.z += last.vz * time;
  if (t - last.t > CARRY_ON) {
    out.vx = 0;
    out.vz = 0;
  }
  return true;
}

/** Between reports `a` and `b` at `t`: a cubic Hermite through their positions and velocities. */
function between(a: Sample<unknown>, b: Sample<unknown>, t: number, out: Pose): void {
  const span = (b.t - a.t) / 1000;
  const s = (t - a.t) / (b.t - a.t);
  const s2 = s * s;
  const s3 = s2 * s;
  const h00 = 2 * s3 - 3 * s2 + 1;
  const h10 = s3 - 2 * s2 + s;
  const h01 = -2 * s3 + 3 * s2;
  const h11 = s3 - s2;
  out.x = h00 * a.x + h10 * span * a.vx + h01 * b.x + h11 * span * b.vx;
  out.z = h00 * a.z + h10 * span * a.vz + h01 * b.z + h11 * span * b.vz;
  const d00 = (6 * s2 - 6 * s) / span;
  const d10 = 3 * s2 - 4 * s + 1;
  const d01 = (-6 * s2 + 6 * s) / span;
  const d11 = 3 * s2 - 2 * s;
  out.vx = d00 * a.x + d10 * a.vx + d01 * b.x + d11 * b.vx;
  out.vz = d00 * a.z + d10 * a.vz + d01 * b.z + d11 * b.vz;
  out.f = a.f + turnBetween(a.f, b.f) * s;
}

/** a late report moving a copy further than this jumped it (a respawn, a teleport): taken at once, m */
const NUDGE_MOST = 1.5;
/** how quickly a copy eases onto where a late report has it, s (its time constant) */
const EASE = 0.1;

/**
 * A copy's shown place, kept on its track's but never moved by a late report in one frame: carried on past its last
 * report a moment (a stall), the track is pulled onto the next one as it comes, and the copy eases onto it instead of
 * jumping there (30 cm in a frame at a reversal). Only that: told apart by a jump in its place alone, a sharp start's
 * own bend was eased too, and the copy shook.
 */
export class Smoother {
  private offX = 0;
  private offZ = 0;
  private last: Pose | null = null;
  private carriedFrom = NaN;
  /** where the next `follow` eases from, not its track's place (`easeFrom`) */
  private from: { x: number; z: number } | null = null;

  /** The copy shown at `x`, `z` from the next `follow` on, eased onto its track from there as onto a late report (its
   *  own game placed it a while: a charge's carry). */
  easeFrom(x: number, z: number): void {
    this.from = { x, z };
  }

  /** `pose` (`track`'s, read this frame) as shown, `dt` s after the last, into `out`. */
  follow(pose: Pose, track: Track<unknown>, dt: number, out: Pose): Pose {
    const last = this.last;
    const pulled = !Number.isNaN(this.carriedFrom) && track.carriedFrom !== this.carriedFrom;
    if (last && pulled) {
      const dx = last.x + last.vx * dt - pose.x;
      const dz = last.z + last.vz * dt - pose.z;
      if (Math.hypot(dx, dz) >= NUDGE_MOST) this.offX = this.offZ = 0;
      else {
        this.offX += dx;
        this.offZ += dz;
      }
    }
    this.carriedFrom = track.carriedFrom;
    if (this.from) {
      this.offX = this.from.x - pose.x;
      this.offZ = this.from.z - pose.z;
      this.from = null;
    }
    if (last) copyPose(pose, last);
    else this.last = { ...pose };
    const keep = Math.exp(-dt / EASE);
    this.offX *= keep;
    this.offZ *= keep;
    copyPose(pose, out);
    out.x += this.offX;
    out.z += this.offZ;
    return out;
  }
}

/** Events stamped with their sender's clock, handed out in order once their time comes. */
export class Playout<T> {
  protected items: { t: number; item: T }[] = [];

  push(t: number, item: T): void {
    this.items.push({ t, item });
  }

  /** The events whose time is at or before `t`, in the order they came. */
  due(t: number, out: T[] = []): T[] {
    out.length = 0;
    const items = this.items;
    let count = 0;
    while (count < items.length && items[count].t <= t) out.push(items[count++].item);
    if (count) {
      items.copyWithin(0, count);
      items.length -= count;
    }
    return out;
  }

  clear(): void {
    this.items = [];
  }
}

/** Only a partner's visual replay needs lookahead. World and server queues only consume due events. */
export class PartnerPlayout<T> extends Playout<T> {
  /** Never skip a hit, cancellation or other intervening event. */
  upcoming(t: number, ahead: number): Readonly<{ t: number; item: T }> | undefined {
    const next = this.items[0];
    return next && next.t > t && next.t <= t + ahead ? next : undefined;
  }
}
