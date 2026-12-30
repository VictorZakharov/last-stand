// A panel of the game's UI drawn by the engine (#973: the UI moved off the page; engine/ui.ts writes it, Bulwark's
// ui.rs lays it out): a box laid out as CSS's flexbox lays one out, in px of the UI's reference layout at a scale
// (the HUD's, the lobby's or the touch controls', ui/scale.ts), painted by its look, holding other panels, a line of
// text or a picture painted with the canvas (a skill's icon). Either is a
// label of the overlay's (painted into its atlas with the canvas, as the world's labels are, and painted again when
// the atlas is emptied), laid out by its text's box, its shadows reaching past it as CSS's do.
import { G } from '../../state';
import { sizeMoving, uiScales } from '../scale';
import { TALLEST_SLOT, atlasSide, type Slot } from '../overlay/atlas';
import { Label, atlasRepacks, keepAtlas, onFontLoad } from '../overlay/layer';
import { drawText, measure, shadowReach, type TextStyle } from '../overlay/paint';
import { acquireLabel, drainIdleLabels, markPoolHidden, markPoolSeen, releaseLabel, textStyleKey } from './labelPool';
import { normalLine } from './lineHeight';
import { drawWrapped, wrapText, wrappedHeight, type TextAlign } from './wrap';
import { drawRuns, layRuns, measureAndLayRuns, runsReach } from './runLayout';
import { contentOf, type Text } from './panelText';
import type { Run } from './runs';
import { canvasWidthNext, engineCanvas } from '../../engine/index';
import { SCROLLED_OUT, scrolledOut } from './scrolledOut';
import { isScrolling } from './scroll';
import { overChanged } from '../../engine/frameChanged';
import { differs, sameStyle } from './panelCompare';
import { overFrame } from '../../core/renderer';
import { LAYERS, everyLayer, layer, layerAloneNow, makingScreen, placedBefore, screenNow } from './panelLayers';
export { LAYERS, everyLayer, layer, onPanes } from './panelLayers';
import {
  aheadPace, beginFrame, beginPaints, countLayoutRead, countRemoved, countSent, kitFrame, mayPaint, mayQuietPaint,
  mayRestale, paintMissed, paintWhole,
} from './kitCounts';
import { forgetSizes, readSize, sizeChanged } from './widthReads';
export { frameTicks, kitFrame, kitSent, labelsWaiting, onFrame, panelsRemoved } from './kitCounts';
import {
  BOX_CHANGE, four, holdLayout, isLayoutDirty, isLayoutHeld, lookFloats, styleFloats, uiContent, uiCutPicture, uiHit, uiLayout,
  uiLayoutChanges, uiMake, uiMove, uiRect, uiRelook, uiRemove, uiRestyle, uiScrolled, uiShowShapes, uiShut, uiScrollChanges,
  uiScreen,
  type Length, type PanelLook, type PanelStyle,
} from '../../engine/ui';

/** The UI's scale a panel is drawn at. */
export type Scaled = 'hud' | 'ui' | 'touch' | 'panes' | 'bar';

/** How a picture is painted: its top left at the origin, `scale` the canvas's pixels per px of it. */
export type Paint = (c: CanvasRenderingContext2D, scale: number) => void;

/** widths nearer than this are one (px of the reference layout) */
const SAME_WIDTH = 0.5;
/** the lab's canary (`lab kit --canary said`): new words laid out at the last ones' width whatever it was */
export const RUNS_FIT = { anew: true };
/** Bounded LRU cache for short `sayRuns` measurements & layouts (`Stash (54/60)` <-> `Stash (55/60)`), avoiding
 *  redundant Canvas2D `measureText` calls when toggling back and forth between recently seen headings/counts. */
const runsLayoutCache = new Map<string, { most: number; least: number; reach: number; laid: ReturnType<typeof layRuns> }>();
const RUNS_CACHE_MOST = 1024;

/** Compact, collision-free cache key for styled runs without JSON.stringify (keeps multi-span tooltip lines under the
 *  pool key length limit so comparison stat lines and headings share atlas slots across inventory sweeps). */
function runsKey(runs: Run[], align: TextAlign, wraps: boolean): string {
  let k = `${align}|${wraps ? 1 : 0}`;
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    const s = r.style;
    k += `\0${r.text}\x01${textStyleKey(s)}|${s.whole ? 1 : 0}${s.block ? 1 : 0}${s.anywhere ? 1 : 0}`;
  }
  return k;
}

const panels = new Map<number, Panel>();
/** The topmost panel taking the pointer at (`x`, `y`) css px, if any. */
export const panelAt = (x: number, y: number): Panel | null => panels.get(uiHit(x, y) ?? -1) ?? null;
/** callbacks run each frame right after `keepAtlas()` / `beginPaints()`, before panels refresh or render */
const afterAtlasListeners = new Set<(ratio: number) => void>();
/** Runs `fn` each frame after atlas maintenance (`keepAtlas`), returning an unsubscribe handle. */
export function onAfterAtlas(fn: (ratio: number) => void): () => void {
  afterAtlasListeners.add(fn);
  return () => { afterAtlasListeners.delete(fn); };
}
/** the panels with no parent (the screens, the layers), kept as they're made and taken away: filtered out of every
 *  panel each frame, they were a walk of thousands */
const roots = new Set<Panel>();
/** the panels that scroll down (`overflow: 'scroll'`), kept as their style says so */
const scrollers = new Set<Panel>();
/** those, the ones that scroll across and the lists that will once shown (`cutsTexts`): what `scrolledOut` looks into */
const cutters = new Set<Panel>();
const dirtyClips = new Set<Panel>();
// A hidden view may be laid out before its opacity is restored.
const deferredClips = new Set<Panel>();
let clipRemoved = false;

function markClips(panel: Panel | null): void {
  for (let p = panel; p; p = p.parent) {
    if (dirtyClips.has(p)) break;
    if (cutters.has(p)) dirtyClips.add(p);
  }
}

function dropClip(panel: Panel): void {
  if (cutters.delete(panel)) clipRemoved = true;
  dirtyClips.delete(panel);
  deferredClips.delete(panel);
}

/** the panels far out of a scrolling panel's view this frame, their texts' slots given back (`scrolledOut.ts`) */
let outOfView: Set<Panel> = new Set();
let nextId = 0;
/** the ids given back, for the next panel made */
const freeIds: number[] = [];

/** How many panels are made and not taken away (a harness's: `lab memory` holds it across waves). */
export const livePanels = (): number => nextId - freeIds.length;

export class Panel {
  readonly id: number;
  private styleNow: PanelStyle;
  private lookNow: PanelLook;
  private text: Text | null = null;
  private readonly children = new Set<Panel>();
  /** the scale and canvas ratio its numbers were last written at, and its text painted at */
  private writtenAt = 0;
  private paintedAt = 0;
  /** The atlas slot last sent in this panel's look. A pooled label can be repainted by another panel. */
  private boundSlot: Slot | null = null;
  /** last content size sent via `uiContent` (`-1` when none), avoiding redundant layout invalidations */
  private contentW = -1;
  private contentH = -1;
  private removed = false;
  /** whether this panel currently holds a `seenRefs` increment on `this.text.pool` */
  private poolSeen = false;
  /** whether this panel was seen on the last `releaseTree` pass */
  private wasSeen = false;
  /** whether a layout ran while it wasn't seen, its wrapped texts not broken again at their widths since: the
   *  shut chat's log, faded out while quiet, took a line laid out at the window's width, and seen again with no
   *  layout that frame, drew it squeezed into its box (from play: "you didn't fix the unreadable message") */
  private wrapMissed = false;
  private buildingHidden = false;
  /** A changed line width or new wrapped label on this path. */
  private widthPending = false;
  /** Direct paths only. A mutation deep in a list should not wake its siblings. */
  private visibilityPaths?: Set<Panel>;
  private refreshPaths?: Set<Panel>;

  private requestRefresh(): void {
    if (this.parent) (this.parent.refreshPaths ??= new Set()).add(this);
  }

  /** It and every panel round it queued, so the next refresh comes all the way down to it. */
  queuePath(): void {
    for (let p: Panel | null = this; p; p = p.parent) {
      p.unpaintedIdleAt = -1;
      p.requestRefresh();
    }
  }
  /** whether this panel currently has a text/picture waiting to be painted or bound (painted at another ratio too,
   *  drawn stretched meanwhile), and whether it draws none (`blank`: nothing painted to draw) */
  private unpainted = false;
  private blank = false;
  /** counts across this subtree (including `this`), for O(1) skips in `releaseTree` and `refreshTree` */
  private subtreeTexts = 0;
  private subtreeWrapped = 0;
  private subtreeUnpainted = 0;
  /** highest `layoutGen` mutated inside this subtree, for per-layer O(1) skips when `#tooltip` moves */
  subtreeLayoutGen = 0;
  /** `paintWakeGen` when this subtree had no paintable visible unpainted texts (only scrolled-out/hidden ones) */
  private unpaintedIdleAt = -1;
  /** true when `rescaleTree` / `refreshTree` skipped this `display: 'none'` or `shut` subtree across a UI scale change */
  private needsRescale = false;
  /** whether the engine currently skips laying out and drawing this panel (`uiShut`: stowed panels, off tabs) */
  private isShut = false;
  /** whether its texts and pictures stay painted while it isn't shown (`paintedUnshown`) */
  private keptUnshown = false;
  /** the picture of shapes its look's picture is a part of; none: it's of the atlas */
  private shapes: number | null = null;
  /** whether anything stands before that (`uiCutPicture`) */
  private cut = false;

