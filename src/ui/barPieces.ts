// The bottom bar's sculpted pictures, a piece at a time: each orb's metalwork (`barSculpt.ts`) and the skill slots'
// frame (`slotSculpt.ts`) lit, and each orb's glass in its layers (`sculpt/glass.ts`), made at the screen's own
// pixels. Sizes here are px of the HUD, a px of the sculpted art being `SCULPT` of one. No DOM: a worker makes
// them for the game (`barSculpt.worker.ts`) and `npm run bar-art` in Node (`tools/barart`).
import { fernFrame } from './fernFrame.ts';
import { EMBLEM, METAL, ORB_FORM, sculptLifeEmblem, sculptOrb, sculptTideEmblem } from './barSculpt.ts';
import {
  BLOOD, TIDE, crown, emptySphere, liquidSphere, liquidSurface, sphereShine, type GlassHue,
} from './sculpt/glass.ts';
import {
  CRIMSON, CRIMSON_GROUND, GOLD, IRON, JEWEL, SUNK, TEAL, TEAL_GROUND, lit, shrunk, type Look,
} from './sculpt/light.ts';
import { mirrored, type Relief } from './sculpt/relief.ts';
import { sculptSlotStrip, type StripPlan } from './slotSculpt.ts';

/** Room for the exposed glass, its cradle and the small tip below it. */
export const ORB = 120;
const DRAWN = 104;
/** The older framed orb in bar-art and the bag chevron use the original 90 px scale. */
export const sized = (px: number): number => (px * 90) / DRAWN;
/** px of the HUD to a px of the orbs' sculpted art, and to one of the slots' frame (which keeps its size) */
export const SCULPT = sized(0.9);
const SLOT_SCULPT = 0.9;
/** samples a pixel of a picture, each way */
const FINE = 2;

/** an orb's glass's radius and the glass's foot over its box's */
export const ORB_SPHERE = 56;
export const ORB_FOOT = ORB / 2 - ORB_SPHERE;
/** how tall the liquid's top shows in an orb, of how wide it is there: seen from a little above */
export const SURFACE_TILT = 0.2;
/** how far an orb's fan of leaves reaches past its box */
export const FAN_OUT = 52;
/** how far an orb's piece reaches under its box: the fan's lowest leaves and their shadow */
const FAN_UNDER = sized(16);
/** An orb's piece with a bar beside it: its box, the orb's middle (`cx` from its outer end, the health's left;
 *  `cy` from its top). Past the orb its rails run straight to the piece's end, the drop under the lower one whole
 *  inside it. */
export const ORB_PIECE = { w: sized(200), h: ORB + FAN_UNDER, cx: FAN_OUT + ORB / 2, cy: ORB / 2 };
/** The two fronds and cradle. The glass is drawn separately. */
export const NECK_PIECE = { w: FAN_OUT + ORB + 16, h: ORB, cx: FAN_OUT + ORB / 2, cy: ORB / 2 };
/** The rails' rows in an orb's piece, from its top: the upper with its shadow on the glass under it, the lower with
 *  its shadow on the ground. A bar's rails are these rows of the piece's last column, drawn along it. */
export const RAILS = {
  upper: { y: sized(16), h: sized(20) },
  lower: { y: sized(70), h: sized(26) },
};
/** a bar's glass between its rails (its edges a px under the iron) */
export const BAR_TALL = sized(48);
/** how much of a bar's start its orb's iron hides, along its middle: the iron reaches a px past the moulding's
 *  middle line, and the bar starts short of it (`ORB_OVERLAP` in `bottomBar.ts`). Counted 3 px more, a bar's
 *  words stood 1.5 px off the middle of what shows of it. */
export const BAR_TUCKED = sized(31);
/** The slots' frame: how tall it is (a slot alone has a square one), from one slot's start to the next's (a
 *  slot's 62 px and the one moulding, 7 px, between it and its neighbour), and the gap between two groups' frames,
 *  which a stud bridges (the potion's slot stands apart from the skills': the page's `.slot.sep`). */
