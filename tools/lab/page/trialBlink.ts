// `lab trialzoom --spots`' blink: the camera turned half a degree a frame through a few degrees, and the pixels that
// blink counted, lit or dark for one frame alone with the frames either side of it alike (from play, at the arch's
// foot from above, as the camera turned between two views a few degrees apart: "texture flicker is in both views",
// a band along the rock's foot). A turn moves every textured pixel, but steadily: a pixel that differs from both
// frames beside it, while those two agree, is no turn's but a flicker's. Read again with each of the room's parts
// that may blink left out (the cut slices' ghost feet, the slices' fading twins, the slices themselves), it names
// the part the blinks are in.
import type { Lab, Pictured } from './lab';
import { Mesh, type LitMaterial, type Node } from '../../../src/engine/api/index.ts';
import type { Tile } from './lab';
import { faceCamera, holdAdaptation } from '../../../src/core/renderer';
import { builtRoom } from './roomFrame';
import { holdCutFades } from './trialFades';
import { drawFrame } from './light';
import { pixelLight, type Canvas, type CanvasBox } from './canvasLight';
import { TUNE } from '../../../src/engine/globals';

/** how far the camera turns a frame (radians: half a degree) */
const STEP = Math.PI / 360;
/** how much a pixel's light changes, at least, to count as a change (Rec. 709 light, the cave's lit rock some 0.05) */
const CHANGED = 0.02;
/** every how many pixels across and down a frame is read */
const SAMPLE = 2;
/** the screen's tiles across and down, a blink's place said by its tile */
const TILES_ACROSS = 8;
const TILES_DOWN = 6;
/** the box of the screen watched frame by frame (shares of its width and height from its top left): the rock's foot
 *  left of the arch from above, where the owner saw it flicker */
const WATCHED = { left: 0.125, right: 0.375, top: 0.333, bottom: 0.833 };

/** Whether a sampled pixel lies in the watched box (the canvas is read from its bottom row up). */
function watched(x: number, y: number, across: number, down: number): boolean {
  const share = x / across;
  const fromTop = 1 - y / down;
  return share >= WATCHED.left && share < WATCHED.right && fromTop >= WATCHED.top && fromTop < WATCHED.bottom;
}

/** how many times the box's pixels are drawn in its film, across and down */
const FILM_SCALE = 2;
/** how much a change is brightened in the film's last picture */
const CHANGE_GAIN = 6;

/** The watched box of a frame, in pixels (its rows from the bottom up, as the canvas is read). */
interface BoxPixels {
  left: number;
  bottom: number;
  width: number;
  height: number;
}

/** The watched box in a frame `width` by `height`. */
function watchedBox(width: number, height: number): BoxPixels {
  const left = Math.floor(WATCHED.left * width);
  const bottom = Math.floor((1 - WATCHED.bottom) * height);
  return {
    left,
    bottom,
    width: Math.floor(WATCHED.right * width) - left,
    height: Math.floor((1 - WATCHED.top) * height) - bottom,
  };
}

/** The watched box's pixels of `frame`, its encoded channels as read. */
function cropOf(frame: Canvas, box: BoxPixels): Float32Array {
  const crop = new Float32Array(box.width * box.height * 4);
  for (let row = 0; row < box.height; row++) {
    const from = ((box.bottom + row) * frame.width + box.left) * 4;
    crop.set(frame.pixels.subarray(from, from + box.width * 4), row * box.width * 4);
  }
  return crop;
}

