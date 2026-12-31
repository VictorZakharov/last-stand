// The world's overlays, drawn by the game's renderer over the finished frame (`overFrame`): damage numbers, the
// foes' bars and names, the props' gauges, the dummies' meters, the lobby floor's item names, the partners' tags and
// a downed partner's marker. Each is a label painted with the canvas into the atlas (atlas.ts) when what it shows
// changes, and placed every frame where it shows; all of them are one draw. (As page elements over the canvas,
// moved every frame by a transform, Chrome repainted the page round them, and froze for seconds on Windows.)
import { G } from '../../state';
import { frameRect, overFrame } from '../../core/renderer';
import { OVERLAY_ROW, overlayRepack, overlayRows } from '../../engine/overlay';
import { sizeMoving, uiScales } from '../scale';
import { sendOutline } from './outline';
import {
  atlasCrowded, atlasOutgrown, atlasReady, atlasSide, clearAtlas, crowdedWhy, fits, freeSlot, paintAt, sendPainted,
  slotArea, takeSlot, uploadSlot, ATLAS_HELD, type Slot,
} from './atlas';

/**
 * What a label shows: its size and how to paint it there (its top left at the origin), in px of the UI's reference
 * layout, as the page's are: drawn at the UI's scale (ui/scale.ts), so it is the same share of any screen.
 */
export interface LabelArt {
  w: number;
  h: number;
  /** a picture copied to the atlas repeatedly during play */
  stream?: boolean;
  /** the point of it (px from its top left) placed on its anchor, where it isn't the label's own `ax`, `ay` share of
   *  its size: the bottom of a bar, as the page's box hung from its anchor, its shadows' room round it aside */
  anchor?: { x: number; y: number };
  /** `scale` is the canvas's pixels per px of the art, for what the context's transform doesn't scale (shadows) */
  paint(c: CanvasRenderingContext2D, scale: number): void;
}

/** One quad drawn from a cached source label's atlas slot inside a composed label (`LabelParts`). */
export interface LabelQuad {
  /** Source label holding the painted texture in the atlas (kept `shown = false`). */
  source: Label;
  /** Placement inside the composed label's box (px of the art, unscaled). */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Sub-rectangle inside `source`'s art box (px of source's art, unscaled); omitted draws all of `source`. */
  sx?: number;
  sy?: number;
  sw?: number;
  sh?: number;
}

/** A composed label drawn as several quads from cached atlas slots (`Label.showParts`), avoiding per-frame repaints. */
export interface LabelParts {
  w: number;
  h: number;
  anchor?: { x: number; y: number };
  quads: LabelQuad[];
  /** Source labels owned exclusively by this label, removed automatically when the label is replaced or removed. */
  owned?: Label[];
  /** Rebuilds this composition when shared glyph/word strips re-measure after a web font finishes loading. */
  refresh?: () => LabelParts;
}

/** Which labels are drawn over which: the floor's names lowest, a co-op ping's pin over the numbers, a downed partner's
 *  marker on top. */
export const ORDER = { floor: 0, bar: 1, tag: 2, float: 3, ping: 3.5, marker: 4 } as const;

/** A label over the world: placed each frame (`at`), painted when its art changes (`show`). */
export class Label {
  private art: LabelArt | null = null;
  private parts: LabelParts | null = null;
  slot: Slot | null = null;
  /** the canvas's pixels per px of its art it was last painted at (0: to paint), and the fonts' load it was painted
   *  with */
  painted = 0;
  paintedFonts = -1;
  /** the UI's scale it's drawn at: the HUD's, or the lobby's for what only the lobby shows (ui/scale.ts) */
  sizedBy: keyof typeof uiScales = 'hud';
  /** where its anchor shows this frame (css px), and whether it shows at all */
  x = 0;
  y = 0;
  shown = false;
  /** how its box hangs off its anchor: fractions of its size (0.5, 1: centred above it) */
  ax = 0.5;
  ay = 1;
  alpha = 1;
  scale = 1;
  /** how many times a repack moved its picture to another slot on the GPU, unpainted (`moveLabels`) */
  moves = 0;
  /** what it shows, for a dev build's error (a panel's text or picture's key) */
  about = '';
  /** a label the pointer can pick (the floor's names) */
  pickable = false;
  /** its box on screen as last drawn (css px) */
  readonly box = { x: 0, y: 0, w: 0, h: 0 };