  readonly parent: Panel | null;

  /** A panel made inside `parent` (none: on the screen), laid out by `style` and painted by `look`. */
  constructor(parent: Panel | null, style: PanelStyle = {}, look: PanelLook = {},
    readonly scaled: Scaled = parent?.scaled ?? 'hud') {
    this.id = freeIds.pop() ?? nextId++;
    // (a panel made is a change: a tree that made one follows again the next frame, its layout read back then. Not
    // counted, a page written afresh had its boxes sized off a layout not yet made, and the tree settled with the
    // guide's tiles 0 px wide)
    countSent();
    this.parent = parent === null && !makingScreen() ? layer(LAYERS.hud) : parent;
    this.styleNow = style;
    this.lookNow = look;
    this.noteScrolls();
    this.parent?.children.add(this);
    this.bumpLayout();
    panels.set(this.id, this);
    if (!this.parent) roots.add(this);
    const k = this.scale();
    const before = placedBefore()?.id ?? null;
    uiMake(this.id, this.parent?.id ?? null, before, styleFloats(style, k), lookFloats(this.fullLook(), k));
    this.pictureOf(look);
    this.writtenAt = k;
  }

  /** Its layout changed: `style`'s fields over those it had (nothing sent where none differs). */
  style(style: PanelStyle): this {
    // (taken away, its id may be another panel's now, which this would write over: `gone`)
    if (this.removed) return this;
    if (!differs(this.styleNow, style)) return this;
    countSent();
    const was = this.styleNow;
    this.styleNow = { ...this.styleNow, ...style };
    this.noteScrolls();
    this.bumpLayout();
    if (this.subtreeTexts && (was.display === 'none') !== (this.styleNow.display === 'none')) this.bumpSeen();
    uiRestyle(this.id, this.styleFloats(), () => fieldsChanged(was, style));
    // (a subtree skipped while `display: 'none'` during a scale change rescales before any box inside it is read)
    if (was.display === 'none' && this.styleNow.display !== 'none' && this.needsRescale) {
      this.rescaleTree();
    }
    return this;
  }

  /** Kept among the panels that scroll, and those whose far texts are let go, while its style and look say so. */
  private noteScrolls(): void {
    const { overflow } = this.styleNow;
    if (overflow === 'scroll') scrollers.add(this);
    else scrollers.delete(this);
    if (overflow === 'scroll' || overflow === 'across' || this.lookNow.cutsTexts) {
      if (!cutters.has(this)) {
        cutters.add(this);
        markClips(this);
      }
    } else dropClip(this);
  }

  /** Its look changed: `look`'s fields over those it had (nothing sent where none differs). */
  look(look: PanelLook): this {
    // (taken away, its id may be another panel's now, which this would write over: `gone`)
    if (this.removed) return this;
    if (!differs(this.lookNow, look)) return this;
    countSent();
    const wasLit = (this.lookNow.opacity ?? 1) > 0 || !!this.lookNow.keepsTexts;
    const wasOpaque = (this.lookNow.opacity ?? 1) > 0;
    const wasScroll = this.lookNow.scroll;
    this.lookNow = { ...this.lookNow, ...look };
    if ('cutsTexts' in look) this.noteScrolls();
    const nowLit = (this.lookNow.opacity ?? 1) > 0 || !!this.lookNow.keepsTexts;
    const nowOpaque = (this.lookNow.opacity ?? 1) > 0;
    if (wasScroll !== this.lookNow.scroll) {
      this.bumpLayout();
      markClips(this);
    }
    if (wasLit !== nowLit && this.subtreeTexts) this.bumpSeen();
    uiRelook(this.id, lookFloats(this.fullLook(), this.scale()));
    this.pictureOf(this.lookNow);
    if (!wasOpaque && nowOpaque && this.needsRescale) this.rescaleTree();
    return this;
  }

  /** Its picture taken from what `look` has it from: the atlas, or a picture of shapes. */
  private pictureOf({ picture }: PanelLook): void {
    const shapes = picture?.shapes ?? null, cut = picture?.cut ?? null;
    if (cut || this.cut) uiCutPicture(this.id, cut);
    this.cut = !!cut;
    if (shapes === this.shapes) return;
    this.shapes = shapes;
    uiShowShapes(this.id, shapes);
  }

  /** Shown or not (`display: none`). */
  show(shown: boolean): this {
    const display = shown ? 'flex' : 'none';
    return this.styleNow.display === display ? this : this.style({ display });
  }

  /** Shut or open (`uiShut`): a shut subtree is neither laid out nor drawn, so scale changes defer until it opens. */
  shut(on: boolean): this {
    if (this.removed || this.isShut === on) return this;
    this.isShut = on;
    uiShut(this.id, on);
    if (!on && (this.widthPending || this.wrapMissed)) this.queueWidths();
    if (!on && this.needsRescale) this.rescaleTree();
    return this;
  }

  /** New labels get their first line breaks as usual. Recheck settled ones
   *  once the closed sheet has its final size, or immediately if opened. */
  buildingUnseen(building: boolean): void {
    if (this.buildingHidden === building) return;
    this.buildingHidden = building;
    if (!building && (this.widthPending || this.wrapMissed)) this.queueWidths();
  }

  /** Marks layout mutated in this subtree (and globally when mutated directly on a root panel). */
  private bumpLayout(): void {
    layoutGen++;
    if (!this.parent) globalLayoutGen = layoutGen;
    for (let p: Panel | null = this; p; p = p.parent) p.subtreeLayoutGen = layoutGen;
  }

  /** Marks visibility mutated in this subtree (and globally when mutated directly on a root panel). */
  private bumpSeen(): void {
    seenGen++;
    if (!this.parent) globalSeenGen = seenGen;
    for (let p: Panel | null = this; p; p = p.parent) {
      if (p.parent) (p.parent.visibilityPaths ??= new Set()).add(p);
      p.unpaintedIdleAt = -1;
      if (p.subtreeUnpainted) p.requestRefresh();
    }
  }

  /** Propagates `delta` to `subtreeTexts` up to the root. */
  private bumpTexts(delta: number): void {
    for (let p: Panel | null = this; p; p = p.parent) p.subtreeTexts += delta;
  }

  /** Propagates `delta` to `subtreeWrapped` up to the root. */
  private bumpWrapped(delta: number): void {
    for (let p: Panel | null = this; p; p = p.parent) p.subtreeWrapped += delta;
  }

  /** Updates this panel's `unpainted` flag and propagates the delta up to the root. */
  private setUnpainted(want: boolean): void {
    if (this.unpainted === want) return;
    this.unpainted = want;
    const delta = want ? 1 : -1;
    for (let p: Panel | null = this; p; p = p.parent) {
      p.subtreeUnpainted += delta;
      if (want) {
        p.unpaintedIdleAt = -1;
        p.requestRefresh();
      }
    }
  }

  /** Releases this panel's current label (pooled or owned) without clearing `this.text`. */
  private dropTextLabel(): void {
    if (!this.text) return;
    if (this.text.pool) {
      releaseLabel(this.text.pool, this.poolSeen);
      this.poolSeen = false;
    } else {
      this.text.label.remove();
    }
  }

  /** Replaces `this.text`, keeping subtree text/wrap/unpainted counters balanced. */
  private setTextEntry(next: Text | null): void {
    const hadText = this.text !== null;
    const hadWrapped = !!this.text?.align;
    this.text = next;
    const hasText = next !== null;
    const hasWrapped = !!next?.align;
    if (hadText !== hasText) this.bumpTexts(hasText ? 1 : -1);
    // Establish inherited visibility on the first label even if the box
    // already had the right dimensions. Later size changes cannot hide it.
    if (!hadText && hasText) this.bumpSeen();
    if (hasWrapped) this.queueWidths();
    if (hadWrapped !== hasWrapped) this.bumpWrapped(hasWrapped ? 1 : -1);
    this.paintedAt = 0;
    this.blank = hasText;
    this.setUnpainted(hasText);
  }

