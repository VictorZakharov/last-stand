// The status row over the health bar drawn by the engine (ui/kit; #973): each effect's framed icon, its count in the
// corner and its time left under it, as `_hud.scss` and `_touch.scss` style `#buffs`. The page's row stays laid out
// and taking the pointer, painting nothing (`.kit-ghost`): `statusRow.ts` writes it as before, its tooltips open by
// the mouse's hover, a tap and the Alt cursor on the page's own elements, and the panels here stand at their boxes,
// read each frame while it shows anything.
import { Panel, onFrame } from './kit/panel';
import { cachedId } from './domCache';
import { shownOnPage } from './kit/shownOnPage';
import { svgArt } from './kit/svgArt';
import { uiScales } from './scale';
import { input } from '../core/input';
import type { TextStyle } from './overlay/paint';

/** an icon's side as the stylesheet has it (px of the HUD's layout; on touch, of the touch controls'): the drawn size
 *  over it is the scale it's shown at */
const SIDE = 34;
const SIDE_TOUCH = 40;
/** `border-radius: 4px`, the bane's ring (`box-shadow: 0 0 0 1px #5a0c0c`) and its glow inside
 *  (`inset 0 0 6px rgba(255, 40, 30, .55)`) */
const RADIUS = 4;
const BANE_RING = '#5a0c0c';
const BANE_GLOW = { blur: 6, color: 'rgba(255, 40, 30, .55)' };
/** the frame's shadow (`.buff`: `0 0 8px rgba(0,0,0,.8)`) */
const SHADOW = { blur: 8, color: 'rgba(0,0,0,.8)' };
/** the inside's fill round its centre (`radial-gradient(circle at 50% 45%, mix 22%, #080708 80%)`) */
const FILL_TO = '#080708';
const FILL_BASE = [0x15, 0x13, 0x15];
/** the glyph's shadow (`drop-shadow(0 0 2px #000)`): a filter's blur is its deviation, a canvas's `shadowBlur` twice it
 *  (as a `text-shadow`'s is), so 4 here; at 2 its rim was half as wide and hard */
const GLYPH_SHADOW = 4;
/** room round the glyph's picture for its shadow (px of the HUD): a 2 px deviation reaches some 6 px */
const GLYPH_ROOM = 6;
/** the count's words (`.bc`: 11px bold, three dark shadows) and the time left's (`.bt`: 11px, one) */
const COUNT: TextStyle = {
  face: 'body', size: 11, weight: 700, color: '#fff', line: 1,
  shadows: [{ x: 0, y: 0, blur: 2, color: '#000' }, { x: 0, y: 0, blur: 3, color: '#000' },
    { x: 0, y: 0, blur: 3, color: '#000' }],
};
const LEFT: TextStyle = { face: 'body', size: 11, color: '#fff', shadows: [{ x: 0, y: 0, blur: 3, color: '#000' }] };

/** An effect's panels: its ring (a bane's), its framed box, its glow inside, its glyph, its count and its time left. */
interface Drawn { ring: Panel; box: Panel; glow: Panel; glyph: Panel; count: Panel; left: Panel }

let root: Panel | null = null;
const drawn = new Map<HTMLElement, Drawn>();

/** A colour's red, green and blue (`#rgb` or `#rrggbb`). */
function rgbOf(color: string): number[] {
  const hex = color.replace('#', '');
  const full = hex.length === 3 ? [...hex].map((digit) => digit + digit).join('') : hex;
  return [0, 2, 4].map((at) => parseInt(full.slice(at, at + 2), 16));
}

/** CSS's `color-mix(in srgb, a share, b)`, as `rgb()`. */
function mixed(a: number[], share: number, b: number[]): string {
  const channels = a.map((value, at) => Math.round(value * share + b[at] * (1 - share)));
  return `rgb(${channels.join(',')})`;
}

/** An icon's panels, made in the row's root. */
function make(): Drawn {
  const parent = root!;
  const box = new Panel(parent, { position: 'absolute', border: 1, alignItems: 'center', justify: 'center' });
  // (over the box's dark shadow, as CSS lays its first box-shadow over the rest: made first, it was under it and
  // dimmed to two thirds of its red)
  const ring = new Panel(parent, { position: 'absolute', border: 1 }, { border: BANE_RING });
  const glow = new Panel(box, { position: 'absolute', inset: 0 });
  const glyph = new Panel(parent, { position: 'absolute' });
  const count = new Panel(parent, { position: 'absolute' });
  const left = new Panel(parent, { position: 'absolute' });
  return { ring, box, glow, glyph, count, left };
}