  constructor(readonly order: number) {
    labels.add(this);
  }

  private dropOwned(): void {
    const owned = this.parts?.owned;
    if (!owned) return;
    for (const child of owned) child.remove();
  }

  /** What it shows from now on: painted again before it's next drawn. */
  show(art: LabelArt): void {
    this.dropOwned();
    this.parts = null;
    this.art = art;
    this.painted = 0;
  }

  /** Composed quads drawn from cached atlas slots (damage glyphs, health bars), with no dedicated atlas slot. */
  showParts(parts: LabelParts): void {
    if (this.parts !== parts) this.dropOwned();
    if (this.slot) {
      freeSlot(this.slot);
      this.slot = null;
    }
    this.art = null;
    this.parts = parts;
    this.painted = 0;
  }

  /** Whether it's painted as it'd be drawn at `ratio` now, in the fonts loaded. */
  isPainted(ratio: number): boolean {
    return !!this.slot && this.painted === ratio && this.paintedFonts === fontLoads;
  }

  /** Whether it has art to show and the atlas gave it no slot (a full one: it's drawn as nothing till one is). */
  get refused(): boolean {
    if (this.parts) return this.parts.quads.some((q) => q.source.refused);
    return !!this.art && !this.slot;
  }

  get size(): { w: number; h: number } {
    if (this.parts) return { w: this.parts.w, h: this.parts.h };
    return { w: this.art?.w ?? 0, h: this.art?.h ?? 0 };
  }

  /** The point of it placed on its anchor (px of its art from its top left, unscaled). */
  get anchorAt(): { x: number; y: number } {
    if (this.parts) return this.parts.anchor ?? { x: this.ax * this.parts.w, y: this.ay * this.parts.h };
    const { w, h } = this.size;
    return this.art?.anchor ?? { x: this.ax * w, y: this.ay * h };
  }

  /** The composed parts if this label draws from cached slots (`layoutLabels`). */
  get composed(): LabelParts | null {
    return this.parts;
  }

  /** Rebuilds composed quads when shared glyph/word strips re-measure after a web font finishes loading. */
  refreshParts(): void {
    if (this.parts?.refresh) this.parts = this.parts.refresh();
  }

  /** Paints it into its slot at `ratio` canvas pixels per px of its art. */
  paint(ratio: number): void {
    const art = this.art;
    if (!art) return;
    const w = Math.ceil(art.w * ratio), h = Math.ceil(art.h * ratio);
    if (this.slot && !fits(this.slot, w, h)) {
      freeSlot(this.slot);
      this.slot = null;
    }
    this.slot ??= takeSlot(w, h, drainCaches);
    // (with no room in the atlas, painted next frame it's shown: marked painted, a co-op partner's tag that found the
    // atlas full of a fight's numbers wasn't drawn until its art next changed, its bar a step down)
    if (!this.slot) return;
    const { c, x } = paintAt(this.slot, art.stream);
    c.setTransform(ratio, 0, 0, ratio, x, 0);
    art.paint(c, ratio);
    // (painted only once it's in the engine's atlas: before the engine has started, painted again next frame)
    if (!uploadSlot(this.slot)) return;
    this.painted = ratio;
    this.paintedFonts = fontLoads;
  }

  /** Its slot given back while it isn't seen (a panel hidden), painted again into a new one when it next is. */
  release(): void {
    if (this.slot) freeSlot(this.slot);
    this.slot = null;
    this.painted = 0;
  }

