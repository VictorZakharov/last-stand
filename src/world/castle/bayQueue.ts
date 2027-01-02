// Right of way at the portcullis. Accumulate only the time a visitor
// actually blocks a passage. Recover it while the crew waits for its next
// job, never by accelerating the carried load or jumping to the new mark.
import { clockSeconds, COOK, GOODS, ISSUE, manifest, ROUND, roundAt, RUNS, type Goods } from './dayBook.ts';
import { DELIVERY } from './freightRoute.ts';
import { closingAt, startOf, loadAt } from './unload.ts';

type Brake = 'awaitCrew' | {
  (shown: number, dt: number): number;
  rejoin?(time: number): number;
};
type Visit = boolean | 'indoors';

// Between the last reserve porter reaching home (ISSUE - 24.15) and
// the first kitchen call's approach (ISSUE - 5.45), all three rooms are idle.
const REST = ISSUE - 24;

export class BayQueue {
  private last = -1;
  private shown = -1;
  private occupied = false;
  private indoors = false;
  private seen = 0;
  private gateDelay = 0;

  /** Record only the time actually held at the basket gate. A room
   * change can skip the entire wait between unloading and backing out.
   * Earlier delays and a later water crossing keep their own clocks. */
  private hold(load: Goods, until: number, stop: number): number {
    if (load === 'basket') this.gateDelay = Math.min(18, this.gateDelay + (until - stop));
    return this.shown = stop;
  }

  /** Spend the porter break once, whether seen from the yard or the stores. */
  private afterRest(time: number): number {
    return this.shown < REST && time >= REST ? time + this.gateDelay : time;
  }

  /** Unrecovered time to add to the last kitchen handover. */
  get delay(): number {
    const pending = this.shown < REST ? this.gateDelay : 0;
    return Math.max(0, this.last - this.shown - pending);
  }

  get waiting(): boolean {
    return this.occupied;
  }

  get inside(): boolean {
    return this.indoors;
  }

  /** Other rooms can read a delayed round without stepping the crew. */
  projected(now: number, indoor = true): number {
    if (this.shown < 0 || now < this.last) return now;
    const result = this.afterRest(this.shown + (now - this.last));
    if (result > COOK + 60) return now;
    return indoor ? Math.max(this.seen, result) : result;
  }

  sample(now: number, visit: Visit, rejected = false, brake?: Brake): number {
    const elapsed = now - this.last;
    const projected = this.projected(now, visit === 'indoors' || this.indoors);
    const blocked = visit === true;
    const held = this.occupied && blocked;
    this.occupied = blocked;
    this.last = now;
    // Only the room on screen advances its actors. Never apply a parked
    // carrier's brake to the whole interval already seen from the stores.
    // A parked yoke may still require putting the cart at the stop line
    // on re-entry. Keep the indoor crew at least as far along as last seen.
    const returning = this.indoors;
    this.indoors = visit === 'indoors';
    if (elapsed < 0) this.seen = this.gateDelay = 0;
    if (this.indoors) return this.shown = this.seen = projected;
    // The yard was already occupied overnight. A tab can wake up well
    // past dawn with the crew still indoors. Charge the wait to this
    // consignment, including the first sample, before seeking on arrival.
    if (brake === 'awaitCrew') {
      if (returning) return this.shown = projected;
      return this.shown = elapsed < 0 ? 0 : Math.max(0, this.shown);
    }
    if (returning || this.shown < 0 || elapsed < 0) return this.shown = brake?.rejoin?.(projected) ?? projected;
    // If the person never left, a long frame must still stop at the
    // first occupied crossing, even halfway through lowering.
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
        if (this.shown >= at + lower.start) return this.hold(goods, this.shown + dt, this.shown);
        const stops = goods === 'sack' ? [18.4, 25.5, 30.55, lower.start] : [18.4, back ? 30 : 25.5, lower.start];
        for (const mark of stops) {
          const wait = at + mark;
          if (this.shown <= wait && this.shown + dt >= wait) return this.hold(goods, this.shown + dt, wait);
        }
      }
    }
    let next = this.shown + dt;
    if (phase >= 41 && phase < 53 && load !== 'basket') {
      next = Math.max(next, Math.min(start + 53, now, next + 0.35 * dt));
    }
    next = this.afterRest(next);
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

/** True on returning to a day of work already in progress in another room. */
export function returningToYard(): boolean {
  return (arrival ?? active)?.queue.inside ?? false;
}

// The forest convoy joins the same queue on the far bank. Run off game
// time while it is in sight, including during an evening or a held hour.
// Keep all four handovers, the cellar and kitchen on this one clock.
let arrival: { elapsed: () => number; queue: BayQueue; time: number } | undefined;
export interface EscortThanks {
  alarm?: import('../../data/wagonSpeech').WagonCry;
  opening?: boolean;
  toLead?: boolean;
  hero: { x: number; z: number };
  elapsed: number;
  /** Restore the borrowed portrait even if the room closes on a word. */
  stop?: () => void;
}
export let rowanThanks: EscortThanks | undefined;

