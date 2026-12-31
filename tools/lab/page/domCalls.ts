// `lab domcalls`: the DOM calls a frame of play makes (#1568). The engine draws the UI (#973), yet a player's trace
// (0ME2-Z1G5) showed the UI's followers still asking the page for their elements and classes every frame:
// `getElementById`, `querySelector`, `classList.contains`, thousands a second, each a crossing into Blink. A fight
// (the wave come, the hero striking at it, then again with a party of three partners round him, hosted, as the
// party's frames, the downed note and the co-op HUD follow only in co-op) and the village (standing, then walking)
// are stepped a frame at a time,
// the browser let finish each frame's microtasks (a `MutationObserver`'s answer among them), and every call of the
// game's counted by `domTally.ts`: its queries, its reads of the page's state and layout, its writes and the
// mutations they made. A phase fails on any query in its steady frames (a `getElementById`, a `querySelector`: the
// issue's own bar), on reads a frame past `READS_A_FRAME`, on writes a frame past `WRITES_A_FRAME` (a toggle that
// changes nothing still crosses into the page), and on mutations a frame past `MUTATIONS_A_FRAME` (a
// change wakes the kit's sheets, `kit/sheetDirty.ts`; a write that leaves the page as it was
// mutates nothing). `--canary` plants a `getElementById` a
// frame in a kit follower (`onFrame`), which must be caught. The same frames are timed first with nothing counted,
// the main thread's time a frame by the browser's clock (`__labClock.realNow`).
import type { Lab, Report } from './lab';
import { G } from '../../../src/state';
import { onFrame, kitFrame } from '../../../src/ui/kit/kitCounts';
import { inVillage, VILLAGE_SPOT } from './draws';
import { PLANTED, tallyDom, type DomLap, type DomTally } from './domTally';
import { countSheetsFollowed, type SheetsFollowed } from './sheetsFollowed';
import { addPartners } from './perfPartners';
import { role } from '../../../src/net/role';
import { updateCoopHud } from '../../../src/ui/coop';

/** Frame setup for counting browser DOM calls during play. */
export interface DomCallsOptions {
  /** frames counted a phase */
  frames?: number;
  /** the callers listed a phase, the most first */
  rows?: number;
  canary?: boolean;
}

/** the queries a frame a steady phase may make (none, #1568), the reads (a class, an attribute, a box), the
 *  writes and the mutations: near none. A follower reads its own element's class, words or data kept till a write
 *  there (`readKept` in `src/ui/domCache.ts`), so the reads left are the kit's own as it follows a write (a party's
 *  fight about 7 a frame, from main's 656); it writes a class only as it changes (`followClass`: a party's fight
 *  wrote 36 a frame, toggles that changed nothing, and 1.3 after) */
const QUERIES_A_FRAME = 0;
const READS_A_FRAME = 15;
const WRITES_A_FRAME = 5;
const MUTATIONS_A_FRAME = 2;
/** frames counted a phase, and run before them so what a phase begins with has settled */
const FRAMES = 120;
const SETTLE_FRAMES = 30;
const ROWS = 12;
/** the partners round him in the party's fight */
const PARTNERS = 3;
/** frames given the countdown to end and the wave's first foe to come */
const COME_FRAMES = 1200;

/** One phase's frames: their DOM calls and their time. */
interface Phase {
  name: string;
  frames: number;
  laps: DomLap[];
  /** the main thread's time a frame, uncounted (ms by the browser's clock) */
  times: number[];
  callers: Map<string, number>;
  /** the mutations seen, by what changed of which element */
  mutated: Map<string, number>;
  kitFrames: number;
  /** the kit's sheets that followed their page in the counted frames (`sheetsFollowed.ts`) */
  sheets: SheetsFollowed['byTree'];
}

/** what a frame's input is in a phase */
type Input = (frame: number) => { keys?: string[]; m0?: boolean };

/** The mean of `values`. */
function mean(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** The value at `share` of `values` sorted. */
function quantile(values: number[], share: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.length === 0 ? 0 : sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))];
}

