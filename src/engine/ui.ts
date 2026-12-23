// The engine's panels as the page writes them (Bulwark's ui.rs, gpu/panels.rs; #973: the game's UI moved off the
// page): a panel's layout and look written as the fixed numbers Bulwark reads (`ui/style.rs`, `ui/look.rs`), and
// the calls that make, change and take away panels by the page's ids, lay them out and find the one under a point.
// What the game builds on them is `ui/kit/`.
import { RUST } from './index';
import { overChanged } from './frameChanged';

/** The steps Bulwark lays a length out in, of its own px (the reference layout's times the UI's scale): 1/64,
 *  each length held down to one (`stepped` in its `ui/style.rs`, as Blink's `LayoutUnit`). */
export const LAYOUT_STEPS = 64;

/** `px` of Bulwark's own held down to its steps, as it lays a length out. */
export const laidLength = (px: number): number => Math.floor(px * LAYOUT_STEPS) / LAYOUT_STEPS;

/** A length Bulwark laid out (`px` of its own, on a step but for a float's error), as the reference layout's px that
 *  the engine lays out on that same step again: it multiplies a length by the scale and holds it down, so a length
 *  given back exactly came a float's error short and fell a whole step. Given a quarter step over, it lands on it. */
export function relaidLength(px: number, scale: number): number {
  const onStep = Math.round(px * LAYOUT_STEPS) / LAYOUT_STEPS;
  return (onStep + 1 / (LAYOUT_STEPS * 4)) / scale;
}

/** A length: px of the UI's reference layout, a percent of the container, or auto. */
export type Length = number | `${number}%` | 'auto';
/** Four sides as CSS gives them: one for all, top and bottom then the sides, or top, right, bottom, left. */
export type Sides<T> = T | [T, T] | [T, T, T, T];
type Align = 'start' | 'end' | 'center' | 'stretch' | 'baseline';
type Spread = 'start' | 'end' | 'center' | 'between' | 'around' | 'evenly';

/** A panel's layout, as CSS's flexbox lays it out (grid and block are laid out as flex rows and columns). */
export interface PanelStyle {
  display?: 'flex' | 'none';
  position?: 'relative' | 'absolute';
  direction?: 'row' | 'column' | 'row-reverse' | 'column-reverse';
  wrap?: boolean;
  alignItems?: Align;
  alignSelf?: Align;
  justify?: Spread;
  alignContent?: Spread;
  grow?: number;
  shrink?: number;
  basis?: Length;
  width?: Length;
  height?: Length;
  minWidth?: Length;
  minHeight?: Length;
  maxWidth?: Length;
  maxHeight?: Length;
  margin?: Sides<Length>;
  padding?: Sides<Length>;
  /** each side's border width (px) */
  border?: Sides<number>;
  inset?: Sides<Length>;
  /** between items: one for both, or across and down (px) */
  gap?: number | [number, number];
  /** `scroll`: the engine scrolls it down, `across`: along its row (Bulwark's `ui/scroll.rs`) */
  overflow?: 'visible' | 'hidden' | 'scroll' | 'across';
  aspect?: number;
}

/** A shadow under a box: its blur and how far down it falls (px), its colour. */
export interface PanelShadow { blur: number; y?: number; color: string }