  /** Takes it off the screen for good, its slot given back. */
  remove(): void {
    this.dropOwned();
    this.parts = null;
    labels.delete(this);
    if (this.slot) freeSlot(this.slot);
    this.slot = null;
  }
}

const labels = new Set<Label>();

/** For the lab, on demand. Include cached sources of composed quads once, even when hidden. */
export function atlasOccupancy(): { slots: number; painted: number; count: number } {
  let slots = 0, painted = 0, count = 0;
  for (const label of labels) {
    if (!label.slot) continue;
    slots += label.slot.w * label.slot.h;
    const { w, h } = label.size;
    painted += Math.ceil(w * label.painted) * Math.ceil(h * label.painted);
    count++;
  }
  return { slots, painted, count };
}

/** What holds most of the atlas: its slots by their size, the sizes with the most area first, each with one of the
 *  labels in it (a dev build's error as it fills). */
ATLAS_HELD.by = () => {
  const sizes = new Map<string, { area: number; count: number; about: string }>();
  for (const { slot, about, painted } of labels) {
    if (!slot) continue;
    const size = `${slot.w}x${slot.h}@${painted.toFixed(2)}`;
    const held = sizes.get(size) ?? { area: 0, count: 0, about };
    held.area += slot.w * slot.h;
    held.count++;
    sizes.set(size, held);
  }
  const most = [...sizes].sort((a, b) => b[1].area - a[1].area).slice(0, 8);
  const share = (area: number): string => `${((100 * area) / atlasSide() ** 2).toFixed(1)}%`;
  return most.map(([size, held]) => `${held.count} of ${size} (${share(held.area)}, ${held.about || 'unnamed'})`).join('; ');
};
/** times the page's fonts finished loading: a label painted before then is painted again in its font */
let fontLoads = 0;
/** How many times the page's fonts finished loading. */
export const fontsLoaded = (): number => fontLoads;
const fontLoadListeners: (() => void)[] = [];
/** Registers a callback invoked when web fonts finish loading so measured glyph strips can re-measure cleanly. */
export function onFontLoad(fn: () => void): void { fontLoadListeners.push(fn); }
if (typeof document !== 'undefined') {
  document.fonts?.addEventListener('loadingdone', () => {
    fontLoads++;
    for (const fn of fontLoadListeners) fn();
    for (const l of labels) l.refreshParts();
  });
}

// --- drawing: a row a label, its box in canvas pixels, its slot's corners in the atlas and its share,
// handed to the engine, which draws them all in one call over its finished frame (engine/overlay.ts)
let rows = new Float32Array(64 * OVERLAY_ROW);
/** how many of `rows` this frame's labels fill */
let filled = 0;

/** the labels drawn last frame, in the order drawn (lowest first) */
let drawn: Label[] = [];

/** the most canvas pixels per px of a label's art the atlas was sized for */
let atlasRatio = 0;
/** Callbacks run right before an atlas repack or when the atlas is crowded, so caches can free warm idle slots first. */
const atlasDrains: (() => void)[] = [];
export function onAtlasDrain(fn: () => void): void { atlasDrains.push(fn); }
function drainCaches(): void { for (const fn of atlasDrains) fn(); }

/** The atlas packed again, every label painted moved on the GPU (`moveLabels`): full of slots given back, or grown
 *  for a ratio that wants a larger one; emptied for every label to be painted again as it's next shown where the
 *  engine has no atlas yet (or a canary asks). A label keeps the pixels it was painted at, drawn stretched to the
 *  ratio it's drawn at now till it's painted again (`Label.drawnFrom`): emptied at every new ratio, a window dragged
 *  by its edge painted every text of the UI again each frame its scale changed (#1236). */
