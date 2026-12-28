// Right of way at the portcullis. Accumulate only the time a visitor
// actually blocks a passage. Recover it while the crew waits for its next
// job, never by accelerating the carried load or jumping to the new mark.
import { clockSeconds, COOK, GOODS, manifest, ROUND, roundAt, RUNS } from './dayBook.ts';
import { closingAt, startOf, loadAt } from './unload.ts';

type Brake = 'awaitCrew' | ((shown: number, dt: number) => number);

export class BayQueue {
  private last = -1;
  private shown = -1;
  private occupied = false;

  /** Unrecovered time to add to the last kitchen handover. */
  get delay(): number {
    return this.last - this.shown;
  }

  get waiting(): boolean {
    return this.occupied;
  }

  /** Other rooms can read a delayed round without stepping the crew. */
  projected(now: number): number {
    if (this.shown < 0 || now < this.last) return now;
    const result = this.shown + (now - this.last);
    return result > COOK + 60 ? now : result;
  }

  sample(now: number, blocked: boolean, rejected = false, brake?: Brake): number {
    const elapsed = now - this.last;
    const projected = this.projected(now);
    const held = this.occupied && blocked;
    this.occupied = blocked;
    this.last = now;
    // The yard was already occupied overnight. A tab can wake up well
    // past dawn with the crew still indoors. Charge the wait to this
    // consignment, including the first sample, before seeking on arrival.
    if (brake === 'awaitCrew') return this.shown = elapsed < 0 ? 0 : Math.max(0, this.shown);
    // Seek on arrival. If the person never left, a long frame must still
    // stop at the first occupied crossing, even halfway through lowering.
    if (this.shown < 0 || elapsed < 0) return this.shown = projected;
    const rate = brake && elapsed > 0 ? brake(this.shown, elapsed) : 1;
    if (elapsed > 0.75) {
      if (rate < 1) return this.shown;
      if (!held) return this.shown = projected;
    }
    const dt = elapsed * rate;
    const load = loadAt(this.shown);
    const start = startOf(load);
    const phase = this.shown - start;
    // Hold at a planted stance on either side. A visitor can enter behind
    // the load as well, including just before the watch lowers the bar.
    if (blocked) {
      // A long frame can span several loads. Check the first crossing
      // ahead, even when the previous bar has already shut.
      for (const goods of GOODS) {
        const at = startOf(goods);
        if (at > this.shown + dt) break;
        const back = goods === 'basket' && rejected;
        const lower = closingAt(back, goods);
        if (this.shown >= at + lower.end) continue;
        // A visitor can still walk under the far end during lowering.
        if (this.shown >= at + lower.start) return this.shown;
        const stops = goods === 'sack' ? [18.4, 25.5, 30.55, lower.start] : [18.4, back ? 30 : 25.5, lower.start];
        for (const mark of stops) {
          const wait = at + mark;
          if (this.shown <= wait && this.shown + dt >= wait) return this.shown = wait;
        }
      }
    }
    let next = this.shown + dt;
    if (phase >= 41 && phase < 53 && load !== 'basket') {
      next = Math.max(next, Math.min(start + 53, now, next + 0.35 * dt));
    }
    if (load === 'basket' && phase >= 74 && phase < 92) next = Math.max(next, Math.min(start + 92, now));
    if (this.shown > COOK + 60) next = now;
    return this.shown = Math.min(next, now);
  }
}

// The last two seconds let the pantry crew clear the cupboard. Late teams
// can use the idle part of a half hour, never the previous team's carry.
const CLEAR = COOK + 2;
let active: { index: number; start: number; queue: BayQueue } | undefined;
let previous = -1;
const BELL = RUNS * ROUND;
let lastClear = BELL;

/** Seconds since the final handover or the evening bell, whichever was later.
 * The crew stays at work until then, even if the queue crosses midnight. */
export function closedFor(round: ReturnType<typeof supplyRound>): number {
  return round.open ? -1 : Math.max(0, clockSeconds(round.index * ROUND + round.time - lastClear));
}

/** Only the yard samples occupancy. Other rooms project the same delivery
 * forward, even if the half hour (or the closing bell) passed at the gate. */
export function supplyRound(hour: number, blocked?: boolean, brake?: Brake) {
  const at = roundAt(hour);
  const now = at.index * ROUND + at.time;
  // A backward seek or the start of another supply day.
  if (now < previous) {
    active = undefined;
    lastClear = BELL;
  }
  previous = now;
  if (!active && (!at.open || blocked === undefined)) return at;
  let index = active?.index ?? at.index;
  let start = active?.start ?? index * ROUND;
  let queue = active?.queue;
  const held = blocked && queue?.waiting;
  while (index < RUNS) {
    const elapsed = clockSeconds(now - start);
    const clear = clockSeconds(start + (queue?.delay ?? 0) + CLEAR);
    let time = elapsed;
    if (blocked === undefined) time = queue?.projected(elapsed) ?? elapsed;
    else {
      if (!queue) {
        queue = new BayQueue();
        // Carry a known obstruction across the bell. A first visit still
        // seeks directly to the current part of the run.
        if (held) queue.sample(0, true);
      }
      time = queue.sample(elapsed, blocked, manifest(index, 'basket').rejected, brake);
    }
    time = clockSeconds(time);
    if (index === at.index || time < CLEAR) {
      if (queue && blocked !== undefined && active?.queue !== queue) active = { index, start, queue };
      return { index, time, open: true };
    }
    index++;
    start = Math.max(index * ROUND, clear);
    queue = undefined;
  }
  lastClear = start;
  if (blocked !== undefined) active = undefined;
  return at;
}