/** A panel's look. Colours are CSS's (`#rgb`, `#rrggbb`, `rgb()`, `rgba()`). */
export interface PanelLook {
  /** its fill, or its fill from top to bottom (or round a centre: `radial`) */
  fill?: string | [string, string];
  /** its two fills round a centre across its middle, `y` of the way down, the second reached `stop` of the way to
   *  its farthest corner (CSS's `radial-gradient(circle at 50% y, a, b stop)`) */
  radial?: { y: number; stop: number };
  border?: string;
  /** its corners' radii: one for all, or top left, top right, bottom right, bottom left (px) */
  radius?: Sides<number>;
  /** how much of it, and of all inside it, shows */
  opacity?: number;
  /** faded to nothing, its texts and all inside it are still painted, as if seen (the page's alone, never the
   *  engine's): a tab's page faded out keeps its texts, so shown again it's whole from its first frame */
  keepsTexts?: boolean;
  /** what lies far past its box gives its texts' slots back though it doesn't scroll now (the page's alone, as
   *  `keepsTexts`): a long list whose tab isn't the one shown scrolls only once it is */
  cutsTexts?: boolean;
  /** whether it takes the pointer */
  hits?: boolean;
  shadow?: PanelShadow;
  /** how far round from the top, clockwise, its fill reaches, 0 to 1 (CSS's `conic-gradient(fill p, transparent 0)`:
   *  a cooldown's shade) */
  sweep?: number;
  /** how far what's inside it is scrolled up (px), where the engine doesn't scroll it */
  scroll?: number;
  /** a scroller's bar (`kit/scrollBar.ts`); none: it scrolls without one, the wheel jumping */
  bar?: BarLook;
  /** its border dashed, each dash this long (px) and its gap as long (CSS's `border-style: dashed`); none: solid */
  dash?: number;
  /** its picture: the overlay's atlas's corners (u, v of the top left, then of the bottom right), a tint, and how far
   *  it reaches past its box each side (px); with none, it's rounded by the panel's corners */
  picture?: { uv: [number, number, number, number]; tint?: string; bleed?: number };
}

/** floats a panel's layout and look take (Bulwark's `STYLE_FLOATS`, `LOOK_FLOATS`) */
export const STYLE_FLOATS = 56;
export const LOOK_FLOATS = 38;
/** floats a scroller's bar adds to a look (Bulwark's `SCROLLER_FLOATS`) */
const SCROLLER_FLOATS = 22;

const PX = 1;
const PERCENT = 2;
const ALIGN: Record<Align, number> = { start: 0, end: 1, center: 2, stretch: 3, baseline: 4 };
const SPREAD: Record<Spread, number> = { start: 0, end: 1, center: 2, between: 3, around: 4, evenly: 5 };
const DIRECTION = { row: 0, column: 1, 'row-reverse': 2, 'column-reverse': 3 } as const;
const OVERFLOW = { visible: 0, hidden: 1, scroll: 2, across: 3 } as const;

/** Four sides of `sides`, top first. */
export function four<T>(sides: Sides<T>): [T, T, T, T] {
  if (!Array.isArray(sides)) return [sides, sides, sides, sides];
  return sides.length === 2 ? [sides[0], sides[1], sides[0], sides[1]] : sides;
}

/** Writes a length's value and unit into `f[at..at+1]`, avoiding temporary 2-element arrays. */
function putLength(f: Float32Array, at: number, length: Length | undefined, scale: number, fallback: Length = 'auto'): void {
  const given = length ?? fallback;
  if (given === 'auto') { f[at] = 0; f[at + 1] = 0; }
  else if (typeof given === 'number') { f[at] = given * scale; f[at + 1] = PX; }
  else { f[at] = parseFloat(given); f[at + 1] = PERCENT; }
}

/** Writes four-sided lengths into `f[at..at+7]`. */
function putSides(f: Float32Array, at: number, sides: Sides<Length>, scale: number): void {
  if (!Array.isArray(sides)) {
    putLength(f, at, sides, scale);
    f[at + 2] = f[at]; f[at + 3] = f[at + 1];
    f[at + 4] = f[at]; f[at + 5] = f[at + 1];
    f[at + 6] = f[at]; f[at + 7] = f[at + 1];
  } else if (sides.length === 2) {
    putLength(f, at, sides[0], scale);
    putLength(f, at + 2, sides[1], scale);
    f[at + 4] = f[at]; f[at + 5] = f[at + 1];
    f[at + 6] = f[at + 2]; f[at + 7] = f[at + 3];
  } else {
    putLength(f, at, sides[0], scale);
    putLength(f, at + 2, sides[1], scale);
    putLength(f, at + 4, sides[2], scale);
    putLength(f, at + 6, sides[3], scale);
  }
}

