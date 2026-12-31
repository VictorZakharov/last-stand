// `lab lobbystart`: a return's lobby from its reveal, frame by frame, as the player meets it (from play, "it's slow
// for the first 20 sec of the village... should start above 100 FPS", trace Z7FP-MNKT; and "we should not wait for
// users to report slowness"). Opened again as a return (node/commands/lobbystart.mjs `asReturn`), what the game
// asks for behind the lobby (game/warmup.ts `warmAfterReveal`: the hero's own skills for the yard, then the fight's
// shaders one compile after another) is still to come, and so are the heroes its queue builds (game/behind.ts). Each
// frame is stepped and drawn, then the browser let go for the warm-ups' slice of it (a step of theirs waits for a
// frame and then a task), and timed by the browser's own clock: the game's frame, the queue's building in it, and each
// warm-up's slices (`behindWork`). The work behind the lobby a frame must stay within its budget. Between frames the
// page's time passes as a player's does (`LabClock.flow`), and the game's slices are timed by the browser's clock
// (`perfClock`): on the lab's clock, standing still, a slice never ended, and a hero's whole build read as one task.
// The fight's foes are left till something needs them: any warmed here, with nobody near a portal, is a problem.
// `canary` queues every hero built in one piece, as they were before they were built in slices.
import type { Lab, Report } from './lab';
import { G } from '../../../src/state';
import { isAsked, isWarm, type Need } from '../../../src/game/warm';
import { behindFrame, buildingBehind, queuedBehind } from '../../../src/game/behind';
import { daisBuilding } from '../../../src/game/hall';
import { behindWork, type WorkSlice } from '../../../src/game/warmup';
import { perfClock } from '../../../src/ui/perfHud';
import { queueAllAtOnce } from './behindQueue';
import { callbacks } from './callbacks';
import { lastFrameMs } from '../../../src/perf/frameParts';
import { FrameWork, slowestSlices, type FrameRead } from './lobbyFrames';
import { detailOnPage } from './lab';

/** Options of `lab lobbystart`. */
export interface LobbyStartOptions {
  strict: boolean;
  threads?: boolean;
  crypt: boolean;
  /** every hero queued behind the lobby built whole, in one piece of one frame: it must be caught */
  canary: boolean;
}

/** A return's lobby measured: `slow` its frame held past `MOST_MS`, said ('' for none), for the command to judge
 *  (node/lobbyTwice.mjs). */
export interface LobbyStarted extends Report {
  slow: string;
}

/** the needs the game leaves till something wants them, never warmed while he only stands in the village */
const LEFT_COLD: Need[] = ['fight'];
/** the part of the fight's warm-up that does run behind the lobby: his own skills, which the yard casts */
const YARD_PART = 'skills';
/** what's asked for behind the lobby, each named by the mark the game leaves once all of it is (game/warmup.ts
 *  `yardSkills`, game/battleShaders.ts `askBattleShadersBehind`) */
const ASKED_BEHIND = ['yard skills submitted', 'battle shaders asked'];
/** the most work behind the lobby a frame may hold (ms). The aim is 12, the queue's 2 ms and a piece over it (a
 *  hero's pieces take up to 10 ms here, `lab behind`), as a 144 Hz screen's frame is 6.9 ms and the lobby's own 4 to
 *  5; each warm-up's tasks are 10 ms at most now, and a frame reads up to 20 where two run between it and the next.
 *  Built whole, as before, a hero held a frame 130 to 350 ms, and drawn in one render a part 20 to 40 ms. */
const MOST_MS = 25;
/** the frames the lobby may take to warm everything behind it (60 s of the lab's frames) */
const MOST_FRAMES = 3600;
/** the frames in a row with nothing to do that end the measure: the queue is empty between two heroes, and begins
 *  only once the lobby has stood 2.5 s */
const QUIET_FRAMES = 180;
/** the most the browser is let go after a frame for the warm-ups' steps to resume (ms): a step's own fallback timer
 *  resumes it after 100 ms (game/warmup.ts `FRAME_MOST_MS`) */
const MOST_WAIT_MS = 500;
/** the frames of the lobby's first seconds, read apart from the rest (2 s, 10 s) */
const FIRST = 120;
const EARLY = 600;

/** The browser's own clock (the page's `performance.now` is the lab's, which stands still within a frame). */
const realNow = (): number => window.__labClock.realNow();

/** What's still to be done behind the lobby, each thing named: none when all of it is. */
function leftToDo(): string[] {
  const left = ASKED_BEHIND.filter((mark) => performance.getEntriesByName(mark).length === 0)
    .map((mark) => `no "${mark}" yet`);
  if (daisBuilding()) left.push('the heroes of the hall\'s dais');
  if (buildingBehind()) left.push(`the queue (${queuedBehind().join('; ')})`);
  return left;
}

/** A channel whose messages let the browser go for a task at a time: a timer's, nested as these are, waits 4 ms at
 *  the least, which would read as work. */
const channel = new MessageChannel();

/** Resolves after the browser has run the tasks queued before one message of `channel`'s. */
const nextMessage = (): Promise<void> => new Promise((resolve) => {
  channel.port1.onmessage = () => resolve();
  channel.port2.postMessage(0);
});

/** the longest a message's round trip takes with nothing else to run (ms): one longer ran a task of the page's */
const IDLE_TICK_MS = 0.5;

/** One message's round trip (ms): what other tasks the browser ran before it. */
async function tick(): Promise<number> {
  const start = realNow();
  await nextMessage();
  return realNow() - start;
}

