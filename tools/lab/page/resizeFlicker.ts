// tools/lab resize --drag's flicker watch: the UI as a dragged frame drew it against the same size once it has
// stood. Every few frames of the drag the bottom bar's panels and the lobby's (the inventory open with `--bag`) are
// read as drawn; after the drag the window is put on each of those sizes again, a few frames stepped, and every
// panel standing elsewhere than it stood in the dragged frame is named, and the bottom bar's pixels drawn otherwise
// than they stand, by the panels they lie in. From play on #1242's first push: "inventory tries to relayout itself
// in 4 columns" (a dragged frame laid out by boxes of the scale before), "skill bar flickers" (the whole UI drawn at
// the ratio of the canvas before the frame's resize, its boxes right and its pixels 10 px off). The inventory's
// first row is counted in every frame, and `--film` keeps a small picture of each, and of the bar where it differs.
import { barRoot } from '../../../src/ui/bottomBar';
import { panelsOpen } from '../../../src/ui/menus';
import { drawnFor } from '../../../src/ui/kit/press';
import type { Panel } from '../../../src/ui/kit/panel';
import { canvasUnfitted, framesToStand } from './dragCounts';
import { boxOf, type Lab, type Pictured, type Screen } from './lab';
import { drawnCanvas, readOpaque, type Area } from './pixels';

/** a panel's box as drawn (css px) */
interface Box { x: number; y: number; w: number; h: number }

/** the panels' boxes as drawn, by their place in their tree (`root/index/index...`), with what each says */
type Boxes = Map<string, { box: Box; says: string }>;

/** a dragged frame read whole, to be held to its size once it has stood */
interface Sample { frame: number; size: Screen; boxes: Boxes; bar: BarPixels | null }

/** the bottom bar as a frame drew it: its box (css px, whole) and its pixels there */
interface BarPixels { area: Area; image: ImageData }

/** how far (css px) a panel may stand from where it stands once its size has stood */
const OFF_PX = 1.5;
/** a dragged frame read whole every this many */
const SAMPLE_EVERY = 3;
/** the frames stepped at a size before it counts as stood, at the least (`framesToStand`: past the scene's own
 *  wait, its targets fitted to the size) */
const STAND_FRAMES = 8;
/** how far apart (levels of 255, in any channel) two pixels of the bar are to count as drawn otherwise */
const PIXEL_APART = 40;
/** how far (px) round a pixel of the bar its like is looked for in the frame its size stood in */
const NEAR_PX = 1;
/** the share of the bar's pixels that may be drawn otherwise than once its size has stood (the world behind it
 *  moves on with the frames stepped) */
const BAR_APART = 0.03;
/** the panels named a frame */
const NAMED = 3;
/** the inventory's cells a row as the game lays them on a desktop (`perRow` in ui/stashSheet.ts) */
const ROW_CELLS = 5;
/** how wide a filmed frame's picture is (px) */
const FILM_WIDTH = 960;

/** What the watch found over a drag: frames drawn otherwise than their size stood, and frames whose inventory row
 *  was short. */
export interface FlickerRead {
  offStood: string[];
  rowsShort: string[];
  film: Pictured[];
}

/** The trees read: the bottom bar's, and the lobby's while its panels are open. */
function roots(): [string, Panel][] {
  const found: [string, Panel][] = [];
  const bar = barRoot();
  if (bar?.seen) found.push(['the bottom bar', bar]);
  const menu = document.getElementById('menu');
  const lobby = panelsOpen() && menu ? drawnFor(menu) : null;
  if (lobby?.seen) found.push(['the lobby', lobby]);
  return found;
}

/** Every seen panel's box under `panel`, keyed by its place, into `out`. */
function readTree(panel: Panel, place: string, out: Boxes): void {
  if (!panel.seen) return;
  const box = panel.rect();
  if (box) out.set(place, { box, says: panel.said });
  panel.inside.forEach((child, index) => readTree(child, `${place}/${index}`, out));
}

/** The boxes of every tree read now. */
function boxesNow(): Boxes {
  const out: Boxes = new Map();
  for (const [name, panel] of roots()) readTree(panel, name, out);
  return out;
}