/** Writes four-sided numeric values scaled by `scale` into `f[at..at+3]`. */
function putNumSides(f: Float32Array, at: number, sides: Sides<number>, scale: number): void {
  if (!Array.isArray(sides)) {
    const v = sides * scale;
    f[at] = v; f[at + 1] = v; f[at + 2] = v; f[at + 3] = v;
  } else if (sides.length === 2) {
    const a = sides[0] * scale, b = sides[1] * scale;
    f[at] = a; f[at + 1] = b; f[at + 2] = a; f[at + 3] = b;
  } else {
    f[at] = sides[0] * scale; f[at + 1] = sides[1] * scale;
    f[at + 2] = sides[2] * scale; f[at + 3] = sides[3] * scale;
  }
}

/** Reusable scratch buffers for `styleFloats` / `lookFloats` (all callers hand the slice synchronously to WASM). */
const styleScratch = new Float32Array(STYLE_FLOATS);
const lookScratch = new Float32Array(LOOK_FLOATS);
const barredScratch = new Float32Array(LOOK_FLOATS + SCROLLER_FLOATS);

/** A layout as Bulwark reads it, every px of the reference layout `scale` of the UI's own. */
export function styleFloats(s: PanelStyle, scale: number): Float32Array {
  const f = styleScratch.fill(NaN);
  f[0] = s.display === 'none' ? 3 : 0;
  f[1] = s.position === 'absolute' ? 1 : 0;
  f[2] = DIRECTION[s.direction ?? 'row'];
  f[3] = s.wrap ? 1 : 0;
  if (s.alignItems) f[4] = ALIGN[s.alignItems];
  if (s.alignSelf) f[5] = ALIGN[s.alignSelf];
  if (s.justify) f[6] = SPREAD[s.justify];
  if (s.alignContent) f[7] = SPREAD[s.alignContent];
  f[8] = s.grow ?? 0;
  f[9] = s.shrink ?? 1;
  putLength(f, 10, s.basis, scale);
  putLength(f, 12, s.width, scale);
  putLength(f, 14, s.height, scale);
  putLength(f, 16, s.minWidth, scale);
  putLength(f, 18, s.minHeight, scale);
  putLength(f, 20, s.maxWidth, scale);
  putLength(f, 22, s.maxHeight, scale);
  putSides(f, 24, s.margin ?? 0, scale);
  putSides(f, 32, s.padding ?? 0, scale);
  putNumSides(f, 40, s.border ?? 0, scale);
  putSides(f, 44, s.inset ?? 'auto', scale);
  const gap = s.gap ?? 0;
  if (Array.isArray(gap)) {
    f[52] = gap[0] * scale;
    f[53] = gap[1] * scale;
  } else {
    f[52] = gap * scale;
    f[53] = gap * scale;
  }
  f[54] = OVERFLOW[s.overflow ?? 'visible'];
  if (s.aspect) f[55] = s.aspect;
  return f;
}

/** A look as Bulwark reads it, every px of the reference layout `scale` of the UI's own. */
export function lookFloats(l: PanelLook, scale: number): Float32Array {
  const f = (l.bar ? barredScratch : lookScratch).fill(NaN);
  if (l.bar) f.set(barFloats(l.bar, scale), LOOK_FLOATS);
  const top = Array.isArray(l.fill) ? l.fill[0] : l.fill;
  const bottom = Array.isArray(l.fill) ? l.fill[1] : undefined;
  const tc = rgba(top ?? 'transparent');
  f[0] = tc[0]; f[1] = tc[1]; f[2] = tc[2]; f[3] = tc[3];
  if (bottom) {
    const bc = rgba(bottom);
    f[4] = bc[0]; f[5] = bc[1]; f[6] = bc[2]; f[7] = bc[3];
  }
  const bdc = rgba(l.border ?? 'transparent');
  f[8] = bdc[0]; f[9] = bdc[1]; f[10] = bdc[2]; f[11] = bdc[3];
  putNumSides(f, 12, l.radius ?? 0, scale);
  f[16] = l.opacity ?? 1;
  f[17] = l.hits ? 1 : 0;
  if (l.picture) {
    const uv = l.picture.uv;
    f[18] = uv[0]; f[19] = uv[1]; f[20] = uv[2]; f[21] = uv[3];
    if (l.picture.tint) {
      const tint = rgba(l.picture.tint);
      f[22] = tint[0]; f[23] = tint[1]; f[24] = tint[2]; f[25] = tint[3];
    }
    f[33] = (l.picture.bleed ?? 0) * scale;
  }
  if (l.radial) {
    f[34] = l.radial.stop;
    f[35] = l.radial.y;
  }
  if (l.sweep !== undefined) f[36] = l.sweep;
  if (l.dash) f[37] = l.dash * scale;
  f[26] = (l.scroll ?? 0) * scale;
  if (l.shadow) {
    f[27] = l.shadow.blur * scale;
    f[28] = (l.shadow.y ?? 0) * scale;
    const sc = rgba(l.shadow.color);
    f[29] = sc[0]; f[30] = sc[1]; f[31] = sc[2]; f[32] = sc[3];
  }
  return f;
}