/** Zero holds his attention during the approach. The line then runs on
 * the conversation clock while the delivery clock stands still. */
export function escortThanks(hero?: { x: number; z: number }, elapsed = 0) {
  if (!hero) {
    rowanThanks?.stop?.();
    rowanThanks = undefined;
  } else if (rowanThanks) {
    rowanThanks.hero = hero;
    rowanThanks.elapsed = elapsed;
  } else rowanThanks = { hero, elapsed };
}

export function escortDelivery(elapsed?: () => number) {
  escortThanks();
  arrival = elapsed && { elapsed, queue: new BayQueue(), time: elapsed() };
}
export function deliveryTime() { return arrival?.time; }

/** An escort has already been seen on the forest road. Even if the
 * crew is still walking out, let it cross the bridge. The queue holds it
 * just inside the gate until they are ready to start the yard route. */
export function visibleFreight(round: ReturnType<typeof caravanRound>, crewReady: boolean) {
  return round.open && (crewReady || arrival !== undefined) ? round.time : DELIVERY.gone;
}

/** Seconds since the final handover or the evening bell, whichever was later.
 * The crew stays at work until then, even if the queue crosses midnight. */
export function closedFor(round: ReturnType<typeof supplyRound>): number {
  if (round.open) return -1;
  const now = round.index * ROUND + round.time;
  return Math.max(0, clockSeconds(now - (round.closing ?? BELL)));
}

/** The yard reports gate occupancy. The kitchen and cellar commit each
 * visible handover. Omit the visit for a forecast, such as waterWait or
 * preparing an unopened room, which must leave live brakes alone. */
export function supplyRound(hour: number, visit?: Visit, brake?: Brake): ReturnType<typeof roundAt> & { closing?: number } {
  if (arrival) {
    const clock = arrival.elapsed();
    const time = visit === undefined ? arrival.queue.projected(clock)
      : clock < 0 ? clock : arrival.queue.sample(clock, visit, manifest(0, 'basket').rejected, brake);
    if (visit !== undefined) arrival.time = time;
    if (time < CLEAR) return { index: 0, time, open: true };
    // A forecast can outrun a held escort after a long frame. Only the
    // room actually advancing the queue may retire that delivery.
    if (visit !== undefined) arrival = undefined;
  }
  const at = roundAt(hour);
  const now = at.index * ROUND + at.time;
  // Only a room advancing its crew can seek or begin another supply day.
  // Previews can read a slightly earlier or later clock than the live yard.
  if (now < previous) {
    if (visit === undefined) return at;
    active = undefined;
    lastClear = BELL;
  }
  if (visit !== undefined) previous = now;
  if (!active && (!at.open || visit === undefined)) return lastClear > BELL ? { ...at, closing: lastClear } : at;
  let index = active?.index ?? at.index;
  let start = active?.start ?? index * ROUND;
  let queue = active?.queue;
  const held = visit === true && queue?.waiting;
  while (index < RUNS) {
    const elapsed = clockSeconds(now - start);
    const clear = clockSeconds(start + (queue?.delay ?? 0) + CLEAR);
    let time = elapsed;
    if (visit === undefined) time = queue?.projected(elapsed) ?? elapsed;
    else {
      if (!queue) {
        queue = new BayQueue();
        // Carry a known obstruction across the bell. A first visit still
        // seeks directly to the current part of the run.
        if (held) queue.sample(0, true);
      }
      time = queue.sample(elapsed, visit, manifest(index, 'basket').rejected, brake);
    }
    time = clockSeconds(time);
    if (index === at.index || time < CLEAR) {
      if (queue && visit !== undefined && active?.queue !== queue) active = { index, start, queue };
      return { index, time, open: true };
    }
    index++;
    start = Math.max(index * ROUND, clear);
    queue = undefined;
  }
  if (visit !== undefined) {
    lastClear = start;
    active = undefined;
  }
  return start > BELL ? { ...at, closing: start } : at;
}

/** Only the ward can see the next delivery on the pass. Preserve the
 * previous day's accounts until the bell and never preempt a delayed run. */
export function caravanRound(hour: number, visit?: Visit, brake?: Brake) {
  const live = supplyRound(hour, visit, brake);
  if (live.time < ROUND + DELIVERY.begins) return live;
  const index = (live.index + 1) % (86400 / ROUND);
  if (index >= RUNS || live.index !== roundAt(hour).index) return live;
  return { index, time: clockSeconds(live.time - ROUND), open: true };
}