export const SLOT_FRAME = 76;
export const SLOT_PITCH = 69;
export const SLOT_GAP = 16;
export const BOOK_EXTRA = 40;
/** the groups of slots a bar has but for a change of its keys (six skills, the potion): the frame asked for as the
 *  game loads */
export const USUAL_SLOTS: readonly number[] = [6, 1];

/** A side of the bar: the health's (its orb at the left) or the energy's (mirrored). */
export type Side = 'L' | 'R';
/** A piece with a side: an orb's metalwork with a bar beside it or alone, and its glass's layers (empty, its liquid
 *  with the emblem sunk in it, its liquid plain, the liquid's top, what lies on the glass). */
export type SidedKind = 'metal' | 'neck' | 'empty' | 'liquid' | 'plain' | 'surface' | 'shine' | 'crown';
/** The frame of a row of slots: how many in each group, joined by dashes (`slots6-1`). */
export type SlotsName = `slots${string}` | `book${string}`;
export type PieceName = `${SidedKind}${Side}` | SlotsName;

/** Inventory and combat each use one picture spanning both frames. */
export const slotsName = (groups: readonly number[], book = false): SlotsName =>
  book ? `book${groups.join('-')}` : `slots${groups.join('-')}`;

function slotsOf(name: PieceName): number[] | null {
  if (name.startsWith('book')) return name.slice(4).split('-').map(Number);
  return name.startsWith('slots') ? name.slice(5).split('-').map(Number) : null;
}

/** How wide the frame of `groups` of slots is (px of the HUD). */
export function slotsWide(groups: readonly number[]): number {
  const slots = groups.reduce((sum, count) => sum + count, 0);
  const frames = groups.length;
  return slots * SLOT_PITCH + frames * (SLOT_FRAME - SLOT_PITCH) + Math.max(0, frames - 1) * SLOT_GAP;
}

/** The slots' frame's box for `groups` of them (px of the HUD). */
const slotsBox = (groups: readonly number[], book: boolean): Size => ({
  w: slotsWide(groups) + (book ? BOOK_EXTRA * (groups.length - 1) : 0), h: SLOT_FRAME,
});

/** A piece made: its pixels (red, green, blue, alpha; not multiplied), `w` by `h`. */
export interface Piece {
  w: number;
  h: number;
  pixels: Uint8ClampedArray;
}

/** A box, px of the HUD. */
interface Size { w: number; h: number }
/** How a metal piece's forms are sculpted: its box in px of the art, at `k` samples a px. */
type Forms = (w: number, h: number, k: number) => Relief;

const METAL_LOOKS: Readonly<Record<number, Look>> = {
  [METAL.gold]: {
    ...GOLD, key: 1.58, bounce: 0.39, room: 0.14, gloss: 1.35,
    ramp: [[0, 9, 3, 1], [0.32, 63, 27, 5], [0.54, 170, 86, 19], [0.74, 250, 176, 60], [1, 255, 241, 191]],
  }, [METAL.iron]: IRON, [METAL.jewel]: JEWEL,
};

const STRIP_LOOKS = {
  ...METAL_LOOKS,
  [METAL.jewel]: { ...GOLD, key: 1.45, room: 0.2, bounce: 0.8, gloss: 1.45 },
  [METAL.gold]: { ...METAL_LOOKS[METAL.gold], key: 1.08, room: 0.10, bounce: 0.31, gloss: 0.58, shine: 56 },
};

/** The low seat is burnished bronze. Give the fronds a brighter alloy so
 *  the leaflets still catch light at a single screen pixel. */
const FERN_LOOKS = {
  ...METAL_LOOKS,
  [METAL.gold]: { ...METAL_LOOKS[METAL.gold], key: 1.05, bounce: 0.38, room: 0.14, gloss: 0.7 },
  [METAL.iron]: { ...GOLD, key: 0.72, room: 0.055, bounce: 0.14, gloss: 0.44 },
  [METAL.jewel]: { ...METAL_LOOKS[METAL.gold], key: 2, room: 0.29, bounce: 0.55, gloss: 1.75 },
};