const parsed = new Map<string, [number, number, number, number]>();
/** A CSS colour as red, green, blue and alpha, each 0 to 1 (as the page's canvas reads it). */
export function rgba(color: string): [number, number, number, number] {
  const known = parsed.get(color);
  if (known) return known;
  const hex = /^#([0-9a-f]{3,8})$/i.exec(color)?.[1];
  let out: [number, number, number, number] = [0, 0, 0, 0];
  if (hex) {
    const full = hex.length <= 4 ? [...hex].map((d) => d + d).join('') : hex;
    const at = (i: number) => parseInt(full.slice(i * 2, i * 2 + 2), 16) / 255;
    out = [at(0), at(1), at(2), full.length === 8 ? at(3) : 1];
  } else {
    const parts = /^rgba?\(([^)]*)\)$/i.exec(color.trim())?.[1].split(/[\s,/]+/).filter(Boolean).map(Number);
    if (parts && parts.length >= 3) out = [parts[0] / 255, parts[1] / 255, parts[2] / 255, parts[3] ?? 1];
  }
  parsed.set(color, out);
  return out;
}

/** The engine's handle, none before it has started. */
const engine = () => RUST.bridge?.handle ?? null;

/** the panels' screen as last sent (`uiScreen`) */
let screenSent = '';
/** cached laid-out boxes (`uiRect`), invalidated per absolute screen layer on layout mutations */
const rectCache = new Map<number, { x: number; y: number; w: number; h: number } | null>();
/** last `look[26]` (manual scroll offset) written per panel, so non-scroll look updates keep `rectCache` warm */
const scrollOf = new Map<number, number>();
/** whether each panel is `position: absolute` (an out-of-flow layer under the screen cannot affect sibling layers) */
const isAbs = new Map<number, boolean>();
/** whether each panel scrolls (`overflow` is `'scroll'` or `'across'`) */
const isScroller = new Map<number, boolean>();
let layoutDirty = true;
let dirtyAll = true;
const dirtyLayers = new Set<number>();
let cacheHandle: unknown = null;

/** The top-level `position: absolute` screen layer enclosing `id`, if any. Mutations inside an out-of-flow layer
 *  under a non-scrolling screen root cannot move or resize sibling layers (so moving `#tooltip` in `LAYERS.tooltip`
 *  keeps cached rects for `#menu`, `#inventory`, and `#hud` warm across hover sweeps). */
function layerRoot(id: number): number | null {
  let at: number = id;
  let parent = parentOf.get(at);
  while (parent !== null && parent !== undefined) {
    const grand = parentOf.get(parent);
    if (grand === null) return isAbs.get(at) && !isScroller.get(parent) ? at : null;
    at = parent;
    parent = grand;
  }
  return null;
}

function dirtyLayout(id?: number): void {
  layoutDirty = true;
  if (dirtyAll) return;
  const layer = id !== undefined ? layerRoot(id) : null;
  if (layer !== null) dirtyLayers.add(layer);
  else dirtyAll = true;
}

