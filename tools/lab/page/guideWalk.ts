// `lab guidewalk`: the guide walked as a player walks it, page by page, held to 144 frames a second and to every word
// drawn (from play: "switching between foes in guide is slow", and the Tips' "Loot and rarity" and "Items and the lobby
// floor" pages with their table's cells and their lines blank, "all of this is instant on main"). `lab guide` missed
// both: it opens the guide in the lobby, with none of its pictures made, and allows a frame
// 100 ms. A player opens it by G in a run, which pauses the game (the game's step, where the label atlas was emptied
// and packed again, never ran: `keepAtlas` in src/ui/overlay/layer.ts), and the page's time passes as his does.
//
// So here G is pressed in a run, the page's time flows (`LabClock.flow`), the pictures are made first (as a return
// visit has them kept), and then every section and every entry is clicked where the kit draws it. Each click is timed
// by the browser's clock, its handlers and the style and layout it leaves the browser to do (read at once, so the
// browser's own restyle of the page counts where a player's frame pays it), and so is every frame after it till the
// kit has made the page whole: each must fit a frame at 144 a second. Every text the kit shows must hold a slot of
// the atlas once the page is made (`textsUnpainted`), and every one short enough to be drawn sharp (`textsSoftened`).
// Canaries: `atlas` keeps the atlas in the game's step alone, as
// it was, and the blank words must be caught; `stall` makes the first entry's click wait 10 ms, which must be caught.
import { drawEveryFrame, type Lab, type Pictured, type Report } from './lab';
import * as portraits from '../../../src/ui/guide/portraits';
import * as guideSheet from '../../../src/ui/guide/guideSheet';
import { atlasPlant, atlasRepacks } from '../../../src/ui/overlay/layer';
import { atlasSide, atlasUse } from '../../../src/ui/overlay/atlas';
import * as panels from '../../../src/ui/kit/panel';
import { stillMaking } from '../../../src/ui/kit/drawn';
import { G } from '../../../src/state';
import { holdAdaptation } from '../../../src/core/renderer';
import { perfClock } from '../../../src/ui/perfHud';
import { lastFrameParts } from '../../../src/perf/frameParts';
import { repackHeld, repackLine, type RepackHeld } from './guideRepack';
import { overHeld, overLine, REDRAWN, type OverHeld } from './guideOver';
import { TUNE } from '../../../src/engine/globals';
import { markupLine, pagesMarkup } from './guideMarkup';
import { rapidClicks, rapidLine, rapidProblems, type RapidClicks } from './guideRapid';
import { wheelPages, wheeledLine, wheeledProblems } from './guideWheel';
import { heroTimes, heroTimesReport } from './guideHeroTimes';
import { clickRounds, clickRoundsReport } from './guideClicks';
import type { GuideSection } from '../../../src/ui/guide/entries';
import { guideOpening } from './guideOpening';
import { allInGuide, guideWords, inGuide, pageUp, WAITED_FRAME_MS } from './guideShown';
import { plantStaleLook, staleLooks, watchSentLooks } from './sentLooks';

/** Options of `lab guidewalk`. */
export interface GuideWalkOptions {
  /** plant a fault the measure must catch: the atlas kept by the game's step alone (`atlas`), the first entry's
   *  click made 10 ms slower (`stall`), a repack painting every label again (`repaint`), or a repack's moves copied
   *  from beside their labels (`moved`), or the frames to be drawn over a kept scene left as drawn (`over`), or,
   *  with `wheel`, a line scrolled into view queued with its parent alone (`unqueued`), or, with `heroes`, the hero
   *  built again at each click (`rebuilt`), or, with `clicks`, every page kept ready let go at each (`unready`),
   *  or, with `open`, the guide shown as it's made (`shifting`) */
  canary?: 'atlas' | 'stall' | 'repaint' | 'moved' | 'over' | 'stale' | 'redrawn' | 'unqueued' | 'rebuilt' | 'unready'
    | 'shifting';
  /** its last checks alone, on a still page (`stillPage`) */
  still?: boolean;
  /** the heroes' words and the tips scrolled as the pictures are made, alone (`guideWheel.ts`) */
  wheel?: boolean;
  /** every hero and way of his clicked, timed till he shows, alone (`guideHeroTimes.ts`) */
  heroes?: boolean;
  /** the guide clicked round as a hand does, each click timed till what it asked for shows, alone (`guideClicks.ts`) */
  clicks?: boolean;
  /** the guide opened for the first time, left on that section, every frame read, alone (`guideOpening.ts`) */
  open?: GuideSection;
  /** the page's CPU slowed so many times as they're clicked */
  slow?: number;
}