function restartAtlas(ratio: number): void {
  drainCaches();
  atlasRepacks.count++;
  const newRatio = ratio !== atlasRatio;
  atlasRepacks.why = newRatio ? 'a new ratio' : crowdedWhy();
  atlasRatio = ratio;
  const empties = atlasPlant.repaint || (newRatio && atlasPlant.emptyAtRatio);
  if (!empties && moveLabels(ratio)) return;
  atlasRepacks.emptied++;
  clearAtlas(ratio);
  for (const l of labels) {
    l.slot = null;
    l.painted = 0;
  }
}

/**
 * The atlas packed again at the same ratio by moving what's painted: each label painted (in the fonts now, or before
 * they last loaded: `REPACK_STALE`) takes a slot of the emptied atlas, and the engine copies its pixels there on the
 * GPU (Bulwark's `overlay_repack`); one with none, or that finds no room, is painted again. Painted again, every label of the guide's pages was 90 a frame, a
 * frame of 20 to 40 ms each repack (`lab guidewalk`). False before the engine has its atlas.
 */
function moveLabels(ratio: number): boolean {
  if (!atlasReady()) return false;
  // (what's painted this frame and not yet sent goes into the old atlas first, to move with the rest)
  sendPainted();
  const from = new Map<Label, Slot>();
  // (sized for what's moved too: packed at a coarser ratio's size, a window taken from a phone's screen to a desktop's
  // had no room for the texts still painted at the phone's, drawn blank till the rest were painted again)
  let area = 0;
  for (const l of labels) {
    if (!l.slot || !l.painted || (l.paintedFonts !== fontLoads && !REPACK_STALE.moved)) continue;
    from.set(l, l.slot);
    area += slotArea(Math.ceil(l.size.w * l.painted), Math.ceil(l.size.h * l.painted));
  }
  clearAtlas(ratio, atlasPlant.sizedByRatio ? 0 : area);
  const moves: number[] = [];
  for (const l of labels) {
    const old = from.get(l);
    l.slot = null;
    if (!old) {
      l.painted = 0;
      continue;
    }
    const { w, h } = l.size;
    const pw = Math.ceil(w * l.painted), ph = Math.ceil(h * l.painted);
    const slot = takeSlot(pw, ph);
    if (!slot) {
      l.painted = 0;
      continue;
    }
    l.slot = slot;
    l.moves++;
    moves.push(old.x + atlasPlant.moveOff, old.y, slot.x, slot.y, pw, ph);
  }
  overlayRepack(atlasSide(), Uint32Array.from(moves));
  atlasRepacks.moved += from.size;
  return true;
}

/**
 * The atlas emptied where the ratio changed or it's full of slots given back, before anything is painted into it this
 * frame: by the world's labels (`layoutLabels`, in the game's step) and by the kit's panels (`refreshPanels`, every
 * frame). Done in the game's step alone, it was never done while the game was paused, and the guide, always over the
 * pause menu, filled it: the words that found no room were left blank (from play, the guide's tips with lines and a
 * table's cells missing).
 */
export function keepAtlas(): void {
  if (atlasPlant.notByPanels && !inLayout) return;
  const ratio = G.renderer.getPixelRatio();
  const most = ratio * Math.max(uiScales.hud, uiScales.ui);
  if (most === atlasRatio && !atlasCrowded()) return;
  // (a new ratio the atlas holds is only noted: what's painted stays where it is, painted again in its turn)
  const repacks = atlasRatio === 0 || atlasCrowded() || atlasOutgrown(most) || atlasPlant.emptyAtRatio;
  if (repacks) restartAtlas(most);
  else atlasRatio = most;
}

/** How many times the atlas was packed again and why the last time (a harness's count: `lab guidewalk`), how many
 *  labels were moved, and how many times it was emptied for every label to be painted again (no engine's atlas to
 *  move them in yet, or a canary's). */
export const atlasRepacks = { count: 0, why: '', moved: 0, emptied: 0 };

