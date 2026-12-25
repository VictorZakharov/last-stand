// What the Linenbound was buried in: a broad collar of gold, lapis and turquoise beads, a circlet with a sun on its brow,
// bands on its upper arms, an apron; and its loose ends of linen, each hanging from its own joint.
import type { Geometry, Vec3Tuple } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import type { Tone } from '../../form/bodyForm';
import { smooth, still, tornHem } from '../../form/cloth';
import { placed, tinted } from '../../form/pieces';
import { mixed, NO_HOLES, WHOLE } from '../../form/robes';
import { CLAY, GOLD, GRIMY, LAPIS, LINEN, PALE, TURQUOISE } from './tones';

const TURN = Math.PI * 2;
/** the collar's rows of beads, from the neck out */
const ROWS: Tone[] = [GOLD, LAPIS, GOLD, TURQUOISE, CLAY, GOLD, LAPIS, GOLD];

/** The collar, on the chest's joint: lying over its shoulders, longest ahead. */
export const collar = (): Geometry => still({
  cols: 72, rows: 24, size: [1.2, 0.2], closed: true, hem: WHOLE, hole: NO_HOLES,
  at: (u, v, out) => {
    const turn = u * TURN, ahead = Math.max(0, Math.cos(turn));
    const [wide, deep] = [0.085 + v * 0.182, 0.088 + v * (0.095 + 0.012 * ahead)];
    const bead = 0.0045 * Math.abs(Math.sin(v * Math.PI * ROWS.length)) * (0.6 + 0.4 * Math.abs(Math.sin(u * Math.PI * 36)));
    out.set(Math.sin(turn) * (wide + bead), 0.268 - 0.075 * v ** 1.4 - 0.11 * ahead * v ** 1.2 + bead, Math.cos(turn) * (deep + bead) + 0.004);
  },
  tone: (u, v): Tone => {
    const row = Math.min(ROWS.length - 1, Math.floor(v * ROWS.length)), f = v * ROWS.length - row;
    return mixed([0.03, 0.02, 0.01], ROWS[row], 0.25 + 0.75 * smooth(0, 0.2, Math.min(f, 1 - f)) * (0.8 + 0.2 * Math.cos(u * TURN * 36)));
  },
});

/** The circlet, on the head's joint, its sun over its brow. */
export const circlet = (): Geometry => tinted(shapes.torus(0.118, 0.0115, 8, 36).rotateX(Math.PI / 2).scale(0.9, 1.5, 1.0), GOLD)
  .rotateX(-0.1).translate(0, 0.21, -0.012);
export const sun = (): Geometry => placed(tinted(shapes.cylinder(0.029, 0.033, 0.016, 20).rotateX(Math.PI / 2), GOLD), [0, 0.223, 0.111], [-0.25, 0, 0]);
export const gem = (): Geometry => placed(tinted(shapes.sphere(0.019, 14, 10).scale(1, 1, 0.6), TURQUOISE), [0, 0.225, 0.12], [-0.25, 0, 0]);
export const armBand = (): Geometry => tinted(shapes.torus(0.0645, 0.0115, 7, 24).rotateX(Math.PI / 2).scale(1, 1.8, 1), GOLD).translate(0.005, -0.165, 0.001);
export const belt = (): Geometry => tinted(shapes.torus(0.152, 0.016, 8, 40).rotateX(Math.PI / 2).scale(1, 1.5, 0.79), GOLD).translate(0, 0.045, 0);

/** The apron, on its own joint: a stiff tongue of lapis cloth edged with gold. */
export const apron = (): Geometry => still({
  cols: 14, rows: 18, size: [0.16, 0.36], hem: WHOLE, hole: NO_HOLES,
  at: (u, v, out) => {
    const x = (u * 2 - 1) * (0.055 + 0.045 * v);
    out.set(x, -0.36 * v - 0.03 * (1 - Math.abs(u * 2 - 1)) * v, 0.012 - x * x * 2.2 + 0.006 * Math.sin(v * 7));
  },
  tone: (u, v): Tone => {
    const edge = Math.min(u, 1 - u, (1 - v) * 1.6);
    if (edge < 0.09) return GOLD;
    return Math.abs((v * 6) % 1 - 0.5) < 0.17 ? TURQUOISE : LAPIS;
  },
});

/** A loose end of linen `long` m, `wide` across, torn at its foot, hanging -y and trailing a little behind. */
export function looseEnd(long: number, wide: number, seed: number, from: Vec3Tuple = [0, 0, 0]): Geometry {
  return still({
    cols: 6, rows: 16, size: [wide, long], hem: tornHem(seed, 2, 0.12), hole: NO_HOLES,
    at: (u, v, out) => {
      const twist = 0.5 * Math.sin(v * 3 + seed), x = (u - 0.5) * wide * (1 - 0.2 * v);
      out.set(from[0] + x * Math.cos(twist) + 0.02 * Math.sin(v * 5 + seed), from[1] - long * v, from[2] + x * Math.sin(twist) - 0.02 * Math.sin(v * 6 + seed) - 0.05 * v);
    },
    tone: (u, v): Tone => mixed(u < 0.1 || u > 0.9 ? GRIMY : mixed(PALE, LINEN, 0.5 + 0.5 * Math.sin(v * 9 + seed)), GRIMY, v * v * 0.5),
  });
}