  /** It says `text` in `style` from now on (painted again only when either changed); nothing at all for '', laid
   *  out as CSS lays out an empty box (no line: as high as its padding and border). With `wrap`, its lines are
   *  broken at its own width inside its padding, standing as `wrap` says: that width is its parent's to give (a
   *  width, a share of the row, or stretched across a column), as its text asks for none. */
  say(text: string, style: TextStyle, wrap: TextAlign | null = null): this {
    // (taken away, its id may be another panel's now, which this would write over: `gone`)
    if (this.removed) return this;
    if (text === '') return this.silence();
    // (by value: a sheet gives a new style each time it follows, and every text was measured and painted again)
    const same = this.text && this.text.text === text && sameStyle(this.text.style, style);
    if (same && this.text!.align === wrap) return this;
    countSent();
    if (wrap) return this.sayWrapped(text, style, wrap);
    const measured = measure(text, style);
    const reach = shadowReach(style);
    const w = Math.ceil(measured.w + reach * 2);
    const h = Math.ceil(measured.h + reach * 2);
    const paint: Paint = (c, s) => drawText(c, measured, reach, reach, style, s);
    // (its line's box as the page's: its line height, or the font's normal one)
    const line = style.line ? style.line * style.size : normalLine(style);
    const lead = line ? (line - measured.h) / 2 : 0;
    const restyle = (this.text?.lead ?? 0) !== lead;
    if (text.length <= 256) {
      const poolKey = `T|${this.scaled}|${text}|${textStyleKey(style)}`;
      const entry = acquireLabel(poolKey, this.scaled, { w, h, paint });
      this.dropTextLabel();
      this.setTextEntry({ text, style, label: entry.label, pool: entry, w: measured.w, h: measured.h, reach, lead, align: null, wrapped: null });
    } else {
      let label: Label;
      if (this.text && !this.text.pool) label = this.text.label;
      else { this.dropTextLabel(); label = new Label(0); }
      label.sizedBy = this.scaled;
      label.show({ w, h, paint });
      this.setTextEntry({ text, style, label, w: measured.w, h: measured.h, reach, lead, align: null, wrapped: null });
    }
    this.sized();
    if (restyle) uiRestyle(this.id, this.styleFloats());
    return this;
  }

  /** It says `runs`, each word in its run's style, laid out at its width as one picture (`runLayout.ts`): broken
   *  into lines there where it `wraps`, standing as `align` says. It asks its one line's width of its layout and
   *  shrinks to its widest word where it wraps and `holdsWords` (CSS's max- and min-content), as tall as its lines
   *  at its width. */
  sayRuns(runs: Run[], align: TextAlign, wraps: boolean, holdsWords = true): this {
    // (taken away, its id may be another panel's now, which this would write over: `gone`)
    if (this.removed) return this;
    if (!runs.length) return this.silence();
    const key = runsKey(runs, align, wraps);
    if (this.text?.runs && this.text.text === key) return this;
    countSent();
    const restyle = (this.text?.lead ?? 0) !== 0;
    const width = this.keptWidth();
    const shortKey = key.length <= 2048;
    const cacheKey = shortKey ? `${Math.round(width * 2)}|${key}` : '';
    const cached = shortKey ? runsLayoutCache.get(cacheKey) : undefined;
    let most: number, least: number, reach: number, useWidth: number, laid: ReturnType<typeof layRuns>;
    if (cached) {
      ({ most, least, reach, laid } = cached);
      useWidth = width > 0 ? width : most;
    } else {
      ({ most, least, useWidth, laid } = measureAndLayRuns(runs, width, align, wraps));
      reach = runsReach(runs);
      if (shortKey) {
        runsLayoutCache.set(cacheKey, { most, least, reach, laid });
        if (runsLayoutCache.size > RUNS_CACHE_MOST) runsLayoutCache.delete(runsLayoutCache.keys().next().value!);
      }
    }
    const w = Math.ceil(useWidth + reach * 2);
    const h = Math.ceil(laid.height + reach * 2);
    const paint: Paint = (c, s) => drawRuns(c, laid, reach, reach, s);
    if (shortKey) {
      const poolKey = `R|${this.scaled}|${Math.round(useWidth * 2)}|${key}`;
      const entry = acquireLabel(poolKey, this.scaled, { w, h, paint });
      this.dropTextLabel();
      this.setTextEntry({ text: key, style: runs[0].style, label: entry.label, pool: entry, w: useWidth, h: laid.height,
        reach, lead: 0, align, wrapped: { width: useWidth }, runs: { list: runs, wraps, most, least: wraps ? least : most } });
    } else {
      let label: Label;
      if (this.text && !this.text.pool) label = this.text.label;
      else { this.dropTextLabel(); label = new Label(0); }
      label.sizedBy = this.scaled;
      label.show({ w, h, paint });
      this.setTextEntry({ text: key, style: runs[0].style, label, w: useWidth, h: laid.height,
        reach, lead: 0, align, wrapped: { width: useWidth }, runs: { list: runs, wraps, most, least: wraps ? least : most } });
    }
    this.sized();
    if (wraps && holdsWords && this.styleNow.minWidth !== least) this.style({ minWidth: least });
    // (no wider than its parent, as CSS fits a wrapping line to its box: its one line's width asked as a fixed size,
    // a column centring it never narrowed it, and the talk's name plate's "Brother Hollis" stood on one line past it)
    if (wraps && this.styleNow.maxWidth === undefined) this.style({ maxWidth: '100%' });
    if (restyle) uiRestyle(this.id, this.styleFloats());
    return this;
  }

  /** The width new runs are first laid out at: the last ones' (px of the reference layout), a paragraph's box staying
   *  as wide; 0, their own one line's, where the last stood just as wide as their words: at a short line's width a
   *  longer one stood two lines tall till the frame after, and all beside it moved for a frame. */
  private keptWidth(): number {
    const width = this.text?.wrapped?.width ?? 0;
    const most = this.text?.runs?.most;
    return RUNS_FIT.anew && most !== undefined && Math.abs(width - most) < SAME_WIDTH ? 0 : width;
  }

  /** The least width its runs take (CSS's min-content: its widest word where it wraps, else all of it), px of the
   *  reference layout; 0 where it says none. */
  get leastWidth(): number {
    return this.text?.runs?.least ?? 0;
  }

  /** The width its wrapped text was last broken at (px of the reference layout; 0 before it's laid out). */
  get wrapWidth(): number {
    return this.text?.wrapped?.width ?? 0;
  }

  /** `say`'s text broken at its panel's width, as wide as that and as tall as its lines (`wrapAgain`). */
  private sayWrapped(text: string, style: TextStyle, align: TextAlign): this {
    let label: Label;
    if (this.text && !this.text.pool) label = this.text.label;
    else { this.dropTextLabel(); label = new Label(0); }
    label.sizedBy = this.scaled;
    const restyle = (this.text?.lead ?? 0) !== 0;
    const width = this.text?.wrapped?.width ?? 0;
    this.setTextEntry({ text, style, label, w: 0, h: 0, reach: shadowReach(style), lead: 0, align, wrapped: null });
    this.wrapAt(width);
    if (restyle) uiRestyle(this.id, this.styleFloats());
    return this;
  }

  /** Its wrapped text broken again at `width` (px of the reference layout), its picture and size with it. */
  private wrapAt(width: number): void {
    const text = this.text;
    if (!text?.style || !text.align) return;
    const style = text.style;
    const reach = text.reach;
    text.wrapped = { width };
    text.w = width;
    let paint: Paint;
    if (text.runs) {
      const shortKey = text.text.length <= 2048;
      const cacheKey = shortKey ? `${Math.round(width * 2)}|${text.text}` : '';
      const cached = shortKey ? runsLayoutCache.get(cacheKey) : undefined;
      let laid: ReturnType<typeof layRuns>;
      if (cached) {
        laid = cached.laid;
      } else {
        laid = layRuns(text.runs.list, width, text.align, text.runs.wraps);
        if (shortKey) {
          runsLayoutCache.set(cacheKey, { most: text.runs.most, least: text.runs.least, reach, laid });
          if (runsLayoutCache.size > RUNS_CACHE_MOST) runsLayoutCache.delete(runsLayoutCache.keys().next().value!);
        }
      }
      text.h = laid.height;
      paint = (c, s) => drawRuns(c, laid, reach, reach, s);
    } else {
      const wrapped = wrapText(text.text, style, width, text.align);
      text.h = wrappedHeight(wrapped);
      paint = (c, s) => drawWrapped(c, wrapped, reach, reach, style, s);
    }
    const w = Math.ceil(width + reach * 2);
    const h = Math.ceil(text.h + reach * 2);
    const poolKey = text.runs
      ? (text.text.length <= 2048 ? `R|${this.scaled}|${Math.round(width * 2)}|${text.text}` : '')
      : (text.text.length <= 256 ? `W|${this.scaled}|${Math.round(width * 2)}|${text.align}|${text.text}|${textStyleKey(style)}` : '');
    if (poolKey) {
      if (text.pool?.key !== poolKey) {
        const entry = acquireLabel(poolKey, this.scaled, { w, h, paint });
        this.dropTextLabel();
        text.label = entry.label;
        text.pool = entry;
      }
    } else {
      if (text.pool) {
        this.dropTextLabel();
        text.pool = undefined;
        text.label = new Label(0);
        text.label.sizedBy = this.scaled;
      }
      text.label.show({ w, h, paint });
    }
    this.paintedAt = 0;
    this.blank = true;
    this.setUnpainted(true);
    this.sized();
  }

  /** How wide its wrapped text has room to be, inside its panel's padding and border as laid out; null where it
   *  wraps none or isn't laid out. */
  private wrapRoom(k: number): number | null {
    if (!this.text?.align) return null;
    const box = uiRect(this.id);
    if (!box) return null;
    const [, right, , left] = four(this.styleNow.padding ?? 0);
    const [, edgeRight, , edgeLeft] = four(this.styleNow.border ?? 0);
    const sides = [right, left].reduce<number>((sum, side) => sum + (typeof side === 'number' ? side : 0), 0);
    return Math.max(0, box.w / k - sides - edgeRight - edgeLeft);
  }

