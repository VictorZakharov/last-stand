// `lab guidewalk --clicks`: how long a click in the guide takes to show what it asks for (from play, of a page made
// anew at every click: "our goal is <20ms", "smooth as butter", "page swap cannot cost more than 0.1ms"). The guide
// opens by G with its pictures made, as they stand some seconds after, and is clicked round twice by the browser's
// clock: as a mouse does, over each control a moment before its press, and as a finger does, straight on it; the
// button held as long as a hand holds it. Each click is timed from its own event to the end of the frame its page is
// drawn in. Then the swap alone, between two pages that stand ready, and what the pages kept hold of the label atlas,
// given back as the guide closes. Its canary, `unready`, lets every page kept go at each click, so each is made as
// it's waited for.
import type { Lab } from './lab';
import { middleOf } from './lab';
import { allInGuide, guideWords, TURNING } from './guideShown';
import * as portraits from '../../../src/ui/guide/portraits';
import type { Spot } from '../../../src/ui/guide/entries';
import { closeGuide } from '../../../src/ui/guide/index';
import { stillMaking } from '../../../src/ui/kit/drawn';
import { atlasSide } from '../../../src/ui/overlay/atlas';
import { Label } from '../../../src/ui/overlay/layer';
import { lastFrameParts } from '../../../src/perf/frameParts';
import { engineCanvas } from '../../../src/engine/index';

/** the longest a click may take to show what it asks for (ms), and how many of a round may take longer: a click far
 *  down a list it was never near waits for its page's making */
const SHOWN_MS = 20;
const LATE_ALLOWED = 2;
/** the most the swap of two pages that stand ready may cost (ms) */
const SWAP_MS = 0.1;
/** the swaps it's averaged over, there and back */
const SWAPS = 200;
/** how long a mouse is over a control before its press, how long the button is held, and how long the page a click
 *  showed is looked at before the next (ms) */
const HOVER_MS = 150;
const HELD_MS = 80;
const LOOKED_MS = 250;
/** the longest the pictures are given before the first click, and a click's page (ms) */
const PICTURES_MS = 30000;
const GIVEN_UP_MS = 3000;
/** the frames read at rest, and those run after the guide closes */
const REST_FRAMES = 40;
const CLOSED_FRAMES = 60;
/** the slowest frames listed, and the least of a part named in one (ms) */
const LISTED = 12;
const PART_MS = 0.5;
/** the letters said of a label's key */
const ABOUT = 60;
/** a frame at 144 a second, and one the player sees the game stop for (ms) */
const FRAME_MS = 1000 / 144;
const FREEZE_MS = 60;
/** how much larger than it was the atlas may stay once the guide is shut (px a side) */
const ATLAS_LEFT = 512;
const MP = 1e6;

/** A control of the guide clicked: the attribute that names it, and which of those shown (or the first not chosen, as
 *  where there are fewer: the hero played is listed first, and the ranger has two ways). */
interface Step { by: 'gs' | 'ge' | 'gw' | 'gp'; at: number | 'other' }

/** The clicks of a round: down the foes, to the bosses, round the heroes, their ways and cards, and back. */
const WALK: Step[] = [
  { by: 'ge', at: 2 }, { by: 'ge', at: 3 }, { by: 'ge', at: 8 }, { by: 'gs', at: 1 }, { by: 'ge', at: 1 },
  { by: 'gs', at: 2 }, { by: 'gw', at: 'other' }, { by: 'gw', at: 2 }, { by: 'gp', at: 5 }, { by: 'gp', at: 6 },
  { by: 'ge', at: 1 }, { by: 'gw', at: 'other' }, { by: 'ge', at: 2 }, { by: 'gw', at: 'other' }, { by: 'ge', at: 0 },
  { by: 'gs', at: 3 }, { by: 'ge', at: 1 }, { by: 'gs', at: 0 },
];

/** What the rounds are run with: the lab, a frame of the game's timed (ms), G pressed till the guide shows (its
 *  slowest frame), and the canary. */
export interface ClicksBy { lab: Lab; frame: () => Promise<number>; open: () => Promise<number>; unready: boolean }

/** One click and what it cost (ms). */
interface Clicked { name: string; ms: number; handlers: number; slowest: number }

