// What `lab perf` waits out before it times a phase: the work a hero's first frames in view start, which the game
// does off the page and the lab does on it. The heroes' fewer triangles (src/entities/models/shadowDetail.ts) are made
// on the page in the lab, so each run steps the same work, where the game's worker makes them; and each partner's pose
// worker builds his mirror before it poses him (src/entities/poseApart.ts), the page posing him till then. Timed, they
// were most of `perf --partners`' first phase: 615 of 1,630 ms of the update in simplifying alone, frames of up to
// 324 ms, and a partner's copy read 1.2 ms a frame where it takes 0.7 once both are done (the lent 4080).
import { detailOnPage, type Lab } from './lab';
import * as shadowDetail from '../../../src/entities/models/shadowDetail';

/** the most frames waited for it: past it, the phases are timed anyway and the run says so */
const MOST_FRAMES = 600;

/** the frames in a row it must stay done: the work is asked for in a frame (a copy's first update asks for his
 *  mirror, a hero newly in view for his fewer triangles), so read before any it read done with nothing asked yet */
const STILL_FRAMES = 10;

/** the pose worker's module where the tree has it (an A/B's older side may not) */
interface PoseApartModule {
  poseApartReady?: () => boolean;
  poseApartSettled?: (waits?: number) => Promise<boolean>;
}
const POSE_APART = Object.values(import.meta.glob<PoseApartModule>(
  '../../../src/entities/poseApart.ts', { eager: true },
))[0];

/** the module's census of what was asked for, where the tree has it (an A/B's older side may not) */
const ASKED = (shadowDetail as { DETAIL_ASKED?: { count: number; by: Map<string, number> } }).DETAIL_ASKED;

/** What was asked for since `from` (a copy of the census then), the most asked first. */
function askedSince(from: Map<string, number>): string {
  if (!ASKED) return '';
  const grown = [...ASKED.by].map(([name, count]) => [name, count - (from.get(name) ?? 0)] as const);
  const most = grown.filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  return most.map(([name, count]) => `${name} ${count}`).join(', ');
}

/** The geometries asked for made now, where the tree can (an A/B's older side may not). */
const makeWaitingNow = (): boolean =>
  (shadowDetail as { makeWaitingNow?: () => boolean }).makeWaitingNow?.() ?? false;

/** What of the work is still to do: fewer triangles waiting or being made, a partner's mirror not built. */
function undone(): string[] {
  const pending = (shadowDetail as { detailPending?: () => boolean }).detailPending?.() ?? false;
  const posesReady = POSE_APART?.poseApartReady?.() ?? true;
  const left: string[] = [];
  if (pending) left.push('fewer triangles still being made');
  if (!posesReady) left.push('a partner\'s mirror not built');
  return left;
}

/** Whether the work is done. */
const settled = (): boolean => undone().length === 0;

/** Frames stepped, untimed, till the heroes' first work is done: a line saying how many, and a problem where it
 *  wasn't done in `MOST_FRAMES`. */
export async function settleBeforeTiming(lab: Lab): Promise<{ line: string; problems: string[] }> {
  let frames = 0;
  let still = 0;
  let lastHundred = new Map(ASKED?.by ?? []);
  const atFirst = new Map(lastHundred);
  while (still < STILL_FRAMES && frames < MOST_FRAMES) {
    if (frames === MOST_FRAMES - 100) lastHundred = new Map(ASKED?.by ?? []);
    await lab.step(1);
    // (untimed: what was asked is made at once, not 3 ms a frame as the page's slices give it)
    makeWaitingNow();
    // (the worker's poses come back on the browser's time, which a stepped frame never gives: a mirror is built
    // only once its first is back, as `perf`'s timed frames wait for them)
    await POSE_APART?.poseApartSettled?.(100);
    frames++;
    still = settled() ? still + 1 : 0;
  }
  if (still < STILL_FRAMES) {
    const left = undone().join(', ') || 'done, but not for long';
    const asked = `asked for in all: ${askedSince(atFirst)}; in the last 100 frames: ${askedSince(lastHundred) || 'none'}`;
    const line = `the heroes' first work not done after ${MOST_FRAMES} frames (${left}; ${asked}): the phases timed with it`;
    return { line, problems: [`perf: ${line}`] };
  }
  const line = `the heroes' fewer triangles made and the partners' mirrors built first, untimed: ${frames} frames`;
  return { line, problems: [] };
}

/**
 * The fewer triangles asked for while the phases are timed made in the game's worker, as a player's page makes them;
 * returns what puts them back on the page. Made on the page, one geometry's took up to 90 ms of a frame: Hailfletch's
 * first frames with three partners read 130 to 145 ms (the foes' stage 95 to 104, the partners' 30 to 60), every ms of
 * it the lab's own, as a player's page sends each geometry to the worker and copies its numbers alone.
 */
export function detailInWorkerWhileTimed(): () => void {
  detailOnPage(false);
  return () => detailOnPage(true);
}