  /** Its wrapped text broken again where its panel's width inside its padding and border has changed. */
  private wrapAgain(k: number): void {
    const room = this.wrapRoom(k);
    if (room === null || this.wrappedTo(room)) return;
    this.wrapAt(room);
  }

  /** Whether its text is broken for a width of `room` (px of its layout). */
  private wrappedTo(room: number): boolean {
    return Math.abs(room - (this.text?.wrapped?.width ?? -1)) < SAME_WIDTH;
  }

  /** How many texts of it, and of every panel inside it, are broken for another width than they have now (the
   *  lab's). */
  get staleWraps(): number {
    const room = this.wrapRoom(this.scale());
    let stale = room !== null && !this.wrappedTo(room) ? 1 : 0;
    for (const child of this.children) stale += child.staleWraps;
    return stale;
  }

  /** The engine saw a new width or horizontal inset. A plain box needs no wrap pass. */
  widthChanged(): void {
    if (this.text?.align) this.queueWidths();
  }

  private queueWidths(): void {
    for (let p: Panel | null = this; p; p = p.parent) {
      p.widthPending = true;
      p.requestRefresh();
    }
  }

  /** Its texts, and those of every panel inside it, broken at their widths where they show; what doesn't show is
   *  left for when it does (`wrapMissed`). */
  private wrapInside(all: boolean): void {
    if (this.subtreeWrapped === 0 || !(all || this.widthPending || this.wrapMissed)) return;
    all ||= this.wrapMissed;
    this.widthPending = false;
    this.wrapMissed = !this.keepsOwnTexts;
    if (this.wrapMissed) return;
    this.wrapAgain(this.scale());
    for (const child of this.children) child.wrapInside(all);
  }

  /** It shows a picture `w` by `h` px painted by `paint`, laid out as an image is, and painted again only when
   *  `key` changes (a skill's icon in a state: `key` names both). When `shared` is true, `key` uniquely identifies the
   *  picture globally across panels and may reuse a pooled atlas slot (`labelPool.ts`). A 'stream' is private
   *  and repainted often enough to prefer a GPU canvas for transfers to the WebGPU atlas. */
  picture(key: string, w: number, h: number, paint: Paint, shared: boolean | 'stream' = false): this {
    // (taken away, its id may be another panel's now, which this would write over: `gone`)
    if (this.removed) return this;
    if (this.text && this.text.style === null && this.text.text === key) return this;
    countSent();
    const restyle = (this.text?.lead ?? 0) !== 0;
    if (shared === true) {
      const poolKey = `P|${this.scaled}|${w}x${h}|${key}`;
      const entry = acquireLabel(poolKey, this.scaled, { w, h, paint });
      this.dropTextLabel();
      this.setTextEntry({ text: key, style: null, label: entry.label, pool: entry, w, h, reach: 0, lead: 0, align: null, wrapped: null });
    } else {
      let label: Label;
      if (this.text && !this.text.pool) label = this.text.label;
      else { this.dropTextLabel(); label = new Label(0); }
      label.sizedBy = this.scaled;
      label.show({ w, h, paint, stream: shared === 'stream' });
      if (import.meta.env.DEV) label.about = `P ${key}`.slice(0, 160);
      this.setTextEntry({ text: key, style: null, label, w, h, reach: 0, lead: 0, align: null, wrapped: null });
    }
    this.sized();
    if (restyle) uiRestyle(this.id, this.styleFloats());
    return this;
  }

  /** Its text's size handed to the engine's layout as it's said, measured already: sent only once its picture was
   *  painted (at most `PAINTS_A_FRAME` a frame), a new or changed text was laid out at the old one's size or none
   *  until then, and every screen drew squeezed and skewed frames as it opened or changed (from play: "every screen
   *  flickered initially... some screen briefly load skewed badly for like 0.25sec"). */
  private sized(): void {
    if (this.text) {
      const next = contentOf(this.text, this.scale());
      if (next.w === this.contentW && next.h === this.contentH) return;
      this.contentW = next.w;
      this.contentH = next.h;
      this.bumpLayout();
      uiContent(this.id, next);
    }
  }

  /** Its layout as the engine takes it: its text's line height laid out as margins round the face's box. */
  private styleFloats(): Float32Array {
    const lead = this.text?.lead ?? 0;
    if (!lead) return styleFloats(this.styleNow, this.scale());
    const [top, right, bottom, left] = four(this.styleNow.margin ?? 0);
    const led = (side: Length) => (typeof side === 'number' ? side + lead : side);
    return styleFloats({ ...this.styleNow, margin: [led(top), right, led(bottom), left] }, this.scale());
  }

  /** It says nothing: its text's picture and size let go. */
  private silence(): this {
    if (!this.text) return this;
    this.bumpLayout();
    const led = this.text.lead !== 0;
    this.dropTextLabel();
    this.setTextEntry(null);
    this.boundSlot = null;
    this.contentW = -1;
    this.contentH = -1;
    uiContent(this.id, null);
    if (led) uiRestyle(this.id, this.styleFloats());
    uiRelook(this.id, lookFloats(this.fullLook(), this.scale()));
    return this;
  }

  /** Its box as it will be drawn next (css px), if it's shown. */
  rect(): { x: number; y: number; w: number; h: number } | null {
    countLayoutRead();
    return uiRect(this.id);
  }

  /** cached laid-out box while `holdLayout` is active within a single frame (`kitFrame()`) */
  private laidAtFrame = -1;
  private laidCached: { w: number; h: number } | null = null;

  /** Its box as laid out, asked of the engine once a frame while the layout is held. */
  private laidBox(): { w: number; h: number } | null {
    if (!isLayoutHeld()) return uiRect(this.id);
    const frame = kitFrame();
    if (this.laidAtFrame !== frame) {
      this.laidCached = uiRect(this.id);
      this.laidAtFrame = frame;
    }
    return this.laidCached;
  }

  /** Its width as it will be drawn next (css px), if it's shown: a layout read only where it moved since it was last
   *  read (`widthReads.ts`), so what reads a width that stands still settles. */
  width(): number | null {
    const width = this.laidBox()?.w ?? null;
    readSize(this, 'w', this.id, width);
    return width;
  }

  /** Its height as it will be drawn next, read as `width` is: for a rule that fits what it draws to the height a box
   *  round it was given. That box's height must not follow what's in it, or the two chase each other. */
  height(): number | null {
    const height = this.laidBox()?.h ?? null;
    readSize(this, 'h', this.id, height);
    return height;
  }

  /** Whether it can be seen: it and every panel round it shown and with some opacity (`checkVisibility`'s). */
  /** Its opacity as drawn: its own times every panel's round it. */
  get opacity(): number {
    let opacity = 1;
    for (let panel: Panel | null = this; panel; panel = panel.parent) opacity *= panel.lookNow.opacity ?? 1;
    return opacity;
  }

  /** Whether it and every panel round it is laid out (no `display: none`), at whatever opacity: a held page's are,
   *  drawn at nothing till it shows (`sheetHold.ts`). */
  get displayed(): boolean {
    for (let panel: Panel | null = this; panel; panel = panel.parent) {
      if (panel.styleNow.display === 'none') return false;
    }
    return true;
  }

  get seen(): boolean {
    for (let panel: Panel | null = this; panel; panel = panel.parent) {
      if ((panel.lookNow.opacity ?? 1) <= 0 || panel.styleNow.display === 'none') return false;
    }
    return true;
  }

  /** Whether its look and its layout have its texts painted: lit and shown, or kept so out of sight. */
  private get keepsOwnTexts(): boolean {
    const lit = (this.lookNow.opacity ?? 1) > 0 || !!this.lookNow.keepsTexts;
    return lit && (this.styleNow.display !== 'none' || this.keptUnshown);
  }

  /** Whether its texts are painted, seen or kept ready out of sight (`keepsTexts`, `paintedUnshown`), wherever it
   *  stands in a scroll's view. */
  get keepsPainted(): boolean {
    for (let panel: Panel | null = this; panel; panel = panel.parent) if (!panel.keepsOwnTexts) return false;
    return true;
  }

  /** How many texts and pictures of it, and of every panel inside it, hold a slot of the atlas (the lab's). */
  get heldTexts(): number {
    let held = this.text?.label.slot && this.boundSlot ? 1 : 0;
    for (const child of this.children) held += child.heldTexts;
    return held;
  }

  /** The panels inside it. */
  get inside(): readonly Panel[] {
    return [...this.children];
  }

  /** Direct read-only view of children (zero-allocation iteration for `scrolledOut`). */
  get childSet(): ReadonlySet<Panel> {
    return this.children;
  }

  /** Its layout as it was last given. */
  get styled(): Readonly<PanelStyle> {
    return this.styleNow;
  }

  /** Its look as set now. */
  get looked(): Readonly<PanelLook> {
    return this.lookNow;
  }