/** How far apart two boxes are: their edges' largest move (css px). */
function apart(a: Box, b: Box): number {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y), Math.abs(a.w - b.w), Math.abs(a.h - b.h));
}

/** the most letters of what a panel says that name it */
const SAYS_MOST = 30;

/** What a panel says in plain words: a line of runs' words joined (`Panel.said` gives its runs as written). */
function wordsOf(says: string): string {
  const runs = [...says.matchAll(/"text":"([^"]*)"/g)].map((run) => run[1]);
  const words = (runs.length > 0 ? runs.join('') : says).trim();
  return words.length > SAYS_MOST ? `${words.slice(0, SAYS_MOST)}...` : words;
}

/** A panel in words: what it or the first panel inside it says, or its place in its tree. */
function nameOf(place: string, says: string, boxes: Boxes): string {
  if (says) return `"${wordsOf(says)}"`;
  for (const [other, read] of boxes) {
    if (read.says && other.startsWith(`${place}/`)) return `the panel round "${wordsOf(read.says)}"`;
  }
  return `its ${place.slice(place.indexOf('/') + 1)}`;
}

/** The inventory's shown cells: how many stand in its first row (none where it isn't open: its cells keep the boxes
 *  of the page's own copy while it's closed, 3 or 4 to a row there, which nobody sees). */
function firstRowCells(): number {
  if (!panelsOpen()) return 0;
  const cells = [...document.querySelectorAll('#inventory > .sitem')].map((cell) => boxOf(cell));
  const shown = cells.filter((box) => box.width >= 1);
  if (shown.length === 0) return 0;
  const top = Math.min(...shown.map((box) => box.top));
  return shown.filter((box) => Math.abs(box.top - top) < 1).length;
}

/** Reads the UI as each dragged frame drew it, and holds it to the same sizes once they've stood. */
export class FlickerWatch {
  private readonly samples: Sample[] = [];
  private readonly sizes: string[] = [];
  private readonly rows: number[] = [];
  private readonly film: (Pictured | Promise<Pictured>)[] = [];

  /** `filmed`: the place a film of the frames is kept under (null: none kept) */
  constructor(private readonly filmed: string | null) {}

  /** The frame just drawn at `size` read, in the task that drew it. */
  take(size: Screen): void {
    const frame = this.sizes.length;
    const named = `${size.width}x${size.height}`;
    this.sizes.push(named);
    this.rows.push(firstRowCells());
    if (frame % SAMPLE_EVERY === 0) this.samples.push({ frame, size, boxes: boxesNow(), bar: barPixels() });
    if (this.filmed === null) return;
    const label = `${this.filmed} ${String(frame + 1).padStart(2, '0')} ${named}`;
    this.film.push(filmed(label));
  }

  /** What the frames read, under `place`: each sample's size stood and read again (the window is left on the
   *  last). */
  async read(lab: Lab, place: string): Promise<FlickerRead> {
    const offStood: string[] = [];
    if (!this.samples.some((sample) => sample.bar)) offStood.push(`${place}: no visible bottom bar sampled`);
    const standFrames = Math.max(STAND_FRAMES, framesToStand());
    for (const sample of this.samples) {
      await lab.showOn(sample.size);
      for (let frame = 0; frame < standFrames; frame++) {
        await lab.step(1);
        await window.__labClock.realFrame();
      }
      // (read in the task that drew it: a WebGPU canvas is read back only there)
      await lab.step(1);
      const unfitted = canvasUnfitted();
      if (unfitted) offStood.push(`${place}, ${sizeOf(sample)}: ${unfitted} as the size stood`);
      offStood.push(...offLines(place, sample, boxesNow()));
      const stood = sample.bar ? readOpaque(sample.bar.area) : null;
      const bar = stood ? barLine(place, sample, stood) : null;
      if (bar) offStood.push(bar);
      if (this.filmed === null) continue;
      this.film.push(filmed(`${this.filmed} ${sizeOf(sample)} stood`));
      if (bar && stood) this.film.push(barPair(`${this.filmed} ${sizeOf(sample)} bar`, sample.bar!.image, stood));
    }
    const rows = rowsLine(place, this.sizes, this.rows);
    return { offStood, rowsShort: rows ? [rows] : [], film: await Promise.all(this.film) };
  }
}