/** how far right of its label the `moved` canary copies each label from in a repack (px) */
const MOVED_OFF = 2;

/** a frame at 144 a second on the owner's 4070 Ti (ms): "it should fail on screens below 144 FPS, on this hardware" */
const FRAME_MS = 1000 / 144;
/** the frames after a click by which its page must be made whole (main's page shows in the next) */
const MADE_FRAMES = 6;
/** the frames a page is looked at before the next click: a player's quickest clicks, some 200 ms apart (none between
 *  them is `guideRapid.ts`'s and `--clicks`') */
const BETWEEN_CLICKS = 30;
/** the most frames a page is waited for */
const MOST_FRAMES = 120;
/** the longest the pictures are given to be made before the walk (ms, the browser's clock) */
const PICTURES_MS = 30000;
/** what the `stall` canary's click waits (ms) */
const STALL_MS = 10;
/** the sections, in the order a player meets them */
const SECTIONS = ['foes', 'bosses', 'heroes', 'tips'];
/** the pages whose markup costs the most, listed */
const MARKUP_LISTED = 4;
/** the slowest pages listed */
const LISTED = 8;

/** The browser's own clock (ms): the page's `performance.now` is the lab's. */
const realNow = (): number => window.__labClock.realNow();

/** The style and layout the browser has left to do, done now and timed (ms). */
function layoutNow(): number {
  const began = realNow();
  document.body.getBoundingClientRect();
  return realNow() - began;
}

/** One page opened and what it cost, by the browser's clock (ms). */
interface PageOpened {
  name: string;
  /** the click's handlers and the layout they left, and of it the layout's */
  click: number;
  clickLayout: number;
  /** each frame after it, till the page was made whole, and of each the layout's */
  frames: number[];
  frameLayouts: number[];
  /** each frame's parts over a millisecond */
  frameParts: string[];
  /** the frames it took to be made whole (Infinity: never, within `MOST_FRAMES`) */
  madeIn: number;
  /** the texts shown with no slot of the atlas once it was made */
  blank: string[];
  /** its texts taller than any slot of the atlas, on the screen or scrolled off it, so drawn soft */
  soft: string[];
  /** the times the atlas was emptied and every label painted again while it was made, and why the last */
  repacks: number;
  repackWhy: string;
}

/** Times the handlers of every click on the window, from its capture to its bubble (ms). */
class ClickTimer {
  private began = 0;
  /** the handlers' time of the last click */
  last = 0;
  /** a wait put in every click's capture (the `stall` canary's), ms */
  stall = 0;

  private readonly start = (): void => {
    this.began = realNow();
    if (this.stall) this.wait(this.stall);
  };
  private readonly end = (): void => {
    this.last = realNow() - this.began;
  };

  constructor() {
    window.addEventListener('click', this.start, true);
    window.addEventListener('click', this.end, false);
  }

  /** The browser held for `ms`. */
  private wait(ms: number): void {
    const until = realNow() + ms;
    while (realNow() < until) { /* the canary's stall */ }
  }

  stop(): void {
    window.removeEventListener('click', this.start, true);
    window.removeEventListener('click', this.end, false);
  }
}

/** A frame's time (ms): the game's and the kit's step, and the browser's style and layout it left; its parts over a
 *  millisecond, as the frame callback marks them (`perf/frameParts.ts`). */
interface FrameTime { stepped: number; laid: number; parts: string }

/** the least a part of a frame takes to be named (ms) */
const PART_NAMED_MS = 1;

