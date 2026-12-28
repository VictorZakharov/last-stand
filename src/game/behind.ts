// What's built behind the live lobby a piece a frame (from play: "keep loading the game in the background, as long as
// it does not slow down the player, so avoid all the loading bars later"): builds in pieces (a hero's,
// `Player.inSteps`, models/steps.ts), queued by what will want them (game/warmup.ts, game/hall.ts) and stepped by the
// lobby's frame (`buildBehind`), as many pieces as fit `BEHIND` of it. One wanted before it's built is finished at once
// (`finishNow`), as it was built before. `lab behind` times each frame's building.
import { perfClock } from '../ui/perfHud';
import { atHeroDetail, heroDetail } from '../entities/models/armor';
import { headsReady, preloadHeads } from '../entities/models/head';
import { builtInSlices, type SliceMs } from '../entities/models/steps';
import { recorder } from '../perf/recorder';

/** A worker cannot answer until this task ends. Stop this slice even if it has room for more pieces. */
export type BuildStep = void | Promise<void>;

/** A build in pieces: `steps` builds a piece a `next()`, `done` takes what the last returns. */
interface Job {
  key: string;
  steps: Generator<BuildStep, unknown, undefined>;
  done: (built: unknown) => void;
  piece: number;
  detail: number;
  soon: boolean;
}

/** a piece that took this long (ms) is named in the performance trace's marks: a phone's lobby showed the stage
 *  `hall` 150 to 323 ms in one frame, a single piece, and the trace couldn't say which (83ZZ-9EWC, DN9Z-YK8F) */
const SLOW_PIECE_MS = 50;

/** the builds queued, the first's pieces built first */
const jobs: Job[] = [];
/** how long the pieces built behind the lobby may take of a frame (ms), and the most built in one: a hero built whole
 *  held a frame up 100 to 170 ms on the owner's PC; his pieces take 1 to 10 */
export const BEHIND = { ms: 2, most: 6 };
/** the same for a build that's wanted soon (`wantedSoon`: a fight's, as the hero walks up to its portal), its pieces
 *  small and many: still no more than the room its frame leaves (`behindBudget`; at least 1 ms of every frame, the walk
 *  to the portal missed 147 refreshes where it missed 70, for 0.1 s less of the fight's bar) */
export const WANTED_SOON = { ms: 4, most: 200 };
/** the last frame's building: its time (ms), its pieces, the longest piece's time and which it was, by `perfClock`
 *  (a harness's: `lab behind`) */
export const behindFrame = { ms: 0, pieces: 0, longest: 0, slowest: '' };
/** Pieces pulled ahead of the queue (including the dais) can run even on a frame with no ordinary queue work. */
export const priorityWork = { read: null as ((key: string, piece: number, ms: number) => void) | null };
/** what the building took past `BEHIND.ms` (ms), paid back a frame's `BEHIND.ms` at a time before more is built: a
 *  piece of 10 to 17 ms built every frame held a return's lobby at 58 frames a second for its first 2.5 s, against
 *  main's 129 (`npm run stalls -- --scenario boot`) */
let owed = 0;

/** How much of a frame the queue may take, by the room the frame leaves (`behindBudget`): the device's fastest frame
 *  of late less the page's own work and `margin` (ms), at most `BEHIND.ms` and at least `least`. A fixed share was
 *  paced to 0.25 ms a frame for the 144 Hz lobby (#1488, a19f451), and the queue never ended: `lab behind` still
 *  building after 1200 frames, the spares never begun, so a hero chosen was built whole in the click. `fall` is how
 *  fast the fastest frame of late forgets a faster one (a share a frame), `smooth` the page's work's. */
export const SLACK = { margin: 1, least: 0.25, fall: 0.02, smooth: 0.1 };
/** the fastest frame of late and the page's work a frame less the building, smoothed (ms; 0: none noted yet), and
 *  the building done since the last frame was noted */
const room = { fastest: 0, work: 0, built: 0 };

/** A frame's interval and the page's whole work in it (ms), noted as it ends: the building it held is taken off. */
export function noteFrameRoom(intervalMs: number, workMs: number): void {
  const work = Math.max(0, workMs - room.built);
  room.built = 0;
  if (!(intervalMs > 0)) return;
  room.fastest = room.fastest ? Math.min(intervalMs, room.fastest + (intervalMs - room.fastest) * SLACK.fall)
    : intervalMs;
  room.work = room.work ? room.work + (work - room.work) * SLACK.smooth : work;
}

/** This frame's share for the queue (ms): what its fastest frames leave the page's work, `SLACK`'s bounds. */
export function behindBudget(): number {
  return Math.min(jobs[0]?.soon ? WANTED_SOON.ms : BEHIND.ms, Math.max(SLACK.least, room.fastest - room.work - SLACK.margin));
}

/** Keep the row progressing even on a busy machine. Reserve headroom for a piece that
 *  overruns its turn. In particular don't *increase* this allowance after a slow frame. */
export function daisBudget(share: number): number {
  return Math.min(share, Math.max(1, 1000 / 60 - room.work - SLACK.margin));
}

/** `steps` queued as `key` (once: a key queued already is left as it is), `done` given what it builds. */
export function buildLater<T>(key: string, steps: Generator<BuildStep, T, undefined>, done: (built: T) => void): void {
  if (queued(key)) return;
  const detail = heroDetail();
  jobs.push({ key, steps: atHeroDetail(steps, detail), detail, done: done as (built: unknown) => void, piece: 0, soon: false });
}

