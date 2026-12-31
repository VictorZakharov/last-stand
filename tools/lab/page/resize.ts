// `lab resize`: what the window's change of size costs the page, as going full screen on a phone changes it (trace
// 476Y-88D5: the S25's window went from 751x298 to 784x354 and 832x384, its resize handler 247 ms, `fitViewport` in
// core/renderer.ts, and the next frame waited 235 ms before drawing). The window's size is played by the page (its
// `innerWidth` and `innerHeight`), and the engine fits its canvas to it in the frame after. Each resize is timed by
// the browser's own clock, the event's work and the next frame's, and the canvas's drawing buffer is counted as it's
// set: once a side at most, and fitted to the window's pixels after that frame. Then the frame's box, the blood mask,
// the photo's crop and a turn to portrait at the sizes the steps leave.
//
// (Under three's WebGL renderer a phone's canvas was held at the screen's size while the window grew into it, so the
// steps reallocated nothing, and this checked that hold: its CSS size, the frame's box at the canvas's foot, a frame's
// pixels against the window-sized canvas's. The engine's canvas is the window's own at every size, #973, so bare
// `lab resize` failed on all of it on main.)
import type { Lab, Report } from './lab';
import { G } from '../../../src/state';
import { frameRect } from '../../../src/core/renderer';
import { bloodMask, fitBloodMask } from '../../../src/core/bloodEdges';
import { takePhoto } from '../../../src/ui/photo';

/** what `resize` takes */
export interface ResizeOptions {
  rounds: number;
  canary: boolean;
}

/** A window size, in css px. */
interface WindowSize {
  width: number;
  height: number;
}

/** What one resize cost and set. */
interface ResizeCost {
  /** the resize event's work, and the next frame's (ms, the browser's clock) */
  event: number;
  frame: number;
  /** the canvas's drawing buffer set again (a width or a height changed) */
  reshapes: number;
  /** of those, the time (ms) its width and height took to set */
  reshapeTime: number;
  /** how the canvas differed from the window's pixels after the frame (`''`: fitted) */
  unfitted: string;
}

/** A fault a canary plants in each set of the canvas's sides: none, the set swallowed (the drawing buffer left at
 *  the size it had), or the buffer set to another size first (set twice). */
type Plant = 'none' | 'swallow' | 'twice';

/** the phone's steps into full screen, as shares of its last: 751x298, 784x354, 832x384 */
const STEPS: WindowSize[] = [{ width: 751 / 832, height: 298 / 384 }, { width: 784 / 832, height: 354 / 384 }];
/** the most a resize may set the drawing buffer: its width and its height, once each */
const MOST_SETS = 2;
/** frames stepped for a size to stand: the blood mask is painted again once one has held 250 ms */
const STAND_FRAMES = 20;

/** The window's size and `screen` bounds played by the page: what the game reads
 * as its `innerWidth`, `innerHeight` and `screen`. */
class PlayedWindow {
  private size: WindowSize = { width: window.innerWidth, height: window.innerHeight };
  private screenSize: WindowSize = { width: window.innerWidth, height: window.innerHeight };
  /** the window's and screen's own descriptors */
  private readonly own = {
    width: Object.getOwnPropertyDescriptor(window, 'innerWidth'),
    height: Object.getOwnPropertyDescriptor(window, 'innerHeight'),
    screenW: Object.getOwnPropertyDescriptor(window.screen, 'width'),
    screenH: Object.getOwnPropertyDescriptor(window.screen, 'height'),
  };

  constructor() {
    Object.defineProperty(window, 'innerWidth', { configurable: true, get: () => this.size.width });
    Object.defineProperty(window, 'innerHeight', { configurable: true, get: () => this.size.height });
    Object.defineProperty(window.screen, 'width', { configurable: true, get: () => this.screenSize.width });
    Object.defineProperty(window.screen, 'height', { configurable: true, get: () => this.screenSize.height });
  }

  setScreen(size: WindowSize): void {
    this.screenSize = size;
  }

  /** The window at `size`, its resize event sent as the browser sends it; that event's work (ms). */
  resizeTo(size: WindowSize): number {
    this.size = size;
    const now = window.__labClock.realNow;
    const start = now();
    window.dispatchEvent(new Event('resize'));
    return now() - start;
  }

