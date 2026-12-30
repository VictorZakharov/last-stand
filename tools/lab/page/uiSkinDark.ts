// `lab ui`'s `villageMapHeld` state (`uiVillageMapHeld.ts`): each hand's skin drawn black where his eyes see it as
// he holds the map. A skin's normals are turned by its bones as its points are, and where its bones stretch a strip
// of it (between the thumb spread off the palm and the palm's edge, which the sculpt bridges at rest) the strip's
// faces turned onto the eye while its normals stood edge on to it: lit as if nothing faced them, a black hole at the
// thumb's root through his eyes on every hero (round 7's reviews), and the hands' look bent its maps from those
// normals. The engine now lifts a skin's normal towards the eye where it stands edge on to it or past (Bulwark's
// `skin_true`, `mapped_kept`). Read off the frame as drawn, a black patch is counted:
// - a hand's pixels are those its hiding changes in the frame drawn in plain colours (the engine's debug look 3):
//   no light there, so not its shadow on his forearm, whose tattoos read black;
// - of those, a pixel drawn near black where the plain frame isn't (the tattoos are black in their own colour);
// - inside the hand, `INSIDE` pixels in from its rim (its rim over the dark fence behind it read black);
// - in a patch, every pixel within `PATCH` of it black too: the 1 to 2 pixel crease where his palm turns away from
//   his eye is the contour's shade, as a hand drawn by any light has one, and read 400 to 1900 pixels, and the
//   3 to 5 pixel shadow of his thumb on his palm 240; the hole was solid triangles some 25 pixels across (796
//   pixels on the mage's right thumb at frame 80, on the engine before the fix: 0 with it).
// A reading of the geometry (its faces against its normals) said the pleats were still there after the fix, where
// the frame had none: the player sees the frame.
// Its first fix lit such skin by its own faces, and where his thumb's ball folds into his palm the skin passes
// through itself, each facet of the fold lit its own way: a pale torn band of slivers (round 8's review: "torn,
// faceted, inside-out skin"), where the engine before had a dark crease. The lift is smooth over a fold. So a
// hand's light is read in steps too: a pixel whose light (its lit
// colour over its plain one) jumps from its neighbour's by `STEP` or more where their plain colours agree (a
// tattoo's edge or a nail's is its colour's step, not the light's), inside the hand.
import type { Hand } from '../../../src/entities/models/hands';
import { Color } from '../../../src/engine/api/index.ts';
import type { Material, Mesh } from '../../../src/engine/api/index.ts';
import { TUNE } from '../../../src/engine/globals';
import type { Lab, Pictured, Tile } from './lab';
import { drawFrame, type Canvas } from './light';
import type { Side } from './uiVillageMapTurns';

/** a hand's skin on one read: its pixels as drawn, those of them drawn near black and the box they lie in (the
 *  screen's shares from its top left, none where there are none), and those lit in steps and theirs */
export interface SkinDark {
  pixels: number;
  black: number;
  box: ShareBox | null;
  steps: number;
  stepBox: ShareBox | null;
}

