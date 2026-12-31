// `lab resize --hud`: the HUD watched frame by frame through a change of the window's size, as leaving full screen
// and coming back to it change it. A new size is a new scale of the HUD: its wrapped texts are broken again at their
// new widths, with nothing painted till they're painted (the rest drawn stretched till the size stands, then painted
// again), and the bottom bar's sculpted pieces are made for the new pixels, in a worker, where
// none are kept for them (a size come back to has its own: `lab barshow` reads what the bar then shows).
// Both must show whole: no frame with a text or a picture unpainted, and the new pieces all in one frame. Painted a
// few a frame, the HUD flashed blank in parts; shown as each came, the bar stood in pieces for a second (from play:
// "when toggling full screen, it flashes", "it shows in pieces, rather than whole").
// And no sheet's node may be matched against its rules anew: a size changes no element's name, class or attribute that
// a rule reads. The mark `<html>` has while the size moves was a class, so every node of every screen was matched
// anew as it was put on and again as it was taken off, a second of slow frames after a full screen in a slower browser.
import { perfClock } from '../../../src/core/perfClock';
import { BAR_BOOT, SCULPT_PLANT, sculptedSets } from '../../../src/ui/barPieceStore';
import { PAINT_PLANT, nodesFollowed, nodesMatched, textsSharpened } from '../../../src/ui/kit/kitCounts';
import { SVG_PLANT } from '../../../src/ui/kit/svgArt';
import { atlasRepacks } from '../../../src/ui/overlay/layer';
import { textsUnpainted } from '../../../src/ui/kit/panel';
import { drawnFor } from '../../../src/ui/kit/press';
import { MARK_PLANT, sizeMoving, uiScales } from '../../../src/ui/scale';
import { perfHudSize, setPerfHud, setPerfHudSize } from '../../../src/ui/perfHud';
import { realWait, type Lab, type Report, type Screen } from './lab';
import { paintsIn } from './framePaints';
import { closePause, openPause } from './uiPause';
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
/** the frames the pause menu is given to be made and painted before the window changes under it */
const MENU_FRAMES = 90;
/** the browser's time between two frames watched (ms): the pieces come from their worker on it */
const FRAME_MS = 16;
/** the longest a change is watched (ms of the browser's time) */
const WATCHED_MOST_MS = 8000;

/** how many of a blank frame's unpainted texts a problem names */
const LEFT_NAMED = 6;
/** the most nodes a change of size may have the sheets match anew: a few whose state changes with it, of the
 *  thousands there are; with the pause menu open its What's new too, whose cells are laid in other rows (some 140) */
const MATCHED_MOST = { hud: 50, menu: 250 };
/** the most texts drawn stretched painted sharp in one frame (`RESTALES_A_FRAME` in src/ui/kit/kitCounts.ts) */
const SHARPENED_MOST = 12;

// (full screen left as the pause menu's own button leaves it, the menu's 1,400 nodes and 250 texts shown: a size not
// seen before, so the bottom bar's pieces are made anew half a second into it)
const PAUSED_WINDOW: Screen = { ...FULL, height: 694 };

/** The changes of size played: leaving full screen, the window restored to it from hidden, and leaving it with the
 *  pause menu open. */