/** What the clicks cost. */
export interface ClickRounds {
  picturesMs: number;
  rest: number[];
  rounds: { name: string; clicks: Clicked[] }[];
  /** the slowest frames of the rounds, each said with its parts */
  slowest: { ms: number; said: string }[];
  over: { count: number; of: number };
  /** the swap of two pages that stand ready (ms; null where the commit makes a page at each click) */
  swap: number | null;
  held: { pages: number; px: number; most: number } | null;
  atlas: { before: number; most: number; closed: number };
  /** opened again by G on the section it was left at: its page whole (ms), and the slowest frame till it was */
  opened: { ms: number; slowest: number };
}

const realNow = (): number => window.__labClock.realNow();

/** The guide's controls named by `attribute` on the page shown. */
const controls = (attribute: string): HTMLElement[] => allInGuide(`[data-${attribute}]`);

/** The control `step` clicks; an error where the page shown has none. */
function controlOf({ by, at }: Step): HTMLElement {
  const shown = controls(by);
  const found = (at === 'other' ? null : shown[at]) ?? shown.find((each) => !each.classList.contains('active'));
  if (!found) throw new Error(`lab: no control ${at} of the ${shown.length} [data-${by}] shown in the guide`);
  return found;
}

/** Whether the page asked for by `attribute`'s control `value` is the one drawn. */
function shows(attribute: string, value: string): boolean {
  const chosen = controls(attribute).some((each) =>
    each.getAttribute(`data-${attribute}`) === value && each.classList.contains('active'));
  // (where a page is made at each click, its control is marked at once and the last page drawn till it's made)
  return chosen && (TURNING !== undefined || !stillMaking());
}

/** The clicks of a page's own time: when the last came, and its handlers' cost, from the window's capture to its
 *  bubble. */
class ClickClock {
  at = 0;
  handlers = 0;
  private readonly start = (): void => { this.at = realNow(); };
  private readonly end = (): void => { this.handlers = realNow() - this.at; };

  constructor() {
    window.addEventListener('click', this.start, true);
    window.addEventListener('click', this.end);
  }

  stop(): void {
    window.removeEventListener('click', this.start, true);
    window.removeEventListener('click', this.end);
  }
}

/** Every label painted, timed by the browser's clock: the longest since it was last asked for. */
class PaintClock {
  private longest = { about: '', ms: 0 };
  private readonly paint = Label.prototype.paint;

  constructor() {
    const clock = this;
    Label.prototype.paint = function timed(this: Label, ratio: number): void {
      const began = realNow();
      clock.paint.call(this, ratio);
      const ms = realNow() - began;
      if (ms > clock.longest.ms) clock.longest = { about: this.about, ms };
    };
  }

  take(): string {
    const { about, ms } = this.longest;
    this.longest = { about: '', ms: 0 };
    return ms > PART_MS ? `; the longest painted ${ms.toFixed(1)}, ${about.slice(0, ABOUT)}` : '';
  }

  stop(): void {
    Label.prototype.paint = this.paint;
  }
}

/** The rounds' frames, each timed, the slowest kept with their parts. */
class Frames {
  readonly slowest: ClickRounds['slowest'] = [];
  count = 0;
  over = 0;
  private readonly by: ClicksBy;
  private readonly paints: PaintClock | null;

  constructor(by: ClicksBy, paints: PaintClock | null = null) {
    this.by = by;
    this.paints = paints;
  }

  /** A frame run and timed, `during` what (ms). */
  async one(during: string): Promise<number> {
    const side = atlasSide();
    this.paints?.take();
    const ms = await this.by.frame();
    this.count++;
    if (ms <= FRAME_MS) return ms;
    // (marked for the browser's own trace: `node/freezes.mjs`)
    if (ms > FREEZE_MS) console.timeStamp(`lab froze ${ms.toFixed(1)}`);
    this.over++;
    const parts = lastFrameParts().filter((part) => part.ms > PART_MS)
      .map((part) => `${part.name.replace('render: ', '')} ${part.ms.toFixed(1)}`).join(', ');
    const grew = atlasSide() === side ? '' : `; the atlas ${side} to ${atlasSide()} px a side`;
    this.slowest.push({ ms, said: `${ms.toFixed(1)} ms, ${during} (${parts}${this.paints?.take() ?? ''}${grew})` });
    this.slowest.sort((one, other) => other.ms - one.ms);
    this.slowest.length = Math.min(this.slowest.length, LISTED);
    return ms;
  }

