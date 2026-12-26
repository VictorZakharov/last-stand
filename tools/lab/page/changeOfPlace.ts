// `lab rust --room`: a house's room gone into, out of and into again, each change of place timed by the browser's own
// clock: its phases under the game's Opening bar, the longest frame either side of it, and what the engine was handed
// in a long one. A room readied under its bar must be shown with nothing left to hand over.
import { perfClock } from '../../../src/core/perfClock';
import { HOUSES, sceneOf, type RoomId } from '../../../src/data/houses';
import { MESHES_ADDED } from '../../../src/engine/slowMeshes';
import { enterRoom, leaveRoom, OPENING_TIMED, roomHere, roomOpeningNow } from '../../../src/game/rooms';
import { FINISH_TIMED } from '../../../src/world/houses';
import type { Lab } from './lab';
import { meshesAddedLine } from './meshesAdded';

/** the most meshes the engine may be handed as a readied room is shown: a few are made as they're first seen */
const HANDED_MOST = 60;
/** a frame at least this long says which meshes the engine took in it (ms) */
const NAMES_FROM = 40;
/** how many frames are timed after each change of place */
const AFTER = 5;
/** the longest a room is waited for (ms) */
const WAIT_MOST = 60_000;

/** The lab's clock's own reading of the browser's time, and its wait for a painted frame. */
interface RealClock {
  realNow: () => number;
  realFrame: () => Promise<void>;
}

const realClock = (): RealClock => (window as unknown as { __labClock: RealClock }).__labClock;
const seconds = (ms: number): string => (ms / 1000).toFixed(1);

/** The longest of some frames (ms), and what the engine was handed in it where it's long. */
class Longest {
  /** how many meshes the engine was handed over all of them */
  handed = 0;
  private ms = 0;
  private taken = '';

  /** A frame stepped and timed. */
  async step(lab: Lab): Promise<void> {
    const { realNow } = realClock();
    MESHES_ADDED.clear();
    const began = realNow();
    await lab.step(1);
    const took = realNow() - began;
    for (const { count } of MESHES_ADDED.values()) this.handed += count;
    if (took <= this.ms) return;
    this.ms = took;
    this.taken = took > NAMES_FROM ? meshesAddedLine(MESHES_ADDED) : '';
  }

  said(): string {
    const taken = this.taken ? ` (${this.taken})` : '';
    return `${this.ms.toFixed(0)} ms${taken}`;
  }
}

/** The longest of the frames after a change of place, said. */
async function longestAfter(lab: Lab): Promise<string> {
  const longest = new Longest();
  for (let frame = 0; frame < AFTER; frame++) await longest.step(lab);
  return longest.said();
}

/**
 * Frames stepped until the hero is in `room` and its bar is down (the game's own wait for its rooms): how long it took
 * (ms; 0 if he was in already), `shown` told each frame from the first he's in it. He's in it while its folk are still
 * being seated behind the bar: timed then, the castle's frame was the bar's, and its picture dark.
 */
async function untilInside(lab: Lab, room: RoomId, shown = new Longest()): Promise<number> {
  const clock = realClock();
  const began = clock.realNow();
  const waiting = (): boolean => roomHere() !== room || roomOpeningNow();
  if (!waiting()) return 0;
  while (waiting() && clock.realNow() - began < WAIT_MOST) {
    if (roomHere() === room) await shown.step(lab);
    else await lab.step(1);
    await clock.realFrame();
  }
  const waited = clock.realNow() - began;
  for (let frame = 0; frame < AFTER; frame++) await shown.step(lab);
  return waited;
}

/** Frames stepped until no room is being opened. */
async function untilSettled(lab: Lab): Promise<void> {
  const clock = realClock();
  const began = clock.realNow();
  while (roomOpeningNow() && clock.realNow() - began < WAIT_MOST) {
    await lab.step(1);
    await clock.realFrame();
  }
}

/** The last build's time by where it went, said. */
function buildSaid(): string {
  const { builtMs, waitedMs, pausedMs, pauses } = FINISH_TIMED;
  const waited = `${seconds(waitedMs)} waiting on workers`;
  return `${seconds(builtMs)} s of it building, ${waited}, ${seconds(pausedMs)} in ${pauses} frames painted`;
}

/** How far into its opening `room` was at the end of each of its phases, said. */
function phasesSaid(room: RoomId): string {
  const phases = OPENING_TIMED[sceneOf(room)] ?? [];
  if (!phases.length) return '';
  const said = phases.map(({ phase, at }) => {
    const build = phase === 'built' ? ` (${buildSaid()})` : '';
    return `${phase} by ${seconds(at)}${build}`;
  });
  return ` (${said.join(', ')})`;
}

/** `room` gone into for the first time, its opening and the first frames of it said; `problems` told where it was
 *  handed over again as it was shown. */
async function firstVisit(lab: Lab, room: RoomId, problems: string[]): Promise<string[]> {
  // (a room behind another is come to through it, as in play: gone into straight from the village, the way out had
  // the one before it still to build)
  const before = HOUSES[room].from;
  if (before) {
    enterRoom(before);
    await untilInside(lab, before);
  }
  enterRoom(room);
  const said = [`in ${await longestAfter(lab)}`];
  const shown = new Longest();
  // (on a page booted --cold the rooms aren't ready: the game shows its bar and goes in when they are)
  const waited = await untilInside(lab, room, shown);
  if (waited === 0) return said;
  said.push(`after ${seconds(waited)} s under the game's Opening bar${phasesSaid(room)}`);
  said.push(`the first of it ${shown.said()}`);
  if (shown.handed > HANDED_MOST) {
    const handed = `was handed over again as it was shown: ${shown.handed} meshes`;
    problems.push(`the ${room}'s room, readied under its bar, ${handed}`);
  }
  return said;
}

/**
 * The hero gone into `room`, out again and in once more, drawn each time: the longest frame of each change of place (a
 * first visit hands the room over; a way out or a second visit should hand over nothing at once). He's left inside.
 * From play: each took 20 s. On the browser's own clock: what comes in hidden is taken up for a share of each frame
 * (`LATER_MS`, engine/draws.ts), and by the lab's held clock that share never ended, so all of the castle's ward was
 * handed over in one frame of 0.5 s that no player meets.
 */
export async function inAndOut(lab: Lab, room: RoomId, problems: string[]): Promise<string> {
  const pageClock = perfClock.now;
  const drawing = lab.drawing;
  perfClock.now = realClock().realNow;
  lab.drawing = true;
  try {
    const said = await firstVisit(lab, room, problems);
    leaveRoom();
    said.push(`out ${await longestAfter(lab)}`);
    // (out of a room behind another, the one before it opens first: asked in again meanwhile, he never goes)
    await untilSettled(lab);
    enterRoom(room);
    said.push(`in again ${await longestAfter(lab)}`);
    const waited = await untilInside(lab, room);
    if (waited > 0) said.push(`after ${seconds(waited)} s more`);
    return `the longest frame going ${said.join(', ')}`;
  } finally {
    perfClock.now = pageClock;
    lab.drawing = drawing;
  }
}