const CHANGES = [
  { name: 'fullscreen exit', target: WINDOW, restored: false, menu: false },
  { name: 'maximized after restore', target: FULL, restored: true, menu: false },
  { name: 'fullscreen exit, the pause menu open', target: PAUSED_WINDOW, restored: false, menu: true },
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
  /** the nodes the sheets followed, and those they matched against their rules anew, till the size had stood */
  followed: number;
  matched: number;
  /** the most texts drawn stretched painted sharp in one frame */
  sharpened: number;
  /** how many times the label atlas was packed again, full */
  repacks: number;
  /** how many times a filtered SVG (`logo-metal` / `logo-glow-blur`) was drawn directly as an HTMLImageElement */
  svgFilters: number;
  /** longest single-frame texture upload send time during the change (ms) */
  peakSendMs: number;
  /** detail of the peak send frame (pictures, calls, pixels, sizes) */
  peakSendInfo: string;
  /** longest single-frame 2D text/picture paint time during the change (ms) */
  peakPaintMs: number;
  /** detail of the peak paint frame */
  peakPaintInfo: string;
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
  const followedBefore = nodesFollowed(), matchedBefore = nodesMatched();
  await changeSize(lab, target, restored);
  const watched: Watched = {
    refitted: false, frames: 0, blank: 0, mostMissing: 0, mostMissingInBar: 0, blankFrames: [], left: [],
    swaps: 0, stillMaking: false, followed: 0, matched: 0, sharpened: 0, repacks: 0, svgFilters: 0, peakSendMs: 0,
    peakSendInfo: '', peakPaintMs: 0, peakPaintInfo: '',
  };
  const repacksBefore = atlasRepacks.count;
  const began = window.__labClock.realNow();
  let sets = sculptedSets().sets;
  let quiet = 0;
  const draw2d = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function (
    this: CanvasRenderingContext2D, image: CanvasImageSource, ...args: number[]
  ): void {
    if (
      image instanceof HTMLImageElement &&
      (image.src.includes('logo-metal') || image.src.includes('logo-glow-blur'))
    ) {
      watched.svgFilters++;
    }
    Reflect.apply(draw2d, this, [image, ...args]);
  };
  try {
    while (quiet < QUIET_FRAMES && window.__labClock.realNow() - began < WATCHED_MOST_MS) {
      const sharpenedBefore = textsSharpened();
      let calls = 0, sendPx = 0;
      const countExtent = (size: GPUExtent3DDict | Iterable<number>): void => {
        const dict = size as unknown as GPUExtent3DDict;
        const w = Array.isArray(size) ? Number(size[0] ?? 0) : dict.width;
        const h = Array.isArray(size) ? Number(size[1] ?? 1) : (dict.height ?? 1);
        calls++;
        sendPx += w * h;
      };
      const origCopy = GPUQueue.prototype.copyExternalImageToTexture;
      const origWrite = GPUQueue.prototype.writeTexture;
      GPUQueue.prototype.copyExternalImageToTexture = function (
        this: GPUQueue, ...args: Parameters<typeof origCopy>
      ): undefined {
        Reflect.apply(origCopy, this, args);
        countExtent(args[2]);
        return undefined;
      } as typeof origCopy;
      GPUQueue.prototype.writeTexture = function (
        this: GPUQueue, ...args: Parameters<typeof origWrite>
      ): undefined {
        Reflect.apply(origWrite, this, args);
        countExtent(args[3]);
        return undefined;
      } as typeof origWrite;
      let framePaints;
      try {
        framePaints = await paintsIn(async () => { await lab.step(1); });
      } finally {
        GPUQueue.prototype.copyExternalImageToTexture = origCopy;
        GPUQueue.prototype.writeTexture = origWrite;
      }
      watched.frames++;
      const info = `f${watched.frames}: ${calls} uploads (${Math.round(sendPx / 1000)}k px, `
        + `paint ${framePaints.paintMs.toFixed(1)} ms, ${framePaints.pictures} pics, `
        + `${Math.round(framePaints.pixels / 1000)}k paint px)`;
      if (framePaints.sendMs > watched.peakSendMs) {
        watched.peakSendMs = framePaints.sendMs;
        watched.peakSendInfo = info;
      }
      if (framePaints.paintMs > watched.peakPaintMs) {
        watched.peakPaintMs = framePaints.paintMs;
        watched.peakPaintInfo = info;
      }
      watched.sharpened = Math.max(watched.sharpened, textsSharpened() - sharpenedBefore);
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
      quiet = missing || swapped || pieces.making || sizeMoving() ? 0 : quiet + 1;
      await realWait(FRAME_MS);
    }
  } finally {
    CanvasRenderingContext2D.prototype.drawImage = draw2d;
  }
  watched.followed = nodesFollowed() - followedBefore;
  watched.matched = nodesMatched() - matchedBefore;
  watched.repacks = atlasRepacks.count - repacksBefore;
  watched.refitted = uiScales.hud !== hudBefore;
  return watched;
}

/** A change's line of the report. */
function lineOf(name: string, watched: Watched): string {
  const blank = `${watched.blank} of ${watched.frames} frames with something unpainted `
    + `(${watched.mostMissing} at the most, ${watched.mostMissingInBar} in the skill bar)`;
  return `${name}: ${blank}; the bar's pieces changed in ${watched.swaps} frames; `
    + `the sheets followed ${watched.followed} nodes and matched ${watched.matched} of them anew; `
    + `${watched.sharpened} texts painted sharp in a frame at the most; `
    + `the label atlas packed again ${watched.repacks} times; `
    + `filtered SVG draws ${watched.svgFilters}, peak paint ${watched.peakPaintMs.toFixed(1)} ms `
    + `(${watched.peakPaintInfo}), peak send ${watched.peakSendMs.toFixed(1)} ms (${watched.peakSendInfo})`;
}