/** Whether a repack moves a label painted before the fonts last loaded too (`moveLabels`), its old pixels drawn
 *  till it's painted again in its turn (`repaints`), as they were before the repack. Left out, it was drawn blank
 *  till then: any face loaded makes every label stale, pictures that use no font as well, and a guide page that
 *  loaded one and packed the full atlas drew its gold edge blank a frame (`lab ui --states attrsHealed,guideSwitch`,
 *  2.16% of the frame). Off is a lab canary's plant. */
export const REPACK_STALE = { moved: true };

/** A lab canary's: the panels' frame keeps no atlas, as the game's step alone kept it before; a repack paints every
 *  label again, as before the engine moved them; a move copies from this many px right of the label (`lab
 *  guidewalk`); a new ratio empties the atlas for every label to be painted again, as before #1236 (`lab resize
 *  --drag --canary`); a repack sizes the atlas by the ratio alone, whatever the labels moved were painted at (`lab
 *  labels --canary`). */
export const atlasPlant = {
  notByPanels: false, repaint: false, moveOff: 0, emptyAtRatio: false, sizedByRatio: false,
};

/** The atlas packed again now, as a full one is (a harness's: `lab guidewalk` holds a still page's frame to the one
 *  before). */
export function repackNow(): void {
  restartAtlas(atlasRatio);
}
/** whether `layoutLabels` is keeping the atlas now (the canary skips the panels' call alone) */
let inLayout = false;

/** Ensures `rows` has capacity for at least `count` quads, keeping existing entries. */
function ensureRows(count: number): void {
  if (rows.length >= count * OVERLAY_ROW) return;
  const next = new Float32Array(2 ** Math.ceil(Math.log2(count + 1)) * OVERLAY_ROW);
  next.set(rows);
  rows = next;
}

/** Appends one quad into `rows` at index `n` (no temporary array allocation). */
function putRow(
  n: number, x: number, y: number, w: number, h: number, u0: number, v0: number, u1: number, v1: number, alpha: number,
): void {
  const off = n * OVERLAY_ROW;
  rows[off] = x;
  rows[off + 1] = y;
  rows[off + 2] = w;
  rows[off + 3] = h;
  rows[off + 4] = u0;
  rows[off + 5] = v0;
  rows[off + 6] = u1;
  rows[off + 7] = v1;
  rows[off + 8] = alpha;
}

/** how many labels painted at another ratio are painted again at this one a frame (those with nothing painted, or
 *  painted before the fonts loaded, are painted whatever the count): a window dragged by its edge is a new ratio
 *  every frame, and every label shown painted again each frame was the drag's work (#1236) */
const RESTALE_A_FRAME = 8;
let restaleLeft = RESTALE_A_FRAME;

/** Whether `label` is to be painted at `paint` now: it has nothing painted, or was painted before the fonts
 *  loaded, or at another ratio and this frame's count of those isn't spent. */
function repaints(label: Label, paint: number): boolean {
  if (!label.slot || !label.painted || label.paintedFonts !== fontLoads) return true;
  if (label.painted === paint) return false;
  // (drawn stretched while the window's size moves, painted sharp once it stands)
  return !sizeMoving() && restaleLeft-- > 0;
}

/** Every label where it shows now, painted where it changed, into this frame's draw (after the camera moved). */
export function layoutLabels(): void {
  layoutWorldRows(true);
}

