// The outline's shape against the thing it goes round (`lab outlines`): an outline is drawn in the first key colour the
// frame hasn't got, else the one it has least of (magenta, cyan or yellow: the mage's glow and skill icons are
// magenta), what's that colour with no outline left out of it. The thing's silhouette is what the engine says is drawn
// (`seen.ts`) at the same moment with all else hidden: the whole of it, whatever stands before it, as the engine's mask
// draws it. An outline pixel deep inside the silhouette is an edge the mask drew within the thing, an outline pixel far
// from it is a stray shape.
// The silhouette was the pixels whose light changed as the thing was hidden: a brown bench under the tavern's thinned
// roof changed too few of them, one behind a table changed only those above it, and the outline drawn rightly round
// each read as far from it.
// From VictorZakharov/last-stand#973: the engine wrote a skinned mesh's mask without its bones, and a hero's outline
// in hero selection ran round his boots' rims and a sleeve held out beside him, as a body in its bind pose; and by
// the inverse of where he was bound, a glove of his floated beside him. A count of the outline's pixels passed both.
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { drawFrame, wholeFrame, type Canvas } from './light';
import { seenNow } from './seen';
import { holdAdaptation } from '../../../src/core/renderer';
import { lateCompiles } from '../../../src/core/shaders';
import { TUNE } from '../../../src/engine/globals';
import { outline, type OutlineTarget } from '../../../src/ui/overlay/outline';

/** The engine's outline, where the commit has one: an A/B's other side may be drawn by three, whose outline pass
 *  reads `outline`'s own state (a named import of a module that commit hasn't got stops its page loading); one
 *  outline (`outlineForEngine(null)`) before the engine's styles (`noOutlines`). */
type EngineOutline = { noOutlines?: () => void; outlineForEngine: (next: null) => void };
const ENGINE_OUTLINE = Object.values(import.meta.glob<EngineOutline>('../../../src/engine/outlined.ts',
  { eager: true }))[0];

/** The outline taken away for the frames drawn next, the engine's as well as the game's. */
function outlineTakenAway(): void {
  outline(null);
  if (ENGINE_OUTLINE?.noOutlines) ENGINE_OUTLINE.noOutlines();
  else ENGINE_OUTLINE?.outlineForEngine(null);
}
import type { Node } from './sceneApi.ts';

/** the colours an outline may be drawn in here, the first the frame hasn't got: each a channel full or none */
const KEYS = [0xff00ff, 0x00ffff, 0xffff00];
/** how far a key's full channels must reach, and its empty ones stay under, for a pixel to be it */
const KEY_FULL = 0.7;
const KEY_NONE = 0.43;
/** the frames an outline is given to reach the engine (the page sends it once a frame) */
const OUTLINE_FRAMES = 3;
/** the draws before one is read: the engine's first after a change isn't its steady one */
const STEADY_DRAWS = 2;
/** how far round an outline pixel the thing must lie on every side for it to be deep inside, and how far out of the
 *  thing an outline pixel is a stray (px of the canvas): the line is some 3 px at the lab's screen, half of it over
 *  the thing's own edge. Read by rays meeting the thing within 14 px, the gaps between his legs and between his arm
 *  and body, which the line rightly fills, were 10% of his outline in the village, on three's commit too. */
const INSIDE_PX = 5;
const FAR_PX = 20;
/** the shares of the outline's pixels that may lie deep inside or far out (a pixel of a frame's grain, a strand of
 *  hair thinner than a pixel) */
export const INSIDE_MOST = 0.02;
/** Maximum allowed gap between an outline and its subject. */
export const FAR_MOST = 0.02;

/** What an outline's shape read: its pixels, and the shares of them deep inside the thing and far from it. */
interface Lie {
  pixels: number;
  inside: number;
  far: number;
}

/** An outline's shape, and the pipelines first asked for in play as it was drawn (each made ahead of its first
 *  outline, or it compiles at a draw). */
export interface OutlineShape extends Lie {
  late: string[];
}

/** Whether pixel `at` (its first channel) is the key colour `key`. */
function isKey(pixels: Float32Array, at: number, key: number): boolean {
  for (let channel = 0; channel < 3; channel++) {
    const full = ((key >> (16 - channel * 8)) & 0xff) > 0;
    const value = pixels[at + channel];
    if (full ? value <= KEY_FULL : value >= KEY_NONE) return false;
  }
  return true;
}

/** A summed-area table of `marks` (`width` by `height`), one row and column of zeros before it. */
function summed(marks: Uint8Array, width: number, height: number): Uint32Array {
  const table = new Uint32Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += marks[y * width + x];
      table[(y + 1) * (width + 1) + x + 1] = table[y * (width + 1) + x + 1] + row;
    }
  }
  return table;
}

/** How many of the marks a table sums lie within `reach` of (x, y), and the square's area, cut to the frame. */
function within(table: Uint32Array, width: number, height: number, x: number, y: number,
  reach: number): { marked: number; area: number } {
  const left = Math.max(0, x - reach);
  const right = Math.min(width, x + reach + 1);
  const top = Math.max(0, y - reach);
  const bottom = Math.min(height, y + reach + 1);
  const row = width + 1;
  const marked = table[bottom * row + right] - table[top * row + right] - table[bottom * row + left]
    + table[top * row + left];
  return { marked, area: (right - left) * (bottom - top) };
}

/** How many of `frame`'s pixels are the key colour `key`. */
function keyIn(frame: Canvas, key: number): number {
  let count = 0;
  for (let at = 0; at < frame.pixels.length; at += 4) {
    if (isKey(frame.pixels, at, key)) count++;
  }
  return count;
}