/** a box on the screen, shares of its width and height from its top left */
export interface ShareBox {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** the most of a hand's pixels that may be drawn near black in patches: the hole was 796 on the mage's right
 *  thumb, and specks in the shade of a palm as the sheet comes up read 69 to 95 (the mage) and 74 to 81 (the
 *  ranger), run to run */
export const BLACK_MOST = 200;
/** the most of a hand's pixels whose light may step from a neighbour's: lit by its faces (the engine's fix of the
 *  hole first) the mage's hands read 335 and 474 at their worst, the torn band; lifted onto the eye (Bulwark's
 *  `skin_true` now) 154 and 89, its nails' and creases' edges */
export const STEPS_MOST = 250;
/** how far apart two neighbours' light must be, one over the other, for a step */
const STEP = 1.5;
/** how bright the brighter of two neighbours must be lit for their step to count, its channels summed (of white
 *  each): in the shade the frame's grain alone steps pixels apart by more than `STEP` */
const LIT_LEAST = 0.3;
/** how far apart two neighbours' plain colours may be, a share of the brighter, for their step to be the light's */
const PLAIN_ALIKE = 0.1;
/** how bright a pixel's brightest channel may be and still count as black (of white) */
const BLACK_UNDER = 0.05;
/** how bright a pixel's brightest channel must be in plain colours for its black to be the light's (of white) */
const PLAIN_LEAST = 0.08;
/** the engine's debug look that draws each surface in a plain colour, its own, unlit (`TUNE.debug`) */
export const PLAIN_LOOK = 3;
/** how far a pixel's channels must move in plain colours, summed, as its hand is hidden for it to be the hand's
 *  (of white) */
const HAND_CHANGES = 0.06;
/** how far in from the hand's rim a black pixel must lie to count (pixels: each within it the hand's) */
const INSIDE = 4;
/** how far round a black pixel every pixel must be black too for it to count (pixels: a patch 5 across) */
const PATCH = 2;
/** the colours a counted pixel is pictured in: black, and lit in steps */
const MARK = [255, 0, 255];
const STEP_MARK = [0, 255, 255];
/** a box of one pixel: a frame drawn for the engine to settle what was shown or hidden, its pixels unread */
const UNREAD = { left: 0, bottom: 0, width: 1, height: 1 };

/** its canary: one hand's skin given a black colour for the lit frame alone, every pixel of it lit black */
export const SKIN_DARK_CANARY = {
  name: 'its skin drawn black',
  what: 'one hand\'s skin coloured black in the lit frame alone',
};

/** the steps' canary: one hand's bare skin in the lit frame lit in facets, a square of `FACET` pixels in two
 *  lit `FACET_LIFT` times the rest, as the fold's facets were lit each its own way. It is laid on the frame read,
 *  over the pixels the read takes for that hand's bare skin, so it holds the read and its mask, not the engine: a
 *  fault planted in the hand as drawn never reached the read. Shaded flat (`flatShading`) a hand read as before
 *  (the hands' look rebuilds its normal after the engine's flat branch); its vertex normals scattered, as before
 *  too (a skinned mesh's normals reach the GPU once); its relief raised 12 times, the ranger's left hand read 106
 *  pixels and the warrior's none. */
export const SKIN_STEPS_CANARY = {
  name: 'its skin lit in steps',
  what: 'one hand\'s bare skin lit in facets in the frame read',
};
/** the canary's facets' size, pixels a side */
const FACET = 6;
/** how many times brighter the canary's lit facets are */
const FACET_LIFT = 1.6;

/** how a canary spoils a hand's skin: coloured black for the lit frame, or lit in facets in the frame read */
export type SkinSpoil = 'black' | 'faceted';

/** The frame drawn now, read after a frame drawn first: the engine shows a node's `visible` a frame late. */
export function settledFrame(lab: Lab): Canvas {
  drawFrame(lab, UNREAD);
  return drawFrame(lab);
}

/** The meshes of `hand` itself that are shown: its skin, glove and nails, open or shut (never the forearm its
 *  `vis` carries: read with the hand, the mage's tattoos round his wrist were its black). */
export function shownMeshes(hand: Hand): Mesh[] {
  const own = [hand.skin, hand.bareSkin, hand.glove, hand.nails, hand.shut?.skin, hand.shut?.nails];
  return own.filter((mesh): mesh is NonNullable<typeof mesh> => !!mesh && mesh.visible);
}

/** The meshes of `hand`'s bare skin that are shown, open or shut: its light is read in steps over these alone, as a
 *  glove's leather has a relief of its own (the ranger's pebbled glove read 4400 to 8700 pixels in steps). */
function skinMeshes(hand: Hand): Mesh[] {
  const own = [hand.skin, hand.bareSkin, hand.shut?.skin];
  return own.filter((mesh): mesh is NonNullable<typeof mesh> => !!mesh && mesh.visible);
}

/** `meshes`' materials coloured black, and how to put their colours back. */
function blackened(meshes: Mesh[]): () => void {
  const kept = meshes.map((mesh) => mesh.material as Material).map((material) => {
    const colour = (material as Material & { color?: Color }).color;
    if (!colour) return () => undefined;
    const was = colour.clone();
    colour.setRGB(0, 0, 0);
    return () => colour.copy(was);
  });
  return () => kept.forEach((putBack) => putBack());
}

/** `box` grown to hold the pixel at `x`, `y` of a canvas `width` by `height` read from its bottom row up. */
function grown(box: ShareBox | null, x: number, y: number, width: number, height: number): ShareBox {
  const across = x / width;
  const down = 1 - y / height;
  if (!box) return { left: across, top: down, right: across, bottom: down };
  box.left = Math.min(box.left, across);
  box.right = Math.max(box.right, across);
  box.top = Math.min(box.top, down);
  box.bottom = Math.max(box.bottom, down);
  return box;
}

/** A copy of `shown` with `skin`'s pixels lit in facets: every other square of `FACET` pixels `FACET_LIFT`
 *  times as bright. */
function faceted(shown: Canvas, skin: Uint8Array): Canvas {
  const pixels = shown.pixels.slice();
  for (let pixel = 0; pixel < skin.length; pixel++) {
    if (!skin[pixel]) continue;
    const column = Math.floor((pixel % shown.width) / FACET);
    const row = Math.floor(Math.floor(pixel / shown.width) / FACET);
    if ((column + row) % 2) continue;
    for (let channel = 0; channel < 3; channel++) pixels[pixel * 4 + channel] *= FACET_LIFT;
  }
  return { ...shown, pixels };
}

/** The frame drawn now in plain colours, each surface its own colour unlit. */
export function plainFrame(lab: Lab): Canvas {
  const look = TUNE.debug;
  TUNE.debug = PLAIN_LOOK;
  try {
    return settledFrame(lab);
  } finally {
    TUNE.debug = look;
  }
}

/** Of `shown`'s pixels, how many `plainHidden` differs in from `plain` (the hand's), how many of those lie in a
 *  black patch inside it, and where; and of those `skinHidden` differs in (its bare skin's), how many are lit in
 *  steps (with `facets`, read off `shown` lit in facets there: the steps' canary). */
function countDark(
  shown: Canvas,
  plain: Canvas,
  plainHidden: Canvas,
  skinHidden: Canvas,
  facets = false,
): DarkPixels {
  const read: SkinDark = { pixels: 0, black: 0, box: null, steps: 0, stepBox: null };
  const hand = handPixels(plain, plainHidden);
  const dark = darkInside(shown, plain, hand);
  const black = new Uint8Array(hand.length);
  const { width, height } = shown;
  for (let pixel = 0; pixel < hand.length; pixel++) {
    if (hand[pixel]) read.pixels++;
    if (!dark[pixel]) continue;
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    if (!allWithin(dark, x, y, PATCH, shown)) continue;
    black[pixel] = 1;
    read.black++;
    read.box = grown(read.box, x, y, width, height);
  }
  const skin = handPixels(plain, skinHidden);
  const stepped = steppedInside(facets ? faceted(shown, skin) : shown, plain, skin);
  for (let pixel = 0; pixel < hand.length; pixel++) {
    if (!stepped[pixel]) continue;
    read.steps++;
    read.stepBox = grown(read.stepBox, pixel % width, Math.floor(pixel / width), width, height);
  }
  return { read, hand, black, stepped };
}

/** a pixel's light (its lit colour over its plain one, 0 where it has too little plain colour to say), its plain
 *  colour and its lit colour, each its channels summed */
interface Light {
  light: number;
  plain: number;
  lit: number;
}

/** A pixel's light: its lit colour's channels summed over its plain colour's, and those summed (0 where it has
 *  too little plain colour to say). */
function lightAt(shown: Canvas, plain: Canvas, pixel: number): Light {
  const at = pixel * 4;
  const own = plain.pixels[at] + plain.pixels[at + 1] + plain.pixels[at + 2];
  const lit = shown.pixels[at] + shown.pixels[at + 1] + shown.pixels[at + 2];
  const bright = Math.max(plain.pixels[at], plain.pixels[at + 1], plain.pixels[at + 2]);
  return { light: bright < PLAIN_LEAST ? 0 : lit / own, plain: own, lit };
}

/** Whether two neighbours' light steps: apart by `STEP` or more, their plain colours alike. */
function stepsBetween(a: Light, b: Light): boolean {
  if (!a.light || !b.light) return false;
  if (Math.max(a.lit, b.lit) < LIT_LEAST) return false;
  if (Math.abs(a.plain - b.plain) > PLAIN_ALIKE * Math.max(a.plain, b.plain)) return false;
  return Math.max(a.light, b.light) >= STEP * Math.min(a.light, b.light);
}

/** Which of `hand`'s pixels, `INSIDE` in from its rim, step in light from the next across or up. */
function steppedInside(shown: Canvas, plain: Canvas, hand: Uint8Array): Uint8Array {
  const stepped = new Uint8Array(hand.length);
  const { width } = shown;
  for (let pixel = 0; pixel < hand.length; pixel++) {
    if (!hand[pixel]) continue;
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    if (!allWithin(hand, x, y, INSIDE, shown)) continue;
    const here = lightAt(shown, plain, pixel);
    const across = lightAt(shown, plain, pixel + 1);
    const up = lightAt(shown, plain, pixel + width);
    if (stepsBetween(here, across) || stepsBetween(here, up)) stepped[pixel] = 1;
  }
  return stepped;
}

/** Which of `hand`'s pixels are drawn near black in `shown` where `plain` isn't, `INSIDE` in from its rim. */
function darkInside(shown: Canvas, plain: Canvas, hand: Uint8Array): Uint8Array {
  const dark = new Uint8Array(hand.length);
  const { pixels: lit, width } = shown;
  for (let pixel = 0; pixel < hand.length; pixel++) {
    if (!hand[pixel]) continue;
    const at = pixel * 4;
    if (Math.max(lit[at], lit[at + 1], lit[at + 2]) >= BLACK_UNDER) continue;
    if (Math.max(plain.pixels[at], plain.pixels[at + 1], plain.pixels[at + 2]) < PLAIN_LEAST) continue;
    if (allWithin(hand, pixel % width, Math.floor(pixel / width), INSIDE, shown)) dark[pixel] = 1;
  }
  return dark;
}

/** a hand's read with the pixels it took for the hand's and those it counted black, 1 a pixel (the canvas's rows
 *  from the bottom up) */
interface DarkPixels {
  read: SkinDark;
  hand: Uint8Array;
  black: Uint8Array;
  stepped: Uint8Array;
}

/** Which of `shown`'s pixels are the hand's: those `hidden` (the hand hidden, both in plain colours) differs in, 1
 *  a pixel. */
export function handPixels(shown: Canvas, hidden: Canvas): Uint8Array {
  const { pixels: lit } = shown;
  const { pixels: without } = hidden;
  const hand = new Uint8Array(lit.length / 4);
  for (let at = 0; at < lit.length; at += 4) {
    const moved = Math.abs(lit[at] - without[at]) + Math.abs(lit[at + 1] - without[at + 1])
      + Math.abs(lit[at + 2] - without[at + 2]);
    if (moved >= HAND_CHANGES) hand[at / 4] = 1;
  }
  return hand;
}

/** Whether every pixel within `reach` of `x`, `y` is set in `mask`, a pixel of `canvas` each (none off it). */
export function allWithin(mask: Uint8Array, x: number, y: number, reach: number, canvas: Canvas): boolean {
  const { width, height } = canvas;
  if (x < reach || y < reach || x >= width - reach || y >= height - reach) return false;
  for (let down = -reach; down <= reach; down++) {
    for (let across = -reach; across <= reach; across++) {
      if (!mask[(y + down) * width + x + across]) return false;
    }
  }
  return true;
}

/** Each hand's read of a skin read's frames. */
export function readsOf(frames: DarkFrames): Record<Side, SkinDark> {
  const read = {} as Record<Side, SkinDark>;
  for (const side of Object.keys(frames.pixels) as Side[]) read[side] = frames.pixels[side].read;
  return read;
}

/** How many pixels a skin read's frames counted lit in steps, both hands. */
export function stepsOf(frames: DarkFrames): number {
  return Object.values(frames.pixels).reduce((sum, hand) => sum + hand.read.steps, 0);
}

/** How many pixels a skin read's frames counted black, both hands. */
export function blackOf(frames: DarkFrames): number {
  return Object.values(frames.pixels).reduce((sum, hand) => sum + hand.read.black, 0);
}

/** a canary's plant on a skin read: the hand it spoils, and how */
export interface SkinPlant {
  side: Side;
  spoil: SkinSpoil;
}

/** How to spoil `meshes` for a plant drawn into the lit frame, and how to put them back. */
function spoiled(meshes: Mesh[], spoil: SkinSpoil): () => void {
  return spoil === 'black' ? blackened(meshes) : () => undefined;
}

/** Each hand's skin as the frame shows it now, each hand hidden in turn against it, with its pixels and the frames
 *  they were read off; with `plant`, its hand's skin spoiled as it's read (a canary). */
export function skinDark(lab: Lab, hands: Record<Side, Hand>, plant?: SkinPlant): DarkFrames {
  const putBack = plant ? spoiled(shownMeshes(hands[plant.side]), plant.spoil) : () => undefined;
  const shown = settledFrame(lab);
  putBack();
  const plain = plainFrame(lab);
  const pixels = {} as Record<Side, DarkPixels>;
  for (const side of Object.keys(hands) as Side[]) {
    const hidden = plainWithout(lab, shownMeshes(hands[side]));
    const facets = plant?.side === side && plant.spoil === 'faceted';
    pixels[side] = countDark(shown, plain, hidden, plainWithout(lab, skinMeshes(hands[side])), facets);
  }
  drawFrame(lab, UNREAD);
  return { shown, plain, pixels };
}

/** The frame in plain colours with `meshes` hidden, shown again after. */
export function plainWithout(lab: Lab, meshes: Mesh[]): Canvas {
  for (const mesh of meshes) mesh.visible = false;
  const frame = plainFrame(lab);
  for (const mesh of meshes) mesh.visible = true;
  return frame;
}

/** the frame as shown and in plain colours, and each hand's read off them */
export interface DarkFrames {
  shown: Canvas;
  plain: Canvas;
  pixels: Record<Side, DarkPixels>;
}

/** A skin read pictured: the frame as shown with what isn't a hand's dimmed and what it counted black in magenta,
 *  and the frame in plain colours, the light the read leaves out. */
export function darkPictured(frames: DarkFrames, label: string): Pictured {
  const { shown, plain, pixels } = frames;
  const sides = Object.keys(pixels) as Side[];
  const notes = sides.map((side) => `his ${side} hand: ${pixels[side].read.black} of `
    + `${pixels[side].read.pixels} pixels counted black${whereIn(pixels[side].read.box)}, `
    + `${pixels[side].read.steps} lit in steps${whereIn(pixels[side].read.stepBox)}`);
  const marked = markedImage(shown, sides.map((side) => pixels[side]));
  const tiles = [tileOf('counted', marked), tileOf('plain', imageOf(plain))];
  return { label, tiles, notes };
}

/** `canvas`'s pixels as an image, its rows turned top down. */
function imageOf(canvas: Canvas): ImageData {
  const image = new ImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      const from = (y * canvas.width + x) * 4;
      const to = ((canvas.height - 1 - y) * canvas.width + x) * 4;
      for (let channel = 0; channel < 3; channel++) image.data[to + channel] = canvas.pixels[from + channel] * 255;
      image.data[to + 3] = 255;
    }
  }
  return image;
}