/** A sample's size in words. */
const sizeOf = (sample: Sample): string => `${sample.size.width}x${sample.size.height}`;

/** The bottom bar's pixels as just drawn (none where it isn't seen). */
function barPixels(): BarPixels | null {
  // The root spans the window. Compare the row itself so empty space on either side
  // cannot dilute a shift in the artwork below BAR_APART.
  const element = document.getElementById('bottombar');
  const box = element && barRoot()?.seen ? drawnFor(element)?.rect() : null;
  if (!box || box.w < 1 || box.h < 1) return null;
  const area = { left: Math.floor(box.x), top: Math.floor(box.y), width: Math.ceil(box.w), height: Math.ceil(box.h) };
  return { area, image: readOpaque(area) };
}

/** How far `a`'s pixel at `at` is from `b`'s at `other` (byte offsets): the most of its channels' differences. */
function channelsApart(a: ImageData, b: ImageData, at: number, other: number): number {
  const red = Math.abs(a.data[at] - b.data[other]);
  const green = Math.abs(a.data[at + 1] - b.data[other + 1]);
  const blue = Math.abs(a.data[at + 2] - b.data[other + 2]);
  return Math.max(red, green, blue);
}

/** Whether `a`'s pixel at (`x`, `y`) is drawn otherwise than `b` has it: further than `PIXEL_APART` from each of
 *  `b`'s pixels within `NEAR_PX` of it. A picture painted at the ratio before and drawn stretched till the size
 *  stands (`mayRestale` in ui/kit/kitCounts.ts) is a shade softer, its edges a part of a pixel off; a frame drawn
 *  moved, scaled or blank is further. */
function pixelApart(a: ImageData, b: ImageData, x: number, y: number): boolean {
  const at = (y * a.width + x) * 4;
  for (let down = -NEAR_PX; down <= NEAR_PX; down++) {
    for (let across = -NEAR_PX; across <= NEAR_PX; across++) {
      const nearX = x + across;
      const nearY = y + down;
      if (nearX < 0 || nearY < 0 || nearX >= b.width || nearY >= b.height) continue;
      if (channelsApart(a, b, at, (nearY * b.width + nearX) * 4) <= PIXEL_APART) return false;
    }
  }
  return true;
}

/** The share of `a`'s pixels drawn otherwise than `b` has them (`pixelApart`; pictures of one size). */
function shareApart(a: ImageData, b: ImageData): number {
  if (a.width !== b.width || a.height !== b.height) return 1;
  const whole = { x: 0, y: 0, w: a.width, h: a.height };
  return apartIn(a, b, whole) / (a.width * a.height);
}

/** The pixels apart in `a` and `b` (pictures of one size) inside `box` (css px, from the pictures' top left). */
function apartIn(a: ImageData, b: ImageData, box: Box): number {
  const left = Math.max(0, Math.floor(box.x));
  const top = Math.max(0, Math.floor(box.y));
  const right = Math.min(a.width, Math.ceil(box.x + box.w));
  const bottom = Math.min(a.height, Math.ceil(box.y + box.h));
  let apart = 0;
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      if (pixelApart(a, b, x, y)) apart++;
    }
  }
  return apart;
}

/** The bar's panels that say or show something, worst first by their pixels drawn otherwise, in words. */
function barPanelsApart(sample: Sample, stood: ImageData): string {
  const bar = sample.bar!;
  const found: Off[] = [];
  for (const [key, read] of sample.boxes) {
    if (!key.startsWith('the bottom bar') || !read.says) continue;
    const box = { ...read.box, x: read.box.x - bar.area.left, y: read.box.y - bar.area.top };
    const apart = apartIn(bar.image, stood, box);
    if (apart > 0) found.push({ name: `${nameOf(key, read.says, sample.boxes)} (${key})`, px: apart });
  }
  found.sort((a, b) => b.px - a.px);
  return found.slice(0, NAMED).map((panel) => `${panel.name} ${panel.px} px`).join(', ');
}