/** how many more pixels of the key colour than before it was drawn may be left once the outline is taken away (the
 *  scene's own of it moving a little: the mage's glow) */
const LEFT_MOST = 40;

/** The first key colour `frame` hasn't got, else the one it has least of, and how many of its pixels are. */
function keyFor(frame: Canvas): { key: number; already: number } {
  const counts = KEYS.map((key) => ({ key, already: keyIn(frame, key) }));
  const none = counts.find((each) => each.already === 0);
  return none ?? counts.reduce((least, each) => (each.already < least.already ? each : least));
}

/** The outline's pixels in `lined`: those of the key colour there that `shown`, drawn with no outline, hasn't. */
function lineIn(lined: Canvas, shown: Canvas, key: number): Uint8Array {
  const line = new Uint8Array(shown.width * shown.height);
  for (let pixel = 0; pixel < line.length; pixel++) {
    const at = pixel * 4;
    if (isKey(lined.pixels, at, key) && !isKey(shown.pixels, at, key)) line[pixel] = 1;
  }
  return line;
}

/** Where the outline's pixels (`line`) lie against the thing's silhouette (`thing`), both marks of one frame. */
function shapeOf(line: Uint8Array, thing: Uint8Array, width: number, height: number): Lie {
  const thingTable = summed(thing, width, height);
  let pixels = 0;
  let inside = 0;
  let far = 0;
  for (let pixel = 0; pixel < line.length; pixel++) {
    if (!line[pixel]) continue;
    pixels++;
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    const round = within(thingTable, width, height, x, y, INSIDE_PX);
    if (round.marked === round.area) inside++;
    if (within(thingTable, width, height, x, y, FAR_PX).marked === 0) far++;
  }
  return { pixels, inside: pixels ? inside / pixels : 0, far: pixels ? far / pixels : 0 };
}

/** The frame drawn steady at this moment of the game. */
function steadyFrame(lab: Lab): Canvas {
  for (let draw = 0; draw < STEADY_DRAWS; draw++) drawFrame(lab);
  return drawFrame(lab);
}

/** All of the scene but `roots` hidden; returns what shows it again. */
function hideAllBut(roots: readonly Node[]): () => void {
  const over = new Set<Node>();
  for (const root of roots) {
    for (let node = root.parent; node; node = node.parent) over.add(node);
  }
  const hidden: Node[] = [];
  const hideUnder = (parent: Node): void => {
    for (const child of parent.children) {
      if (roots.includes(child)) continue;
      if (over.has(child)) hideUnder(child);
      else if (child.visible) hidden.push(child);
    }
  };
  hideUnder(G.scene);
  for (const node of hidden) node.visible = false;
  return () => {
    for (const node of hidden) node.visible = true;
  };
}

/** Where anything opaque is drawn now (what blends has no outline), a mark a pixel of a frame `width` by `height`, its
 *  rows from the bottom up as `Canvas`'s are. The frame is drawn whole first: the engine leaves out what the frames
 *  before found hidden, and what hid it is gone only now. */
async function drawnMarks(lab: Lab, width: number, height: number): Promise<Uint8Array> {
  await wholeFrame(lab);
  const seen = await seenNow(lab, 'opaque');
  const drawn = seen.drawn();
  const marks = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    const row = Math.floor(((height - 0.5 - y) * seen.height) / height) * seen.width;
    for (let x = 0; x < width; x++) marks[y * width + x] = drawn[row + Math.floor(((x + 0.5) * seen.width) / width)];
  }
  return marks;
}

/** The silhouette of `roots` at this moment, the whole of it whatever stands before it, as the engine's mask draws it:
 *  what's drawn with all else hidden. Throws where anything is still drawn once they're hidden too. */
async function silhouetteOf(lab: Lab, roots: readonly Node[], width: number, height: number):
  Promise<Uint8Array> {
  const showRest = hideAllBut(roots);
  const shown = roots.map((root) => root.visible);
  try {
    const thing = await drawnMarks(lab, width, height);
    for (const root of roots) root.visible = false;
    const left = (await drawnMarks(lab, width, height)).reduce((sum, mark) => sum + mark, 0);
    if (left) throw new Error(`outlines: ${left} pixels still drawn with the thing and all else hidden`);
    return thing;
  } finally {
    roots.forEach((root, index) => {
      root.visible = shown[index];
    });
    showRest();
  }
}

/** `targets` outlined in a key colour and read against the silhouette of `roots`. The bloom and the eye's adaptation
 *  are held as the line is read: its glow is no part of it. */
export async function outlineShape(lab: Lab, targets: OutlineTarget[], roots: Node[]): Promise<OutlineShape> {
  // (read at this moment, before the outline's frames: stepped first, the hero in the village read another pose)
  const { key, already } = keyFor(steadyFrame(lab));
  const lateBefore = lateCompiles.length;
  for (let frame = 0; frame < OUTLINE_FRAMES; frame++) {
    outline(targets, key, 1);
    await lab.step(1);
  }
  const bloom = TUNE.bloom;
  TUNE.bloom = 0;
  holdAdaptation(true);
  try {
    const lined = steadyFrame(lab);
    outlineTakenAway();
    const shown = steadyFrame(lab);
    const left = keyIn(shown, key) - already;
    if (left > LEFT_MOST) throw new Error(`outlines: ${left} pixels of outline drawn after it was taken away`);
    // (before the silhouette: asking what's drawn makes a pipeline of the lab's own)
    const late = lateCompiles.slice(lateBefore);
    const { width, height } = shown;
    const thing = await silhouetteOf(lab, roots, width, height);
    return { ...shapeOf(lineIn(lined, shown, key), thing, width, height), late };
  } finally {
    holdAdaptation(false);
    TUNE.bloom = bloom;
    outline(null);
  }
}