/** The last frame's parts of a millisecond or more, as a line says them. */
function partsSaid(): string {
  const named = lastFrameParts().filter((part) => part.ms >= PART_NAMED_MS);
  return named.map((part) => `${part.name} ${part.ms.toFixed(1)}`).join(', ');
}

/** One frame stepped and the layout it left done, each timed; then the browser let go for its own frame. */
async function timedFrame(lab: Lab): Promise<FrameTime> {
  const began = realNow();
  await lab.step(1);
  const stepped = realNow() - began;
  const parts = partsSaid();
  const laid = layoutNow();
  await window.__labClock.realFrame();
  return { stepped, laid, parts };
}

/** The guide's element `selector` names, clicked where the kit draws it; its page timed till it's made whole. */
async function openPage(lab: Lab, name: string, selector: string, clicks: ClickTimer): Promise<PageOpened> {
  const control = () => [...document.querySelectorAll<HTMLElement>(selector)].find((each) => !each.closest('.off'));
  const button = control();
  if (!button) throw new Error(`lab: guidewalk: no ${selector}`);
  for (let frame = 0; frame < BETWEEN_CLICKS; frame++) {
    await lab.step(1);
    await window.__labClock.realFrame();
  }
  clicks.last = 0;
  await lab.clickOn(button);
  const repacksBefore = atlasRepacks.count;
  // (the handlers' own time where the window heard the click in the press's events; the kit clicks a page's button
  // in its next frame, which times it: the press's round trip from the lab, 8 to 15 ms, is none of the page's)
  const handled = clicks.last;
  const clickLayout = layoutNow();
  const frames: number[] = [];
  const frameLayouts: number[] = [];
  const frameParts: string[] = [];
  let madeIn = Infinity;
  while (frames.length < MOST_FRAMES) {
    const frame = await timedFrame(lab);
    frames.push(frame.stepped + frame.laid);
    frameLayouts.push(frame.laid);
    frameParts.push(frame.parts);
    // The older side of an A/B replaces the tab buttons when the section changes.
    if (pageUp() && control()?.classList.contains('active') && pageReady()) {
      madeIn = frames.length;
      break;
    }
  }
  const repacks = atlasRepacks.count - repacksBefore;
  const blank = panels.textsUnpainted();
  // (asked through the module: main's side of an A/B may not have it)
  const soft = panels.textsSoftened?.() ?? [];
  return { name, click: handled + clickLayout, clickLayout, frames, frameLayouts, frameParts, madeIn, blank, soft,
    repacks, repackWhy: repacks ? atlasRepacks.why : '' };
}

/** The visible header, list and page must all be laid out and painted. The global paint queue also includes
 *  other tabs being made off screen, even when clicking the tab that is already selected. */
function pageReady(): boolean {
  if (!guideWords()) return false;
  // On the older side of an A/B the guide builds only the visible page.
  if (!guideSheet.pageMade) return !stillMaking();
  return ['.gd-head', '.gd-entries', '.gd-page'].every((selector) => {
    const part = inGuide(selector);
    return !!part && guideSheet.pageMade(part);
  });
}

/** The pictures made, frames stepped on the browser's time till none is left (ms they took, or Infinity). */
async function picturesMade(lab: Lab): Promise<number> {
  const began = realNow();
  while (portraits.portraitsLeft().length) {
    if (realNow() - began > PICTURES_MS) return Infinity;
    await lab.step(1);
    await window.__labClock.realFrame();
  }
  return realNow() - began;
}

/** G pressed in the run, the guide waited for over the paused game. */
async function openByG(lab: Lab): Promise<void> {
  if (G.paused) throw new Error('lab: guidewalk: the run was paused before G');
  await pressedOpen(lab);
}

/** G pressed till the guide shows over the paused game: the slowest frame of it (ms). */
async function pressedOpen(lab: Lab): Promise<number> {
  await lab.press('KeyG');
  let slowest = 0;
  for (let frame = 0; frame < 10 && isHidden(); frame++) slowest = Math.max(slowest, totalOf(await timedFrame(lab)));
  if (isHidden()) throw new Error('lab: guidewalk: G never opened the guide');
  if (!G.paused) throw new Error('lab: guidewalk: the guide opened over a game not paused');
  return slowest;
}