  /** How far what's inside it is scrolled up (px of the reference layout). */
  get scrolled(): number {
    if (!isScrolling(this)) return this.lookNow.scroll ?? 0;
    return (uiScrolled(this.id)?.at ?? 0) / this.scale();
  }

  /** What it says, if anything (the lab reads it). */
  get said(): string {
    return this.text?.text ?? '';
  }

  /** Its words as runs, each in its style; none where it says nothing, a picture among them (the lab holds two labels
   *  of one button to one font). */
  get words(): readonly Run[] {
    if (this.text?.runs) return this.text.runs.list;
    return this.text?.style ? [{ text: this.text.text, style: this.text.style }] : [];
  }

  /** Its words' own width as written (px of its layout), where it says one line of one style; null otherwise.
   *  Words are drawn across their panel's box, so a box wider than this stretches them: the lab holds a panel's
   *  drawn width to it. */
  get wordsWide(): number | null {
    return this.text && !this.text.runs && !this.text.wrapped ? this.text.w : null;
  }

  /** Moved among its parent's panels: before `before` (none, or no panel of that parent's: to the end), all inside
   *  it with it. A list whose order changed keeps its panels so, where they were all made again (sheet.ts's
   *  `followKeyed`). */
  moveBefore(before: Panel | null): this {
    if (this.removed || !this.parent) return this;
    const siblings = this.parent.children;
    const target = before && siblings.has(before) ? before : null;
    const order = [...siblings];
    const cur = order.indexOf(this);
    const want = target ? order.indexOf(target) : order.length;
    if (cur >= 0 && (cur === want - 1 || cur === want)) return this;
    countSent();
    this.bumpLayout();
    siblings.delete(this);
    if (target) {
      siblings.clear();
      for (const one of order) {
        if (one === this) continue;
        if (one === target) siblings.add(this);
        siblings.add(one);
      }
    } else siblings.add(this);
    uiMove(this.id, target ? target.id : null);
    return this;
  }

  /** Taken away, with every panel inside it. */
  remove(): void {
    // (taken away already, with a panel round it: its id may be another panel's now, which this would take away)
    if (this.removed) return;
    this.forget(true);
    uiRemove(this.id);
  }

  /** Whether it was taken away (its id may be another panel's now): it sends the engine nothing from then on,
   *  whoever still holds it. A held rewrite of the guide's page (`sheetHold.ts`) kept panels a later rewrite had
   *  taken away, and letting go wrote their looks over the new page's texts that had their ids: clicked faster
   *  than frames, a foe's page settled with its words gone for good (`lab guidewalk`'s looks in the engine). */
  get gone(): boolean {
    return this.removed;
  }

  private forget(top: boolean): void {
    if (top) {
      this.bumpLayout();
      markClips(this.parent);
    }
    if (top && this.parent) {
      if (this.subtreeTexts) this.parent.bumpTexts(-this.subtreeTexts);
      if (this.subtreeWrapped) this.parent.bumpWrapped(-this.subtreeWrapped);
      if (this.subtreeUnpainted) {
        for (let p: Panel | null = this.parent; p; p = p.parent) p.subtreeUnpainted -= this.subtreeUnpainted;
      }
    }
    this.removed = true;
    countRemoved();
    forgetSizes(this);
    for (const child of [...this.children]) child.forget(false);
    this.dropTextLabel();
    this.parent?.visibilityPaths?.delete(this);
    this.parent?.refreshPaths?.delete(this);
    this.parent?.children.delete(this);
    panels.delete(this.id);
    roots.delete(this);
    scrollers.delete(this);
    dropClip(this);
    freeIds.push(this.id);
  }

  private scale(): number {
    return uiScales[this.scaled];
  }

  /** How wide its words are laid (css px), or null with none: a harness telling words cut at their box. */
  wordsWidth(): number | null {
    return this.text ? this.text.w * this.scale() : null;
  }

  /** Its look with its text's picture in it. */
  private fullLook(): PanelLook {
    const slot = this.text?.label.slot;
    if (!this.text || !slot || slot !== this.boundSlot || !this.paintedAt) return this.lookNow;
    const side = atlasSide();
    const pw = Math.ceil(this.text.label.size.w * this.paintedAt);
    const ph = Math.ceil(this.text.label.size.h * this.paintedAt);
    const uv: [number, number, number, number] = [slot.x / side, slot.y / side, (slot.x + pw) / side,
      (slot.y + ph) / side];
    return { ...this.lookNow, picture: { uv, bleed: this.text.reach } };
  }

  /** Written again at the scale now, its text painted again where the atlas let it go or the ratio changed. */
  /** It and every panel inside it brought up to date, `seenRound` whether what's round it is seen: a text not seen
   *  gives its slot of the atlas back (painted, the pause menu's hidden tabs and every screen put away held their
   *  texts' slots, and opening the bug report twice filled the atlas: #973). Returns whether any visible unpainted
   *  text inside this subtree still waits to be painted on a later frame. */
  refreshTree(ratio: number, seenRound: boolean, scalesChanged: boolean, layoutRan: boolean, repacked: boolean,
    drawnRound = true, quietRound = false): boolean {
    const rescaling = scalesChanged || this.needsRescale;
    const invisibleWhileMoving = this.heldWhileMoving;
    if (((this.isShut || this.styleNow.display === 'none') && !this.keptUnshown) || invisibleWhileMoving) {
      if (invisibleWhileMoving) refreshHeld.add(this);
      if (rescaling) {
        this.rescale();
        this.needsRescale = true;
        if (invisibleWhileMoving) rescaleHeld.add(this);
      }
      return false;
    }
    this.needsRescale = false;
    if (!rescaling && this.subtreeTexts === 0) return false;
    const seen = this.seenIn(seenRound);
    const drawn = drawnRound && this.styleNow.display !== 'none' && (this.lookNow.opacity ?? 1) > 0;
    if (drawn) resizeQuiet.delete(this);
    const quiet = !drawn && (quietRound || resizeQuiet.has(this));
    const allWidths = layoutRan || this.wrapMissed;
    const laidOut = allWidths || this.widthPending;
    if (!rescaling && !seen) {
      if (laidOut && this.subtreeWrapped > 0) {
        const farAlone = seenRound && this.keepsOwnTexts && !SCROLLED_OUT.unwrapped;
        if (farAlone) this.wrapInside(allWidths);
        else if (allWidths) this.wrapMissed = true;
      }
      return false;
    }
    const localLayout = laidOut && (!this.buildingHidden || rescaling || drawn);
    this.wrapMissed = allWidths && !localLayout;
    if (localLayout) this.widthPending = false;
    const needsWrap = localLayout && this.subtreeWrapped > 0;
    const needsPaint = repacked || (this.subtreeUnpainted > 0 && this.unpaintedIdleAt !== paintWakeGen);
    if (!rescaling && !needsWrap && !needsPaint) return false;
    let waiting = false;
    if (this.text || rescaling) {
      this.refresh(ratio, seen, localLayout || rescaling, drawn, quiet);
      if (seen && this.unpainted) waiting = true;
    }
    // A single change goes straight to its child. When several labels compete
    // for this frame's paint budget, keep their order in the panel tree.
    const paths = rescaling || repacked || (allWidths && localLayout) ? undefined : this.refreshPaths;
    const children = paths?.size === 1 ? paths : this.children;
    for (const child of children) {
      if (paths && !paths.has(child)) continue;
      if (child.refreshTree(ratio, seen, rescaling, allWidths && localLayout, repacked, drawn, quiet)) {
        waiting = true;
        child.requestRefresh();
      } else if (!child.isShut && !child.needsRescale && !child.buildingHidden) {
        // Hidden and offscreen labels still own an unpainted count. They
        // join the queue again when their visibility or clip changes.
        this.refreshPaths?.delete(child);
      }
    }
    if (!waiting) resizeQuiet.delete(this);
    if (!waiting && this.subtreeUnpainted > 0 && seen) this.unpaintedIdleAt = paintWakeGen;
    else this.unpaintedIdleAt = -1;
    return waiting;
  }

  /** Whether it's left as it is with all inside it for now: at opacity 0 while the window's size moves (the closed
   *  pause menu, laid out unseen), brought up to date once the size stands. */
  private get heldWhileMoving(): boolean {
    return (this.lookNow.opacity ?? 1) <= 0 && movingNow;
  }

  /** It and every panel inside it written again at the scale it has now, where it was written at another
   *  (`rescaleAhead`): its layout, its words' box and its look. Hidden/shut subtrees (`display: 'none'` or `shut`,
   *  not kept painted unshown) and invisible `opacity: 0` subtrees while the window's size is moving defer rescaling
   *  until they become visible or the size stands, avoiding 20+ ms resize spikes. */
  rescaleTree(): void {
    this.rescale();
    const invisibleWhileMoving = this.heldWhileMoving;
    if (((this.isShut || this.styleNow.display === 'none') && !this.keptUnshown) || invisibleWhileMoving) {
      this.needsRescale = true;
      if (invisibleWhileMoving) rescaleHeld.add(this);
      return;
    }
    this.needsRescale = false;
    for (const child of this.children) child.rescaleTree();
  }