function flushDirtyRects(): void {
  if (dirtyAll) {
    rectCache.clear();
    dirtyAll = false;
    dirtyLayers.clear();
    return;
  }
  if (dirtyLayers.size === 0) return;
  for (const cachedId of rectCache.keys()) {
    const lr = layerRoot(cachedId);
    if (lr === null || dirtyLayers.has(lr)) rectCache.delete(cachedId);
  }
  dirtyLayers.clear();
}

function syncHandle(handle: unknown): void {
  if (cacheHandle === handle) return;
  if (cacheHandle !== null) {
    scrollOf.clear();
    isAbs.clear();
    isScroller.clear();
  }
  cacheHandle = handle;
  rectCache.clear();
  dirtyAll = true;
  layoutDirty = true;
}
/** Called right after `Engine.render` / `Engine.render_over`, which internally runs `Ui::update()`. */
export function uiDidRender(): void {
  flushDirtyRects();
  layoutDirty = false;
}

/** The panels' screen: `width` by `height` css px, `scale` of the engine's canvas's pixels each. */
export function uiScreen(width: number, height: number, scale: number): void {
  const screen = `${width} ${height} ${scale}`;
  if (screen !== screenSent) {
    overChanged('the panels\' screen');
    dirtyLayout();
  }
  screenSent = screen;
  engine()?.ui_screen(width, height, scale);
}

/** A panel made by the page's id inside `parent` (none: the screen), before its child `before` (none: at its end). */
export function uiMake(id: number, parent: number | null, before: number | null, style: Float32Array,
  look: Float32Array): void {
  overChanged(`panel ${id} made`);
  const handle = engine();
  if (handle) syncHandle(handle);
  parentOf.set(id, parent);
  scrollOf.set(id, look[26] || 0);
  isAbs.set(id, style[1] === 1);
  isScroller.set(id, style[54] >= 2);
  rectCache.delete(id);
  dirtyLayout(id);
  handle?.ui_make(id, parent ?? -1, before ?? -1, style, look);
}

/** A panel's layout written again (`fields`: which changed, as a harness says it). */
export function uiRestyle(id: number, style: Float32Array, fields: () => string = () => ''): void {
  overChanged(() => `panel ${id} restyled (${fields()})`);
  const wasLayer = layerRoot(id);
  isAbs.set(id, style[1] === 1);
  isScroller.set(id, style[54] >= 2);
  const nowLayer = layerRoot(id);
  if (wasLayer !== null && wasLayer === nowLayer) dirtyLayout(id);
  else dirtyLayout();
  engine()?.ui_restyle(id, style);
}

export function uiRelook(id: number, look: Float32Array): void {
  overChanged(`panel ${id} relooked`);
  const sc = look[26] || 0;
  if ((scrollOf.get(id) ?? 0) !== sc) {
    scrollOf.set(id, sc);
    dirtyLayout(id);
  }
  engine()?.ui_relook(id, look);
}

/** A panel's picture `width` by `height` css px (none: it has none). */
export function uiContent(id: number, size: { w: number; h: number } | null): void {
  overChanged(`panel ${id}'s picture`);
  dirtyLayout(id);
  engine()?.ui_content(id, size ? size.w : -1, size ? size.h : 0);
}

/** A panel moved among its parent's children: before its sibling `before` (none: to the end). */
export function uiMove(id: number, before: number | null): void {
  overChanged(`panel ${id} moved`);
  dirtyLayout(id);
  engine()?.ui_move(id, before ?? -1);
}

export function uiRemove(id: number): void {
  overChanged(`panel ${id} taken away`);
  dirtyLayout(id);
  parentOf.delete(id);
  scrollOf.delete(id);
  isAbs.delete(id);
  isScroller.delete(id);
  shut.delete(id);
  rectCache.delete(id);
  engine()?.ui_remove(id);
}

/** each panel's parent, and the panels shut to the pointer with all in them (`uiShut`) */
const parentOf = new Map<number, number | null>();
const shut = new Set<number>();

