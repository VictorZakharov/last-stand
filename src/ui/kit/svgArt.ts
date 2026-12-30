// An SVG icon of the page's drawn as a panel's picture (#973: the touch buttons' icons, styled by the page's CSS).
// The page's `<svg>` is cloned with the paint its stylesheet gives it (fill, stroke, its width and ends, its colour)
// written on it, and loaded as an image once for each look; the picture paints that image.

import { gearArt } from '../gearArt';
import { scalesFor, uiScales } from '../scale';
import { followOnAll, readUnlaid } from './sheetDirty';
import { countLayoutRead } from './kitCounts';
import { kitFrame } from './kitCounts';
import { fontsLoaded, fontsLoading, withFonts } from './inlineFonts';
import { FRAME, alpha } from './theme';

/** the paint an icon takes from the stylesheet, as written on its clone */
const PAINT = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'opacity'] as const;
/** a text's type, as written on its clone (its web font inlined, `inlineFonts.ts`: an image can't reach the page's) */
const TYPE = ['font-size', 'font-weight', 'font-family'] as const;

const images = new Map<string, HTMLImageElement>();
/** cached bitmaps of filtered SVGs (`<filter>` such as `#logo-metal` and `#logo-glow-blur`), sized for the largest
 *  scale the screen can take so resizes, fullscreen toggles and screen re-opens copy pixels instead of re-running
 *  CPU Skia SVG filters inside `sendPainted` (traces 3H56-RD95, R8V5-P5MD, FBS4-X1B7, 7ARX-Y6SC) */
const rasters = new WeakMap<HTMLImageElement, OffscreenCanvas>();
/** how many strips an svg asked for so (`data-strips`) is rasterised in, one a frame: a hero's steel name in the guide
 *  held the frame its page was made in 14 to 21 ms on the lent 4080 (`lab guidewalk --profile`) */
const STRIPS = 8;
/** those still being rasterised so: how many of their strips are done, and the frame the last one was */
const stripped = new WeakMap<HTMLImageElement, { picture: OffscreenCanvas; done: number; frame: number }>();
/** Lab canary (`lab resize --hud --canary`): bypasses the filtered-SVG bitmap cache so the raw SVG draws each time. */
export const SVG_PLANT = { uncached: false };
/** the pictures still loading, each with what it is (said when the lab's wait for them runs out: `stillLoading`) */
const loading = new Map<Promise<void>, () => string>();
const markups = new WeakMap<SVGSVGElement, { look: string; markup: string; inlined?: string }>();
/** standalone markups for `.item-icon` SVGs (both full-colour icons and `.placeholder` silhouettes), keyed by raw SVG
 *  markup and placeholder opacity: their paint is inline attributes + shared `<defs>`, so they need no
 *  `getComputedStyle` (which forced a Blink style recalc right after `renderMenu` mutated the DOM) */
const itemMarkups = new Map<string, string>();

/** the icons' markups made in a frame at most, the rest in the frames after: each reads every shape's computed
 *  style, and a guide's page opened made its icons' all at once, 20 ms of its first frame (`lab guide`, over its
 *  100 ms bound) */
const MARKUPS_A_FRAME = 12;
let markupsFrame = -1;
let markupsMade = 0;
/** the frame an icon last waited for room in */
let markupsWaitedIn = -1;

/** Whether an icon waited for a later frame's room in the frame last drawn (the lab's wait for the kit's work). */
export const iconsWaiting = (): boolean => markupsWaitedIn === kitFrame();

/** Whether an icon's markup may be made this frame (counted); if not, its tree follows again the next. */
function mayMakeMarkup(): boolean {
  if (markupsFrame !== kitFrame()) {
    markupsFrame = kitFrame();
    markupsMade = 0;
  }
  if (markupsMade >= MARKUPS_A_FRAME) {
    markupsWaitedIn = markupsFrame;
    readUnlaid();
    return false;
  }
  markupsMade += 1;
  return true;
}

/** `svg` as markup that draws alone: its stylesheet's paint written on it, `currentColor` its colour. */
function markupOf(svg: SVGSVGElement): string {
  const style = getComputedStyle(svg);
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  for (const name of PAINT) paintOn(clone, name, style.getPropertyValue(name));
  // (each shape's own paint, which a stylesheet may give it by its class or its tag: a graph's line, the timeline's
  // calls' rings; and each text's size, the guide's timeline's labels drawn at the image's default 16 px otherwise)
  const own = [...svg.querySelectorAll('*')];
  clone.querySelectorAll<SVGElement>('*').forEach((shape, at) => {
    const style = getComputedStyle(own[at]);
    for (const name of PAINT) paintOn(shape, name, style.getPropertyValue(name));
    if (shape.tagName !== 'text') return;
    for (const name of TYPE) shape.setAttribute(name, style.getPropertyValue(name));
  });
  withBorrowedDefs(clone);
  return clone.outerHTML.replace(/currentColor/g, style.color);
}

/** `value` written as `shape`'s `name`, but a paint that names a gradient: computed, it names it by the page's whole
 *  address, which an image drawn alone can't reach (the pause menu's title lost its steel and drew its glow alone). */
