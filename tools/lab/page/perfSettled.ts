// What `lab perf` waits out before it times a phase: the work a hero's first frames in view start, which the game
// does off the page and the lab does on it. The heroes' fewer triangles (src/entities/models/shadowDetail.ts) are made
// on the page in the lab, so each run steps the same work, where the game's worker makes them; and each partner's pose
// worker builds his mirror before it poses him (src/entities/poseApart.ts), the page posing him till then. Timed, they
// were most of `perf --partners`' first phase: 615 of 1,630 ms of the update in simplifying alone, frames of up to
// 324 ms, and a partner's copy read 1.2 ms a frame where it takes 0.7 once both are done (the lent 4080).
import { mirrorBuildsLine, type MirrorBuild } from './mirrorBuilds';
import { meshesAddedLine, type MeshesSum } from './meshesAdded';
import { detailOnPage, type Lab } from './lab';
import { G } from '../../../src/state';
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
  POSE_APART_CHECK?: { builds: MirrorBuild[] };
}
const POSE_APART = Object.values(import.meta.glob<PoseApartModule>(
  '../../../src/entities/poseApart.ts', { eager: true },
))[0];

/** the module's census of what was asked for, where the tree has it (an A/B's older side may not) */
interface Asked { count: number; by: Map<string, number>; alike?: number; workerMs?: number; made?: number }
const ASKED = (shadowDetail as { DETAIL_ASKED?: Asked }).DETAIL_ASKED;

/** The engine's sums of the meshes it took, where the tree has them (main hasn't: an A/B's other side). */
const ADDED = Object.values(import.meta.glob<{ MESHES_ADDED?: Map<string, MeshesSum> }>(
  '../../../src/engine/slowMeshes.ts', { eager: true }))[0]?.MESHES_ADDED;
/** A great place's own ladder (src/world/roomLadder.ts), where the tree has it: whether every mesh is on its rung. */
const ROOM_LADDER = Object.values(import.meta.glob<{ ladderSettled?: (group: object | undefined) => boolean }>(
  '../../../src/world/roomLadder.ts', { eager: true }))[0];
/** The geometries asked for and not yet made, where the tree counts them. */
const waitingNow = (): number => (shadowDetail as { detailWaiting?: () => number }).detailWaiting?.() ?? 0;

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
  if (ROOM_LADDER?.ladderSettled?.(G.arena?.shownGroup()) === false) left.push('the place\'s pieces not all thinned');
  return left;
}

/** Whether the work is done. */
const settled = (): boolean => undone().length === 0;

/** Frames' times said by their middle and their longest three (ms). */
function framesSaid(took: number[]): string {
  const sorted = [...took].sort((a, b) => b - a);
  const middle = sorted[Math.floor(sorted.length / 2)] ?? 0;
  return `${middle.toFixed(1)} ms, the longest ${sorted.slice(0, 3).map((ms) => ms.toFixed(0)).join(', ')}`;
}

/** the longest the game's worker is waited for (`--detail-worker`), by the browser's own clock (ms) */
const WORKER_MOST_MS = 300_000;

/** The browser's own clock (the lab's page clock may be held). */
const realNow = (): number => window.__labClock.realNow();

/**
 * The fewer triangles made by the game's worker, as a player's page makes them (`--detail-worker`): frames stepped
 * till none is waiting or being made, timed by the browser's clock from the first frame; a problem past
 * `WORKER_MOST_MS`. With 63 partners some 50,000 are asked, and in play each hero is drawn whole till his are made.
 */
async function settleInWorker(lab: Lab): Promise<{ line: string; problems: string[] }> {
  detailOnPage(false);
  const askedBefore = new Map(ASKED?.by ?? []);
  const alikeBefore = ASKED?.alike ?? 0;
  const busyBefore = ASKED?.workerMs ?? 0;
  const madeBefore = ASKED?.made ?? 0;
  const countAtStart = ASKED?.count ?? 0;
  const asked = countAtStart - waitingNow();
  ADDED?.clear();
  const start = realNow();
  // (the browser's own clock as the workers read theirs: since the epoch)
  const startEpoch = performance.timeOrigin + start;
  let frames = 0;
  let still = 0;
  /** when the fewer triangles were all made, and the partners' mirrors all built: the frame, and ms from the start */
  let detailDone: { frames: number; ms: number } | null = null;
  let mirrorsDone: { frames: number; ms: number } | null = null;
  const took: number[] = [];
  while (still < STILL_FRAMES && realNow() - start < WORKER_MOST_MS) {
    const began = realNow();
    await lab.step(1);
    took.push(realNow() - began);
    await POSE_APART?.poseApartSettled?.(100);
    // (a step never lets the browser go, and with no partner's mirror to wait for no worker's answer ever came in)
    await window.__labClock.realFrame();
    frames++;
    const left = undone();
    const detailLeft = left.some((what) => what.startsWith('fewer') || what.startsWith('the place'));
    const mirrorsLeft = left.some((what) => what.includes('mirror'));
    if (!detailLeft && !detailDone) detailDone = { frames, ms: realNow() - start };
    if (!mirrorsLeft && !mirrorsDone) mirrorsDone = { frames, ms: realNow() - start };
    if (detailLeft) detailDone = null;
    still = left.length === 0 ? still + 1 : 0;
  }
  const seconds = ((realNow() - start) / 1000).toFixed(1);
  const made = (ASKED?.count ?? 0) - asked;
  const alike = (ASKED?.alike ?? 0) - alikeBefore;
  const askedWhile = (ASKED?.count ?? 0) - countAtStart;
  const busy = ((ASKED?.workerMs ?? 0) - busyBefore) / 1000;
  const simplified = (ASKED?.made ?? 0) - madeBefore;
  detailOnPage(true);
  if (still < STILL_FRAMES) {
    const line = `the game's worker not done after ${seconds} s (${undone().join(', ')}; ${made} asked)`;
    return { line, problems: [`perf: ${line}`] };
  }
  const rate = Math.round(made / Number(seconds));
  const when = (done: { frames: number; ms: number } | null): string =>
    done ? `frame ${done.frames}, ${(done.ms / 1000).toFixed(1)} s` : 'not yet';
  const line = `the game's worker made the heroes' fewer triangles in ${seconds} s, ${frames} frames `
    + `(the triangles done at ${when(detailDone)}, the mirrors at ${when(mirrorsDone)}): `
    + `${made} asked, ${rate} a second (${askedSince(askedBefore)}); ${alike} of the ${askedWhile} asked `
    + `while it ran took what a geometry of the same content made; the worker simplified ${simplified}, `
    + `busy ${busy.toFixed(1)} s; a frame meanwhile took ${framesSaid(took)}`;
  const builds = mirrorBuildsLine(POSE_APART?.POSE_APART_CHECK?.builds ?? [], startEpoch);
  const meshes = ADDED ? meshesAddedLine(ADDED) : '';
  const lines = [line, builds, meshes].filter((part) => part);
  return { line: lines.join('\n  '), problems: [] };
}

/** Frames stepped, untimed, till the heroes' first work is done: a line saying how many, and a problem where it
 *  wasn't done in `MOST_FRAMES`; by the game's worker and timed where `inWorker`. */
export async function settleBeforeTiming(lab: Lab, inWorker = false): Promise<{ line: string; problems: string[] }> {
  if (inWorker) return settleInWorker(lab);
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
    const asked = `asked for in all: ${askedSince(atFirst)}; in the last 100 frames: ` +
      `${askedSince(lastHundred) || 'none'}`;
    const line = `the heroes' first work not done after ${MOST_FRAMES} frames (${left}; ${
      asked
    }): the phases timed with it`;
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