const isHidden = (): boolean => document.getElementById('guide')?.classList.contains('hidden') !== false;

/** A page's line: its click, its slowest frame, the frames it took and its blank texts. */
function lineOf(page: PageOpened): string {
  const slowest = page.frames.indexOf(Math.max(...page.frames));
  const made = Number.isFinite(page.madeIn) ? `${page.madeIn} frames` : `not in ${MOST_FRAMES} frames`;
  const blank = page.blank.length ? `; ${page.blank.length} texts blank` : '';
  const repacked = page.repacks ? `; the atlas packed again ${page.repacks} times (${page.repackWhy})` : '';
  const click = `click ${ms(page.click)} (layout ${ms(page.clickLayout)})`;
  const frame = `slowest frame ${ms(page.frames[slowest])} (frame ${slowest + 1}: ${page.frameParts[slowest]}`
    + `, layout after ${ms(page.frameLayouts[slowest])})`;
  return `${page.name}: ${click}, ${frame}, made in ${made}${blank}${repacked}`;
}

/** A time in ms, as a line says it. */
const ms = (time: number): string => `${time.toFixed(1)} ms`;

/** The page's worst moment (ms): its click or its slowest frame. */
const worstOf = (page: PageOpened): number => Math.max(page.click, ...page.frames);

/** a player's fast clicks: 5 a second for 3 s (from play: "fast clicks in guide still freeze eventually") */
const PLAYER_PACE = { everyMs: 200, forMs: 3000 };
/** clicks faster than frames: three between two, round the foes on the screen twice */
const BURST = { clicks: 3, rounds: 2 };

/** The foes clicked through one a frame, as a player clicks without waiting for a page: their pictures made, then
 *  forgotten as a first visit has none (from play: "if I speed click on foes in guide.... without waiting to
 *  load... it lags a few seconds for the last one"); the pictures made again after. */
async function rapidRounds(lab: Lab, clicks: ClickTimer): Promise<RapidClicks[]> {
  const frame = (): Promise<FrameTime> => timedFrame(lab);
  await openPage(lab, 'foes', '#guide [data-gs="foes"]', clicks);
  const made = await rapidClicks(lab, 'foes, their pictures made', frame);
  await openPage(lab, 'foes', '#guide [data-gs="foes"]', clicks);
  portraits.forgetPortraits();
  const unmade = await rapidClicks(lab, 'foes, their pictures not made', frame);
  await picturesMade(lab);
  // (and at a player's pace, its pictures not made: 5 clicks a second for 3 s, round the foes on the screen)
  await openPage(lab, 'foes', '#guide [data-gs="foes"]', clicks);
  portraits.forgetPortraits();
  const paced = await rapidClicks(lab, 'foes at a player\'s pace, their pictures not made', frame, PLAYER_PACE);
  await picturesMade(lab);
  // (and faster than frames, several clicks between two)
  await openPage(lab, 'foes', '#guide [data-gs="foes"]', clicks);
  portraits.forgetPortraits();
  const burst = await rapidClicks(lab, 'foes faster than frames, their pictures not made', frame, undefined, BURST);
  await picturesMade(lab);
  return [made, unmade, paced, burst];
}