function paintOn(shape: SVGElement, name: string, value: string): void {
  if (value.includes('url(')) return;
  shape.setAttribute(name, value);
}

/** what an SVG's paint or `use` names of the page's: `url(#id)`, `href="#id"` */
const NAMED = /url\(#([\w-]+)\)|href="#([\w-]+)"/g;

/** `clone` given a copy of each gradient, filter or shape it names that the page defines elsewhere (the item icons'
 *  shared `<defs>`, a doll's gold from the mage's doll), and of what those name in turn: drawn alone as an image, it
 *  can't reach them. */
function withBorrowedDefs(clone: SVGSVGElement): void {
  const borrowed = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
  const have = new Set([...clone.querySelectorAll('[id]')].map((element) => element.id));
  const take = (markup: string): void => {
    for (const match of markup.matchAll(NAMED)) {
      const id = match[1] ?? match[2];
      if (have.has(id)) continue;
      have.add(id);
      const found = document.getElementById(id);
      if (!found) continue;
      const copy = found.cloneNode(true) as Element;
      borrowed.appendChild(copy);
      take(copy.outerHTML);
    }
  };
  take(clone.outerHTML);
  if (borrowed.childElementCount) clone.prepend(borrowed);
}

/** Standalone markup for a self-styled `.item-icon` or `.slot-lock` SVG (inline attributes + shared `<defs>`,
 *  optional opacity for a slot placeholder or `currentColor` for `.slot-lock`): avoids `getComputedStyle` on every shape. */
function itemIconMarkup(svg: SVGSVGElement, opacity: string | null, color: string | null = null): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  if (opacity) clone.setAttribute('opacity', opacity);
  withBorrowedDefs(clone);
  const html = clone.outerHTML;
  return color ? html.replace(/currentColor/g, color) : html;
}

/** Rasterises a filtered SVG `image` once into a CPU-backed `OffscreenCanvas` large enough for both windowed and
 *  fullscreen scales on this display, flushing deferred Skia filter work into the cached bitmap. */
function rasterFiltered(image: HTMLImageElement, w: number, h: number): HTMLImageElement | OffscreenCanvas {
  if (SVG_PLANT.uncached || typeof OffscreenCanvas === 'undefined') return image;
  const [rw, rh] = rasterSize(w, h);
  let picture = rasters.get(image);
  if (!picture || picture.width < rw || picture.height < rh) {
    picture = new OffscreenCanvas(rw, rh);
    const c = picture.getContext('2d', { willReadFrequently: true });
    if (!c) return image;
    c.drawImage(image, 0, 0, rw, rh);
    c.getImageData(0, 0, 1, 1);
    rasters.set(image, picture);
  }
  return picture;
}

/** The px a filtered svg shown at `w` by `h` (UI px) is rasterised at: for the largest scale the screen can take. */
function rasterSize(w: number, h: number): [number, number] {
  const screenW = typeof screen !== 'undefined' ? screen.width : innerWidth;
  const screenH = typeof screen !== 'undefined' ? screen.height : innerHeight;
  const zoom = Math.max(uiScales.ui, scalesFor(screenW, screenH).ui);
  const dpr = typeof devicePixelRatio === 'number' && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const wanted = Math.max(w * zoom * dpr, 1);
  const rw = Math.min(2048, Math.max(64, Math.ceil(wanted / 128) * 128));
  return [rw, Math.max(1, Math.round((rw * h) / Math.max(1, w)))];
}

/** The next strip of `image`'s bitmap rasterised, one a frame: the bitmap once every strip of it is, null till then. */
function rasterStrip(image: HTMLImageElement, w: number, h: number): OffscreenCanvas | null {
  let under = stripped.get(image);
  if (!under) {
    const [rw, rh] = rasterSize(w, h);
    under = { picture: new OffscreenCanvas(rw, rh), done: 0, frame: -1 };
    stripped.set(image, under);
  }
  if (under.frame === kitFrame()) return null;
  under.frame = kitFrame();
  const { picture } = under;
  const c = picture.getContext('2d', { willReadFrequently: true })!;
  const [from, to] = [under.done, under.done + 1].map((strip) => Math.round((picture.width * strip) / STRIPS));
  c.save();
  c.beginPath();
  c.rect(from, 0, to - from, picture.height);
  c.clip();
  c.drawImage(image, 0, 0, picture.width, picture.height);
  c.restore();
  c.getImageData(from, 0, 1, 1);
  under.done++;
  if (under.done < STRIPS) return null;
  stripped.delete(image);
  rasters.set(image, picture);
  return picture;
}

/** `svg` drawn as the page draws it, once its image has loaded (null till then: ask again the next frame); and a
 *  key that changes as its look does. Pass `w` and `h` (UI px) to cache a pre-rasterised bitmap for filtered SVGs. */