/** Short-lived cache of un-lit symmetrical metal reliefs (`metal` / `neck`) so sculpting `'R'` right after `'L'`
 *  at the same ratio mirrors the cached relief instead of re-evaluating the SDF heightfield from scratch. */
const reliefCache = new Map<string, Relief>();
const RELIEF_CACHE_MOST = 6;

/** `forms` lit as a picture `box` px of the HUD at `ratio` pixels a px, mirrored for the energy's side; `sculpt`
 *  px of the HUD to a px of its art. */
function metal(box: Size, ratio: number, side: Side, forms: Forms, sculpt = SCULPT, looks = METAL_LOOKS,
  cacheKey?: string): Piece {
  const w = Math.ceil(box.w * ratio);
  const h = Math.ceil(box.h * ratio);
  const k = ratio * sculpt * FINE;
  let sculpted = cacheKey ? reliefCache.get(cacheKey) : undefined;
  if (!sculpted) {
    // (a relief of exactly the picture's samples: its size in px of the art, a hair under)
    sculpted = forms((w * FINE - 0.5) / k, (h * FINE - 0.5) / k, k);
    if (cacheKey) {
      if (reliefCache.size >= RELIEF_CACHE_MOST) reliefCache.delete(reliefCache.keys().next().value!);
      reliefCache.set(cacheKey, sculpted);
    }
  }
  const turned = side === 'L' ? sculpted : mirrored(sculpted);
  const pixels = lit(turned, looks);
  if (looks === STRIP_LOOKS) reflectRail(turned, pixels);
  return { w, h, pixels: shrunk(pixels, turned.w, turned.h, FINE) };
}

/** A long rounded rail mirrors bright windows separated by dark gaps.
 *  Keep this in the worker, before subpixel samples are averaged. */
function reflectRail(form: Relief, pixels: Uint8ClampedArray): void {
  const { material, w, h, k } = form;
  for (let j = 0; j < h; j++) {
    const edge = Math.min(j, h - 1 - j) / k;
    for (let i = 0; i < w; i++) {
      const at = j * w + i;
      if (material[at] !== METAL.gold) continue;
      const x = (i + j * 0.47) / k;
      const along = Math.min(i, w - 1 - i) / k;
      const sky = 0.5 + 0.27 * Math.sin(x * 0.117) + 0.23 * Math.sin(x * 0.049 + 2);
      // The sculpted join and full-height rails stand higher than
      // the fine internal dividers. Keep their highlights at full strength.
      const internal = edge >= 8 && along >= 9;
      const ridge = form.height[at] / k;
      const glint = internal ? (ridge > 1.48 ? 1.06 : 0.45) : 0.45 + sky * 0.8 + 0.31 * Math.pow(sky, 6);
      const gain = glint * (0.96 + 0.04 * Math.sin(x * 2.7));
      // A narrow secondary reflection traces the lip through the shadowed
      // side of each bend. It dies in the grooves and on the partitions.
      const returnLight = internal ? Math.min(1, Math.max(0, (ridge - 3.45) * 1.2)) * (0.35 + sky * 0.65) : 0;
      pixels[at * 4] = pixels[at * 4] * gain + 96 * returnLight;
      pixels[at * 4 + 1] = pixels[at * 4 + 1] * gain + 54 * returnLight;
      pixels[at * 4 + 2] *= gain * 0.91;
    }
  }
}

/** An orb's metalwork in `box`, for `side`; `bare`, with no drop. */
function orb(box: typeof ORB_PIECE, ratio: number, side: Side, bare: boolean): Piece {
  const cx = box.cx / SCULPT;
  return metal(box, ratio, side, (w, h, k) => sculptOrb(w, h, k, cx, box.cy / SCULPT, w - cx + 4, bare),
    SCULPT, METAL_LOOKS, `orb:${bare ? 1 : 0}:${ratio.toFixed(4)}`);
}