/** A panel shut to the pointer, with every panel in it, or opened again: `uiHit` passes them by. The engine still
 *  holds their hits (a hit is a panel's own there, and shutting a subtree would be a look sent for each panel in
 *  it), so what lies under a shut panel isn't found in its place: for a panel fading out over the world. */
export function uiShut(id: number, on: boolean): void {
  if (on) shut.add(id);
  else shut.delete(id);
}

/** Whether panel `id` or a panel round it is shut. */
function inShut(id: number): boolean {
  for (let at: number | null | undefined = id; at !== null && at !== undefined; at = parentOf.get(at)) {
    if (shut.has(at)) return true;
  }
  return false;
}

/** The topmost panel that takes the pointer at `x`, `y` (css px), if any. */
export function uiHit(x: number, y: number): number | null {
  const id = engine()?.ui_hit(x, y) ?? -1;
  return id < 0 || (shut.size > 0 && inShut(id)) ? null : id;
}

/** how many holds of the layout are open (`holdLayout`) */
let layoutHeld = 0;

/** Whether layout reads are currently held to the last laid-out pass (`holdLayout`). */
export const isLayoutHeld = (): boolean => layoutHeld > 0;

/** `work` done with the layout held: a box read in it is as last laid out, never laid out again for it. A sheet
 *  following its page reads its boxes so (a width a child's share is made from): each read after a change laid the
 *  whole tree out again, a guide page's first frame 143 ms of layouts (`lab guide`, #973), and the tree follows again
 *  the frame after one that changed anything, reading them laid out. */
export function holdLayout<T>(work: () => T): T {
  layoutHeld++;
  try {
    return work();
  } finally {
    layoutHeld--;
  }
}

/** Whether a layout-affecting mutation occurred since the last `uiLayout()` / `ui_update()`. */
export const isLayoutDirty = (): boolean => layoutDirty;

/** The panels laid out now, if anything changed since they last were. */
export function uiLayout(): void {
  const handle = engine();
  if (!handle) return;
  handle.ui_update();
  layoutDirty = false;
  flushDirtyRects();
  cacheHandle = handle;
}

/** A panel's box (css px) as it will be drawn next, if it's shown (as last laid out, inside `holdLayout`). */
export function uiRect(id: number): { x: number; y: number; w: number; h: number } | null {
  const handle = engine();
  if (!handle) return null;
  syncHandle(handle);
  if (!layoutHeld && layoutDirty) {
    const lr = layerRoot(id);
    if (dirtyAll || lr === null || dirtyLayers.has(lr)) {
      handle.ui_update();
      layoutDirty = false;
      flushDirtyRects();
    }
  }
  const cached = rectCache.get(id);
  if (cached !== undefined) return cached;
  const r = handle.ui_rect(id);
  const box = r.length === 4 ? { x: r[0], y: r[1], w: r[2], h: r[3] } : null;
  rectCache.set(id, box);
  return box;
}

/** How many rows the panels' pass draws (the lab's count). */
export const uiRows = (): number => engine()?.ui_rows() ?? 0;

/** A scroller's bar as the engine takes its look (Bulwark's `ui/scroll.rs`, css px): its width, its gap from the
 *  panel's right edge and from its ends, the thumb's least length, how much wider it's caught, the share of the
 *  panel a press on its track pages, when it shows, how long a glide takes (s, 0: the wheel jumps), whether it takes
 *  presses, and its track's, thumb's and lit thumb's colours. */
export interface BarLook {
  wide: number;
  right: number;
  ends: number;
  least: number;
  grab: number;
  page: number;
  shows: 'never' | 'hover' | 'always';
  glide: number;
  takes: boolean;
  track: string;
  thumb: string;
  hot: string;
}

const SHOWS = { never: 0, hover: 1, always: 2 } as const;

