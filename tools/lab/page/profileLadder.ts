// `lab profile`'s checks of the profile's ladder (src/perf/shownLadder.ts): the frame as the browser shows it at
// several loads, each against the display's own frames and the GPU's clock. Every rung must be timed or say why
// not, the rung that sends nothing must read the display's frame, the canvas and the scene must be left the size
// they were, and its canary, a way with work in each frame that no GPU clock sees, must be shown after more of the
// display's frames and read as work outside the clock. The rungs that draw the frame again in each of the browser's
// frames must each read the GPU's clock between two of their drawings, and their canary, the page working between
// its two, must read the clock standing still that long and be told as the page's own wait, never the GPU's work.
import type { Profile, ProfileOptions } from '../../../src/perf/profiler';
import type { ShownWay } from '../../../src/perf/shownLadder';
import type { ShownLadder, ShownRung } from '../../../src/perf/shownSteps';
import { engineCanvas, rustSceneSize } from '../../../src/engine';
import { PIPELINES_ASKED, engineWorkDone } from '../../../src/engine/pipelinesAside';

type LadderModule = typeof import('../../../src/perf/shownLadder');
type StepsModule = typeof import('../../../src/perf/shownSteps');

// (found by a glob: an A/B copies this module into the other commit's tree, which may not have them)
const LADDERS = import.meta.glob<LadderModule>('../../../src/perf/shownLadder.ts', { eager: true });
const STEPS = import.meta.glob<StepsModule>('../../../src/perf/shownSteps.ts', { eager: true });
const ladders: LadderModule | undefined = Object.values(LADDERS)[0];
const steps: StepsModule | undefined = Object.values(STEPS)[0];

/** the canary's way: work in each of its frames, on the page, which the GPU's clock never sees */
const WORK_WAY = { name: 'canary: 30 ms of work a frame outside the GPU\'s clock', work: 30 };

/** the canary of the rungs drawn again: the page's own work between its two drawings, the GPU done with the first
 *  long before the second is sent */
const PAUSED_WAY = {
  name: 'canary: drawn twice, 20 ms of the page\'s work between the two',
  work: 20,
  of: 'the canary\'s canvas',
  /** how far under the page's work less the GPU's own time its clock may read (ms): the stamps' steps, a hop */
  slack: 3,
};

/** What the ladder is asked of a profile, and what it leaves to check after. */
export interface LadderAsk {
  /** the profile's options for it: its ways, and the frames it waits for (the canary's work in them) */
  options: Pick<ProfileOptions, 'ladder' | 'nextFrame'>;
  /** the canvas's and the scene's sizes before the profile */
  before: string;
  /** the pipelines asked for while each way was in place, by the way's name: what each is */
  asked: Map<string, string[]>;
}

/** `way` with the pipelines asked for while it's in place noted in `asked`, by what each is. */
function watched(way: ShownWay, asked: Map<string, string[]>): ShownWay {
  let from = 0;
  const put = (on: boolean): void => {
    if (on) from = PIPELINES_ASKED.length;
    way.put(on);
    if (!on) asked.set(way.name, PIPELINES_ASKED.slice(from).map((pipeline) => `${pipeline.kind} ${pipeline.what}`));
  };
  return { ...way, put };
}

/** The canvas's and the scene's sizes as the engine draws them now. */
function sizesNow(): string {
  const canvas = engineCanvas();
  const scene = rustSceneSize();
  return `the canvas ${canvas?.width}x${canvas?.height}, the scene ${scene.width}x${scene.height}`;
}

/** The game's ways with the canary's after them, for a profile whose frames come by `nextFrame` on `clock`; no
 *  ladder on a tree without one. */
