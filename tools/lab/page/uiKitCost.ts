// `lab ui --cost`: what the UI kit's screens cost the main thread each frame in a state, by the browser's own clock
// (the lab's fixed clock stands still). Each frame the kit runs its ticks (`frameTicks` in src/ui/kit/panel.ts):
// every screen drawn as a style sheet follows its page element, node by node (its key, its rules, the sizes sent
// where they changed), and each panel of code its own. Two times: standing still (a screen follows only when what it
// reads changes, src/ui/kit/sheetDirty.ts, so its ticks do next to nothing), and every screen told to follow again
// each round (a frame after a change: its every node keyed, matched and compared again, sending nothing new). Its
// canary plants a tick that waits a known time, which the measure must count.
import type { Found } from './uiKit';
import { describe } from './uiKit';
import type { Lab } from './lab';
import { drawEveryFrame } from './lab';

/** The kit's ticks and its count of panels, where the tree has the kit's frame loop (main's side may not). */
interface KitFrames {
  frameTicks: () => ReadonlySet<() => void>;
  panelCount: () => number;
}
const KIT = Object.values(import.meta.glob<KitFrames>('../../../src/ui/kit/panel.ts', { eager: true }))[0];
/** Every screen told to follow its element again, where the tree has screens that follow only when told. */
interface KitDirty {
  followAll: () => void;
}
const DIRTY = Object.values(import.meta.glob<KitDirty>('../../../src/ui/kit/sheetDirty.ts', { eager: true }))[0];
/** The frames a paused game left as drawn, where the tree leaves any so (src/core/stillFrame.ts). */
interface StillFrames {
  stillCount: { kept: number; why: string };
}
/** The panel the kit draws for an element, where the tree has the kit's presses (an A/B's older commit may not). */
interface KitPress {
  drawnFor: (element: Element) => { id: number } | null;
}
const PRESS = Object.values(import.meta.glob<KitPress>('../../../src/ui/kit/press.ts', { eager: true }))[0];

/** `why` with each panel it names (`panel 1060`) named by the element it's drawn for, with its classes. */
function panelsNamed(why: string): string {
  return why.replace(/panel (d+)/g, (said, id: string) => {
    const element = elementOfPanel(Number(id));
    if (!element) return said;
    return `panel ${id} (${describe(element)}.${[...element.classList].join('.')})`;
  });
}

/** The page's element the kit draws panel `id` for, if any. */
function elementOfPanel(id: number): Element | null {
  if (!PRESS) return null;
  for (const element of document.querySelectorAll('body *')) {
    if (PRESS.drawnFor(element)?.id === id) return element;
  }
  return null;
}

const STILL = Object.values(import.meta.glob<StillFrames>('../../../src/core/stillFrame.ts', { eager: true }))[0];

/** the rounds of every tick timed, after the warm-up rounds left untimed (the JIT's first compiles) */
const ROUNDS = 60;
const WARM_ROUNDS = 10;
/** what the canary's planted tick waits each round (ms), and how much of it the measure must count */
const CANARY_MS = 3;
const CANARY_COUNTED = 0.8;

/** The browser's own clock (ms), as the lab gives it. */
const realNow = (): number => window.__labClock.realNow();

/** A tick that does nothing but wait `ms` (the canary's). */
const waiting = (ms: number) => (): void => {
  const until = realNow() + ms;
  while (realNow() < until) { /* waiting */ }
};

/** Every tick run once, every screen told to follow again first where `whole`. */
function runTicks(ticks: ReadonlySet<() => void>, whole: boolean): void {
  if (whole) DIRTY?.followAll();
  for (const tick of ticks) tick();
}

/** The kit's ticks' time a frame (ms): the fastest of `ROUNDS` rounds, each every tick run once (the median
 *  wandered by a millisecond on a shared PC, and the canary's wait went unseen in a state of 6 ms). */