function layoutWorldRows(canRetry: boolean): void {
  const ratio = G.renderer.getPixelRatio();
  restaleLeft = RESTALE_A_FRAME;
  inLayout = true;
  keepAtlas();
  inLayout = false;
  const side = atlasSide();
  drawn = [...labels].filter((l) => l.shown && l.alpha > 0.002 && l.size.w > 0).sort((a, b) => a.order - b.order);
  ensureRows(drawn.length);
  let missed = false;
  let n = 0;
  for (const l of drawn) {
    const k = uiScales[l.sizedBy], paint = ratio * k;
    const { w, h } = l.size;
    const a = l.anchorAt;
    let x = l.x * ratio - a.x * l.scale * paint, y = l.y * ratio - a.y * l.scale * paint;
    if (l.scale === 1) {
      x = Math.round(x);
      y = Math.round(y);
    }
    const composed = l.composed;
    if (composed) {
      let any = false;
      for (const q of composed.quads) {
        if (q.w <= 0 || q.h <= 0) continue;
        const src = q.source;
        if (repaints(src, paint)) src.paint(paint);
        const slot = src.slot;
        if (!slot) missed = true;
        if (!slot || !src.painted) continue;
        // (read where it was painted, at its own ratio: drawn stretched to this one till it's painted again)
        const at = src.painted;
        const srcSize = src.size;
        const srcPw = Math.ceil(srcSize.w * at), srcPh = Math.ceil(srcSize.h * at);
        const u0 = q.sx !== undefined ? (slot.x + q.sx * at) / side : slot.x / side;
        const v0 = q.sy !== undefined ? (slot.y + q.sy * at) / side : slot.y / side;
        const u1 = q.sx !== undefined
          ? (slot.x + Math.min(srcPw, (q.sx + (q.sw ?? srcSize.w)) * at)) / side
          : (slot.x + srcPw) / side;
        const v1 = q.sy !== undefined
          ? (slot.y + Math.min(srcPh, (q.sy + (q.sh ?? srcSize.h)) * at)) / side
          : (slot.y + srcPh) / side;
        const qw = q.w * l.scale * paint, qh = q.h * l.scale * paint;
        const qx = x + q.x * l.scale * paint, qy = y + q.y * l.scale * paint;
        ensureRows(n + 1);
        putRow(n++, qx, qy, qw, qh, u0, v0, u1, v1, l.alpha);
        any = true;
      }
      if (any) {
        l.box.x = x / ratio;
        l.box.y = y / ratio;
        l.box.w = w * l.scale * k;
        l.box.h = h * l.scale * k;
      }
      continue;
    }
    if (repaints(l, paint)) l.paint(paint);
    const slot = l.slot;
    if (!slot) missed = true;
    if (!slot || !l.painted) continue;
    // (in canvas pixels; on whole pixels when it's drawn at its size, so each texel falls on one; read where it was
    // painted, at its own ratio, drawn stretched to this one till it's painted again)
    const pw = Math.ceil(w * paint), ph = Math.ceil(h * paint);
    const sw = Math.ceil(w * l.painted), sh = Math.ceil(h * l.painted);
    l.box.x = x / ratio;
    l.box.y = y / ratio;
    l.box.w = w * l.scale * k;
    l.box.h = h * l.scale * k;
    ensureRows(n + 1);
    putRow(n++, x, y, pw * l.scale, ph * l.scale, slot.x / side, slot.y / side, (slot.x + sw) / side,
      (slot.y + sh) / side, l.alpha);
  }
  // A newly taller name tag (Idle) can be the first paint to exhaust a shelf. A repack changes
  // every UV, so rebuild the rows once before drawing. A genuinely full atlas cannot loop.
  if (missed && canRetry && atlasCrowded()) return layoutWorldRows(false);
  filled = n;
}

/** This frame's labels and outline handed to the engine, drawn over its frame from now on (none where `shown`
 *  is false: photo mode, the free camera's World labels off). */
function sendLabels(shown: boolean): void {
  const f = frameRect();
  overlayRows(rows, shown ? filled : 0, f.width, f.height);
  sendOutline(shown);
}
// (all of it the engine's: nothing is drawn on three's canvas, left out of the page's frame)
overFrame.labels = sendLabels;

/** The labels drawn last frame, lowest first (tools/lab's `ui` measures their boxes). */
export function drawnLabels(): readonly Label[] { return drawn; }

/** The topmost pickable label under a point of the page (css px), as last drawn. */
export function labelAt(x: number, y: number): Label | null {
  for (let i = drawn.length - 1; i >= 0; i--) {
    const l = drawn[i];
    if (!l.pickable) continue;
    const b = l.box;
    if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) return l;
  }
  return null;
}