export function svgArt(
  svg: SVGSVGElement, w = 0, h = 0,
): { key: string; image: HTMLImageElement | HTMLCanvasElement | OffscreenCanvas | null } {
  const art = gearArt(svg, (task) => {
    const name = svg.classList.contains('doll') ? `portrait for ${svg.dataset.class}` : `item ${svg.dataset.art}`;
    waitsFor(task.then(followOnAll), () => `gear artwork for ${name}`);
  });
  if (art) {
    if (!art.image) countLayoutRead();
    return art;
  }
  const itemIcon = svg.classList.contains('item-icon');
  const slotLock = !itemIcon && svg.classList.contains('slot-lock');
  const placeholder = itemIcon && svg.classList.contains('placeholder');
  const opacity = placeholder ? (svg.parentElement?.classList.contains('locked') ? '0.08' : '0.16') : null;
  const lockColor = slotLock ? alpha(FRAME, 0.75) : null;
  // (its styles read again only as its button's classes or the page's change: a class's colour, a state)
  // The pause title, source mark and diagrams have their own paint. A changed binding replaces the SVG.
  // Re-reading every shape when the loading screen leaves forced a layout on the first Escape.
  const look = itemIcon ? `item-icon|${opacity ?? ''}` : slotLock ? 'slot-lock'
    : svg.closest('.pb-title, .hs-name, .pb-gh, .controls-help') ? 'fixed'
    : `${svg.parentElement?.className ?? ''}|${document.body.className}`;
  let known = markups.get(svg);
  if (known?.look !== look) {
    if (itemIcon || slotLock) {
      const rawKey = svg.dataset.kitSvg ?? svg.outerHTML;
      const cacheKey = `${rawKey}|${opacity ?? ''}|${lockColor ?? ''}`;
      let built = itemMarkups.get(cacheKey);
      if (!built) {
        built = itemIconMarkup(svg, opacity, lockColor);
        itemMarkups.set(cacheKey, built);
      }
      known = { look, markup: built };
    } else {
      // (none drawn till a frame's count has room for it: the frame after, as a picture still loading)
      if (!mayMakeMarkup()) return unready();
      known = { look, markup: markupOf(svg) };
    }
    markups.set(svg, known);
  }
  // (its text's web fonts inlined: none drawn till they've loaded, its trees following again as they have)
  let markup: string | null = known.inlined ?? null;
  if (markup === null) {
    markup = withFonts(known.markup, followOnAll);
    if (markup === null) return unready();
    known.inlined = markup;
  }
  let image = images.get(markup);
  if (!image) {
    image = new Image();
    // (an image off the page tells the window nothing as it loads: the trees drawing it follow again, or a tree at
    // rest never drew it: the hero selection's arrows and his name stayed blank)
    image.addEventListener('load', followOnAll, { once: true });
    const shown = image;
    const loaded: Promise<void> = new Promise<void>((resolve) => {
      shown.addEventListener('load', () => resolve(), { once: true });
      shown.addEventListener('error', () => resolve(), { once: true });
    }).finally(() => loading.delete(loaded));
    const owner = svg.closest('[id]')?.id;
    loading.set(loaded, () => `a picture of the page's svg${owner ? ` in #${owner}` : ''} (${look})`);
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`;
    images.set(markup, image);
  }
  const ready = image.complete && image.naturalWidth > 0;
  if (!ready) countLayoutRead();
  if (!ready) return { key: markup, image: null };
  if (!itemIcon && w > 0 && h > 0 && markup.includes('<filter')) {
    if ('strips' in svg.dataset && !rasters.has(image) && !rasterStrip(image, w, h)) {
      markupsWaitedIn = kitFrame();
      readUnlaid();
      return unready();
    }
    const out = rasterFiltered(image, w, h);
    return { key: SVG_PLANT.uncached ? `${markup}|raw` : markup, image: out };
  }
  return { key: markup, image };
}

/** No picture yet: what draws it is followed again as its tree follows on (`countLayoutRead`: it's lively). */
function unready(): { key: string; image: null } {
  countLayoutRead();
  return { key: '', image: null };
}

/** `made` counts as a picture still loading until it settles: one made off the main thread (the bottom bar's
 *  sculpted pieces, in a worker), which comes on the browser's time as a loading one does. `what` says what it
 *  waits for, as it stands when asked (`stillLoading`). */
export function waitsFor(made: Promise<void>, what: () => string): void {
  const waited: Promise<void> = made.finally(() => loading.delete(waited));
  loading.set(waited, what);
}

/** Once every picture asked for has loaded (the lab's, before it pictures the screen: a picture loads on the
 *  browser's time, which its fixed clock never gives); whether any was still loading. */
export async function picturesLoaded(): Promise<boolean> {
  // (a text's fonts first: its picture is asked for only the frame after they've come)
  const fonts = await fontsLoaded();
  if (!loading.size) return fonts;
  while (loading.size) await Promise.all([...loading.keys()]);
  return true;
}

/** What `picturesLoaded` still waits for, a line each: the fonts still loading, the pictures, and what else asked
 *  to be waited for (the lab names them when its wait runs out: one that never settled hung a command till its
 *  time-out, naming nothing, VictorZakharov/last-stand#1268). */
export function stillLoading(): string[] {
  return [...fontsLoading().map((face) => `the font ${face}`), ...[...loading.values()].map((what) => what())];
}