  /** The window's and screen's own sizes again. */
  restore(): void {
    if (this.own.width) Object.defineProperty(window, 'innerWidth', this.own.width);
    if (this.own.height) Object.defineProperty(window, 'innerHeight', this.own.height);
    if (this.own.screenW) Object.defineProperty(window.screen, 'width', this.own.screenW);
    else delete (window.screen as unknown as { width?: number }).width;
    if (this.own.screenH) Object.defineProperty(window.screen, 'height', this.own.screenH);
    else delete (window.screen as unknown as { height?: number }).height;
  }
}

/** Counts the canvas's drawing buffer set again, and plants a canary's fault in each set. */
class Rebuilds {
  reshapes = 0;
  /** the time (ms) the canvas's sets took */
  reshapeTime = 0;
  /** the fault planted in each set */
  plant: Plant = 'none';
  private readonly canvas = G.renderer.domElement;

  constructor() {
    this.watchSide('width');
    this.watchSide('height');
  }

  /** `side` of the canvas counted each time it's set to another value (each one reallocates its drawing buffer). */
  private watchSide(side: 'width' | 'height'): void {
    const own = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, side);
    if (!own?.get || !own.set) throw new Error(`lab: resize: the canvas's ${side} has no setter`);
    const { get, set } = own;
    const counts = this;
    Object.defineProperty(this.canvas, side, {
      configurable: true,
      get(this: HTMLCanvasElement) {
        return get.call(this);
      },
      set(this: HTMLCanvasElement, value: number) {
        if (counts.plant === 'swallow') return;
        const start = window.__labClock.realNow();
        if (counts.plant === 'twice' && value !== get.call(this)) {
          counts.reshapes++;
          set.call(this, value + 1);
        }
        if (value !== get.call(this)) counts.reshapes++;
        set.call(this, value);
        counts.reshapeTime += window.__labClock.realNow() - start;
      },
    });
  }

  /** The counts since the last read, reset. */
  take(): { reshapes: number; reshapeTime: number } {
    const taken = { reshapes: this.reshapes, reshapeTime: this.reshapeTime };
    this.reshapes = 0;
    this.reshapeTime = 0;
    return taken;
  }

  /** Every count's hook taken away. */
  stop(): void {
    this.plant = 'none';
    delete (this.canvas as { width?: number }).width;
    delete (this.canvas as { height?: number }).height;
  }
}

/** The window's size at `share` of `full`. */
const sizeAt = (full: WindowSize, share: WindowSize): WindowSize => ({
  width: Math.round(full.width * share.width),
  height: Math.round(full.height * share.height),
});

/** How the canvas's drawing buffer differs from a window of `size` at `ratio` pixels a css px (`''` where fitted). */
function unfittedTo(size: WindowSize, ratio: number): string {
  const canvas = G.renderer.domElement;
  const width = Math.floor(size.width * ratio);
  const height = Math.floor(size.height * ratio);
  if (canvas.width === width && canvas.height === height) return '';
  return `${canvas.width}x${canvas.height} where the window is ${width}x${height}`;
}

/** One frame stepped, the browser let go after it; its time (ms, the browser's clock). */
async function timedFrame(lab: Lab): Promise<number> {
  const now = window.__labClock.realNow;
  const start = now();
  await lab.step(1);
  const took = now() - start;
  await window.__labClock.realFrame();
  return took;
}

/** One resize to `size` and the frame after it: what each cost and set, and the canvas's fit after. */
async function resizeOnce(lab: Lab, played: PlayedWindow, rebuilds: Rebuilds, size: WindowSize): Promise<ResizeCost> {
  rebuilds.take();
  const event = played.resizeTo(size);
  const frame = await timedFrame(lab);
  const unfitted = unfittedTo(size, G.renderer.getPixelRatio());
  return { event, frame, ...rebuilds.take(), unfitted };
}

/** The median of `values`. */
function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/** A resize's costs over the rounds, as a line. */
function costLine(label: string, costs: ResizeCost[]): string {
  const ms = (pick: (cost: ResizeCost) => number): string => median(costs.map(pick)).toFixed(1);
  const most = (pick: (cost: ResizeCost) => number): number => Math.max(...costs.map(pick));
  return (
    `${label}: the event ${ms(c => c.event)} ms, the frame after ${ms(c => c.frame)} ms ` +
    `(the drawing buffer's sets ${ms(c => c.reshapeTime)}); the drawing buffer set ${most(c => c.reshapes)} times`
  );
}