/** `shown` as an image, what no hand took dimmed to a quarter, what any counted black in magenta and what any
 *  counted lit in steps in cyan. */
function markedImage(shown: Canvas, hands: DarkPixels[]): ImageData {
  const image = imageOf(shown);
  const { width, height } = shown;
  for (let pixel = 0; pixel < width * height; pixel++) {
    const to = ((height - 1 - Math.floor(pixel / width)) * width + pixel % width) * 4;
    if (hands.some((hand) => hand.black[pixel])) image.data.set(MARK, to);
    else if (hands.some((hand) => hand.stepped[pixel])) image.data.set(STEP_MARK, to);
    else if (!hands.some((hand) => hand.hand[pixel])) dim(image.data, to);
  }
  return image;
}

/** The pixel at `at` of `data` dimmed to a quarter. */
function dim(data: Uint8ClampedArray, at: number): void {
  for (let channel = 0; channel < 3; channel++) data[at + channel] = data[at + channel] / 4;
}

/** `image` as a tile of a moment pictured. */
function tileOf(view: string, image: ImageData): Tile {
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  canvas.getContext('2d')!.putImageData(image, 0, 0);
  return { view, png: canvas.toDataURL('image/png'), width: image.width, height: image.height };
}

/** Where a box lies on the screen, in words: its shares across and down. */
function whereIn(box: ShareBox | null): string {
  if (!box) return '';
  const share = (value: number): string => value.toFixed(2);
  return ` (across ${share(box.left)} to ${share(box.right)}, down ${share(box.top)} to ${share(box.bottom)})`;
}

