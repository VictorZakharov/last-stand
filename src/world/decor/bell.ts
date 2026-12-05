// The Brass Hand Bell (data/decor.ts): a hand bell as a founder casts one, its profile a bell's (a thick lip, the sound
// bow swelling just over it, the waist drawing in straight and the shoulder rounding over to a flat crown), two fine
// lines turned at the sound bow and the shoulder, a brass ferrule and a black turned handle (a slim neck, a grip, a
// knob), standing on its lip on a low turned walnut block. Its brass satin, as the fine work's: polished, it bloomed
// whole by the hearth.
// (a stepped cone banded five times under a lumpy handle read as a jelly mould: from play, Kenneth's "needs improving")
import type { Node } from '../../engine/api/index.ts';
import { fineMats, part, ring, turned } from '../decorKit';
import { satinMetals } from '../jewelKit';
import type { Mats } from '../rooms';

/** the bell's lip radius and height (m) */
const BELL = { r: 0.062, high: 0.098 };
/** its profile, as shares of its lip radius and height, from the lip's inside edge up the outside to the crown */
const PROFILE: readonly (readonly [number, number])[] = [
  [0.9, 0], [1, 0], [1.005, 0.035], [0.965, 0.085], [0.88, 0.15], [0.79, 0.25], [0.72, 0.38], [0.675, 0.52], [0.655, 0.66],
  [0.635, 0.77], [0.585, 0.87], [0.47, 0.95], [0.3, 0.99], [0, 1],
];
/** the block's height (m), and how far the lip sits down in it (no lip face lying on its top) */
const BLOCK = 0.018;
const SEAT = 0.001;

/** The bell's radius a share `y` of the way up it (m), read off `PROFILE`. */
function radiusAt(y: number): number {
  for (let i = 1; i < PROFILE.length; i++) {
    const [r0, y0] = PROFILE[i - 1], [r1, y1] = PROFILE[i];
    if (y <= y1 && y1 > y0) return BELL.r * (r0 + ((r1 - r0) * (y - y0)) / (y1 - y0));
  }
  return 0;
}

export function model(g: Node, M: Mats): void {
  void M;
  const F = fineMats();
  const brass = satinMetals().brass;
  // (the block: a low walnut round, its edge moulded)
  part(g, turned([[0, 0], [0.078, 0], [0.08, 0.005], [0.077, 0.01], [0.075, 0.015], [0.071, BLOCK], [0, BLOCK]], 40), F.walnut);
  // (the bell, on its lip, two lines turned in it)
  const foot = BLOCK - SEAT;
  part(g, turned(PROFILE.map(([r, y]) => [r * BELL.r, y * BELL.high]), 44), brass, [0, foot, 0]);
  for (const y of [0.11, 0.8]) ring(g, radiusAt(y) - 0.0003, 0.0011, brass, [0, foot + y * BELL.high, 0], [0, 0], 44);
  // (the ferrule: a brass collar on the crown, a bead at its top)
  const crown = foot + BELL.high;
  part(g, turned([[0.0165, -0.002], [0.017, 0.004], [0.0135, 0.01], [0.0125, 0.016], [0.0155, 0.019], [0.0115, 0.024],
    [0, 0.024]], 24), brass, [0, crown, 0]);
  // (the handle: ebony, a slim neck swelling to a grip, a waist and a round knob)
  part(g, turned([[0.0095, 0], [0.0105, 0.004], [0.0082, 0.012], [0.0088, 0.03], [0.012, 0.05], [0.0128, 0.064], [0.0108, 0.077],
    [0.0094, 0.083], [0.0138, 0.092], [0.0158, 0.1], [0.0142, 0.108], [0.0085, 0.1135], [0, 0.115]], 24), F.ebony,
  [0, crown + 0.022, 0]);
}