/** The browser let go until every warm-up step `due` after a frame has resumed and run its slice (a step waits for a
 *  frame and then a timer), `MOST_WAIT_MS` at most: what held the page meanwhile, the round trips that ran a task (a
 *  slice awaiting a worker's reply leaves the page free, as the game's frames go on meanwhile). The page's time
 *  passes meanwhile, as a player's does (`LabClock.flow`): its slices end by it. */
async function untilResumed(due: number): Promise<number> {
  const start = realNow();
  let held = 0;
  const busy = (ms: number): void => {
    if (ms > IDLE_TICK_MS) held += ms;
  };
  window.__labClock.flow(true);
  try {
    while (behindWork.resumed < due && realNow() - start < MOST_WAIT_MS) busy(await tick());
    // (each slice runs in its timer's task, so it's done by the next task: one more for the last)
    busy(await tick());
  } finally {
    window.__labClock.flow(false);
  }
  return held;
}

/** One frame stepped and drawn, then the browser let go for what waits on it: what each part of it took. */
async function oneFrame(lab: Lab): Promise<FrameRead> {
  // (set only by a frame that builds: one that skips the queue would read the last one's again)
  Object.assign(behindFrame, { ms: 0, slowest: '' });
  const start = realNow();
  await lab.step(1);
  const frame = realNow() - start;
  const between = await untilResumed(behindWork.resumed + behindWork.waiting);
  const slices: WorkSlice[] = behindWork.slices.splice(0);
  return { frame: frame - behindFrame.ms, building: behindFrame.ms, piece: behindFrame.slowest, between, slices };
}

/** The lobby's frames from its reveal until nothing has been left to do behind it for `QUIET_FRAMES`. */
async function framesFromReveal(lab: Lab, times: number[]): Promise<FrameWork> {
  const work = new FrameWork(FIRST, EARLY);
  for (let quiet = 0; quiet < QUIET_FRAMES && work.frames < MOST_FRAMES;) {
    work.add(await oneFrame(lab));
    times.push(lastFrameMs());
    quiet = leftToDo().length ? 0 : quiet + 1;
  }
  return work;
}

/** The measure with everything it changes put back: drawing on, the warm-ups' slices kept, the queue's clock the
 *  browser's; `canary` with every hero queued to be built in one piece. */
async function measured(lab: Lab, canary: boolean, times: number[]): Promise<FrameWork> {
  const drawing = lab.drawing;
  const clock = perfClock.now;
  lab.drawing = true;
  // (the heroes' fewer triangles made in the game's worker, as a player's page makes them)
  detailOnPage(false);
  behindWork.on = true;
  behindWork.slices.length = 0;
  perfClock.now = realNow;
  if (canary) queueAllAtOnce();
  try {
    return await framesFromReveal(lab, times);
  } finally {
    lab.drawing = drawing;
    detailOnPage(true);
    behindWork.on = false;
    perfClock.now = clock;
  }
}

/** The needs of `LEFT_COLD` the game began to warm here though nothing asked for them: warm by now, or a slice of
 *  theirs run that isn't the yard's. */
function warmedUnasked(work: FrameWork): Need[] {
  const begun = new Set(work.slices.filter((slice) => slice.part !== YARD_PART).map((slice) => slice.need));
  return LEFT_COLD.filter((need) => !isAsked(need) && (isWarm(need) || begun.has(need)));
}

/** Track the returning player’s lobby from its first visible frame. */
export async function lobbyStart(lab: Lab, options: LobbyStartOptions): Promise<LobbyStarted> {
  if (G.mode !== 'menu') throw new Error('lab: lobbystart: the fresh page must begin in the lobby');
  if (options.crypt) {
    const { cryptWalk } = await import('./cryptWalk');
    return cryptWalk(lab, options.canary, options.strict, !!options.threads);
  }
  const toDo = leftToDo();
  if (!toDo.length) throw new Error('lab: lobbystart: nothing is left to do behind the lobby (it opens as a return)');
  const times: number[] = [];
  const work = await measured(lab, options.canary, times);
  const lines = [`opened again, to do behind the lobby: ${toDo.join(', ')}`, ...work.lines(MOST_MS)];
  lines.push(`the slowest slices: ${slowestSlices(work.slices)}`);
  const problems: string[] = [];
  lines.push(callbacks('reveal through idle', times, options.strict, problems));
  const left = leftToDo();
  if (left.length) problems.push(`still working behind the lobby after ${work.frames} frames: ${left.join(', ')}`);
  const unasked = warmedUnasked(work);
  lines.push(`left for what needs them: ${LEFT_COLD.filter((need) => !isWarm(need)).join(', ') || 'none'}`);
  if (unasked.length) problems.push(`warmed behind the lobby with nothing asking for it: ${unasked.join(', ')}`);
  if (!work.slices.length) problems.push('no warm-up ran behind the lobby: nothing was measured');
  if (!work.reads.some((read) => read.building > 0)) {
    problems.push('no hero was built behind the lobby: nothing was measured');
  }
  const over = work.longest.behind > MOST_MS;
  let slow = '';
  if (options.canary) {
    lines.push(`canary (each hero built whole behind the lobby): ${over ? 'caught' : 'missed'}`);
    if (!over) problems.push('canary: the heroes built whole behind the lobby went unseen');
  } else if (over) {
    slow = `a frame held ${work.longest.behind.toFixed(1)} ms of work behind the lobby (at most ${MOST_MS})`;
  }
  return { text: lines.join('\n'), problems, slow };
}