/** The top of a side's liquid at its widest, `ratio` pixels a px of the HUD. */
function surface(ratio: number, side: Side): Piece {
  const w = Math.ceil(ORB_SPHERE * 2 * ratio);
  const h = Math.ceil(ORB_SPHERE * 2 * SURFACE_TILT * ratio);
  const pixels = liquidSurface(w * FINE, h * FINE, side === 'L' ? BLOOD : TIDE);
  return { w, h, pixels: shrunk(pixels, w * FINE, h * FINE, FINE) };
}

/** A layer of an orb's glass, `ratio` pixels a px of the HUD. */
function glass(kind: SidedKind, ratio: number, side: Side): Piece {
  if (kind === 'surface') return surface(ratio, side);
  const across = Math.ceil(ORB_SPHERE * 2 * ratio);
  const size = across * FINE;
  const hue: GlassHue = side === 'L' ? BLOOD : TIDE;
  let pixels: Uint8ClampedArray;
  if (kind === 'empty') pixels = emptySphere(size, hue);
  else if (kind === 'crown') pixels = crown(size, hue);
  else if (kind === 'shine') pixels = sphereShine(size, hue);
  else if (kind === 'plain') pixels = liquidSphere(size, hue);
  else pixels = liquidSphere(size, hue, emblem(size, side));
  return { w: across, h: across, pixels: shrunk(pixels, size, size, FINE) };
}

/** A side's emblem lit in its liquid's hue, `size` samples across: the health's drop and flame, the energy's bolt. */
function emblem(size: number, side: Side): Uint8ClampedArray {
  const k = size / (ORB_FORM.glass * 2);
  if (side === 'L') {
    return lit(sculptLifeEmblem(k), { [EMBLEM.ground]: CRIMSON_GROUND, [EMBLEM.raised]: CRIMSON }, SUNK);
  }
  return lit(sculptTideEmblem(k), { [EMBLEM.ground]: TEAL_GROUND, [EMBLEM.raised]: TEAL }, SUNK);
}

/** A sided piece's kind and side, or null for the slots' frame. */
function sided(name: PieceName): { kind: SidedKind; side: Side } | null {
  if (slotsOf(name) !== null) return null;
  return { kind: name.slice(0, -1) as SidedKind, side: name.slice(-1) as Side };
}

/** A piece's box (px of the HUD). */
export function pieceSize(name: PieceName): Size {
  const part = sided(name);
  if (!part) return slotsBox(slotsOf(name) ?? [1], name.startsWith('book'));
  if (part.kind === 'metal') return ORB_PIECE;
  if (part.kind === 'neck') return NECK_PIECE;
  if (part.kind === 'surface') return { w: ORB_SPHERE * 2, h: ORB_SPHERE * 2 * SURFACE_TILT };
  return { w: ORB_SPHERE * 2, h: ORB_SPHERE * 2 };
}

/** The piece `name` made at `ratio` pixels a px of the HUD. */
export function sculptPiece(name: PieceName, ratio: number): Piece {
  const part = sided(name);
  if (!part) {
    const groups = slotsOf(name) ?? [1];
    const book = name.startsWith('book');
    const plan = (tall: number): StripPlan => ({
      pitch: SLOT_PITCH / SLOT_SCULPT, gap: (SLOT_GAP + (book ? BOOK_EXTRA : 0)) / SLOT_SCULPT, tall, book,
    });
    return metal(slotsBox(groups, book), ratio, 'L', (w, h, k) => sculptSlotStrip(groups, plan(h), k, w), SLOT_SCULPT, STRIP_LOOKS);
  }
  if (part.kind === 'metal') return orb(ORB_PIECE, ratio, part.side, false);
  if (part.kind === 'neck') {
    const { cx, cy } = NECK_PIECE;
    return metal(NECK_PIECE, ratio, part.side,
      (w, h, k) => fernFrame(w, h, k, cx, cy), 1, FERN_LOOKS, `neck:${ratio.toFixed(4)}`);
  }
  return glass(part.kind, ratio, part.side);
}