/** `lab guidewalk`'s report. */
export async function guideWalk(lab: Lab, options: GuideWalkOptions): Promise<Report> {
  const canary = options.canary;
  const clicks = new ClickTimer();
  window.__labClock.flow(true);
  // (the frame's parts timed by the browser's clock: the lab's stands still within a frame)
  const clock = perfClock.now;
  perfClock.now = realNow;
  // (frames as a player's game draws them: a paused frame that changed in nothing left as drawn, one whose UI
  // alone changed drawn over its kept scene; each read of the canvas below draws in the task that reads it)
  drawEveryFrame(false);
  atlasPlant.notByPanels = canary === 'atlas';
  atlasPlant.repaint = canary === 'repaint';
  const movedBefore = atlasRepacks.moved;
  const pages: PageOpened[] = [];
  try {
    watchSentLooks();
    if (options.open) return await openedFirst(lab, options.open, canary);
    await openByG(lab);
    if (options.wheel || canary === 'unqueued') return await wheeled(lab, canary);
    if (options.heroes || canary === 'rebuilt') return await heroesTimed(lab, canary, options.slow);
    if (options.clicks || canary === 'unready') return await clickedRound(lab, canary);
    const picturesMs = await picturesMade(lab);
    if (options.still) return await stillPage(lab, canary, clicks);
    for (const section of SECTIONS) {
      pages.push(await openPage(lab, section, `#guide [data-gs="${section}"]`, clicks));
      const entries = allInGuide('[data-ge]').map((e) => e.dataset.ge!);
      for (const entry of entries) {
        clicks.stall = canary === 'stall' && pages.length === 1 ? STALL_MS : 0;
        pages.push(await openPage(lab, `${section}: ${entry}`, `#guide [data-ge="${entry}"]`, clicks));
      }
    }
    const moved = atlasRepacks.moved - movedBefore;
    const rapid = await rapidRounds(lab, clicks);
    if (canary === 'stale') return staleCanary();
    const { held, over } = await stillHeld(lab, canary);
    const markup = markupLine(pagesMarkup(), MARKUP_LISTED);
    const report = reportOf(pages, picturesMs, canary, moved, held, over);
    const rapidSaid = rapid.map((round) => rapidLine(round)).join('\n');
    const rapidFound = canary ? [] : rapid.flatMap((round) => rapidProblems(round, MADE_FRAMES));
    return { text: `${report.text}\n${rapidSaid}\n${markup}`, problems: [...report.problems, ...rapidFound],
      moments: picturesOf(held, over) };
  } finally {
    clicks.stop();
    perfClock.now = clock;
    atlasPlant.notByPanels = false;
    atlasPlant.repaint = false;
    drawEveryFrame(true);
    window.__labClock.flow(false);
  }
}

/** `guideOpening` by G in the run, each frame read as it's drawn and the browser let go after it. */
function openedFirst(lab: Lab, on: GuideSection, canary: GuideWalkOptions['canary']): Promise<Report> {
  portraits.forgetPortraits();
  // (a frame left as it was drawn reads black)
  drawEveryFrame(true);
  return guideOpening(lab, on, canary === 'shifting');
}

/** `overHeld` under its canaries: the `redrawn` one keeps no picture of a still scene, each frame over it drawing
 *  the scene again. */
async function overKept(lab: Lab, canary: GuideWalkOptions['canary']): Promise<OverHeld> {
  const keptOver = TUNE.keptOver;
  if (canary === 'redrawn') TUNE.keptOver = 0;
  try {
    return await overHeld(lab, canary === 'over');
  } finally {
    TUNE.keptOver = keptOver;
  }
}

/** The page shown now packed again, and its UI changed over its kept scene, the eye's adaptation held off: the frame
 *  drawn whole let the eye adapt a step more than the kept one, and the grass behind the guide was 3 levels and more
 *  apart over 0.7% of the frame. */
async function stillHeld(lab: Lab, canary: GuideWalkOptions['canary']): Promise<{ held: RepackHeld; over: OverHeld }> {
  holdAdaptation(true);
  try {
    const held = await repackHeld(lab, canary === 'moved' ? MOVED_OFF : 0);
    return { held, over: await overKept(lab, canary) };
  } finally {
    holdAdaptation(false);
  }
}

/** What the still page's two checks found apart, pictured. */
const picturesOf = (held: RepackHeld, over: OverHeld): Pictured[] =>
  [held.shown, over.shown].filter((shown): shown is Pictured => shown !== null);