/** One frame stepped and the browser let finish its microtasks, as a frame of the browser's own ends. */
async function frameAndTasks(lab: Lab, input: Input, frame: number): Promise<void> {
  await lab.step(1, () => input(frame));
  await Promise.resolve();
}

/** `count` frames timed by the browser's clock, nothing counted. */
async function timed(lab: Lab, count: number, input: Input): Promise<number[]> {
  const now = window.__labClock.realNow;
  const times: number[] = [];
  for (let frame = 0; frame < count; frame++) {
    const start = now();
    await frameAndTasks(lab, input, frame);
    times.push(now() - start);
  }
  return times;
}

/** `count` frames with every DOM call of the game's counted, a lap a frame. */
async function counted(lab: Lab, count: number, input: Input, tally: DomTally): Promise<DomLap[]> {
  const laps: DomLap[] = [];
  tally.lap();
  for (let frame = 0; frame < count; frame++) {
    await frameAndTasks(lab, input, frame);
    laps.push(tally.lap());
  }
  return laps;
}

/** A phase run: settled, timed, then counted (the same input each time). */
async function phase(lab: Lab, name: string, count: number, input: Input): Promise<Phase> {
  await lab.step(SETTLE_FRAMES, input);
  const times = await timed(lab, count, input);
  const tally = tallyDom();
  const sheets = countSheetsFollowed();
  const kitBefore = kitFrame();
  let laps: DomLap[];
  try {
    laps = await counted(lab, count, input, tally);
  } finally {
    tally.stop();
    sheets.stop();
  }
  const kitFrames = kitFrame() - kitBefore;
  const mutated = tally.byTarget;
  return { name, frames: count, laps, times, callers: tally.byCaller, mutated, kitFrames, sheets: sheets.byTree };
}

/** The fight again with a party round him, hosted: a co-op run's HUD (its party frames, its notes) as his game
 *  follows it. The role and the partners are put back after. */
async function partyPhase(lab: Lab, frames: number, input: Input): Promise<Phase> {
  const was = role.current;
  role.current = 'host';
  const partners = addPartners(PARTNERS);
  try {
    return await phase(lab, 'party fight', frames, input);
  } finally {
    partners.remove();
    role.current = was;
    // (the party's frames taken off the page as a co-op game leaves: solo, the HUD's co-op pass clears them)
    updateCoopHud();
  }
}

/** The run's wave let come, its countdown ended and a foe of it up. */
async function waveUnderWay(lab: Lab): Promise<void> {
  const run = G.run;
  if (!run) throw new Error('lab: domcalls: the set-up left no run');
  lab.letWavesCome();
  run.timer = 0;
  await lab.until(() => run.phase === 'fighting', COME_FRAMES, 'domcalls: the countdown never ended');
  const foeUp = (): boolean => G.enemies.some((foe) => foe.alive && !foe.ally);
  await lab.until(foeUp, COME_FRAMES, 'domcalls: no foe of the wave came');
}

/** A phase's lines: its calls a frame by kind, its time, and its callers the most first. */
function linesOf(result: Phase, rows: number): string[] {
  const perFrame = (kind: keyof DomLap): string => (mean(result.laps.map((lap) => lap[kind]))).toFixed(1);
  const head = `${result.name}: a frame ${perFrame('query')} queries, ${perFrame('read')} reads, `
    + `${perFrame('write')} writes, ${perFrame('mutations')} mutations`;
  const time = `  main thread a frame (uncounted): mean ${mean(result.times).toFixed(2)} ms, `
    + `p90 ${quantile(result.times, 0.9).toFixed(2)} ms`;
  const sorted = [...result.callers].sort((a, b) => b[1] - a[1]).slice(0, rows);
  const callers = sorted.map(([caller, calls]) => `  ${(calls / result.frames).toFixed(1)}/frame ${caller}`);
  const changes = [...result.mutated].sort((a, b) => b[1] - a[1]).slice(0, rows)
    .map(([change, times]) => `  mutated ${times} times: ${change}`);
  return [head, time, ...callers, ...changes, ...sheetLines(result)];
}

/** The sheets that followed their page in a phase, the most frames first: one followed every frame is woken by
 *  something written every frame. */