/** What a resize's rounds did wrong: the drawing buffer set more than once a side, or left unfitted. */
function costProblems(label: string, costs: ResizeCost[]): string[] {
  const problems: string[] = [];
  const most = Math.max(...costs.map((cost) => cost.reshapes));
  if (most > MOST_SETS) problems.push(`${label}: the drawing buffer set ${most} times (its width and height once)`);
  const unfitted = costs.find((cost) => cost.unfitted)?.unfitted;
  if (unfitted) problems.push(`${label}: the canvas ${unfitted} after the frame`);
  return problems;
}

/** Whether each quarter of an RGBA picture (top-down) has a lit pixel. */
function quadrantsLit(bytes: Uint8ClampedArray, width: number, height: number): boolean {
  const halfW = Math.floor(width / 2), halfH = Math.floor(height / 2);
  let lit = 0;
  for (let q = 0; q < 4; q++) {
    const x0 = q & 1 ? halfW : 0, x1 = q & 1 ? width : halfW;
    const y0 = q & 2 ? halfH : 0, y1 = q & 2 ? height : halfH;
    let peak = 0;
    for (let y = y0; y < y1; y += 8) {
      for (let x = x0; x < x1; x += 8) {
        const k = (y * width + x) * 4;
        peak = Math.max(peak, bytes[k], bytes[k + 1], bytes[k + 2]);
      }
    }
    if (peak > 10) lit++;
  }
  return lit === 4;
}

/** Captures the PNG passed to `takePhoto()` without triggering a browser download. */
async function grabPhoto(lab: Lab): Promise<ImageBitmap> {
  const createUrl = URL.createObjectURL;
  const click = HTMLAnchorElement.prototype.click;
  const drawing = lab.drawing;
  const blobs = new Map<string, Blob>();
  URL.createObjectURL = (object: Blob | MediaSource): string => {
    const url = createUrl(object);
    if (object instanceof Blob) blobs.set(url, object);
    return url;
  };
  HTMLAnchorElement.prototype.click = function intercepted(this: HTMLAnchorElement): void {
    if (blobs.has(this.href)) return;
    click.call(this);
  };
  try {
    const saving = takePhoto();
    lab.drawing = true;
    await lab.step(1);
    const saved = await saving;
    return await createImageBitmap(saved.blob);
  } finally {
    lab.drawing = drawing;
    URL.createObjectURL = createUrl;
    HTMLAnchorElement.prototype.click = click;
    document.querySelector('#photo .ph-saved')?.classList.add('hidden');
  }
}

/** The photo's pixels, read on a canvas of its own. */
function photoPixels(photo: ImageBitmap): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = photo.width;
  canvas.height = photo.height;
  const context = canvas.getContext('2d')!;
  context.drawImage(photo, 0, 0);
  return context.getImageData(0, 0, photo.width, photo.height).data;
}

/** At the first step's size, stood: the frame's box the canvas's whole, the blood mask the window's shape and the
 *  photo the frame's box with something in each quarter; then a turn to portrait, the canvas fitted to it. */
async function checkCanvas(lab: Lab, played: PlayedWindow, rebuilds: Rebuilds,
  full: WindowSize): Promise<{ lines: string[]; problems: string[] }> {
  const lines: string[] = [];
  const problems: string[] = [];
  const canvas = G.renderer.domElement;
  const step1 = sizeAt(full, STEPS[0]);

  played.resizeTo(step1);
  await lab.step(STAND_FRAMES);
  const frame = frameRect();
  const wholeCanvas = frame.left === 0 && frame.top === 0 && frame.bottom === 0
    && frame.width === canvas.width && frame.height === canvas.height;
  if (!wholeCanvas) {
    problems.push(`step 1: the frame's box ${frame.width}x${frame.height} at ${frame.left},${frame.top} `
      + `(bottom ${frame.bottom}), the canvas ${canvas.width}x${canvas.height}`);
  }

  // (the blood mask paints lazily when low-health blood shows; trigger it here to verify it fits step 1's aspect)
  fitBloodMask(frame.width, frame.height, true);
  const mask = bloodMask.image as { width: number; height: number };
  const maskAspect = mask.width / Math.max(1, mask.height);
  const windowAspect = step1.width / Math.max(1, step1.height);
  if (Math.abs(maskAspect - windowAspect) > 0.02) {
    problems.push(`step 1: the blood mask ${mask.width}x${mask.height}, `
      + `${maskAspect.toFixed(3)} wide a high where the window is ${windowAspect.toFixed(3)}`);
  }
  lines.push(`blood mask at step 1: ${mask.width}x${mask.height}`);

  const photo = await grabPhoto(lab);
  const photoLit = quadrantsLit(photoPixels(photo), photo.width, photo.height);
  if (photo.width !== frame.width || photo.height !== frame.height || !photoLit) {
    problems.push(`step 1: the photo ${photo.width}x${photo.height} (the frame's ${frame.width}x${frame.height}, `
      + `${photoLit ? 'each quarter lit' : 'a quarter black'})`);
  }
  lines.push(`photo at step 1: ${photo.width}x${photo.height} (canvas ${canvas.width}x${canvas.height})`);
  photo.close();

  const portrait: WindowSize = { width: full.height, height: full.width };
  played.setScreen(portrait);
  const turned = await resizeOnce(lab, played, rebuilds, portrait);
  problems.push(...costProblems('turned to portrait', [turned]));
  lines.push(`turned to portrait: ${canvas.width}x${canvas.height}, the drawing buffer set ${turned.reshapes} times`);

  played.setScreen(full);
  played.resizeTo(full);
  return { lines, problems };
}