/** The heroes' words and the tips scrolled as the guide's pictures are made (`--wheel`). */
async function wheeled(lab: Lab, canary: GuideWalkOptions['canary']): Promise<Report> {
  // (asked through the module: main's side of an A/B may not have it)
  const wakes = panels.WAKES as typeof panels.WAKES | undefined;
  if (canary && wakes) wakes.wholePath = false;
  try {
    const pages = await wheelPages(lab, () => timedFrame(lab));
    const text = pages.map(wheeledLine).join('\n');
    const problems = pages.flatMap(wheeledProblems);
    if (!canary) return { text, problems };
    const caught = pages.some((page) => page.blankDown.length + page.blankUp.length > 0);
    return { text: `${text}\ncanary: a line scrolled into view queued with its parent alone`,
      problems: caught ? [] : ['the lines left with no words were missed'] };
  } finally {
    if (wakes) wakes.wholePath = true;
  }
}

/** The guide clicked round as a hand does (`--clicks`). */
async function clickedRound(lab: Lab, canary: GuideWalkOptions['canary']): Promise<Report> {
  const unready = canary === 'unready';
  const rounds = await clickRounds({
    lab, unready, frame: async () => totalOf(await timedFrame(lab)), open: () => pressedOpen(lab),
  });
  const { lines, problems } = clickRoundsReport(rounds);
  if (!unready) return { text: lines.join('\n'), problems };
  return { text: [...lines, 'canary: every page kept ready let go at each click'].join('\n'),
    problems: problems.some((problem) => problem.includes('later than')) ? []
      : ['the pages let go at each click were missed'] };
}

/** A timed frame's whole (ms). */
const totalOf = ({ stepped, laid }: { stepped: number; laid: number }): number => stepped + laid;

/** Every hero and way of his clicked and timed till he shows (`--heroes`). */
async function heroesTimed(lab: Lab, canary: GuideWalkOptions['canary'], slow = 1): Promise<Report> {
  const rebuilt = canary === 'rebuilt';
  const open = async (): Promise<void> => void await pressedOpen(lab);
  const by = { lab, frame: () => timedFrame(lab), open, rebuilt };
  await lab.throttle(slow);
  const times = await heroTimes(by).finally(() => lab.throttle(1));
  const { lines, problems, moments } = heroTimesReport(times, slow);
  if (!rebuilt) return { text: lines.join('\n'), problems, moments };
  return { text: [...lines, 'canary: the hero built again at each click'].join('\n'),
    problems: problems.length ? [] : ['the hero built again at each click was missed'] };
}

/** The walk's last checks alone (`--still`), on the foes' page: packed again, and its UI changed. */
async function stillPage(lab: Lab, canary: GuideWalkOptions['canary'], clicks: ClickTimer): Promise<Report> {
  await openPage(lab, 'foes', '#guide [data-gs="foes"]', clicks);
  await picturesMade(lab);
  const { held, over } = await stillHeld(lab, canary);
  const packed = repackLine(held);
  const drawnOver = overLine(over);
  const problems = [packed.problem, drawnOver.problem].filter((problem): problem is string => problem !== null);
  const text = `${packed.line}\n${drawnOver.line}`;
  const moments = picturesOf(held, over);
  if (!canary) return { text, problems, moments };
  const missed = `the ${canary} canary's fault on the still page was missed`;
  return { text, moments, problems: problems.length ? [] : [missed] };
}

/** The `stale` canary: a text's look sent without its picture once the rapid clicks are done, which must be read
 *  as stale. */
function staleCanary(): Report {
  plantStaleLook('#guide');
  const { texts, stale } = staleLooks('#guide');
  const text = `canary: a text's look sent without its picture: ${stale.length} of ${texts} read stale`;
  return { text, problems: stale.length ? [] : ['the look sent without its picture was missed'] };
}