  /** It written again at the scale it has now, where it was written at another. */
  private rescale(): void {
    const k = this.scale();
    if (this.removed || this.writtenAt === k) return;
    this.writtenAt = k;
    uiRestyle(this.id, this.styleFloats());
    if (this.text) this.sized();
    uiRelook(this.id, lookFloats(this.fullLook(), k));
  }

  /** Returning from outside a scroller wakes just this path. Respect other clips and hidden parents. */
  backInView(): void {
    if (this.removed || !this.subtreeTexts || !this.keepsPainted) return;
    for (let p = this.parent; p; p = p.parent) if (outOfView.has(p)) return;
    this.parent?.queuePath();
    this.releaseTree(true);
  }

  /** Its texts not seen give their slots back, and those of every panel inside it: done for the whole screen before
   *  any is painted, so a page scrolled paints what came into view into the slots of what left it. Returns whether
   *  any inside came into view with a text to paint: every panel on the way down to it is queued then. Queued in
   *  its own parent alone, no refresh came down to it, and its words stayed blank (`WAKES`). */
  releaseTree(seenRound: boolean, globalSeen = true): boolean {
    if (this.subtreeTexts === 0) return false;
    const seen = this.seenIn(seenRound);
    // A changed ancestor can hide this whole branch. When inherited visibility
    // stayed the same, only a local change or a clip crossing can affect a label.
    const inherited = globalSeen || seen !== this.wasSeen;
    if (!seen && !this.wasSeen) return false;
    let woken = false;
    if (seen && !this.wasSeen) {
      this.unpaintedIdleAt = -1;
      woken = this.subtreeUnpainted > 0;
      if (woken) this.requestRefresh();
      if (this.widthPending || this.wrapMissed) this.queueWidths();
    }
    this.wasSeen = seen;
    if (!seen && this.text && (this.boundSlot || this.poolSeen || (!this.text.pool && this.text.label.slot))) {
      this.letSlotGo();
    }
    const children = inherited ? this.children : this.visibilityPaths;
    let below = false;
    if (children) for (const child of children) below = child.releaseTree(seen, globalSeen) || below;
    this.visibilityPaths?.clear();
    if (below && WAKES.wholePath) {
      this.unpaintedIdleAt = -1;
      this.requestRefresh();
    }
    return woken || below;
  }

  /** Its text's slot of the atlas given back, and its picture taken from its look in the engine: kept there, it
   *  pointed at a slot another text is painted into next, drawn as that text's words wherever it showed before
   *  it's painted again (a page scrolled back on a frame whose paints were spent; `lab guidewalk`'s looks). */
  private letSlotGo(): void {
    if (this.text?.pool) {
      if (this.poolSeen) {
        markPoolHidden(this.text.pool);
        this.poolSeen = false;
      }
    } else {
      this.text?.label.release();
    }
    this.paintedAt = 0;
    this.blank = !!this.text;
    if (this.text) this.setUnpainted(true);
    if (this.boundSlot) {
      this.boundSlot = null;
      uiRelook(this.id, lookFloats(this.fullLook(), this.scale()));
    }
  }

  /** The texts seen in it and every panel inside it that hold no slot of the atlas, so draw nothing
   *  (`textsUnpainted`); with `unshown`, those kept painted out of sight too (`paintedUnshown`, `keepsTexts`: drawn
   *  by no frame, so no frame is short of them, but still to paint before their panel shows: the closed pause menu's
   *  What's new read as 44 texts blank in the frame after leaving full screen, `lab resize --hud`). */
  unpaintedTree(seenRound: boolean, out: string[], unshown = false): void {
    if (this.subtreeTexts === 0 || this.subtreeUnpainted === 0) return;
    const seen = this.seenIn(seenRound);
    if (!seen) return;
    const undrawn = this.styleNow.display === 'none' || (this.lookNow.opacity ?? 1) <= 0;
    if (!unshown && undrawn) return;
    if (this.text && (this.blank || !this.text.label.slot) && this.text.w > 0) out.push(this.text.text);
    for (const child of this.children) child.unpaintedTree(seen, out, unshown);
  }

  /** The texts shown in it and every panel inside it, in their scroll's view or not, taller than `tallest` px at the
   *  screen's `ratio` (`textsSoftened`). */
  softenedTree(ratio: number, tallest: number, out: string[]): void {
    const unlit = (this.lookNow.opacity ?? 1) <= 0;
    if (this.subtreeTexts === 0 || unlit || this.styleNow.display === 'none') return;
    const text = this.text;
    if (text?.style && text.label.size.h * ratio * this.scale() > tallest) out.push(text.text);
    for (const child of this.children) child.softenedTree(ratio, tallest, out);
  }

  /** Fast short-circuiting check for `waitsPaint` (no string array allocation, stops at first unpainted text). */
  private hasUnpainted(seenRound: boolean, unshown: boolean): boolean {
    if (this.subtreeTexts === 0 || this.subtreeUnpainted === 0) return false;
    const seen = this.seenIn(seenRound);
    if (!seen) return false;
    if (!unshown && this.styleNow.display === 'none') return false;
    if (this.text && (this.blank || !this.text.label.slot) && this.text.w > 0) return true;
    for (const child of this.children) {
      if (child.hasUnpainted(seen, unshown)) return true;
    }
    return false;
  }

  /** Whether it's seen, `seenRound` whether what's round it is: shown, with some opacity (or faded but keeping its
   *  texts, `keepsTexts`), near its scroll's view. A tab's page faded out gave its texts back, and shown again it drew
   *  its first frame with them unmeasured, wrapped narrow and squeezed (from play: "when clicking between
   *  sections... there is noticeable flicker"; `lab ui --states pauseTabSwitch`). */
  private seenIn(seenRound: boolean): boolean {
    return seenRound && this.keepsOwnTexts && !outOfView.has(this);
  }

  /** Its texts and pictures, and those of every panel inside it, stay painted while it isn't shown (`show(false)`)
   *  from now on, or no longer: shown again it's whole in its first frame and paints nothing. They keep their
   *  places in the atlas meanwhile, so it's for what is small and shown again and again (the bottom bar, made ahead
   *  of its first show: its 46 pictures were painted in the frame it came, `lab barshow`). */
  paintedUnshown(kept: boolean): this {
    if (this.keptUnshown === kept) return this;
    this.keptUnshown = kept;
    this.bumpSeen();
    if (kept && this.needsRescale) this.rescaleTree();
    return this;
  }

  /** Whether a text or a picture of it, or of a panel inside it, that is seen (or kept painted unshown) waits to
   *  be painted. */
  get waitsPaint(): boolean {
    if (this.subtreeUnpainted === 0) return false;
    return this.hasUnpainted(true, true);
  }

  /** The atlas pixels of the texts and pictures painted for it and every panel inside it (one several of them share
   *  counted once, by `seen`): what keeping it made out of sight holds. */
  heldPixels(seen = new Set<Label>()): number {
    const label = this.text?.label;
    let held = 0;
    if (label?.slot && label.painted > 0 && !seen.has(label)) {
      seen.add(label);
      held = Math.ceil(label.size.w * label.painted) * Math.ceil(label.size.h * label.painted);
    }
    for (const child of this.children) held += child.heldPixels(seen);
    return held;
  }

  private refresh(ratio: number, seen: boolean, mayWrap: boolean, drawn = true, quiet = false): void {
    const k = this.scale();
    if (this.text?.align && (mayWrap || this.text.wrapped === null)) this.wrapAgain(k);
    const text = this.text;
    let relook = false;
    if (text && !seen && (this.boundSlot || this.poolSeen || (!text.pool && text.label.slot))) this.letSlotGo();
    if (text && seen) {
      if (text.pool && !this.poolSeen) {
        markPoolSeen(text.pool);
        this.poolSeen = true;
      }
      // Fit the bar by scaling its boxes. Repainting at the inventory scale can replace its art after it settles.
      const label = text.label;
      const paint = paintable(label, ratio * (this.scaled === 'bar' ? uiScales.hud : k));
      // (one painted at another ratio is drawn stretched till it's painted again, in its own count of a frame: a
      // window dragged by its edge is a new ratio every frame, and each was every text of the UI painted, #1236)
      const stale = !!label.slot && label.painted > 0 && label.painted !== paint;
      const missing = !label.slot || !label.painted;
      const paintPx = missing || stale ? Math.ceil(label.size.w * paint) * Math.ceil(label.size.h * paint) : 0;
      // (one made ahead out of sight is painted with the rest of what's made: left to its own count, the guide's gilt
      // frame came stretched and turned sharp eleven frames after the guide showed)
      const remade = missing || (stale && !drawn && !quiet && !!aheadPace());
      const allowed = remade ? (quiet ? mayQuietPaint(paintPx) : mayPaint(this.scaled, paintPx, drawn))
        : stale && mayRestale(paintPx);
      if (allowed) {
        label.paint(paint);
        if (label.refused) {
          // (free any warm idle slots and retry once before declaring the atlas full)
          drainIdleLabels();
          label.paint(paint);
        }
        if (label.refused) {
          paintMissed();
          refusedNow = true;
        }
      }
      // A repack can displace a settled picture after this frame's paints are spent. Keep it queued
      // for the next frame and stop the engine from sampling the slot's new contents.
      const slot = label.painted > 0 ? label.slot : null;
      const paintedAt = slot ? label.painted : 0;
      this.blank = !slot;
      this.setUnpainted(!slot || paintedAt !== paint);
      if (this.boundSlot !== slot || this.paintedAt !== paintedAt) {
        this.boundSlot = slot;
        this.paintedAt = paintedAt;
        if (slot) this.sized();
        relook = true;
      }
    }
    if (this.writtenAt !== k) {
      this.writtenAt = k;
      uiRestyle(this.id, this.styleFloats());
      relook = true;
      if (text) this.sized();
    }
    if (relook) uiRelook(this.id, lookFloats(this.fullLook(), k));
  }