/** A hand's line: its darkest read and its read once open. */
export function darkLine(side: Side, reads: { frame: number; dark: SkinDark }[]): string {
  const said = (read: { frame: number; dark: SkinDark }): string =>
    `${read.dark.black} of ${read.dark.pixels} pixels at frame ${read.frame}${whereIn(read.dark.box)}`;
  const intro = `  his ${side} hand's skin drawn black (${BLACK_MOST} pixels at the most): `;
  if (!reads.length) return `${intro}not read`;
  const worst = reads.reduce((a, b) => (b.dark.black > a.dark.black ? b : a));
  return `${intro}${said(worst)} at the most, ${said(reads[reads.length - 1])} open`;
}

/** A hand's line: its read most lit in steps and its read once open. */
export function stepsLine(side: Side, reads: { frame: number; dark: SkinDark }[]): string {
  const said = (read: { frame: number; dark: SkinDark }): string =>
    `${read.dark.steps} of ${read.dark.pixels} pixels at frame ${read.frame}${whereIn(read.dark.stepBox)}`;
  const intro = `  his ${side} hand's skin lit in steps (${STEPS_MOST} pixels at the most): `;
  if (!reads.length) return `${intro}not read`;
  const worst = reads.reduce((a, b) => (b.dark.steps > a.dark.steps ? b : a));
  return `${intro}${said(worst)} at the most, ${said(reads[reads.length - 1])} open`;
}