/** The walk's lines and problems; under a canary, the problem it planted caught or not. */
function reportOf(
  pages: PageOpened[], picturesMs: number, canary: GuideWalkOptions['canary'], moved: number, held: RepackHeld,
  over: OverHeld,
): Report {
  const still = repackLine(held);
  const drawnOver = overLine(over);
  const slow = pages.filter((page) => page.click > FRAME_MS || worstOf(page) > WAITED_FRAME_MS);
  const missed = pages.filter((page) => worstOf(page) > FRAME_MS);
  const late = pages.filter((page) => page.madeIn > MADE_FRAMES);
  const blank = pages.filter((page) => page.blank.length);
  const soft = pages.filter((page) => page.soft.length);
  const bySlowest = [...pages].sort((a, b) => worstOf(b) - worstOf(a));
  const firstBlank = blank.slice(0, 3).map((page) => `${page.name}: ${wordsOf(page.blank)}`);
  const pictures = Number.isFinite(picturesMs) ? `${(picturesMs / 1000).toFixed(1)} s`
    : `not in ${PICTURES_MS / 1000} s`;
  const lines = [
    `the guide opened by G in a run (paused), its pictures made in ${pictures}, then ${pages.length} pages clicked`,
    `over a frame at 144 a second (${FRAME_MS.toFixed(2)} ms), click or frame: ${missed.length} of ${pages.length};`
      + ` a click over it, or a frame over ${WAITED_FRAME_MS} ms: ${slow.length}`,
    `made whole later than ${MADE_FRAMES} frames after the click: ${late.length}`,
    `the atlas packed again: ${pages.reduce((sum, page) => sum + page.repacks, 0)} times over the walk`
      + ` (${atlasSide()} px, ${(atlasUse() * 100).toFixed(0)}% of its rows used at the end),`
      + ` ${moved} labels moved on the GPU`,
    `with texts shown blank (no slot of the atlas): ${blank.length}`
      + (blank.length ? ` (${firstBlank.join('; ')})` : ''),
    `with a text taller than any slot of the atlas, drawn soft: ${soft.length}`,
    still.line,
    drawnOver.line,
    'the slowest:',
    ...bySlowest.slice(0, LISTED).map((page) => `  ${lineOf(page)}`),
  ];
  const text = lines.join('\n');
  if (canary === 'atlas') {
    return { text: `${text}\ncanary: the atlas kept by the game's step alone`,
      problems: blank.length ? [] : ['the blank texts of an atlas never packed again were missed'] };
  }
  if (canary === 'over') {
    return { text: `${text}\ncanary: the frames to be drawn over a kept scene left as drawn`,
      problems: drawnOver.problem ? [] : ['the UI change never drawn was missed'] };
  }
  if (canary === 'redrawn') {
    const caught = drawnOver.problem?.includes(REDRAWN) ?? false;
    const judged = over.direct ? [] : ['not judged: the scene isn\'t drawn straight onto the screen at this level'];
    return { text: [`${text}\ncanary: no picture of a still scene kept`, ...judged].join('\n'),
      problems: caught || !over.direct ? [] : ['the scene drawn again for each frame over it was missed'] };
  }
  if (canary === 'moved') {
    return { text: `${text}\ncanary: each repack's move copied from ${MOVED_OFF} px right of its label`,
      problems: still.problem ? [] : ['the labels moved from the wrong place were missed'] };
  }
  if (canary === 'repaint') {
    const repacked = pages.filter((page) => page.repacks > 0);
    const caught = repacked.some((page) => worstOf(page) > WAITED_FRAME_MS);
    return { text: `${text}\ncanary: a repack paints every label again`,
      problems: caught ? [] : ['the repacks painting every label again were missed'] };
  }
  if (canary === 'stall') {
    const first = pages[1];
    const caught = first && first.click > FRAME_MS;
    return { text: `${text}\ncanary: the first entry's click held ${STALL_MS} ms`,
      problems: caught ? [] : ['the held click was missed'] };
  }
  const problems = [
    ...slow.map((page) => `slow: ${lineOf(page)}`),
    ...late.filter((page) => !slow.includes(page)).map((page) => `late: ${lineOf(page)}`),
    ...blank.map((page) => `blank: ${page.name}: ${wordsOf(page.blank)}`),
    ...soft.map((page) => `too tall to draw sharp: ${page.name}: ${wordsOf(page.soft)}`),
  ];
  if (!Number.isFinite(picturesMs)) problems.push(lines[0]);
  if (still.problem) problems.push(still.problem);
  if (drawnOver.problem) problems.push(drawnOver.problem);
  return { text, problems };
}

/** A few of `texts`' first words. */
function wordsOf(texts: string[]): string {
  return texts.slice(0, 3).map((key) => JSON.stringify(key.slice(0, 30))).join(', ');
}