  /** Updates single-line `normalLine` leading once web fonts finish loading so mounted panels do not keep fallback metrics. */
  refreshLineLead(): void {
    const text = this.text;
    if (!text || !text.style || text.align || text.runs || text.style.line) return;
    const line = normalLine(text.style);
    const lead = line ? (line - text.h) / 2 : 0;
    if (text.lead === lead) return;
    text.lead = lead;
    this.bumpLayout();
    uiRestyle(this.id, this.styleFloats());
  }
}

onFontLoad(() => {
  runsLayoutCache.clear();
  for (const panel of panels.values()) panel.refreshLineLead();
});


export const panelCount = (): number => panels.size;

/** The scrolling panel shown under (`x`, `y`) css px, the innermost if one is inside another (the Alt cursor's wheel,
 *  `ui/altCursor.ts`: the engine takes the wheel where the browser's event says, and under the mouse's lock that's
 *  where the lock was taken, not where the cursor is drawn). */
export function scrollerAt(x: number, y: number): Panel | null {
  let found: Panel | null = null;
  for (const panel of scrollers) {
    const box = panel.seen ? panel.rect() : null;
    if (!box || x < box.x || y < box.y || x >= box.x + box.w || y >= box.y + box.h) continue;
    if (!found || within(panel, found)) found = panel;
  }
  return found;
}

/** Whether `inner` is inside `outer`. */
function within(inner: Panel, outer: Panel): boolean {
  for (let at = inner.parent; at; at = at.parent) if (at === outer) return true;
  return false;
}

/** The canvas pixels per px of its art `label` is painted at to be drawn at `wanted`: fewer where it would be taller
 *  than any slot of the atlas, drawn a little soft. It got no slot at all, and the guide's tip on Odo's curios, one
 *  paragraph of 7,300 characters, was a blank page (`lab guidewalk`; every state of `lab ui` lists them). */
function paintable(label: Label, wanted: number): number {
  const { h } = label.size;
  return h * wanted > TALLEST_SLOT ? (TALLEST_SLOT - 1) / h : wanted;
}

/** The texts shown now, scrolled out of sight or not, that are taller than `tallest` px as painted at the screen's
 *  pixels, so are drawn soft (`paintable`): each is a wall of words to break into paragraphs. */
export function textsSoftened(tallest = TALLEST_SLOT): string[] {
  const ratio = G.renderer.getPixelRatio();
  const out: string[] = [];
  for (const panel of roots) panel.softenedTree(ratio, tallest, out);
  return out;
}

/**
 * Every text seen now that holds no slot of the atlas, so is drawn as nothing (its key, its words): a full atlas
 * never repacked left the guide's words blank while the game was paused (`keepAtlas`; `lab guidewalk`). Read after
 * the kit has made what it shows (`stillMaking`): a text waiting for its turn to be painted has none yet either.
 */
export function textsUnpainted(unshown = false): string[] {
  const out: string[] = [];
  for (const panel of roots) panel.unpaintedTree(true, out, unshown);
  return out;
}

/** The fields of `next` that differ from `now`'s, named (what a still frame's harness says changed). */
function fieldsChanged(now: object, next: object): string {
  const was = now as Record<string, unknown>;
  const given = next as Record<string, unknown>;
  return Object.keys(given).filter((key) => JSON.stringify(given[key]) !== JSON.stringify(was[key])).join(', ');
}

/** Incremented only on layout/scroll/structure changes (never on pure opacity/color look changes like the chevron glow). */
let layoutGen = 0;
let globalLayoutGen = 0;
/** Incremented on the first label or a change to whether the panel keeps its labels visible. */
let seenGen = 0;
let globalSeenGen = 0;
/** Incremented when repacking, scale, or global visibility/layout changes can make previously skipped
 *  unpainted descendants (`outOfView` inside `keepsTexts` containers like `#pause .wn-list`) paintable again. */
let paintWakeGen = 0;
let lastLayoutGen = -1;
let lastGlobalLayoutGen = -1;
let lastSeenGen = -1;
let lastGlobalSeenGen = -1;

/** Whether `panel` is an out-of-flow (`position: absolute`) top-level layer under a non-scrolling screen root:
 *  mutations in another sibling layer (such as `#tooltip` in `LAYERS.tooltip`) cannot change its layout or visibility. */
function isIsolatedLayer(panel: Panel): boolean {
  return !!panel.parent && !panel.parent.parent && panel.parent.styled.overflow !== 'scroll'
    && panel.styled.position === 'absolute';
}

/** The `subtreeLayoutGen` of `panel`'s enclosing isolated layer (or global `layoutGen` if not inside one). */
function layerLayoutGenOf(panel: Panel): number {
  for (let at: Panel | null = panel; at; at = at.parent) {
    if (isIsolatedLayer(at)) return at.subtreeLayoutGen;
  }
  return layoutGen;
}

/** Monotonic layout generation for `panel`'s layer once `uiLayout()` has actually run for it, or `-1` while a
 *  layout change on that layer (or global layout) is still pending this frame's `uiLayout()`. */
export function panelLaidGen(panel: Panel): number {
  const gen = Math.max(globalLayoutGen, layerLayoutGenOf(panel));
  if (gen > lastLayoutGen || globalLayoutGen !== lastGlobalLayoutGen || isLayoutDirty()) return -1;
  return gen;
}
let lastRepacks = -1;
let lastEmptied = 0;
/** whether a text found no room in the atlas this frame (`refreshPanels` packs it again and paints it then) */
let refusedNow = false;
let lastRatio = -1;
let lastScales = { hud: -1, ui: -1, touch: -1, panes: -1, bar: -1 };
let lastScreen = '';
/** the `opacity: 0` prepared subtrees (e.g. closed `#pause`) that deferred rescaling while `sizeMoving()` */
const rescaleHeld = new Set<Panel>();
/** those a refresh passed over while the size moved: each took itself off its parent's queue, so as the size stands
 *  they're queued again, or the lines let go on the way are never painted (`lab resize --drag`: 60 of the closed
 *  pause menu's) */
const refreshHeld = new Set<Panel>();
/** subtrees released from `rescaleHeld` once `sizeMoving()` settles: their hidden texts trickle under `mayQuietPaint`
 *  instead of burning the full `PAINTS_A_FRAME` burst on the first settled frame */
const resizeQuiet = new WeakSet<Panel>();

/** a harness's (`lab guidewalk --wheel --canary=unqueued`): false queues a line come into view in a walk of the
 *  whole tree with its own parent alone, as it was. Every picture of the guide's fades the panels out for a draw of
 *  its own, which walks the tree so, and a page scrolled as they were made kept lines with no words (from play, of
 *  the ranger's tips: "this looks broken"). */
export const WAKES = { wholePath: true };

/** what a harness holds (`lab resize --drag --canary`), each as before #1236's fix where false: `rescale` writes
 *  the panels at a new scale ahead of the frame's ticks (`rescaleAhead`), `ratio` lays them out on the canvas's
 *  width as the frame will draw it (`pixelsWide`) */
export const RESIZE_AHEAD = { rescale: true, ratio: true };
let previousLayoutWidth = 0;

/** The canvas's pixels across as this frame draws it: it's resized in the frame's draw, after the panels, and read
 *  off the canvas the panels took the window's ratio as the width before over the window now, so every frame of a
 *  window dragged by its edge drew the whole UI scaled a few percent and moved for that frame (#1236, from play:
 *  "skill bar flickers"). */
function pixelsWide(canvas: HTMLCanvasElement): number {
  return RESIZE_AHEAD.ratio ? canvasWidthNext() : canvas.width;
}

/** Whether the scales differ from those the panels were last written at (`refreshPanels`'s `lastScales`). */
const scalesMoved = (): boolean => uiScales.hud !== lastScales.hud || uiScales.ui !== lastScales.ui
  || uiScales.touch !== lastScales.touch || uiScales.panes !== lastScales.panes || uiScales.bar !== lastScales.bar;

/** Where the scales changed since the panels were written, every panel written again at its scale now and laid out
 *  on the window now, before the frame's ticks read a box: a box read after (a sheet's row from its width, a
 *  wrapped text's width, the bag's room) is then laid out at the scale it's read with. Written in `refreshTree`
 *  after the ticks, every box read in a frame of a new scale was the scales before's read over the scales now, and
 *  a window dragged smaller drew the inventory's first row 4 cells wide, its cells 150 to 210 px off, in every frame
 *  of the drag, larger its title some 20 px off (#1236, from play: "inventory tries to relayout itself in 4
 *  columns"; `lab resize --drag --bag`). It costs a layout more in the frame, what `refreshTree` wrote is the same. */