/** What's wrong with a hand's reads: its skin lit in steps past `STEPS_MOST`. */
export function stepsProblems(side: Side, reads: { frame: number; dark: SkinDark }[]): string[] {
  const stepped = reads.filter((read) => read.dark.steps > STEPS_MOST);
  if (!stepped.length) return [];
  const worst = stepped.reduce((a, b) => (b.dark.steps > a.dark.steps ? b : a));
  return [`${SKIN_STEPS_CANARY.name}: his ${side} hand's skin is lit in steps in ${worst.dark.steps} of its `
    + `${worst.dark.pixels} pixels at frame ${worst.frame}${whereIn(worst.dark.stepBox)} (${stepped.length} of `
    + `${reads.length} reads, ${STEPS_MOST} at the most)`];
}

/** What's wrong with a hand's reads: its skin drawn black past `BLACK_MOST`, or no skin of it found. */
export function darkProblems(side: Side, reads: { frame: number; dark: SkinDark }[]): string[] {
  if (!reads.length) return [`his ${side} hand's skin was never read off the frame`];
  const unseen = reads.filter((read) => read.dark.pixels === 0);
  if (unseen.length) return [`his ${side} hand changed no pixel as it was hidden at frame ${unseen[0].frame}`];
  const black = reads.filter((read) => read.dark.black > BLACK_MOST);
  if (!black.length) return [];
  const worst = black.reduce((a, b) => (b.dark.black > a.dark.black ? b : a));
  return [`${SKIN_DARK_CANARY.name}: his ${side} hand's skin is drawn black in ${worst.dark.black} of its `
    + `${worst.dark.pixels} pixels at frame ${worst.frame}${whereIn(worst.dark.box)} (${black.length} of `
    + `${reads.length} reads, `
    + `${BLACK_MOST} at the most)`];
}