/** What's wrong with what a change showed: a frame with something unpainted too, unless it isn't held `whole`. */
function problemsOf(name: string, watched: Watched, matchedMost: number, whole = true): string[] {
  const problems: string[] = [];
  if (!watched.refitted) problems.push(`${name}: the resize changed no scale of the HUD, so nothing was measured`);
  if (watched.blank && whole) {
    const named = watched.left.map((text) => JSON.stringify(text)).join(', ');
    problems.push(`${name}: ${watched.blank} frames were drawn with something unpainted `
      + `(${watched.mostMissing} texts and pictures at the most; frames ${watched.blankFrames.join(', ')}; `
      + `the first without ${named})`);
  }
  if (watched.stillMaking) problems.push(`${name}: the bar's pieces were still being made after ${WATCHED_MOST_MS} ms`);
  if (watched.swaps > 1) {
    problems.push(`${name}: the bar's pieces changed in ${watched.swaps} frames (1: a new size's, as one set)`);
  }
  if (watched.matched > matchedMost) {
    problems.push(`${name}: the sheets matched ${watched.matched} nodes against their rules anew `
      + `(${matchedMost} at the most: a size changes nothing they're matched by)`);
  }
  if (watched.sharpened > SHARPENED_MOST) {
    problems.push(`${name}: ${watched.sharpened} texts were painted sharp in one frame `
      + `(${SHARPENED_MOST} at the most, the rest drawn stretched till the frames after)`);
  }
  if (watched.svgFilters > 0) {
    problems.push(
      `${name}: ran filtered SVG draws (${watched.svgFilters}) on resize instead of drawing a cached bitmap`
    );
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

/** The canary's own change, with the pause menu open and each frame's paints soon spent: the texts broken again at
 *  their new width held to them. The HUD alone has few such texts, so the plant was seen on it only now and then. */
const HELD_CHANGE = { name: 'fullscreen entered, its paints held', target: FULL, restored: false };

/** The canary's report: every planted fault must be among the problems found. */
function canaryReport(lines: string[], problems: string[]): Report {
  const plants = [
    { what: 'a resized HUD painted a few texts a frame', found: 'frames were drawn with something unpainted' },
    { what: 'the bar\'s pieces shown as each comes', found: 'the bar\'s pieces changed in' },
    { what: 'the moving size marked by a class the sheets match by', found: 'nodes against their rules anew' },
    { what: 'every stretched text painted sharp with the bar\'s new pieces', found: 'texts were painted sharp in one' },
    { what: 'filtered SVGs re-rasterised directly on resize', found: 'ran filtered SVG draws' },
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
    const spendPaints = (): void => {
      let ms = perfClock.now();
      perfClock.now = () => ms += 2;
    };
    spendPaints();
    PAINT_PLANT.budgeted = options.canary;
    PAINT_PLANT.sharpenWhole = options.canary;
    SCULPT_PLANT.piecemeal = options.canary;
    MARK_PLANT.asClass = options.canary;
    SVG_PLANT.uncached = options.canary;
    for (const change of CHANGES) {
      if (change.menu) {
        // (on the lab's own clock, which stands within a frame: past a frame's ms of paints no text is sharpened at
        // all, and one painted whole is what sharpened every one)
        PAINT_PLANT.budgeted = false;
        perfClock.now = oldClock;
        openPause('settings', false);
        await lab.step(MENU_FRAMES);
      }
      const watched = await watchChange(lab, change.target, change.restored);
      lines.push(lineOf(change.name, watched));
      // (with the menu open what's unpainted is only reported: its texts alone are more than a frame's paints, and the
      // minimap's bezel under it waited two frames for its own once in some 17 changes, on a busy PC)
      problems.push(...(change.menu ? problemsOf(change.name, watched, MATCHED_MOST.menu, false)
        : problemsOf(change.name, watched, MATCHED_MOST.hud)));
    }
    if (options.canary) {
      PAINT_PLANT.budgeted = true;
      spendPaints();
      const watched = await watchChange(lab, HELD_CHANGE.target, HELD_CHANGE.restored);
      lines.push(lineOf(HELD_CHANGE.name, watched));
      problems.push(...problemsOf(HELD_CHANGE.name, watched, MATCHED_MOST.menu));
    }
  } finally {
    PAINT_PLANT.budgeted = false;
    PAINT_PLANT.sharpenWhole = false;
    if (!document.getElementById('pause')!.classList.contains('hidden')) closePause();
    SCULPT_PLANT.piecemeal = false;
    MARK_PLANT.asClass = false;
    SVG_PLANT.uncached = false;
    perfClock.now = oldClock;
    setPerfHudSize(oldPerf, false);
    closeVillageHud();
    lab.drawing = oldDrawing;
    await lab.showOn(oldScreen);
  }
  if (options.canary) return canaryReport(lines, problems);
  return { text: lines.join('\n'), problems };
}
