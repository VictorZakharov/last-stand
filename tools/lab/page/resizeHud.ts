// `lab resize --hud`: the HUD watched frame by frame through a change of the window's size, as leaving full screen
// and coming back to it change it. A new size is a new scale of the HUD: its wrapped texts are broken again at their
// new widths, with nothing painted till they're painted (the rest drawn stretched till the size stands, then painted
// again), and the bottom bar's sculpted pieces are made for the new pixels, in a worker, where
// none are kept for them (a size come back to has its own: `lab barshow` reads what the bar then shows).
// Both must show whole: no frame with a text or a picture unpainted, and the new pieces all in one frame. Painted a
// few a frame, the HUD flashed blank in parts; shown as each came, the bar stood in pieces for a second (from play:
// "when toggling full screen, it flashes", "it shows in pieces, rather than whole").
import { perfClock } from '../../../src/core/perfClock';
import { BAR_BOOT, SCULPT_PLANT, sculptedSets } from '../../../src/ui/barPieceStore';
import { PAINT_PLANT } from '../../../src/ui/kit/kitCounts';
import { textsUnpainted } from '../../../src/ui/kit/panel';
import { drawnFor } from '../../../src/ui/kit/press';
import { uiScales } from '../../../src/ui/scale';
import { perfHudSize, setPerfHud, setPerfHudSize } from '../../../src/ui/perfHud';
import { realWait, type Lab, type Report, type Screen } from './lab';
import { closeVillageHud, openVillageHud } from './uiVillageHud';

/** what `lab resize --hud` takes */
export interface ResizeHudOptions {
  canary: boolean;
}

// 1920 by 1080 fullscreen and the reported 1920 by 912 window, both at 125% display scaling.
const FULL: Screen = { width: 1536, height: 864, ratio: 1.25 };
const WINDOW: Screen = { ...FULL, height: 730 };
/** the frames watched after the last change seen, at the least */
const QUIET_FRAMES = 12;
/** the browser's time between two frames watched (ms): the pieces come from their worker on it */
const FRAME_MS = 16;
/** the longest a change is watched (ms of the browser's time) */
const WATCHED_MOST_MS = 8000;

/** how many of a blank frame's unpainted texts a problem names */
const LEFT_NAMED = 6;

/** The two changes of size played: leaving full screen, and the window restored to it from hidden. */
const CHANGES = [
  { name: 'fullscreen exit', target: WINDOW, restored: false },
  { name: 'maximized after restore', target: FULL, restored: true },
] as const;

/** What the frames after a change of size showed. */
interface Watched {
  /** whether the HUD's scale changed: its wrapped texts broken again, its pictures painted again */
  refitted: boolean;
  /** the frames watched */
  frames: number;
  /** the frames drawn with some text or picture unpainted, and the most unpainted in one */
  blank: number;
  mostMissing: number;
  /** the most of the skill bar's unpainted in one frame */
  mostMissingInBar: number;
  /** which frames those were (the first after the change is 1), and some of what the first of them left out */
  blankFrames: number[];
  left: string[];
  /** the frames in which the bottom bar's sculpted pieces changed */
  swaps: number;
  /** whether the pieces were still being made as the watch ended */
  stillMaking: boolean;
}

/** How many of the skill bar's texts and pictures are unpainted. */
function missingHotbar(): number {
  const hotbar = document.getElementById('hotbar');
  const tray = hotbar && drawnFor(hotbar);
  if (!tray?.rect() || hotbar!.querySelectorAll('.slot .icon').length < 3) {
    throw new Error('lab: the training yard skill bar is not ready');
  }
  const missing: string[] = [];
  tray.unpaintedTree(true, missing);
  return missing.length;
}

/** The window put on `target`, hidden through the change where it's `restored` from hidden. */
async function changeSize(lab: Lab, target: Screen, restored: boolean): Promise<void> {
  if (restored) {
    Object.defineProperty(document, 'hidden', { configurable: true, value: true });
    document.dispatchEvent(new Event('visibilitychange'));
  }
  try {
    await lab.showOn(target);
  } finally {
    if (restored) {
      Reflect.deleteProperty(document, 'hidden');
      document.dispatchEvent(new Event('visibilitychange'));
    }
  }
}

/** The window put on `target` and its frames watched until the HUD has stood whole and still `QUIET_FRAMES`. */
async function watchChange(lab: Lab, target: Screen, restored: boolean): Promise<Watched> {
  const hudBefore = uiScales.hud;
  await changeSize(lab, target, restored);
  const watched: Watched = {
    refitted: false, frames: 0, blank: 0, mostMissing: 0, mostMissingInBar: 0, blankFrames: [], left: [],
    swaps: 0, stillMaking: false,
  };
  const began = window.__labClock.realNow();
  let sets = sculptedSets().sets;
  let quiet = 0;
  while (quiet < QUIET_FRAMES && window.__labClock.realNow() - began < WATCHED_MOST_MS) {
    await lab.step(1);
    watched.frames++;
    const unpainted = textsUnpainted();
    const missing = unpainted.length;
    if (missing) {
      watched.blank++;
      watched.blankFrames.push(watched.frames);
      if (!watched.left.length) watched.left = unpainted.slice(0, LEFT_NAMED);
    }
    watched.mostMissing = Math.max(watched.mostMissing, missing);
    watched.mostMissingInBar = Math.max(watched.mostMissingInBar, missingHotbar());
    const pieces = sculptedSets();
    const swapped = pieces.sets !== sets;
    if (swapped) watched.swaps++;
    sets = pieces.sets;
    watched.stillMaking = pieces.making;
    quiet = missing || swapped || pieces.making ? 0 : quiet + 1;
    await realWait(FRAME_MS);
  }
  watched.refitted = uiScales.hud !== hudBefore;
  return watched;
}