/** The canary's fault for a round: the drawing buffer set twice in even rounds, left at its size in odd ones. */
const plantFor = (round: number): Plant => (round % 2 === 0 ? 'twice' : 'swallow');

/** The window resized into full screen as the phone's was, `rounds` times, and back each time. */
export async function resize(lab: Lab, options: ResizeOptions): Promise<Report> {
  const full: WindowSize = { width: window.innerWidth, height: window.innerHeight };
  const rounds = options.canary ? Math.max(2, options.rounds) : options.rounds;
  const steady: number[] = [];
  const byStep: ResizeCost[][] = STEPS.map(() => []);
  const toFull: ResizeCost[] = [];
  const problems: string[] = [];
  const drawing = lab.drawing;
  lab.drawing = true;
  const played = new PlayedWindow();
  const rebuilds = new Rebuilds();
  let checkedLines: string[] = [];
  try {
    for (let i = 0; i < 4; i++) await timedFrame(lab);
    for (let round = 0; round < rounds; round++) {
      rebuilds.plant = options.canary ? plantFor(round) : 'none';
      steady.push(await timedFrame(lab));
      for (const [i, step] of STEPS.entries()) {
        byStep[i].push(await resizeOnce(lab, played, rebuilds, sizeAt(full, step)));
      }
      toFull.push(await resizeOnce(lab, played, rebuilds, full));
    }
    rebuilds.plant = 'none';
    const groups: [string, ResizeCost[]][] = [
      ...byStep.map((costs, i): [string, ResizeCost[]] => [`step ${i + 1}`, costs]),
      ['full screen', toFull],
    ];
    for (const [label, costs] of groups) problems.push(...costProblems(label, costs));
    if (!options.canary) {
      const checked = await checkCanvas(lab, played, rebuilds, full);
      checkedLines = checked.lines;
      problems.push(...checked.problems);
    }
  } finally {
    rebuilds.stop();
    played.restore();
    window.dispatchEvent(new Event('resize'));
    await lab.step(1);
    lab.drawing = drawing;
  }
  const lines = [`${full.width}x${full.height} css px at ${window.devicePixelRatio}, ${rounds} rounds; `
    + `a frame with no resize ${median(steady).toFixed(1)} ms`];
  for (const [i, costs] of byStep.entries()) lines.push(costLine(`step ${i + 1}`, costs));
  lines.push(costLine('full screen', toFull));
  lines.push(...checkedLines);
  if (options.canary) return canaryReport(lines, problems);
  return { text: lines.join('\n'), problems };
}

/** The canary's report: both planted faults (the buffer set twice, the buffer left unfitted) must be caught. */
function canaryReport(lines: string[], problems: string[]): Report {
  const caught = {
    'set twice': problems.some((problem) => problem.includes('drawing buffer set')),
    'left unfitted': problems.some((problem) => problem.includes('after the frame')),
  };
  const missed = Object.entries(caught).filter(([, seen]) => !seen).map(([fault]) => fault);
  const caughtCount = Object.keys(caught).length - missed.length;
  lines.push(`canaries: ${caughtCount} of ${Object.keys(caught).length} caught`);
  return {
    text: lines.join('\n'),
    problems: missed.map((fault) => `canary: the drawing buffer ${fault} went unseen`),
  };
}