/** Whether `key` is queued and not yet built. */
export const queued = (key: string): boolean => jobs.some((job) => job.key === key);
/** Whether anything is building behind the lobby. */
export const buildingBehind = (): boolean => jobs.length > 0;

/** What's queued, first first, each with its heads' state (a harness's: `lab behind` names what never finished). */
export const queuedBehind = (): string[] =>
  jobs.map((job) => `${job.key}, piece ${job.piece}${headsReady(job.detail) ? '' : ', its heads not made'}`);

/** `key`'s build moved to the head of the queue, its pieces next: it's wanted, but not worth a held frame. False if
 *  it isn't queued. */
export function buildFirst(key: string): boolean {
  const i = jobs.findIndex((job) => job.key === key);
  if (i < 0) return false;
  if (i > 0) jobs.unshift(...jobs.splice(i, 1));
  return true;
}

/** `key`'s build next, and with more of each frame (`WANTED_SOON`): it's wanted in a few seconds. */
export function wantedSoon(key: string): void {
  if (buildFirst(key)) jobs[0].soon = true;
}

/** Whether what's built next is wanted in a few seconds (`wantedSoon`). */
export const buildingSoon = (): boolean => !!jobs[0]?.soon;

/** `key`'s build finished now, all its pieces left at once. False if absent or still waiting on a worker. */
export function finishNow(key: string): boolean {
  const i = jobs.findIndex((job) => job.key === key);
  if (i < 0) return false;
  const [job] = jobs.splice(i, 1);
  for (;;) {
    const next = job.steps.next();
    if (next.done) {
      job.done(next.value);
      return true;
    }
    if (next.value) {
      jobs.splice(i, 0, job);
      return false;
    }
  }
}

/** A wanted queued build finished without holding input up, after its head workers have returned: `ms` of it
 *  before each `pause` (`builtInSlices`). False if it isn't queued. */
export async function finishInSlices(key: string, pause: () => Promise<void>, ms?: SliceMs): Promise<boolean> {
  const i = jobs.findIndex((job) => job.key === key);
  if (i < 0) return false;
  const [job] = jobs.splice(i, 1);
  await preloadHeads(job.detail);
  job.done(await builtInSlices(job.steps, pause, ms));
  return true;
}

/** `key`'s next pieces alone, ahead of the queue and whatever holds it (the fight's warm-up, a hall open, a run):
 *  as many as fit `budget` of this frame. For a build wanted while it's looked at (the guide's pictures, while it's
 *  open). False if it isn't queued. */
export function buildOnly(key: string, budget: { ms: number; most: number }): boolean {
  const job = jobs.find((j) => j.key === key);
  if (!job) return false;
  const start = perfClock.now();
  for (let pieces = 0; pieces < budget.most; pieces++) {
    if (pieces && perfClock.now() - start >= budget.ms) break;
    if (!headsReady(job.detail)) { void preloadHeads(job.detail); break; }
    const at = priorityWork.read ? perfClock.now() : 0;
    const next = job.steps.next();
    job.piece++;
    if (next.done) {
      jobs.splice(jobs.indexOf(job), 1);
      job.done(next.value);
    }
    priorityWork.read?.(key, job.piece, perfClock.now() - at);
    if (next.done || next.value) break;
  }
  room.built += perfClock.now() - start;
  return true;
}

/** The queued builds' next pieces, as many as fit `budgetMs` (`BEHIND.ms` by default): called each frame the lobby shows. */
export function buildBehind(budgetMs = BEHIND.ms, enqueue?: () => void): void {
  Object.assign(behindFrame, { ms: 0, pieces: 0, longest: 0, slowest: '' });
  // A skipped slice still needs a fresh reading for the lab and the frame breakdown.
  if (budgetMs <= 0) return;
  if (owed > 0) {
    owed = Math.max(0, owed - budgetMs);
    return;
  }
  const start = perfClock.now();
  // Registering a display loads its profile and rolls any starter kit. Charge that work to the same
  // slice as its pieces, including the debt if setup alone used up the frame.
  if (enqueue) {
    const count = jobs.length;
    enqueue();
    if (jobs.length > count) {
      behindFrame.longest = perfClock.now() - start;
      behindFrame.slowest = `queueing ${jobs[jobs.length - 1].key}`;
      behindFrame.pieces++;
    }
  }
  while (jobs.length && behindFrame.pieces < (jobs[0].soon ? WANTED_SOON : BEHIND).most) {
    const at = perfClock.now();
    if (behindFrame.pieces && at - start >= budgetMs) break;
    const job = jobs[0];
    // A quality change can request heads the boot's workers never made. A generator's first head piece
    // otherwise sculpts them synchronously, far beyond the frame budget (and queues keyboard events).
    if (!headsReady(job.detail)) { void preloadHeads(job.detail); break; }
    const next = job.steps.next();
    if (next.done) {
      jobs.shift();
      job.done(next.value);
    }
    behindFrame.pieces++;
    const took = perfClock.now() - at;
    if (took > behindFrame.longest) {
      behindFrame.longest = took;
      behindFrame.slowest = `${job.key}'s piece ${job.piece}`;
    }
    job.piece++;
    if (!next.done && next.value) break;
  }
  behindFrame.ms = perfClock.now() - start;
  room.built += behindFrame.ms;
  owed = Math.max(0, behindFrame.ms - budgetMs);
  if (behindFrame.longest >= SLOW_PIECE_MS) {
    recorder.mark(`behind the lobby: ${behindFrame.slowest} took ${Math.round(behindFrame.longest)} ms`);
  }
}