export function ladderAsk(clock: () => number, nextFrame: () => Promise<void>): LadderAsk {
  const asked = new Map<string, string[]>();
  if (!ladders) return { options: {}, before: '', asked };
  let working = false;
  let drained = false;
  const canary: ShownWay = {
    name: WORK_WAY.name,
    put: (on) => {
      working = on;
    },
  };
  const worked = async (): Promise<void> => {
    // (the canary drawn twice: its frame's first drawing sent to a GPU done with the frame before's second, which the
    // canary's own work sends late. Sent while the GPU was still at that, it began late, and the clock's stand from
    // its end to the second's start read that much short of the page's work: 9.0 ms between two sent 21.8 ms apart,
    // each 7.2 ms of the GPU's time, #1229)
    if (drained) await engineWorkDone();
    await nextFrame();
    if (!working) return;
    const end = clock() + WORK_WAY.work;
    while (clock() < end) {
      // (the page's own work in the frame, as the browser's would be)
    }
  };
  const paused: ShownWay = {
    name: PAUSED_WAY.name,
    put: (on) => {
      drained = on;
    },
    again: { draws: 2, of: PAUSED_WAY.of },
    pause: () => {
      const end = clock() + PAUSED_WAY.work;
      while (clock() < end) {
        // (the page's own work between two drawings)
      }
    },
  };
  const ways = ladders.shownWays().map((way) => watched(way, asked));
  return { options: { ladder: [...ways, canary, paused], nextFrame: worked }, before: sizesNow(), asked };
}

/** A rung's count of the display's frames it was shown after in most of its frames (0: none). */
const mostly = (rung: ShownRung): number => rung.steps[0]?.[0] ?? 0;

/** The problems of the rungs themselves: each timed whole or said why not, a drawn one with its GPU's time. */
function rungProblems(ladder: ShownLadder, frames: number): string[] {
  const problems: string[] = [];
  for (const rung of ladder.rungs) {
    if (rung.lost) continue;
    if (rung.frames !== frames) problems.push(`ladder: "${rung.name}" timed over ${rung.frames} frames of ${frames}`);
    if (!(rung.frame > 0)) problems.push(`ladder: "${rung.name}" read ${rung.frame} ms a frame`);
  }
  const unread = ladder.rungs.filter((rung) => !rung.lost && rung.again && !rung.between);
  problems.push(...unread.map((rung) => `ladder: "${rung.name}" read no two drawings of one frame by the GPU's clock`));
  const untimed = ladder.rungs.filter((rung) => !rung.lost && rung.gpu === null).map((rung) => rung.name);
  // (the first sends nothing, so the GPU's clock has nothing of its to time)
  const drawnUntimed = untimed.filter((name) => name !== ladder.rungs[0].name);
  if (drawnUntimed.length) problems.push(`ladder: no GPU time for ${drawnUntimed.join('; ')}`);
  return problems;
}

/** The canary's problems: its work must show as more of the display's frames than the frame as it is, and as work
 *  outside the GPU's clock where the frame without it shows none. */
function canaryProblems(ladder: ShownLadder): string[] {
  if (!steps) return [];
  const canary = ladder.rungs.find((rung) => rung.name === WORK_WAY.name);
  const whole = ladder.rungs.find((rung) => rung.name === AS_IT_IS);
  if (!canary || canary.lost || !whole) return ['ladder canary: its way was never timed'];
  const problems: string[] = [];
  if (!(mostly(canary) > mostly(whole))) {
    problems.push(`ladder canary: ${WORK_WAY.work} ms of work a frame shown after ${mostly(canary)} of the display's `
      + `frames, the frame without it after ${mostly(whole)}`);
  }
  const without = steps.outsideOf({ ...ladder, rungs: ladder.rungs.filter((rung) => rung !== canary) });
  // (the canary drawn again has no say in the intervals' bound: `outsideOf` leaves such rungs out)
  const withIt = steps.outsideOf(ladder);
  const seen = withIt.atLeast !== null && withIt.atLeast > (without.atLeast ?? 0);
  if (!seen) {
    problems.push(`ladder canary: its work read as at least ${withIt.atLeast} ms outside the GPU's clock, `
      + `${without.atLeast} without it`);
  }
  return problems;
}

/** The problems of the canary drawn again: with the page working between its two drawings the GPU's clock must
 *  stand still for about that long less its own time, and the reading must be told as the page's wait. */