/** `look`'s numbers, its lengths scaled by `scale` (css px a px of the reference layout). */
function barFloats(look: BarLook, scale: number): Float32Array {
  const f = new Float32Array(SCROLLER_FLOATS);
  f.set([look.wide * scale, look.right * scale, look.ends * scale, look.least * scale, look.grab * scale, look.page,
    SHOWS[look.shows], look.glide, look.takes ? 1 : 0, 0]);
  f.set(rgba(look.track), 10);
  f.set(rgba(look.thumb), 14);
  f.set(rgba(look.hot), 18);
  return f;
}

/** A page's event told to the panels (the wheel, a pointer's, the mouse leaving, the window's blur), as the page
 *  captures it: non-zero where the engine took it (a bar's press, a handle's drag, the wheel over a scroller), which
 *  it then keeps from the page's own handlers. */
export const uiInput = (e: Event): number => {
  const taken = engine()?.ui_input(e) ?? 0;
  if (taken !== 0) dirtyLayout();
  return taken;
};

/** Whether a scroller moved or a bar showed, hid or lit since last asked: the frame is drawn again. */
export const uiTakeChanged = (): boolean => {
  const changed = engine()?.ui_take_changed() ?? false;
  if (changed) {
    rectCache.clear();
    dirtyLayout();
  }
  return changed;
};

/** Whether the last finger's press dragged a scroller: its lift presses nothing. */
export const uiFingerDragged = (): boolean => engine()?.ui_finger_dragged() ?? false;

/** The handle of the split being dragged, if one is. */
export function uiHeldHandle(): number | null {
  const id = engine()?.ui_held_handle() ?? -1;
  return id < 0 ? null : id;
}

/** A scroller scrolled to `to` css px, gliding there where `glides` and its look does. */
export function uiScrollTo(id: number, to: number, glides: boolean): void {
  dirtyLayout();
  engine()?.ui_scroll_to(id, to, glides);
}

/** How far a scroller stands (`at`), where it's going (`goal`) and how far it can scroll (`room`), css px. */
export function uiScrolled(id: number): { at: number; goal: number; room: number } | null {
  const read = engine()?.ui_scrolled(id);
  return read && read.length === 3 ? { at: read[0], goal: read[1], room: read[2] } : null;
}

/** What a press holds: a thumb or a handle (1), a finger scrolling (2), or nothing (0). */
export const uiHolding = (): number => engine()?.ui_holding() ?? 0;

/** A scroller's bar as last drawn (css px), for a harness: its track and thumb, and whether it shows. */
export function uiScrollBar(id: number): { x: number; y: number; w: number; h: number; thumbY: number;
  thumbH: number; shown: boolean; hot: boolean } | null {
  const b = engine()?.ui_scroll_bar(id);
  if (!b || b.length !== 8) return null;
  return { x: b[0], y: b[1], w: b[2], h: b[3], thumbY: b[4], thumbH: b[5], shown: b[6] > 0, hot: b[7] > 0 };
}

/** The panes `first` and `second` sharing their room by the handle `handle`, one over the other, each keeping
 *  `least` css px (NaN: its first row, as the engine lays it out), the first `share` of both as it's first made. */
export function uiSplit(handle: number, first: number, second: number, least: [number, number], share: number): void {
  dirtyLayout();
  engine()?.ui_split(handle, first, second, false, least[0], least[1], share);
}

/** The split by `handle` taken away. */
export const uiUnsplit = (handle: number): void => {
  dirtyLayout();
  engine()?.ui_unsplit(handle);
};

/** A split's share, if it's made. */
export function uiSplitShare(handle: number): number | null {
  const share = engine()?.ui_split_share(handle) ?? -1;
  return share < 0 ? null : share;
}

/** A split's share moved by `by`, each pane keeping its least. */
export const uiSplitBy = (handle: number, by: number): void => {
  dirtyLayout();
  engine()?.ui_split_by(handle, by);
};

/** The cursor the panels ask for at `x`, `y` css px: a split's handle's (`resize`), or none. */
export const uiCursor = (x: number, y: number): 'resize' | null =>
  ((engine()?.ui_cursor(x, y) ?? 0) ? 'resize' : null);
