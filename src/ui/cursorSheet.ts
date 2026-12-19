// The game's cursors drawn by the page's elements, drawn by the engine (ui/kit's sheet; #973), rule for rule from
// `_base.scss`: the cursor over mouse look while Alt is held (`#alt-cursor`, `altCursor.ts`), the hand's art where
// it's lit, and a held skill's charge in the top-down view (`#charge-cursor`, `chargeMark.ts`), the cursor faint and
// its lit art risen in it from its foot as far as the charge. Each is placed where its module writes its transform
// (css px), its tip there as the browser's is (`margin: -2px 0 0 -3px`), as large as the browser draws it (32 css
// px, never zoomed). Their art is the page's own (`--cursor-art`, `--cursor-hand-art` in `index.html`).
import { LAYERS, Panel, layer } from './kit/panel';
import { SheetTree, type Painted, type Sheet } from './kit/sheet';
import { runsOnTheClock } from './kit/sheetDirty';
import { uiScales } from './scale';
import type { PanelStyle } from '../engine/ui';

/** the Alt cursor's layer (over every other but the turn notice's: one over a dragged item's picture, which the page's
 *  `z-index: 150` shared a number with and stood over as an element; drawn in the drag's own layer, #1251, the
 *  picture, made after it, was drawn over the cursor, and `lab village --only itemsDragged`, which counts what's left
 *  in that layer once a drag is over, read "1 of the drag's pictures left" after every drop) and the charge's (`60`) */
const ALT_LAYER = LAYERS.drag + 1;
const CHARGE_LAYER = 60;
/** the art's side and where its tip stands in it (css px) */
const SIDE = 32;
const TIP = { x: 3, y: 2 };
/** the charge's faint cursor under its lit art (`::before`'s `opacity: .4`) */
const FAINT = 0.4;
/** the charge's rise painted in steps of the art's rows, so a charge paints its art again 32 times at most */
const RISE_STEPS = SIDE;

/** the two arts, made as they're first drawn */
const arts = new Map<string, HTMLImageElement>();

/** The page's cursor art `name` (`--cursor-art`) as an image, made from its data URL the first time it's asked for. */
function artOf(name: string): HTMLImageElement {
  let image = arts.get(name);
  if (!image) {
    const value = getComputedStyle(document.documentElement).getPropertyValue(name);
    const url = /url\(\s*["']?(.*?)["']?\s*\)$/s.exec(value.trim())?.[1] ?? '';
    image = new Image();
    image.src = url;
    arts.set(name, image);
  }
  return image;
}

/** Whether `image` can be drawn: till it can, the sheet follows the clock to draw it once it has come. */
function ready(image: HTMLImageElement): boolean {
  const done = image.complete && image.naturalWidth > 0;
  if (!done) runsOnTheClock();
  return done;
}

/** A length of css px as px of the lobby's scale (the cursors aren't zoomed). */
const css = (px: number): number => px / uiScales.ui;

/** Where its module placed `element` (`translate(Xpx, Ypx)`, css px), its tip there. */
function placed(element: Element): PanelStyle {
  const found = /translate\(\s*(-?[\d.]+)px,\s*(-?[\d.]+)px\)/.exec((element as HTMLElement).style.transform);
  const [x, y] = found ? [Number(found[1]), Number(found[2])] : [-SIDE * 2, -SIDE * 2];
  return { position: 'absolute', inset: [css(y - TIP.y), 'auto', 'auto', css(x - TIP.x)], width: css(SIDE),
    height: css(SIDE) };
}

/** The Alt cursor's art: the hand's where it's lit (`.lit`), the arrow's elsewhere. */
function altArt(element: Element, w: number, h: number): Painted | null {
  const lit = element.classList.contains('lit');
  const image = artOf(lit ? '--cursor-hand-art' : '--cursor-art');
  if (!ready(image)) return null;
  return { key: `alt cursor ${lit} ${w}x${h}`, paint: (c) => c.drawImage(image, 0, 0, w, h) };
}

/** each charge cursor's sliding box (its `b`), found once: a query a frame of a bow's draw (#1568) */
const boxes = new WeakMap<Element, HTMLElement | null>();

/** `element`'s sliding box, found once. */
function boxOf(element: Element): HTMLElement | null {
  if (!boxes.has(element)) boxes.set(element, element.querySelector<HTMLElement>('b'));
  return boxes.get(element)!;
}

/** How far the charge has risen (0 to 1), from the share its box was slid down by (`translateY(N%)`, what's left). */
function chargeRisen(element: Element): number {
  const box = boxOf(element);
  const left = /translateY\(\s*(-?[\d.]+)%\)/.exec(box?.style.transform ?? '')?.[1];
  const share = 1 - (left === undefined ? 100 : Number(left)) / 100;
  return Math.round(Math.min(1, Math.max(0, share)) * RISE_STEPS) / RISE_STEPS;
}

/** The charge's cursor: the arrow faint, the hand's art over it from its foot up as far as the charge has risen. */
function chargeArt(element: Element, w: number, h: number): Painted | null {
  const arrow = artOf('--cursor-art');
  const hand = artOf('--cursor-hand-art');
  if (!ready(arrow) || !ready(hand)) return null;
  const risen = chargeRisen(element);
  return {
    key: `charge cursor ${risen} ${w}x${h}`,
    paint: (c) => {
      c.globalAlpha = FAINT;
      c.drawImage(arrow, 0, 0, w, h);
      c.globalAlpha = 1;
      const top = h * (1 - risen);
      const from = (1 - risen) * hand.naturalHeight;
      if (risen > 0) c.drawImage(hand, 0, from, hand.naturalWidth, hand.naturalHeight - from, 0, top, w, h - top);
    },
  };
}

const ALT: Sheet = [
  { at: '#alt-cursor', hits: false, box: placed, paint: altArt },
  { at: '#alt-cursor.hidden', box: { display: 'none' } },
];

const CHARGE: Sheet = [
  { at: '#charge-cursor', hits: false, box: placed, paint: chargeArt },
  { at: '#charge-cursor.hidden', box: { display: 'none' } },
  { at: '#charge-cursor b', box: { display: 'none' } },
];

/** One cursor's element drawn by the engine from now on in its layer, the page's out of sight. */
function drawCursor(id: string, sheet: Sheet, z: number): void {
  const page = document.getElementById(id);
  if (!page) return;
  page.classList.toggle('kit-mirror', true);
  const room = new Panel(layer(z), { position: 'absolute', inset: 0 }, {}, 'ui');
  new SheetTree(page, sheet, 'ui', room);
}

/** The Alt cursor and the charge's drawn by the engine from now on. */
export function drawCursors(): void {
  drawCursor('alt-cursor', ALT, ALT_LAYER);
  drawCursor('charge-cursor', CHARGE, CHARGE_LAYER);
}