  /** Frames run for `ms`; the slowest. */
  async through(ms: number, during: string): Promise<number> {
    const began = realNow();
    let slowest = 0;
    while (realNow() - began < ms) slowest = Math.max(slowest, await this.one(during));
    return slowest;
  }
}

/** `step`'s control clicked as a hand does and waited for till its page is drawn. */
async function clicked(by: ClicksBy, step: Step, hovers: boolean, clock: ClickClock, frames: Frames): Promise<Clicked> {
  const control = controlOf(step);
  const value = control.getAttribute(`data-${step.by}`)!;
  const at = middleOf(control);
  let slowest = 0;
  if (hovers) {
    await by.lab.mouseTo(at);
    slowest = await frames.through(HOVER_MS, `over ${value}`);
  }
  await by.lab.mouseDown(at);
  slowest = Math.max(slowest, await frames.through(HELD_MS, `${value} pressed`));
  if (by.unready) TURNING?.letGoOthers();
  await by.lab.mouseUp(at);
  const { handlers } = clock;
  let ms = Infinity;
  do {
    slowest = Math.max(slowest, await frames.one(`${value} clicked`));
    if (shows(step.by, value)) ms = realNow() - clock.at;
  } while (ms === Infinity && realNow() - clock.at < GIVEN_UP_MS);
  slowest = Math.max(slowest, await frames.through(LOOKED_MS, `after ${value}`));
  return { name: value, ms, handlers, slowest };
}

/** The swap alone: two pages that stand ready turned from one to the other, over and over (ms each). */
async function swapCost(frames: Frames): Promise<number | null> {
  if (!TURNING) return null;
  const home = TURNING.shownSpot()!;
  const other: Spot = { ...home, entry: controls('ge')[1].dataset.ge! };
  // (the other's page made, and both drawn once: a turn's own frame finishes it)
  TURNING.turnTo(other);
  await frames.through(LOOKED_MS, 'the swap made ready');
  TURNING.turnTo(home);
  await frames.through(LOOKED_MS, 'the swap made ready');
  const began = realNow();
  for (let turn = 0; turn < SWAPS; turn++) {
    TURNING.turnTo(other);
    if (TURNING.shownSpot() !== other) throw new Error('lab: a page kept ready was not turned to at once');
    TURNING.turnTo(home);
  }
  const each = (realNow() - began) / (2 * SWAPS);
  await frames.one('the swaps drawn');
  return each;
}

/** The guide opened by G, timed from the key till its page is drawn whole. */
async function openedAgain(by: ClicksBy): Promise<ClickRounds['opened']> {
  let at = 0;
  const pressed = (): void => { at ||= realNow(); };
  window.addEventListener('keydown', pressed, true);
  try {
    let slowest = await by.open();
    while (!guideWords() || stillMaking()) {
      slowest = Math.max(slowest, await by.frame());
      if (realNow() - at > GIVEN_UP_MS) return { ms: Infinity, slowest };
    }
    return { ms: realNow() - at, slowest };
  } finally {
    window.removeEventListener('keydown', pressed, true);
  }
}

/** The guide's pictures made, each hero's large ones too where the commit makes them ahead; how long they took (ms). */
async function picturesMade(frame: () => Promise<number>): Promise<number> {
  const began = realNow();
  const left = (): number => portraits.portraitsLeft().length + (portraits.portraitsPending?.() ?? []).length;
  do await frame(); while (left() && realNow() - began < PICTURES_MS);
  return realNow() - began;
}