function pausedProblems(ladder: ShownLadder): string[] {
  if (!steps) return [];
  const paused = ladder.rungs.find((rung) => rung.name === PAUSED_WAY.name);
  if (!paused || paused.lost || !paused.between || paused.gpu === null) {
    return ['ladder canary: its way drawn twice was never read between its drawings'];
  }
  const problems: string[] = [];
  const { still, sent } = paused.between;
  if (sent < PAUSED_WAY.work) {
    problems.push(`ladder canary: its two drawings were sent ${sent.toFixed(1)} ms apart, under its work`);
  }
  // (a GPU slower than the canary's work is still at the first as the second reaches it: nothing to catch there)
  if (paused.gpu >= PAUSED_WAY.work) return problems;
  // (the first drawing begun as it's sent, to a GPU done with the frames before: `drained` in `ladderAsk`)
  const least = sent - paused.gpu - PAUSED_WAY.slack;
  if (!(still >= least)) {
    problems.push(`ladder canary: the GPU's clock stood still ${still.toFixed(1)} ms between two drawings sent `
      + `${sent.toFixed(1)} ms apart, each ${paused.gpu.toFixed(1)} ms of its time`);
  }
  const told = steps.unseenOf(ladder).find((found) => found.of === PAUSED_WAY.of);
  if (!told || told.unseen !== null) {
    problems.push(
      `ladder canary: the page's wait between its drawings read as ${told?.unseen} ms of the GPU's own work`
    );
  }
  return problems;
}

/** The pipelines the ladder's ways made: a way that draws in one pass makes its own, once, as the profile's part
 *  that takes the depth drawn first out does. */
export function ladderMade(found: Profile): number {
  const rungs = found.ladder?.rungs ?? [];
  return rungs.reduce((sum, rung) => sum + (rung.made ?? 0), 0);
}

/** `found` with its ladder as a player's profile has it, the canary's rung out: for the report's lines. */
export function asPlayed(found: Profile): Profile {
  if (!found.ladder) return found;
  const canaries = [WORK_WAY.name, PAUSED_WAY.name];
  const rungs = found.ladder.rungs.filter((rung) => !canaries.includes(rung.name));
  return { ...found, ladder: { ...found.ladder, rungs } };
}

/** the start of the names of the ways that draw the frame as it is: none may make a pipeline */
const AS_IT_IS = 'the frame as it is';

/** The problems of what the ways made: a way that draws the frame as it is must make no pipeline of its own. */
function madeProblems(ladder: ShownLadder, asked: Map<string, string[]>): string[] {
  const making = ladder.rungs.filter((rung) => rung.name.startsWith(AS_IT_IS) && (rung.made ?? 0) > 0);
  return making.map((rung) => {
    const what = (asked.get(rung.name) ?? []).join('; ');
    return `ladder: "${rung.name}" made ${rung.made} pipelines, another way of drawing: ${what}`;
  });
}

/** The ladder's problems in `found`, a profile asked by `ask`. */
export function ladderProblems(found: Profile, ask: LadderAsk): string[] {
  if (!ladders) return [];
  const ladder = found.ladder;
  if (!ladder) return ['ladder: the profile has none'];
  const problems = rungProblems(ladder, ladders.LADDER_TURNS.frames);
  if (!(ladder.step > 0)) problems.push('ladder: the display\'s frame read 0 ms');
  const nothing = ladder.rungs[0];
  if (mostly(nothing) !== 1) {
    problems.push(`ladder: with nothing sent, a frame shown after ${mostly(nothing)} of the display's frames`);
  }
  const lost = ladder.rungs.filter((rung) => rung.lost);
  problems.push(...lost.map((rung) => `ladder: "${rung.name}" not timed (${rung.lost})`));
  const after = sizesNow();
  if (after !== ask.before) problems.push(`ladder: left ${after}, where it was ${ask.before}`);
  problems.push(...madeProblems(ladder, ask.asked));
  problems.push(...canaryProblems(ladder));
  problems.push(...pausedProblems(ladder));
  return problems;
}
