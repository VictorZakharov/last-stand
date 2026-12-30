// `lab guidewalk`'s rapid clicks: a section's entries clicked one a frame, as a player clicks through the foes without
// waiting for a page to show (from play: "if I speed click on foes in guide.... without waiting to load... it lags a
// few seconds for the last one"). Every frame of it is held to 144 a second, and the last entry's page to be made
// within the frames a page is given after its own click: the pages clicked past are left behind, never made.
import type { Lab, PagePoint } from './lab';
import { staleLooks } from './sentLooks';
import { middleOf } from './lab';
import { stillMaking } from '../../../src/ui/kit/drawn';
import { portraitMade, type Who } from '../../../src/ui/guide/portraits';
import { allInGuide, guideWords, inGuide, WAITED_FRAME_MS } from './guideShown';

/** A frame's time (ms), as `guideWalk.ts` takes it: its step and the layout it left, and its parts over a ms. */
export interface RapidFrame { stepped: number; laid: number; parts: string }

/** How the clicks come: one a frame through the entries once, or every `everyMs` of the browser's time for
 *  `forMs`, round the entries again as they run out (a player's pace: from play, 5 a second for 2 to 3 s, "fast
 *  clicks in guide still freeze eventually", where one a frame through the foes once passed). */
export interface ClickPace { everyMs: number; forMs: number }

/** Clicks faster than frames: `clicks` of them between two frames, round the entries `rounds` times (a player's
 *  clicks on a slow frame, or a mouse whose clicks come between two of the game's frames: from play, a page settled
 *  with its words gone, where one a frame left none so). */
export interface ClickBurst { clicks: number; rounds: number }

/** What the rapid clicks cost. */
export interface RapidClicks {
  /** what was clicked through (a section's name, and whether its pictures were made first) */
  name: string;
  /** the clicks made, one a frame or at a pace (`ClickPace`) */
  clicked: number;
  /** the pace they came at, none for one a frame */
  pace?: ClickPace;
  /** several a frame, if so */
  burst?: ClickBurst;
  /** the texts on the guide once its last page was made, and those whose look in the engine isn't theirs */
  texts: number;
  stale: string[];
  /** each frame from the first click till the last entry's page was made (ms), and its parts */
  frames: number[];
  parts: string[];
  /** the frames after the last click till its page was made (Infinity: never, within `MOST_FRAMES`) */
  madeIn: number;
  /** the browser's time from the last click till its page was made (ms) */
  madeMs: number;
  /** the browser's time from the last click till its own picture was made (ms; Infinity: not in `PICTURE_MS`) */
  pictureMs: number;
}

/** the longest the last entry's picture is waited for (ms, the browser's clock), and the most a player waits for
 *  it after his last click */
const PICTURE_MS = 10000;
const PICTURE_WAIT_MS = 500;

/** the most frames the last page is waited for */
const MOST_FRAMES = 600;

/** The browser's own clock (ms): the page's `performance.now` is the lab's. */
const realNow = (): number => window.__labClock.realNow();

/** The entries of the open section whose middles lie on the screen, in the list's order: those a mouse reaches
 *  without scrolling. */
function entriesOnScreen(): HTMLElement[] {
  const entries = allInGuide('[data-ge]');
  return entries.filter((entry) => {
    const at = middleOf(entry);
    return at.x > 0 && at.y > 0 && at.x < innerWidth && at.y < innerHeight;
  });
}

/** Whether the entry `id` is the one marked and its page made whole. */
function shownWhole(id: string): boolean {
  const marked = inGuide('.gd-entry.active')?.dataset.ge;
  return marked === id && guideWords() !== '' && !stillMaking();
}

/** The open section's entries on the screen clicked one a frame, or at `pace` (`frame` steps and times one), then
 *  frames till the last one's page is made. */