/** A length of css px on the screen's nearest whole pixel. */
const snapped = (css: number): number => Math.round(css * devicePixelRatio) / devicePixelRatio;

/** A box of css px with its edges on whole pixels of the screen, as the page draws its own. */
function onPixels(box: { left: number; top: number; right: number; bottom: number }): Edges {
  const left = snapped(box.left);
  const top = snapped(box.top);
  return { left, top, width: snapped(box.right) - left, height: snapped(box.bottom) - top };
}

/** A box's place and size (css px). */
interface Edges { left: number; top: number; width: number; height: number }

/** `panel` stood at `box` (css px, on whole pixels) in the row's root, at the HUD's scale. */
function standAt(panel: Panel, box: Edges, sized: boolean): void {
  const hud = uiScales.hud;
  const inset: [number, 'auto', 'auto', number] = [box.top / hud, 'auto', 'auto', box.left / hud];
  panel.style(sized ? { inset, width: box.width / hud, height: box.height / hud } : { inset });
}

/** A text of the icon's (its count, its time left) drawn where the page lays it out, at the icon's scale. */
function sayAt(panel: Panel, element: HTMLElement | null, style: TextStyle, scale: number): void {
  const shown = !!element?.textContent && element.checkVisibility();
  panel.show(shown);
  if (!shown) return;
  standAt(panel, onPixels(element!.getBoundingClientRect()), false);
  const size = style.size * scale;
  const shadows = style.shadows?.map((shadow) => ({ ...shadow, blur: shadow.blur * scale }));
  panel.say(element!.textContent!, { ...style, size, shadows });
}

/** The row's span as drawn (css px): its icons' and their times left's edges. */
export interface RowSpan { left: number; top: number; right: number; foot: number }
/** the span being gathered this frame, and the last frame's whole (null with no effect shown) */
let gathering: RowSpan | null = null;
let span: RowSpan | null = null;

/** Where the row stands as last drawn (css px; null with no effect shown): where the co-op chat's lines must keep
 *  clear of it (`chatPanels.ts`), as both stand in the window's left column where the corner has no room. */
export const statusRowSpan = (): RowSpan | null => span;

/** `box` and `foot` taken into the span being gathered. */
function gather(box: Edges, foot: number): void {
  const right = box.left + box.width;
  if (!gathering) {
    gathering = { left: box.left, top: box.top, right, foot };
    return;
  }
  gathering.left = Math.min(gathering.left, box.left);
  gathering.top = Math.min(gathering.top, box.top);
  gathering.right = Math.max(gathering.right, right);
  gathering.foot = Math.max(gathering.foot, foot);
}

/** The foot of icon `icon` as laid out (css px): its box's, or its time left's under it. */
function footOf(icon: HTMLElement, box: Edges): number {
  const left = icon.querySelector<HTMLElement>('.bt');
  const under = left?.textContent ? left.getBoundingClientRect().bottom : 0;
  return Math.max(box.top + box.height, under);
}

/** Icon `icon` drawn where the page lays it out. */
function follow(icon: HTMLElement, it: Drawn): void {
  const touch = input.touchMode;
  const box = onPixels(icon.getBoundingClientRect());
  // (its scale as shown, css px a px of the stylesheet's, over the HUD's that the panels are written at)
  const shownAt = box.width / (touch ? SIDE_TOUCH : SIDE);
  const scale = shownAt / uiScales.hud;
  const color = icon.style.getPropertyValue('--c').trim() || '#fff';
  const rgb = rgbOf(color);
  const bane = icon.classList.contains('bane');
  // (its fade in, `status-in`, read off the page: none under reduced motion)
  const opacity = icon.getAnimations().length ? Number(getComputedStyle(icon).opacity) : 1;
  standAt(it.box, box, true);
  gather(box, footOf(icon, box));
  it.box.style({ border: scale });
  it.box.look({
    fill: [mixed(rgb, 0.22, FILL_BASE), FILL_TO], radial: { y: 0.45, stop: 0.8 }, border: mixed(rgb, 0.55, [0, 0, 0]),
    radius: RADIUS * scale, opacity, shadow: { ...SHADOW, blur: SHADOW.blur * scale },
  });
  it.ring.show(bane);
  if (bane) {
    // (`0 0 0 1px`: a px of the stylesheet's round the box)
    const hud = uiScales.hud;
    const ring = onPixels({ left: box.left - shownAt, top: box.top - shownAt,
      right: box.left + box.width + shownAt, bottom: box.top + box.height + shownAt });
    standAt(it.ring, ring, true);
    it.ring.style({ border: (box.left - ring.left) / hud });
    it.ring.look({ radius: (RADIUS + 1) * scale, opacity });
  }
  // (inside its border)
  const inside = 2 * scale;
  glowInside(it.glow, bane, box.width / uiScales.hud - inside, box.height / uiScales.hud - inside, scale);
  glyphOf(it.glyph, icon);
  sayAt(it.count, icon.querySelector<HTMLElement>('.bc'), COUNT, scale);
  sayAt(it.left, icon.querySelector<HTMLElement>('.bt'), LEFT, scale);
}

