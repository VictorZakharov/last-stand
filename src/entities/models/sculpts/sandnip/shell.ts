// The Sandnip's back: two domed wing cases meeting down the middle, ribbed, gold at their edges, a folded wing under each.
// The left's, in its own joint's space: the right's is its mirror image.
import type { Geometry } from '../../../../engine/api/index.ts';
import type { Tone } from '../../form/bodyForm';
import { smooth, still } from '../../form/cloth';
import { mixed, NO_HOLES, WHOLE } from '../../form/robes';
import { DEEP, GOLD, SHELL } from './tones';

/** its length down the back, half its width, how far it stands out (m), and how far round it goes (rad) */
const CASE = { long: 0.46, wide: 0.2, deep: 0.165, round: 1.72 };

export const wingCase = (): Geometry => still({
  cols: 22, rows: 22, size: [0.3, 0.46], hem: WHOLE, hole: NO_HOLES,
  at: (u, v, out) => {
    const full = Math.max(0, Math.sin(Math.PI * (0.11 + 0.86 * v))) ** 0.62;
    const turn = u * CASE.round;
    // (four ribs down it, a groove by the middle, its rim turned in)
    const rib = 1 + 0.02 * Math.cos(u * Math.PI * 9) * smooth(0, 0.12, u) - 0.05 * smooth(0.93, 1, u);
    out.set(Math.sin(turn) * CASE.wide * full * rib, 0.015 - CASE.long * v, -Math.cos(turn) * CASE.deep * full * rib);
  },
  tone: (u, v): Tone => {
    const rim = Math.max(smooth(0.91, 0.95, u), smooth(0.955, 0.975, v), 1 - smooth(0.03, 0.05, v), 1 - smooth(0.025, 0.045, u));
    const body = mixed(DEEP, SHELL, 0.35 + 0.65 * Math.cos(u * Math.PI * 4.5) ** 2 * (1 - v * 0.4));
    return mixed(body, GOLD, rim);
  },
});

export const wing = (): Geometry => still({
  cols: 6, rows: 14, size: [0.12, 0.44], hem: WHOLE, hole: NO_HOLES,
  at: (u, v, out) => {
    const wide = 0.075 * Math.sin(Math.PI * (0.08 + 0.86 * v)) ** 0.7;
    out.set((u * 2 - 0.7) * wide, -0.3 * v, -0.02 + 0.018 * Math.sin(u * 9) * v);
  },
  tone: (u, v): Tone => mixed([0.9, 0.62, 0.3], [0.4, 0.2, 0.07], Math.max(Math.cos(u * 22) ** 8, Math.cos(v * 20 + u * 4) ** 12) * 0.8),
});