function rescaleAhead(canvas: HTMLCanvasElement): void {
  const moved = RESIZE_AHEAD.rescale && scalesMoved();
  const held = movingNow ? [] : [...rescaleHeld];
  if (!moved && !held.length) return;
  if (!movingNow) {
    for (const panel of held) resizeQuiet.add(panel);
    rescaleHeld.clear();
  }
  uiScreen(innerWidth, innerHeight, pixelsWide(canvas) / Math.max(1, innerWidth));
  // (once the size stands at the scales it was drawn at, what was held alone: every other panel is at them)
  if (moved) for (const panel of roots) panel.rescaleTree();
  else for (const panel of held) panel.rescaleTree();
  uiLayout();
}

/** whether the layers were last left with one alone shown (`layerAlone`), to show them all again after */
let layersAlone = false;

/** The screen shown or hidden for the frame: hidden with a layer alone (a cutscene's skip prompt), the screen shows
 *  and every other layer is left out, put back once the panels show again. */
function showLayers(screen: Panel, shown: boolean): void {
  const alone = shown ? null : layerAloneNow();
  screen.show(shown || alone !== null);
  if (alone !== null) {
    for (const [z, each] of everyLayer()) each.show(z === alone);
    layersAlone = true;
  } else if (layersAlone) {
    for (const [, each] of everyLayer()) each.show(true);
    layersAlone = false;
  }
}

/** whether the window's size moves in this frame, asked once as it begins, and whether it did in the last. Asked at
 *  each use, the answer turned part way through a frame: its first pass held the closed pause menu's lines back, and
 *  its second, over an atlas packed again (`roomMadeNow`), went to paint them and found them no room. */
let movingNow = false;
let wasMoving = false;

/** Whether the window's size has stood since the last frame: what was held meanwhile (`heldWhileMoving`) may be
 *  painted again. A window dragged and let go at the size it began changed no scale and no layout as it stood, so
 *  the lines of the closed What's new that gave their slots back on the way stayed unpainted for good
 *  (`lab resize --drag`: 43 of them). */
function sizeStood(): boolean {
  const stood = wasMoving && !movingNow;
  wasMoving = movingNow;
  return stood;
}

/** Every panel brought up to date before the engine's frame (the screen's size and ratio, each text painted), all
 *  of them shown or not. */
function refreshPanels(shown: boolean): void {
  const canvas = engineCanvas();
  if (!canvas) return;
  movingNow = sizeMoving();
  rescaleAhead(canvas);
  // (an animation's step may make the first panel, and the screen's with it)
  overFrame.part('render: before the panels');
  beginFrame();
  overFrame.part('render: the panels\' sheets followed');
  const screen = screenNow();
  if (!screen) return;
  const across = pixelsWide(canvas);
  // The canary needs the previous layout width as well. A stale pixel ratio alone can
  // leave the bar centred in today's window and never exercise the flicker check.
  const width = RESIZE_AHEAD.ratio ? innerWidth : previousLayoutWidth || innerWidth;
  if (!RESIZE_AHEAD.ratio) previousLayoutWidth = innerWidth;
  uiScreen(width, innerHeight, across / Math.max(1, width));
  showLayers(screen, shown);
  // (shown again after a draw apart, which faded it out: `hidePanels`)
  screen.look({ opacity: 1 });
  const ratio = G.renderer.getPixelRatio();
  const screenKey = `${width}x${innerHeight}@${across}`;
  const screenChanged = screenKey !== lastScreen;
  lastScreen = screenKey;
  const scalesChanged = ratio !== lastRatio || scalesMoved();
  if (scalesChanged) {
    lastRatio = ratio;
    lastScales = { ...uiScales };
  }
  // (the engine's glides stepped; a scroller moved is looked at again, `scrolledOut`, and the frame drawn)
  uiLayout();
  const moved = uiScrollChanges();
  if (moved) overChanged('a panel scrolled');
  const globalLayoutRan = globalLayoutGen !== lastGlobalLayoutGen || screenChanged || scalesChanged;
  const globalSeenChanged = globalLayoutRan || globalSeenGen !== lastGlobalSeenGen;
  const seenChanged = seenGen !== lastSeenGen || globalSeenChanged;
  lastLayoutGen = layoutGen;
  lastGlobalLayoutGen = globalLayoutGen;
  lastSeenGen = seenGen;
  lastGlobalSeenGen = globalSeenGen;
  const changes = uiLayoutChanges();
  if (changes) {
    for (let i = 0; i < changes.length; i += 2) {
      const panel = panels.get(changes[i]);
      if (!panel) continue;
      const fields = changes[i + 1];
      if (fields & BOX_CHANGE.width) sizeChanged(panel, 'w');
      if (fields & BOX_CHANGE.height) sizeChanged(panel, 'h');
      if (globalLayoutRan) continue;
      if (fields & (BOX_CHANGE.width | BOX_CHANGE.insets)) panel.widthChanged();
      // Translating a clip leaves its own contents in the same relative place.
      if (fields & (BOX_CHANGE.width | BOX_CHANGE.height)) markClips(panel);
      else if (fields & BOX_CHANGE.position) markClips(panel.parent);
    }
  }
  if (moved && !globalLayoutRan) {
    for (let i = 0; i < moved.length; i += 2) markClips(panels.get(moved[i]) ?? null);
  }
  if (seenChanged && !globalLayoutRan) {
    for (const panel of deferredClips) if (panel.keepsPainted) dirtyClips.add(panel);
  }
  if (globalLayoutRan || dirtyClips.size || clipRemoved) {
    const dirty = globalLayoutRan ? cutters : dirtyClips;
    for (const panel of dirty) {
      if (panel.keepsPainted) deferredClips.delete(panel);
      else deferredClips.add(panel);
    }
    const next = scrolledOut(cutters, dirty, clipRemoved);
    dirtyClips.clear();
    clipRemoved = false;
    if (next) {
      const previous = outOfView;
      outOfView = next;
      // On a glide or a new layout, handle paths crossing the overscan boundary
      // directly. A change of screen, scale or root already walks every path.
      if (!globalSeenChanged) {
        for (const p of next) if (!previous.has(p)) p.releaseTree(false);
        for (const p of previous) if (!next.has(p)) p.backInView();
      }
    }
  }
  if (seenChanged) {
    for (const panel of roots) panel.releaseTree(true, globalSeenChanged);
  }
  // (the texts not seen given back first, so a full atlas of them is packed again before this frame's paints)
  keepAtlas();
  const repacked = atlasRepacks.count !== lastRepacks;
  lastRepacks = atlasRepacks.count;
  const stood = sizeStood();
  if (stood) {
    for (const panel of refreshHeld) if (!panel.gone) panel.queuePath();
    refreshHeld.clear();
  }
  if (repacked || globalSeenChanged || stood) paintWakeGen++;
  // (an emptied atlas, a new ratio's, has every text to paint again: all of them in this frame, or the screen is
  // drawn blank in parts for as many frames as its paints take)
  if (atlasRepacks.emptied !== lastEmptied) {
    lastEmptied = atlasRepacks.emptied;
    paintWhole();
  }
  beginPaints();
  for (const fn of afterAtlasListeners) fn(ratio);
  // Keep one snapshot through the pass. A wrap that moves another label's
  // width will be in Bulwark's next batch, even after an interim box read.
  refusedNow = false;
  holdLayout(() => {
    for (const panel of roots) {
      panel.refreshTree(ratio, true, scalesChanged, globalLayoutRan, repacked);
    }
  });
  if (refusedNow) roomMadeNow(ratio, scalesChanged, globalLayoutRan);
  overFrame.part('render: the panels\' texts painted');
}
overFrame.panels = refreshPanels;

/** The atlas packed again in this frame where a text found no room in it, and the panels brought up to date again
 *  in the new one: left for the next frame's pack, the text was drawn blank for a frame (from `lab ui`'s
 *  `guideSwitch` after the tips' table filled the atlas: a boss's whole first paragraph, 0.63% of the frame). An
 *  atlas emptied (too small, grown) has every text to paint again, all of them now. */
function roomMadeNow(ratio: number, scalesChanged: boolean, layoutRan: boolean): void {
  keepAtlas();
  if (atlasRepacks.count === lastRepacks) return;
  lastRepacks = atlasRepacks.count;
  if (atlasRepacks.emptied !== lastEmptied) {
    lastEmptied = atlasRepacks.emptied;
    paintWhole();
    beginPaints();
  }
  // (what binds a picture of its own to the atlas, the minimap's arrows, binds it again in the new one)
  for (const fn of afterAtlasListeners) fn(ratio);
  paintWakeGen++;
  holdLayout(() => {
    for (const panel of roots) panel.refreshTree(ratio, true, scalesChanged, layoutRan, true);
  });
}
// (faded out for a draw apart, never taken out of the layout: shown and hidden by `display`, every panel was laid
// out twice a frame while the guide's portraits were drawn, and every screen's sheet followed its page again, the
// open guide 57 ms a frame till all were made)
overFrame.hidePanels = () => { screenNow()?.look({ opacity: 0 }); };