function sheetLines(result: Phase): string[] {
  const sorted = [...result.sheets].sort((a, b) => b[1].frames - a[1].frames);
  return sorted.map(([tree, followed]) => {
    const nodes = (followed.nodes / followed.frames).toFixed(1);
    return `  sheet ${tree} followed in ${followed.frames} of ${result.frames} frames, ${nodes} nodes each`;
  });
}

/** A phase's problems: over its budgets, or no kit frame run (nothing measured). */
function problemsOf(result: Phase): string[] {
  const problems: string[] = [];
  const queries = mean(result.laps.map((lap) => lap.query));
  const reads = mean(result.laps.map((lap) => lap.read));
  const writes = mean(result.laps.map((lap) => lap.write));
  const mutations = mean(result.laps.map((lap) => lap.mutations));
  if (result.kitFrames < result.frames) {
    problems.push(`${result.name}: the kit ran ${result.kitFrames} frames of ${result.frames}: nothing measured`);
  }
  if (queries > QUERIES_A_FRAME) {
    problems.push(`${result.name}: ${queries.toFixed(1)} DOM queries a frame, over ${QUERIES_A_FRAME}`);
  }
  if (reads > READS_A_FRAME) {
    problems.push(`${result.name}: ${reads.toFixed(1)} DOM reads a frame, over ${READS_A_FRAME}`);
  }
  if (writes > WRITES_A_FRAME) {
    problems.push(`${result.name}: ${writes.toFixed(1)} DOM writes a frame, over ${WRITES_A_FRAME}`);
  }
  if (mutations > MUTATIONS_A_FRAME) {
    problems.push(`${result.name}: ${mutations.toFixed(1)} DOM mutations a frame, over ${MUTATIONS_A_FRAME}`);
  }
  return problems;
}

/** the canary's id, an element no page has */
const PLANTED_ID = 'lab-domcalls-canary';

/** the elements the canary's follower asks for a frame */
const PLANTED_ASKS = 3;

/** The canary's fault: a kit follower that asks the page for its elements every frame, as the followers did. */
function plantPoller(): () => void {
  return onFrame(() => {
    PLANTED.on = true;
    try {
      for (let ask = 0; ask < PLANTED_ASKS; ask++) document.getElementById(PLANTED_ID);
    } finally {
      PLANTED.on = false;
    }
  });
}

/** Count DOM operations made by a frame of the game. */
export async function domCalls(lab: Lab, options: DomCallsOptions): Promise<Report> {
  const frames = options.frames ?? FRAMES;
  const rows = options.rows ?? ROWS;
  const drawing = lab.drawing;
  lab.drawing = true;
  const unplant = options.canary ? plantPoller() : () => {};
  const phases: Phase[] = [];
  try {
    await lab.setup({});
    await waveUnderWay(lab);
    const half = frames / 2;
    const striking: Input = (frame) => ({ m0: frame % 40 < 20 && frame < half });
    phases.push(await phase(lab, 'fight', frames, striking));
    phases.push(await partyPhase(lab, frames, striking));
    await inVillage(lab, VILLAGE_SPOT, Math.PI);
    phases.push(await phase(lab, 'village standing', frames, () => ({})));
    phases.push(await phase(lab, 'village walking', frames, (frame) => ({ keys: frame < half ? ['w'] : ['a'] })));
  } finally {
    unplant();
    lab.drawing = drawing;
  }
  const lines = phases.flatMap((each) => linesOf(each, rows));
  const problems = phases.flatMap(problemsOf);
  if (options.canary) {
    const planted = (each: Phase): number => [...each.callers]
      .filter(([caller]) => caller.includes('canary'))
      .reduce((sum, [, calls]) => sum + calls, 0);
    const seen = phases.every((each) => planted(each) >= each.frames * PLANTED_ASKS);
    const caught = seen && phases.every((each) => problemsOf(each).some((problem) => problem.includes('queries')));
    return {
      text: [`canary: ${PLANTED_ASKS} getElementById planted a frame`, ...lines].join('\n'),
      problems: caught ? [] : ['canary: a phase missed the planted getElementById calls'],
    };
  }
  return { text: lines.join('\n'), problems };
}