/** A bane's red glow inside its frame, painted over the box's inside (none on another effect). */
function glowInside(glow: Panel, bane: boolean, w: number, h: number, scale: number): void {
  glow.show(bane);
  if (!bane) return;
  const blur = BANE_GLOW.blur * scale;
  glow.picture(`status glow ${w.toFixed(1)}x${h.toFixed(1)}`, w, h, (c, pixels) => {
    c.save();
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    // (a wide frame just outside the box, its shadow falling inward: CSS's inset box-shadow)
    c.shadowColor = BANE_GLOW.color;
    c.shadowBlur = blur * pixels;
    c.lineWidth = blur * 2;
    c.strokeStyle = '#000';
    c.strokeRect(-blur, -blur, w + blur * 2, h + blur * 2);
    c.restore();
  });
}

/** The effect's glyph, the page's SVG as styled, at its own box, with its dark shadow. */
function glyphOf(glyph: Panel, icon: HTMLElement): void {
  const svg = icon.querySelector('svg');
  const { key, image } = svg ? svgArt(svg) : { key: '', image: null };
  glyph.show(!!image);
  if (!image) return;
  // (the picture on whole pixels with room round it for the shadow, the glyph drawn in it at its own fraction of a
  // pixel, as the page rasterises its svg: snapped to the nearest pixel it stood up to half a pixel off main's)
  const rect = svg!.getBoundingClientRect();
  const hud = uiScales.hud;
  const room = GLYPH_ROOM * hud;
  const at = onPixels({ left: rect.left - room, top: rect.top - room, right: rect.right + room + 1,
    bottom: rect.bottom + room + 1 });
  standAt(glyph, at, true);
  const w = at.width / hud;
  const h = at.height / hud;
  const x = (rect.left - at.left) / hud;
  const y = (rect.top - at.top) / hud;
  const side = rect.width / hud;
  glyph.picture(`status ${key} ${side.toFixed(2)} ${x.toFixed(2)},${y.toFixed(2)}`, w, h, (c, pixels) => {
    c.shadowColor = '#000';
    c.shadowBlur = GLYPH_SHADOW * pixels;
    c.drawImage(image, x, y, side, side);
  });
}

/** Every icon's panels taken away. */
function clear(): void {
  for (const it of drawn.values()) for (const panel of Object.values(it)) panel.remove();
  drawn.clear();
  span = null;
}

/** The row brought up to the page's. */
function followRow(): void {
  const row = cachedId('buffs');
  // (empty most of the time, including the lobby: avoid `checkVisibility()` forcing a style recalc after DOM writes)
  if (!row || !row.childElementCount) {
    if (drawn.size) clear();
    return;
  }
  const icons = shownOnPage(row) ? [...row.querySelectorAll<HTMLElement>(':scope > .status')] : [];
  const showing = icons.filter((icon) => shownOnPage(icon));
  if (!showing.length) {
    if (drawn.size) clear();
    return;
  }
  root ??= new Panel(null, { position: 'absolute', inset: 0 });
  gathering = null;
  for (const element of [...drawn.keys()]) {
    if (showing.includes(element)) continue;
    for (const panel of Object.values(drawn.get(element)!)) panel.remove();
    drawn.delete(element);
  }
  for (const icon of showing) {
    let it = drawn.get(icon);
    if (!it) drawn.set(icon, it = make());
    follow(icon, it);
  }
  span = gathering;
}

/** The status row drawn by the engine from now on, the page's laid out in its place painting nothing. */
export function drawStatusRow(): void {
  document.getElementById('buffs')?.classList.toggle('kit-ghost', true);
  onFrame(followRow);
}