/** A change's line of the report. */
function lineOf(name: string, watched: Watched): string {
  const blank = `${watched.blank} of ${watched.frames} frames with something unpainted `
    + `(${watched.mostMissing} at the most, ${watched.mostMissingInBar} in the skill bar)`;
  return `${name}: ${blank}; the bar's pieces changed in ${watched.swaps} frames`;
}

/** What's wrong with what a change showed. */
function problemsOf(name: string, watched: Watched): string[] {
  const problems: string[] = [];
  if (!watched.refitted) problems.push(`${name}: the resize changed no scale of the HUD, so nothing was measured`);
  if (watched.blank) {
    const named = watched.left.map((text) => JSON.stringify(text)).join(', ');
    problems.push(`${name}: ${watched.blank} frames were drawn with something unpainted `
      + `(${watched.mostMissing} texts and pictures at the most; frames ${watched.blankFrames.join(', ')}; `
      + `the first without ${named})`);
  }
  if (watched.stillMaking) problems.push(`${name}: the bar's pieces were still being made after ${WATCHED_MOST_MS} ms`);
  if (watched.swaps > 1) {
    problems.push(`${name}: the bar's pieces changed in ${watched.swaps} frames (1: a new size's, as one set)`);
  }
  return problems;
}

/** What the page's own boot showed: the bar's pieces made before the loading screen left (a mouse's screen's), or
 *  waited for as long as it waits at the most: a PC busy enough to take longer (a boot of 127 s, of 168) isn't held
 *  up by a bar the village doesn't show yet, as the game means it to be. */
function bootProblems(lines: string[]): string[] {
  const whole = BAR_BOOT.waited && BAR_BOOT.whole;
  lines.push(`the boot: the bar's pieces ${whole ? 'were all made' : 'were not all made'} before the lobby showed`);
  if (!BAR_BOOT.waited) return ['the boot: the loading screen never waited for the bar\'s pieces'];
  if (BAR_BOOT.gaveUp) {
    lines.push('  (still being made as the wait came to its most: this PC is slow or busy)');
    return [];
  }
  return whole ? [] : ['the boot: the lobby showed before the bar\'s pieces were made'];
}

/** The canary's report: both planted faults must be among the problems found. */
function canaryReport(lines: string[], problems: string[]): Report {
  const plants = [
    { what: 'a resized HUD painted a few texts a frame', found: 'frames were drawn with something unpainted' },
    { what: 'the bar\'s pieces shown as each comes', found: 'the bar\'s pieces changed in' },
  ];
  const missed = plants.filter((plant) => !problems.some((problem) => problem.includes(plant.found)));
  lines.push(`canaries: ${plants.length - missed.length} of ${plants.length} caught`);
  return { text: lines.join('\n'), problems: missed.map((plant) => `canary: ${plant.what} went unseen`) };
}

/** The HUD through leaving full screen and coming back: whole in every frame, its bar's new pieces in one. */
export async function resizeHud(lab: Lab, options: ResizeHudOptions): Promise<Report> {
  const oldScreen = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  const oldDrawing = lab.drawing;
  const oldClock = perfClock.now;
  const oldPerf = perfHudSize();
  const lines: string[] = [];
  const problems: string[] = bootProblems(lines);
  try {
    lab.drawing = true;
    await lab.showOn(FULL);
    await openVillageHud(lab, false);
    // (the performance overlay off: a resize starts its readings afresh, a dozen texts written again over the
    // frames after, and under the slow clock below each waits a frame for its paint: its own, not the resize's)
    setPerfHud(false, false);
    const settled = await watchChange(lab, FULL, false);
    if (settled.stillMaking || missingHotbar() || textsUnpainted().length) {
      throw new Error('lab: the HUD was incomplete before resizing');
    }
    // Exhaust the real per-frame paint budget after its guaranteed paints. The default lab clock otherwise
    // stands still during a frame, so it would allow all the HUD paints in one go.
    let ms = oldClock();
    perfClock.now = () => ms += 2;
    PAINT_PLANT.budgeted = options.canary;
    SCULPT_PLANT.piecemeal = options.canary;
    for (const change of CHANGES) {
      const watched = await watchChange(lab, change.target, change.restored);
      lines.push(lineOf(change.name, watched));
      problems.push(...problemsOf(change.name, watched));
    }
  } finally {
    PAINT_PLANT.budgeted = false;
    SCULPT_PLANT.piecemeal = false;
    perfClock.now = oldClock;
    setPerfHudSize(oldPerf, false);
    closeVillageHud();
    lab.drawing = oldDrawing;
    await lab.showOn(oldScreen);
  }
  if (options.canary) return canaryReport(lines, problems);
  return { text: lines.join('\n'), problems };
}