/** The bar drawn otherwise in a sample than in `stood`, the frame drawn at its size stood, in a line (null: alike). */
function barLine(place: string, sample: Sample, stood: ImageData): string | null {
  if (!sample.bar) return null;
  const share = shareApart(sample.bar.image, stood);
  if (share <= BAR_APART) return null;
  return `${place}, frame ${sample.frame + 1} (${sizeOf(sample)}): ${(share * 100).toFixed(1)}% of the bottom bar's `
    + `pixels drawn otherwise than once the size has stood, most in ${barPanelsApart(sample, stood)}`;
}

/** a panel drawn off where it stands, named, and by how much (css px) */
interface Off { name: string; px: number }

/** A sample's panels standing elsewhere than `stood` has them, a line a tree. */
function offLines(place: string, sample: Sample, stood: Boxes): string[] {
  const byTree = new Map<string, Off[]>();
  for (const [key, read] of sample.boxes) {
    const settled = stood.get(key);
    if (!settled) continue;
    const px = apart(read.box, settled.box);
    if (px <= OFF_PX) continue;
    const tree = key.split('/')[0];
    const off = byTree.get(tree) ?? [];
    off.push({ name: nameOf(key, read.says, sample.boxes), px });
    byTree.set(tree, off);
  }
  const size = `${sample.size.width}x${sample.size.height}`;
  return [...byTree].map(([tree, off]) => {
    off.sort((a, b) => b.px - a.px);
    const worst = off.slice(0, NAMED).map((panel) => `${panel.name} ${panel.px.toFixed(1)} px`);
    return `${place}, frame ${sample.frame + 1} (${size}): ${off.length} of ${tree}'s panels drawn off where `
      + `they stand once the size has stood, ${worst.join(', ')}`;
  });
}

/** The frames whose inventory row was short, in a line (null: none, or no inventory read). */
function rowsLine(place: string, sizes: string[], rows: number[]): string | null {
  if (!rows.some((cells) => cells > 0)) return null;
  const short = sizes.filter((_, frame) => rows[frame] !== ROW_CELLS);
  if (short.length === 0) return null;
  const counted = [...new Set(rows.filter((cells) => cells !== ROW_CELLS))].join(', ');
  return `${place}: the inventory's first row not ${ROW_CELLS} cells in ${short.length} of ${sizes.length} `
    + `dragged frames but ${counted} (${short[0]} to ${short[short.length - 1]})`;
}

/** The bar as a dragged frame drew it over the bar as its size stood drew it, at their own pixels, under `label`. */
function barPair(label: string, dragged: ImageData, stood: ImageData): Pictured {
  const pair = document.createElement('canvas');
  pair.width = dragged.width;
  pair.height = dragged.height * 2;
  const context = pair.getContext('2d')!;
  context.putImageData(dragged, 0, 0);
  context.putImageData(stood, 0, dragged.height);
  const tile = { view: 'screen' as const, png: pair.toDataURL('image/png'), width: pair.width, height: pair.height };
  return { label, tiles: [tile], notes: ['dragged over stood'] };
}

/** Copy the frame now, while the WebGPU canvas is still readable. A full-size readback and synchronous
 *  PNG encoding here blocked the GPU completion callback and counted filming time as a GPU stall. */
async function filmed(label: string): Promise<Pictured> {
  const shrunk = document.createElement('canvas');
  shrunk.width = FILM_WIDTH;
  shrunk.height = Math.round((FILM_WIDTH * innerHeight) / innerWidth);
  shrunk.getContext('2d', { alpha: false })!.drawImage(drawnCanvas(), 0, 0, shrunk.width, shrunk.height);
  const png = await new Promise<string>((resolve, reject) => {
    shrunk.toBlob((blob) => {
      if (!blob) return reject(new Error(`resize: could not encode ${label}`));
      const reader = new FileReader();
      reader.onerror = () => reject(reader.error);
      reader.onload = () => resolve(String(reader.result));
      reader.readAsDataURL(blob);
    }, 'image/png');
  });
  const tile = { view: 'screen' as const, png, width: shrunk.width, height: shrunk.height };
  return { label, tiles: [tile], notes: [] };
}