/** The guide, opened by G, clicked round by a mouse and by a finger's way, then shut. */
export async function clickRounds(by: ClicksBy): Promise<ClickRounds> {
  const before = atlasSide();
  const picturesMs = await picturesMade(by.frame);
  await new Frames(by).through(LOOKED_MS * 4, 'the pages near made');
  const rest: number[] = [];
  while (rest.length < REST_FRAMES) rest.push(await by.frame());
  const paints = new PaintClock();
  const frames = new Frames(by, paints);
  const clock = new ClickClock();
  const rounds: ClickRounds['rounds'] = [];
  let most = atlasSide();
  try {
    for (const hovers of [true, false]) {
      const clicks: Clicked[] = [];
      for (const step of WALK) {
        clicks.push(await clicked(by, step, hovers, clock, frames));
        most = Math.max(most, atlasSide());
      }
      rounds.push({ name: hovers ? 'over each control first' : 'straight on each', clicks });
    }
  } finally {
    clock.stop();
    paints.stop();
  }
  const over = { count: frames.over, of: frames.count };
  const slowest = [...frames.slowest];
  const canvas = engineCanvas()!;
  const kept = TURNING?.pagesHeld();
  const held = kept ? { pages: kept.length, px: kept.reduce((sum, { px }) => sum + px, 0),
    most: TURNING!.mostHeld(canvas.width * canvas.height) } : null;
  const swap = by.unready ? null : await swapCost(frames);
  closeGuide();
  for (let frame = 0; frame < CLOSED_FRAMES; frame++) await by.frame();
  const atlas = { before, most, closed: atlasSide() };
  const opened = await openedAgain(by);
  return { picturesMs, rest, rounds, slowest, over, swap, held, atlas, opened };
}

/** The middle of `values`, and the largest. */
function spread(values: number[]): string {
  const sorted = [...values].sort((one, other) => one - other);
  const middle = sorted[sorted.length >> 1];
  return `${middle.toFixed(1)} ms at the middle, ${sorted[sorted.length - 1].toFixed(1)} at most`;
}

/** What the clicks cost, in lines, and what's wrong with it. */
export function clickRoundsReport(found: ClickRounds): { lines: string[]; problems: string[] } {
  const { picturesMs, rest, rounds, slowest, over, swap, held, atlas, opened } = found;
  const lines = [`every picture made ${(picturesMs / 1000).toFixed(1)} s after G`,
    `a frame of the page standing: ${spread(rest)}`];
  const problems: string[] = [];
  for (const { name, clicks } of rounds) {
    const late = clicks.filter(({ ms }) => ms > SHOWN_MS);
    lines.push(`clicked ${name}: ${clicks.length - late.length} of ${clicks.length} shown within ${SHOWN_MS} ms, `
      + `${spread(clicks.map(({ ms }) => ms))}; its handlers ${spread(clicks.map(({ handlers }) => handlers))}; `
      + `the slowest frame round it ${spread(clicks.map((each) => each.slowest))}`);
    const said = late.map((each) => `${each.name} ${each.ms.toFixed(0)} ms`).join(', ');
    if (late.length) lines.push(`  later: ${said}`);
    if (late.length > LATE_ALLOWED) {
      problems.push(`clicked ${name}, ${late.length} shown later than ${SHOWN_MS} ms: ${said}`);
    }
  }
  lines.push(`${over.count} of ${over.of} frames over a 144th of a second, the slowest:`,
    ...slowest.map((each) => `  ${each.said}`));
  for (const { ms, said } of slowest) if (ms > FREEZE_MS) problems.push(`the guide froze: ${said}`);
  if (swap !== null) {
    lines.push(`the swap of two pages that stand ready: ${swap.toFixed(3)} ms`);
    if (swap > SWAP_MS) problems.push(`a swap cost ${swap.toFixed(3)} ms, over ${SWAP_MS}`);
  }
  if (held) {
    lines.push(`${held.pages} pages kept, ${(held.px / MP).toFixed(1)} MP of the atlas`);
    if (held.px > held.most) {
      problems.push(`the pages kept hold ${(held.px / MP).toFixed(1)} MP, over ${(held.most / MP).toFixed(1)}`);
    }
  }
  lines.push(`the atlas ${atlas.before} px a side, ${atlas.most} at most, ${atlas.closed} once shut`);
  lines.push(`opened again by G: its page whole in ${opened.ms.toFixed(0)} ms, the slowest frame `
    + `${opened.slowest.toFixed(1)} ms`);
  if (atlas.closed > atlas.before + ATLAS_LEFT) {
    problems.push(`the atlas stayed ${atlas.closed} px a side once shut, from ${atlas.before}`);
  }
  return { lines, problems };
}