/** A crop drawn as a tile at `FILM_SCALE` times its size, its rows turned top down. */
function cropTile(crop: Float32Array, box: BoxPixels, view: string): Tile {
  const small = document.createElement('canvas');
  small.width = box.width;
  small.height = box.height;
  const context = small.getContext('2d')!;
  const image = context.createImageData(box.width, box.height);
  for (let row = 0; row < box.height; row++) {
    for (let x = 0; x < box.width; x++) {
      const from = (row * box.width + x) * 4;
      const to = ((box.height - 1 - row) * box.width + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        image.data[to + channel] = Math.round(Math.min(1, Math.max(0, crop[from + channel])) * 255);
      }
      image.data[to + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const large = document.createElement('canvas');
  large.width = box.width * FILM_SCALE;
  large.height = box.height * FILM_SCALE;
  const drawn = large.getContext('2d')!;
  drawn.imageSmoothingEnabled = false;
  drawn.drawImage(small, 0, 0, large.width, large.height);
  return { view, png: large.toDataURL('image/png'), width: large.width, height: large.height };
}

/** What `now` has that neither `before` nor `after` has: each channel's least change from the two, brightened. */
function changeOf(before: Float32Array, now: Float32Array, after: Float32Array): Float32Array {
  const change = new Float32Array(now.length);
  for (let at = 0; at < now.length; at += 4) {
    for (let channel = 0; channel < 3; channel++) {
      const fromBefore = Math.abs(now[at + channel] - before[at + channel]);
      const fromAfter = Math.abs(now[at + channel] - after[at + channel]);
      change[at + channel] = Math.min(fromBefore, fromAfter) * CHANGE_GAIN;
    }
  }
  return change;
}

/** The film of the watched box round frame `worst` of `crops`. */
function filmOf(crops: Float32Array[], worst: number, box: BoxPixels, label: string): Pictured {
  const tiles = [
    cropTile(crops[worst - 1], box, `frame ${worst - 1}`),
    cropTile(crops[worst], box, `frame ${worst}`),
    cropTile(crops[worst + 1], box, `frame ${worst + 1}`),
    cropTile(changeOf(crops[worst - 1], crops[worst], crops[worst + 1]), box, `frame ${worst}'s own, x${CHANGE_GAIN}`),
  ];
  return { label, tiles, notes: [`the rock's foot round frame ${worst}, where it blinked most`] };
}

/** The whole frame two before a twin gave way (`handed`), the frame before, the frame it did, the one after, and
 *  what the frame it did had that neither beside it had. */
function handoverFilm(frames: Float32Array[], handed: number, box: BoxPixels, label: string): Pictured {
  const [before2, before, at, after] = frames;
  const tiles = [
    cropTile(before2, box, `frame ${handed - 2}`),
    cropTile(before, box, `frame ${handed - 1}`),
    cropTile(at, box, `frame ${handed}: the slice whole`),
    cropTile(after, box, `frame ${handed + 1}`),
    cropTile(changeOf(before, at, after), box, `frame ${handed}'s own, x${CHANGE_GAIN}`),
  ];
  return { label: `${label}-handover`, tiles, notes: [`the frame a twin gave way to its slice whole, ${handed}`] };
}

/** a frame read and left unread first: the engine shows a node's `visible` a frame late */
const UNREAD: CanvasBox = { left: 0, bottom: 0, width: 1, height: 1 };

/** A part of the room left out of a read, by the names of its nodes. */
export interface LeftOut {
  name: string;
  matches: (node: Node) => boolean;
}

/** The parts read without, each in a sweep of its own. */
export const LEFT_OUT: readonly LeftOut[] = [
  { name: 'the ghost feet', matches: (node) => / ghost$/.test(node.name) && /^rock \d+/.test(node.name) },
  { name: 'the fading twins', matches: (node) => /^rock \d+ fade$/.test(node.name) },
  { name: 'the slices', matches: (node) => /^rock \d+$/.test(node.name) },
];

/** a slice of the cavern's wall or its fading twin, by its node's name */
const SLICE_OR_TWIN = /^rock \d+( fade)?$/;

/** Whether `node` is, or is inside, a slice or its twin. */
function inSlice(node: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) {
    if (SLICE_OR_TWIN.test(at.name)) return true;
  }
  return false;
}

/** The slices' relief taken out (each material's normal scale set to none in place, so the material keeps
 *  every other say it has, the twins' fading among them), and the call that puts it back: read so, a blink in
 *  the rock's crack lines that goes is its relief's. */
export function reliefTakenOut(): () => void {
  const scales = sliceMaterials().filter((material) => material.normalMap);
  const kept = scales.map((material) => material.normalScale.clone());
  for (const material of scales) material.normalScale.set(0, 0);
  told(scales);
  return () => {
    scales.forEach((material, at) => material.normalScale.copy(kept[at]));
    told(scales);
  };
}

/** The slices' shine taken out (each material as rough as can be, its roughness map unread), and the call that
 *  puts it back: read so, a blink in the crack lines that goes is a highlight's, narrower than a pixel. */
export function shineTakenOut(): () => void {
  const materials = sliceMaterials();
  const kept = materials.map((material) => ({ roughness: material.roughness, map: material.roughnessMap }));
  for (const material of materials) {
    material.roughness = 1;
    material.roughnessMap = null;
  }
  told(materials);
  return () => {
    materials.forEach((material, at) => {
      material.roughness = kept[at].roughness;
      material.roughnessMap = kept[at].map;
    });
    told(materials);
  };
}

/** The layers' way of drawing taken out (`TUNE.oneLayer` 0: a blended stand-in drawn whole, each of its faces
 *  over the last, not its nearest alone), and the call that puts it back: read so, a blink that goes is the
 *  nearest layer's drawing, not the twin's look. */
export function layersTakenOut(): () => void {
  const was = TUNE.oneLayer;
  const materials = sliceMaterials();
  TUNE.oneLayer = 0;
  told(materials);
  return () => {
    TUNE.oneLayer = was;
    told(materials);
  };
}

/** The slices' twins drawn in layers again, as before (each twin's material marked `inLayers`, the nearest of its
 *  layers alone drawn), and the call that puts them back: `lab trialzoom --spots`' stipple canary. */
export function twinsInLayers(): () => void {
  const twins = twinMaterials();
  const were = twins.map((material) => material.userData.inLayers);
  for (const material of twins) material.userData.inLayers = true;
  told(twins);
  return () => {
    twins.forEach((material, at) => {
      material.userData.inLayers = were[at];
    });
    told(twins);
  };
}

/** Every material the slices' twins are drawn with, once each. */
function twinMaterials(): LitMaterial[] {
  const found = new Set<LitMaterial>();
  builtRoom('trials').group.traverse((node) => {
    if (!(node instanceof Mesh) || !inTwin(node) || Array.isArray(node.material)) return;
    found.add(node.material as LitMaterial);
  });
  return [...found];
}

/** Whether `node` is a slice's twin or under one (a twin is a group of the slice's meshes again). */
function inTwin(node: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) {
    if (TWIN.test(at.name)) return true;
  }
  return false;
}

/** a slice's twin, by its node's name */
const TWIN = /^rock \d+ fade$/;

/** Every material the slices and their twins are drawn with, once each. */
function sliceMaterials(): LitMaterial[] {
  const found = new Set<LitMaterial>();
  builtRoom('trials').group.traverse((node) => {
    if (!(node instanceof Mesh) || !inSlice(node) || Array.isArray(node.material)) return;
    found.add(node.material as LitMaterial);
  });
  return [...found];
}

/** The engine told each of `materials` changed. */
function told(materials: LitMaterial[]): void {
  for (const material of materials) material.needsUpdate = true;
}

/** What a sweep read: the pixels that blinked in all, the frame that blinked most and its degrees, and the tile of
 *  the screen they blinked most in. */
export interface Blinks {
  total: number;
  worstFrame: number;
  worstDegrees: number;
  worstTile: string;
  /** each of the slices' twins and ghosts drawn in the sweep, the runs of frames it was drawn in ("4-9, 12-30") */
  drawnRuns: string;
  /** the blinks in the watched box, frame by frame ("frame:count", the frames with none left out) */
  watchedByFrame: string;
  /** the blinks in the watched box in each frame, by its number (the first and last none: a blink needs both
   *  frames beside it) */
  watched: number[];
  /** the frame the turn ends at, the frames after it held still */
  turnEnd: number;
  /** the watched box in the frames either side of the one that blinked most there and in it, and what that frame
   *  had that neither beside it had, side by side at twice their size */
  film: Pictured;
  /** the whole frame round the first frame a twin gave way to its slice whole (two before, the frame, one after,
   *  and what it had that neither beside it had), or null where none did */
  handover: Pictured | null;
  /** the view at the sweep's middle, darkened, its pixels that blinked red (the more often, the redder) */
  map: Pictured;
}

/** The nodes of the room `part` matches, which were shown. */
function shownOf(part: LeftOut | null): Node[] {
  const nodes: Node[] = [];
  if (!part) return nodes;
  builtRoom('trials').group.traverse((node) => {
    if (part.matches(node) && node.visible) nodes.push(node);
  });
  return nodes;
}

/** a slice's twin or ghost, by its node's name */
const TWIN_OR_GHOST = /^rock \d+ (fade|ghost)$/;

/** The slices' twins and ghosts drawn now, by name. */
function twinsAndGhosts(): string[] {
  const drawn: string[] = [];
  builtRoom('trials').group.traverse((node) => {
    if (TWIN_OR_GHOST.test(node.name) && node.visible) drawn.push(node.name);
  });
  return drawn;
}

/** The frames in `frames` as runs ("4-9, 12"). */
function runsOf(frames: number[]): string {
  const runs: string[] = [];
  let start = frames[0];
  for (let k = 1; k <= frames.length; k++) {
    if (k < frames.length && frames[k] === frames[k - 1] + 1) continue;
    const end = frames[k - 1];
    runs.push(start === end ? `${start}` : `${start}-${end}`);
    start = frames[k];
  }
  return runs.join(', ');
}

/** The frame drawn at the camera's yaw `yaw`, the game stepped a frame first, `part` left out of it. */
async function frameAt(lab: Lab, yaw: number, part: LeftOut | null): Promise<Canvas> {
  faceCamera(yaw);
  await lab.step(1);
  const hidden = shownOf(part);
  for (const node of hidden) node.visible = false;
  try {
    drawFrame(lab, UNREAD);
    return drawFrame(lab);
  } finally {
    for (const node of hidden) node.visible = true;
  }
}

/** The light of every sampled pixel of `frame`. */
function lightsOf(frame: Canvas): Float32Array {
  const across = Math.floor(frame.width / SAMPLE);
  const down = Math.floor(frame.height / SAMPLE);
  const lights = new Float32Array(across * down);
  for (let y = 0; y < down; y++) {
    for (let x = 0; x < across; x++) {
      const at = (y * SAMPLE * frame.width + x * SAMPLE) * 4;
      lights[y * across + x] = pixelLight(frame, at);
    }
  }
  return lights;
}

/** Whether a pixel's light `now` blinked between `before` and `after`: off both the same way, which agree. */
function blinked(before: number, now: number, after: number): boolean {
  const fromBefore = now - before;
  const fromAfter = now - after;
  if (Math.abs(fromBefore) < CHANGED || Math.abs(fromAfter) < CHANGED) return false;
  if (Math.sign(fromBefore) !== Math.sign(fromAfter)) return false;
  return Math.abs(before - after) < CHANGED / 2;
}

/** The tile of the screen a sampled pixel lies in, said as its column and row from the top left (the canvas is read
 *  from its bottom row up). */
function tileOf(x: number, y: number, across: number, down: number): string {
  const column = Math.floor((x / across) * TILES_ACROSS);
  const row = TILES_DOWN - 1 - Math.floor((y / down) * TILES_DOWN);
  return `${column + 1} across, ${row + 1} down of ${TILES_ACROSS}x${TILES_DOWN}`;
}

/** The camera swept from `from` to `to` (radians) half a degree a frame, then held still `held` frames there, the
 *  fades let go as in play, and the pixels that blinked counted, with `part` left out of every frame where one is
 *  given. Held, a slice the sweep brought back fades in to whole with nothing else moving. */
export async function sweepBlinks(
  lab: Lab, from: number, to: number, part: LeftOut | null = null, held = 0,
): Promise<Blinks> {
  const steps = Math.max(2, Math.round(Math.abs(to - from) / STEP));
  const last = steps + held;
  let total = 0;
  let worstFrame = 0;
  let worstDegrees = 0;
  const tiles = new Map<string, number>();
  let counts = new Uint16Array(0);
  let middle: Float32Array = new Float32Array(0);
  let across = 0;
  let down = 0;
  const drawnIn = new Map<string, number[]>();
  const inBox: string[] = [];
  const watchedCounts: number[] = [];
  const crops: Float32Array[] = [];
  let box: BoxPixels = { left: 0, bottom: 0, width: 1, height: 1 };
  let worstInBox = 1;
  let mostInBox = -1;
  const whole: Float32Array[] = [];
  let wholeBox: BoxPixels = box;
  let handedAt = -1;
  let lastDrawn = new Set<string>();
  holdCutFades(false);
  holdAdaptation(true);
  try {
    const frames: Float32Array[] = [];
    for (let k = 0; k <= last; k++) {
      const frame = await frameAt(lab, from + ((to - from) * Math.min(k, steps)) / steps, part);
      const drawnNow = new Set(twinsAndGhosts());
      for (const name of drawnNow) drawnIn.set(name, [...(drawnIn.get(name) ?? []), k]);
      const handed = [...lastDrawn].some((name) => name.endsWith(' fade') && !drawnNow.has(name));
      if (handed && handedAt < 0 && k >= 2) handedAt = k;
      lastDrawn = drawnNow;
      wholeBox = { left: 0, bottom: 0, width: frame.width, height: frame.height };
      if (handedAt < 0 || k <= handedAt + 1) {
        whole.push(cropOf(frame, wholeBox));
        if (whole.length > 4) whole.shift();
      }
      box = watchedBox(frame.width, frame.height);
      crops.push(cropOf(frame, box));
      across = Math.floor(frame.width / SAMPLE);
      down = Math.floor(frame.height / SAMPLE);
      frames.push(lightsOf(frame));
    }
    counts = new Uint16Array(frames[0].length);
    middle = frames[Math.floor(steps / 2)];
    for (let k = 1; k < last; k++) {
      let count = 0;
      let boxed = 0;
      for (let at = 0; at < frames[k].length; at++) {
        if (!blinked(frames[k - 1][at], frames[k][at], frames[k + 1][at])) continue;
        count++;
        if (watched(at % across, Math.floor(at / across), across, down)) boxed++;
        counts[at]++;
        const tile = tileOf(at % across, Math.floor(at / across), across, down);
        tiles.set(tile, (tiles.get(tile) ?? 0) + 1);
      }
      total += count;
      if (boxed > 0) inBox.push(`${k}:${boxed}`);
      watchedCounts[k] = boxed;
      if (boxed > mostInBox) {
        mostInBox = boxed;
        worstInBox = k;
      }
      if (count > worstFrame) {
        worstFrame = count;
        worstDegrees = Math.round(((to - from) * Math.min(k, steps)) / steps * (180 / Math.PI) * 10) / 10;
      }
    }
  } finally {
    holdAdaptation(false);
    holdCutFades(true);
    faceCamera(from);
  }
  const worst = [...tiles].sort((one, other) => other[1] - one[1])[0];
  const worstTile = worst ? `${worst[0]} (${worst[1]})` : 'none';
  const label = part ? `blinks-without-${part.name.replace(/\W+/g, '-')}` : 'blinks';
  const said = [`${total} pixels blinked`, part ? `without ${part.name}` : 'everything drawn'];
  const map = { label, tiles: [blinkMap(middle, counts, across, down)], notes: said };
  const drawnRuns = [...drawnIn].map(([name, frames]) => `${name} ${runsOf(frames)}`).join('; ') || 'none';
  const watchedByFrame = inBox.join(' ') || 'none';
  const film = filmOf(crops, worstInBox, box, `${label}-film`);
  const handover = handedAt > 0 && whole.length === 4 ? handoverFilm(whole, handedAt, wholeBox, label) : null;
  const byFrame = Array.from({ length: last + 1 }, (_, k) => watchedCounts[k] ?? 0);
  return {
    total, worstFrame, worstDegrees, worstTile, drawnRuns, watchedByFrame,
    watched: byFrame, turnEnd: steps, film, handover, map,
  };
}

/** how many blinks make a pixel of the map wholly red */
const REDDEST = 4;

/** The view `lights` (sampled, its rows from the bottom up) darkened, each pixel red by how often it blinked. */
function blinkMap(lights: Float32Array, counts: Uint16Array, across: number, down: number): Tile {
  const canvas = document.createElement('canvas');
  canvas.width = across;
  canvas.height = down;
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(across, down);
  for (let y = 0; y < down; y++) {
    for (let x = 0; x < across; x++) {
      const from = y * across + x;
      const to = ((down - 1 - y) * across + x) * 4;
      const grey = Math.min(255, Math.sqrt(lights[from]) * 255 * 0.6);
      const red = Math.min(1, counts[from] / REDDEST);
      image.data[to] = grey + (255 - grey) * red;
      image.data[to + 1] = grey * (1 - red);
      image.data[to + 2] = grey * (1 - red);
      image.data[to + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  return { view: 'screen', png: canvas.toDataURL('image/png'), width: across, height: down };
}

/** A line of a sweep's blinks. */
export function blinksLine(where: string, read: Blinks): string {
  return `${where}: ${read.total} pixels blinked, at most ${read.worstFrame} in a frame (${read.worstDegrees} `
    + `degrees in), most in the tile ${read.worstTile}; drawn: ${read.drawnRuns}; `
    + `in the rock's foot by frame: ${read.watchedByFrame}`;
}
