// A curio's picture drawn by the engine (ui/kit's sheet; #973), for every card that shows one (Odo's buy card,
// ui/screens/decor; a display spot's, ui/screens/curioSpot): its dark well, the picture `curioPicture.ts` put in the
// holder's image once made, a spinner's ring while it's making (`.making`, `_decor.scss`'s `::after`), nothing
// where the holder is `.bare` (an empty spot's faint frame is its look).
import { INK_DIM, alpha } from './kit/theme';
import { spinTurn } from './kit/motion';
import { runsOnTheClock } from './kit/sheetDirty';
import type { Painted } from './kit/sheet';

const PALE = '#ffe7b0';

/** A colour the page writes as a custom property (`name`) on `element` or round it, as `#rrggbb`; none, or a
 *  `var(...)` of the theme's: the ink's dim. */
export function colourOf(element: Element, name: string): string {
  for (let at: Element | null = element; at; at = at.parentElement) {
    const colour = (at as HTMLElement).style?.getPropertyValue(name).trim();
    if (colour) return colour.startsWith('#') ? colour : INK_DIM;
  }
  return INK_DIM;
}

/** A picture's holder: its dark well, the curio's picture over it once made, a spinner's ring while it's making. */
export function curioPicture(element: Element, w: number, h: number): Painted | null {
  if (element.classList.contains('bare')) return null;
  const image = element.querySelector<HTMLImageElement>('img');
  // The blob URL can arrive a frame before the browser decodes it. Keep following the holder until it can paint.
  const making = element.classList.contains('making') || (!!image?.getAttribute('src') && !image.complete);
  const shown = !making && !!image?.complete && !!image.naturalWidth;
  const turn = making ? spinTurn(1) : 0;
  if (making) runsOnTheClock();
  return {
    key: `curio ${w}x${h} ${shown ? image!.src.length + image!.src.slice(-24) : making ? `making ${turn}` : 'none'}`,
    paint: (c) => {
      const well = c.createRadialGradient(w / 2, h * 0.4, 0, w / 2, h * 0.4, Math.hypot(w, h) * 0.6);
      well.addColorStop(0, '#443225');
      well.addColorStop(.6, '#231b17');
      well.addColorStop(1, '#120d09');
      c.fillStyle = well;
      c.beginPath();
      c.roundRect(0, 0, w, h, 3);
      c.fill();
      if (shown) {
        // A low elliptical shadow grounds both the furniture and curio portraits.
        c.save();
        c.translate(w * .5, h * .85);
        c.scale(w * .4, h * .085);
        const shade = c.createRadialGradient(0, 0, 0, 0, 0, 1);
        shade.addColorStop(0, 'rgba(0,0,0,.72)');
        shade.addColorStop(1, 'rgba(0,0,0,0)');
        c.fillStyle = shade;
        c.fillRect(-1, -1, 2, 2);
        c.restore();
        // Shop cards can be wider or taller than the square portrait.
        const side = Math.min(w, h);
        c.drawImage(image!, (w-side)/2, (h-side)/2, side, side);
      }
      if (making) spinner(c, w, h, turn);
    },
  };
}

/** The making's ring over the middle of the picture (`inset: 36%`), its lit quarter `turn` round from the top. */
function spinner(c: CanvasRenderingContext2D, w: number, h: number, turn: number): void {
  const r = Math.max(2, Math.min(w, h) * 0.14 - 1);
  c.lineWidth = 2;
  c.strokeStyle = alpha(PALE, 0.25);
  c.beginPath();
  c.arc(w / 2, h / 2, r, 0, Math.PI * 2);
  c.stroke();
  c.strokeStyle = PALE;
  c.beginPath();
  c.arc(w / 2, h / 2, r, turn - Math.PI * 0.75, turn - Math.PI * 0.25);
  c.stroke();
}