function frameCost(ticks: ReadonlySet<() => void>, whole: boolean): number {
  for (let round = 0; round < WARM_ROUNDS; round++) runTicks(ticks, whole);
  const times: number[] = [];
  for (let round = 0; round < ROUNDS; round++) {
    const began = realNow();
    runTicks(ticks, whole);
    times.push(realNow() - began);
  }
  return Math.min(...times);
}

/** the frames a state's whole frame is timed over, and the most its median may take here (ms, the browser's clock):
 *  144 a second on the owner's 4070 Ti, the lobby alone 6.6 ms: "it should fail on screens below 144 FPS, on this
 *  hardware" */
const WHOLE_FRAMES = 30;
const WHOLE_MOST = 1000 / 144;
/** the reasons a frame was drawn said at most */
const WHYS_SAID = 4;

/**
 * The state's whole frame as it stands, by the browser's clock: the game's update, the kit's ticks, the panels'
 * texts painted, the engine's draw, each step of the lab one frame (from play: "the whole thing appears to be running
 * at 5 FPS when its open", "pls ensure maximum FPS on all UI screens"). A median over `WHOLE_MOST` is a problem.
 */
export async function wholeFrames(lab: Lab, state: string): Promise<Found> {
  const times: number[] = [];
  const keptBefore = STILL?.stillCount.kept ?? 0;
  /** why the frames drawn were drawn, each said once */
  const whys = new Set<string>();
  if (STILL) STILL.stillCount.why = '';
  // (the page's time passes as a player's does: on the lab's clock, standing still, work given a share of a frame,
  //  the guide's portraits, ran to its count of pieces every frame and the guide's read 19 ms where a player's is 5)
  window.__labClock.flow(true);
  drawEveryFrame(false);
  try {
    for (let frame = 0; frame < WHOLE_FRAMES; frame++) {
      const began = realNow();
      await lab.step(1);
      times.push(realNow() - began);
      if (STILL?.stillCount.why) whys.add(panelsNamed(STILL.stillCount.why));
    }
  } finally {
    window.__labClock.flow(false);
    drawEveryFrame(true);
  }
  times.sort((a, b) => a - b);
  const median = times[times.length >> 1];
  const most = times[times.length - 1];
  const lines = [`  the whole frame: ${median.toFixed(1)} ms (the median of ${WHOLE_FRAMES}), ${most.toFixed(1)} most`];
  if (STILL) {
    const kept = STILL.stillCount.kept - keptBefore;
    const said = [...whys].slice(0, WHYS_SAID).join('; ');
    const why = kept < WHOLE_FRAMES && said ? `, drawn because ${said}` : '';
    lines.push(`  kept as drawn: ${kept} of ${WHOLE_FRAMES} frames${why}`);
  }
  const problems =
    median > WHOLE_MOST
      ? [`${state}: its frame ${median.toFixed(1)} ms (${WHOLE_MOST.toFixed(2)} at most, 144 a second)`]
      : [];
  return { lines, problems };
}

/** The state's cost a frame in the kit, as a line; with the canary, the planted wait counted, or a problem. */
export function kitCost(state: string, canary: boolean): Found {
  if (!KIT?.frameTicks) return { lines: ['  the kit\'s frame: none here (no UI kit)'], problems: [] };
  const ticks = KIT.frameTicks();
  const cost = frameCost(ticks, false);
  const whole = frameCost(ticks, true);
  const lines = [`  the kit's frame: ${cost.toFixed(2)} ms of the main thread standing still, ${whole.toFixed(2)} `
    + `with every screen followed again (${ticks.size} ticks, ${KIT.panelCount()} panels)`];
  if (!canary) return { lines, problems: [] };
  const planted = waiting(CANARY_MS);
  const all = new Set([...ticks, planted]);
  const withCanary = frameCost(all, false);
  const counted = withCanary - cost >= CANARY_MS * CANARY_COUNTED;
  lines.push(`  canary: a tick waiting ${CANARY_MS} ms ${counted ? 'counted' : 'went uncounted'}`);
  const problems = counted ? [] : [`${state}: the kit's cost missed a tick waiting ${CANARY_MS} ms`];
  return { lines, problems };
}
