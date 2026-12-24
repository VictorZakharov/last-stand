// The talk's screen as painted (`talkSheet.ts` lays it out): the ink behind its words, feathered into the room, the
// banners pinned over what he offers and a tally's gems. The metal is the menus' own (`bookArt.ts`), and the lit row and
// the order button the war table's (`warTableTrim.ts`).
import { metal } from '../../bookArt';
import type { Painted } from '../../kit/sheet';

type Brush = CanvasRenderingContext2D;
/** a colour at each share of the way */
type Stops = readonly (readonly [number, string])[];

function filled(gradient: CanvasGradient, stops: Stops): CanvasGradient {
  for (const [at, colour] of stops) gradient.addColorStop(at, colour);
  return gradient;
}

const ink = (alpha: number): string => `rgba(12,8,5,${alpha})`;

/** The shade over the room, painted small and stretched: dark behind his name along the top and behind the questions in
 *  the far corner; on an upright screen (`stacked`), all the lower part instead. */
export function shade(stacked: boolean): Painted {
  const [w, h] = [192, 108];
  return { key: `talk shade ${stacked}`, shared: true, size: [w, h], paint: (c) => {
    c.fillStyle = filled(c.createLinearGradient(0, 0, 0, h * 0.2), [[0, ink(0.9)], [0.45, ink(0.6)], [1, ink(0)]]);
    c.fillRect(0, 0, w, h);
    if (stacked) {
      c.fillStyle = filled(c.createLinearGradient(0, h * 0.29, 0, h), [[0, ink(0)], [0.26, ink(0.86)], [0.5, ink(0.96)], [1, ink(0.98)]]);
      c.fillRect(0, 0, w, h);
      return;
    }
    c.save();
    c.translate(w, h * 0.3);
    c.scale(1, 0.86);
    c.fillStyle = filled(c.createRadialGradient(0, 0, 0, 0, 0, w * 0.4),
      [[0, ink(0.97)], [0.58, ink(0.94)], [0.8, ink(0.5)], [1, ink(0)]]);
    c.fillRect(-w, -h, w, h * 2.4);
    c.restore();
  } };
}

/** The ink his words stand on at the screen's foot, gathering from nothing at its top. */
export function footShade(): Painted {
  return { key: 'talk foot', shared: true, size: [8, 96], paint: (c) => {
    c.fillStyle = filled(c.createLinearGradient(0, 0, 0, 96), [[0, ink(0)], [0.3, ink(0.62)], [0.6, ink(0.9)], [1, ink(0.97)]]);
    c.fillRect(0, 0, 8, 96);
  } };
}

/** how tall a banner's pointed foot is (px) */
export const FOOT = 13;

/** A banner over what it offers: dark enamel in a metal rim with a pointed foot, lit while it's the one chosen. */
export function banner(element: Element, w: number, h: number, tip = w / 2): Painted {
  const lit = element.classList.contains('chosen');
  return { key: `talk banner ${lit} ${Math.round(w)}x${Math.round(h)} ${Math.round(tip)}`, shared: true, paint: (c) => {
    const [x0, x1, y0, y1, middle] = [6, w - 6, 6, h - FOOT - 1, (h - FOOT + 5) / 2];
    c.beginPath();
    c.moveTo(x0 + 12, y0);
    for (const [x, y] of [[x1 - 12, y0], [x1, middle], [x1 - 12, y1], [tip + 11, y1], [tip, h - 3], [tip - 11, y1],
      [x0 + 12, y1], [x0, middle]]) c.lineTo(x, y);
    c.closePath();
    c.fillStyle = filled(c.createLinearGradient(0, y0, 0, y1), lit ? [[0, '#a5641e'], [1, '#40210c']] : [[0, '#3a2918'], [1, '#100c09']]);
    c.shadowColor = lit ? '#ffb341' : '#050907';
    c.shadowBlur = 6;
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = metal(c, w, h);
    c.lineWidth = lit ? 2 : 1.3;
    c.stroke();
  } };
}

/** A small cut gem, lit or an empty setting. */
function gem(c: Brush, x: number, y: number, r: number, lit: boolean): void {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  const stone = new Path2D('M0 -1L.82 0L0 1L-.82 0Z');
  c.fillStyle = lit ? '#e98d1f' : '#150d07';
  c.fill(stone);
  if (lit) {
    c.fillStyle = '#ffeaa6';
    c.fill(new Path2D('M0 -1V0L-.82 0Z'));
    c.fillStyle = '#a8520c';
    c.fill(new Path2D('M0 1V0L.82 0Z'));
  }
  c.lineWidth = 0.18;
  c.strokeStyle = lit ? '#ffdb8c' : '#7a5730';
  c.stroke(stone);
  c.restore();
}

/** how far apart the pips stand (px) */
export const PIP = 17;
/** How many of how many, a gem each: those had lit, the rest empty settings. */
export function pips(element: Element, _: number, h: number): Painted {
  const { have = '0', need = '0' } = (element as HTMLElement).dataset;
  return { key: `talk pips ${have}/${need}`, paint: (c) => {
    for (let i = 0; i < Number(need); i++) gem(c, PIP * (i + 0.5), h / 2, 6, i < Number(have));
  } };
}