export async function rapidClicks(
  lab: Lab, name: string, frame: () => Promise<RapidFrame>, pace?: ClickPace, burst?: ClickBurst,
): Promise<RapidClicks> {
  const entries = entriesOnScreen();
  if (entries.length < 2) throw new Error(`lab: guidewalk: ${entries.length} entries on the screen to click through`);
  const points = entries.map((entry) => middleOf(entry));
  const frames: number[] = [];
  const parts: string[] = [];
  const timed = async (): Promise<void> => {
    const time = await frame();
    frames.push(time.stepped + time.laid);
    parts.push(time.parts);
  };
  const clicked = burst
    ? await clickInBursts(lab, points, burst, timed)
    : pace ? await clickPaced(lab, points, pace, timed) : await clickEachFrame(lab, points, timed);
  const last = entries[(clicked - 1) % entries.length].dataset.ge!;
  const lastAt = realNow();
  let madeIn = Infinity;
  for (let after = 1; after <= MOST_FRAMES; after++) {
    if (shownWhole(last)) {
      madeIn = after - 1;
      break;
    }
    await timed();
  }
  const madeMs = realNow() - lastAt;
  // (its own picture, with every frame of the wait for it held to a frame too)
  while (!portraitMade(last as Who) && realNow() - lastAt < PICTURE_MS) await timed();
  const pictureMs = portraitMade(last as Who) ? realNow() - lastAt : Infinity;
  const { texts, stale } = staleLooks('#guide');
  return { name, clicked, pace, burst, frames, parts, madeIn, madeMs, pictureMs, texts, stale };
}

/** `points` clicked `burst.clicks` at a time with no frame between, a frame drawn after each such run, round them
 *  `burst.rounds` times: how many clicks. */
async function clickInBursts(
  lab: Lab, points: PagePoint[], burst: ClickBurst, timed: () => Promise<void>,
): Promise<number> {
  const total = points.length * burst.rounds;
  let clicked = 0;
  while (clicked < total) {
    for (let run = 0; run < burst.clicks && clicked < total; run++) {
      await lab.click(points[clicked % points.length]);
      clicked++;
    }
    await timed();
  }
  return clicked;
}

/** `points` clicked one a frame, each frame timed: how many. */
async function clickEachFrame(lab: Lab, points: PagePoint[], timed: () => Promise<void>): Promise<number> {
  for (const at of points) {
    await lab.click(at);
    await timed();
  }
  return points.length;
}

/** `points` clicked in turn every `pace.everyMs` of the browser's time for `pace.forMs`, round them again as they
 *  run out, every frame between drawn and timed: how many clicks. */
async function clickPaced(lab: Lab, points: PagePoint[], pace: ClickPace, timed: () => Promise<void>): Promise<number> {
  const began = realNow();
  let clicked = 0;
  while (realNow() - began < pace.forMs) {
    if (realNow() - began >= clicked * pace.everyMs) {
      await lab.click(points[clicked % points.length]);
      clicked++;
    }
    await timed();
  }
  return clicked;
}

/** A time in ms, as a line says it. */
const ms = (time: number): string => `${time.toFixed(1)} ms`;

/** The rapid clicks' line: what was clicked, the slowest frame, and when the last page was made. */
export function rapidLine(rapid: RapidClicks): string {
  const slowest = rapid.frames.indexOf(Math.max(...rapid.frames));
  const made = Number.isFinite(rapid.madeIn)
    ? `the last page made ${rapid.madeIn} frames after its click (${ms(rapid.madeMs)})`
    : `the last page not made in ${MOST_FRAMES} frames (${ms(rapid.madeMs)})`;
  const over = rapid.frames.filter((time) => time > 1000 / 144).length;
  const picture = Number.isFinite(rapid.pictureMs)
    ? `its picture made ${ms(rapid.pictureMs)} after its click`
    : `its picture not made in ${PICTURE_MS / 1000} s`;
  const how = rapid.burst
    ? `${rapid.clicked} clicks, ${rapid.burst.clicks} between two frames`
    : rapid.pace
    ? `${rapid.clicked} clicks, one every ${rapid.pace.everyMs} ms for ${rapid.pace.forMs / 1000} s`
    : `${rapid.clicked} entries one a frame`;
  const looks = rapid.stale.length
    ? `${rapid.stale.length} of ${rapid.texts} texts' looks in the engine not theirs (${rapid.stale.join(', ')})`
    : `every one of ${rapid.texts} texts' looks in the engine theirs`;
  return `rapid clicks, ${rapid.name}: ${how}; ${made}; ${picture}; ${looks}; slowest frame `
    + `${ms(rapid.frames[slowest])} (frame ${slowest + 1} of ${rapid.frames.length}: ${rapid.parts[slowest]}); `
    + `${over} frames over 6.94 ms`;
}

/** The rapid clicks' problems: a frame too long while a page is waited for, or the last page made later than
 *  `madeFrames`. */
export function rapidProblems(rapid: RapidClicks, madeFrames: number): string[] {
  const slow = rapid.frames.some((time) => time > WAITED_FRAME_MS);
  const late = rapid.madeIn > madeFrames || rapid.pictureMs > PICTURE_WAIT_MS;
  return slow || late || rapid.stale.length ? [rapidLine(rapid)] : [];
}
