// The light that runs round a card waited for (from the owner: "autoplay needs to animate border like in most games with
// autoplay cast"): two bright streaks chasing each other round a gold frame. Each side of the card is a strip that cuts
// off what's past it, with a picture of each streak slid along it, so a streak turns a corner as it leaves one strip for
// the next and nothing is painted again as they go. Under reduced motion the gold frame stands alone.
import { now, reducedMotion } from '../../kit/motion';
import { runsOnTheClock } from '../../kit/sheetDirty';
import type { Painted } from '../../kit/sheet';
import type { PanelStyle } from '../../../engine/ui';

/** `lap`: a streak's way round (s; two of them pass a place every half of it, under 1.5 times a second);
 *  `long`, `deep`: a streak's length and how far in its glow reaches (px of the scale) */
const RUN = { lap: 2.1, long: 96, deep: 16, streaks: 2 } as const;
/** a lab canary's hold: the streaks stood still */
export const AUTO_RUN = { runs: true };

const SIDES = ['top', 'right', 'bottom', 'left'] as const;
type Side = (typeof SIDES)[number];

/** A card's four strips, each with its streaks, to go over its painting (`data-side`). */
export const RUN_HTML = SIDES.map((side) => `<span class="wb-edge" data-side="${side}">${
  Array.from({ length: RUN.streaks }, (_, at) => `<i class="wb-streak" data-at="${at}"></i>`).join('')}</span>`).join('');

const sideOf = (element: Element): Side => (element as HTMLElement).dataset.side as Side;
const across = (side: Side): boolean => side === 'top' || side === 'bottom';

/** A strip along its side of a card `w` by `h` px. */
export function edgeBox(element: Element, w: number, h: number): PanelStyle {
  const side = sideOf(element);
  const wide = across(side);
  return { position: 'absolute', overflow: 'hidden', width: wide ? w : RUN.deep, height: wide ? RUN.deep : h,
    inset: [side === 'bottom' ? h - RUN.deep : 0, 'auto', 'auto', side === 'right' ? w - RUN.deep : 0] };
}

/** Where a streak lies in its strip now, on a card `w` by `h` px: its head runs clockwise from the top left. */
export function streakBox(element: Element, w: number, h: number): PanelStyle {
  if (reducedMotion()) return { display: 'none' };
  runsOnTheClock();
  const side = sideOf(element.parentElement!);
  const starts = { top: 0, right: w, bottom: w + h, left: w * 2 + h };
  const round = (w + h) * 2;
  const share = (AUTO_RUN.runs ? now() / RUN.lap : 0) + Number((element as HTMLElement).dataset.at) / RUN.streaks;
  // (how far past this side's start its head is; round again it's still on its way out of the side)
  const past = (((share % 1) * round - starts[side]) % round + round) % round;
  const along = side === 'top' || side === 'right' ? past - RUN.long : (across(side) ? w : h) - past;
  const wide = across(side);
  return { position: 'absolute', width: wide ? RUN.long : RUN.deep, height: wide ? RUN.deep : RUN.long,
    inset: [wide ? 0 : along, 'auto', 'auto', wide ? along : 0] };
}

/** Lays the canvas out so a side is drawn as the top one is, its outer edge up and its streaks going right. */
function asTop(c: CanvasRenderingContext2D, side: Side, w: number, h: number): void {
  if (side === 'right') c.transform(0, 1, -1, 0, w, 0);
  if (side === 'bottom') c.transform(-1, 0, 0, -1, w, h);
  if (side === 'left') c.transform(0, -1, 1, 0, 0, h);
}

/** The gold line along a strip's outer edge. */
export function edgeArt(element: Element, w: number, h: number): Painted {
  const side = sideOf(element);
  return { key: `warband edge ${side} ${w}x${h}`, shared: true, paint(c) {
    asTop(c, side, w, h);
    c.fillStyle = '#8a5c22';
    c.fillRect(0, 0, across(side) ? w : h, 2);
  } };
}

/** A streak: white hot at its head, gold behind it and gone at its tail, its glow reaching into the card. */
export function streakArt(element: Element, w: number, h: number): Painted {
  const side = sideOf(element.parentElement!);
  return { key: `warband streak ${side} ${w}x${h}`, shared: true, paint(c) {
    asTop(c, side, w, h);
    const long = across(side) ? w : h;
    for (let row = 0; row < RUN.deep; row += 0.5) {
      const core = row < 3;
      const alpha = core ? 1 : 0.8 * (1 - (row - 3) / (RUN.deep - 3)) ** 2;
      const light = c.createLinearGradient(0, 0, long, 0);
      light.addColorStop(0, 'rgba(255,176,64,0)');
      light.addColorStop(0.55, `rgba(255,186,74,${alpha * 0.8})`);
      light.addColorStop(0.94, core ? 'rgba(255,248,224,1)' : `rgba(255,214,130,${alpha})`);
      light.addColorStop(1, 'rgba(255,240,200,0)');
      c.fillStyle = light;
      c.fillRect(0, row, long, 0.5);
    }
  } };
}
