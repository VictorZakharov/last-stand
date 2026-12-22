// The Rift Witch's cloth: three torn skirts one over another, the outer open down its front; a bodice wound with a sash;
// a pointed mantle; bell sleeves hanging from her forearms; torn ribbons behind. The outer skirt, the mantle and the
// sleeves are edged with an embroidered band.
import type { Geometry } from '../../../../engine/api/index.ts';
import { frayed, smooth, still, tornHem } from '../../form/cloth';
import { noise3 } from '../../shapes';
import * as cut from '../../form/robes';
import type { Tone } from '../../form/bodyForm';
import { DEEP, MAGENTA, PLUM, SASH, STITCH, THREAD } from './tones';

const TURN = Math.PI * 2;
const { NO_HOLES: hole, mixed } = cut;
const stains = noise3(41);
/** `tone` worn dark in patches */
const worn = (tone: Tone, u: number, v: number): Tone => (
  mixed(tone, DEEP, smooth(0.42, 0.74, stains(Math.cos(u * TURN) * 2.4 + 9, Math.sin(u * TURN) * 2.4 + 9, v * 4.5)) * 0.75)
);

const UNDER: cut.Skirt = { top: 0.125, foot: 0.225, long: 1.24, folds: 9, deep: 0.022, seed: 8 };
const MIDDLE: cut.Skirt = { top: 0.142, foot: 0.258, long: 1.06, folds: 13, deep: 0.018, seed: 3 };
const OVER: cut.Skirt = { top: 0.155, foot: 0.345, long: 1.0, folds: 11, deep: 0.034, seed: 5, open: 0.36 };

export const underSkirt = (): Geometry => still({
  cols: 52, rows: 8, at: cut.skirtLie(UNDER), hem: tornHem(8, 13, 0.34), hole, size: [1.5, 1.2], tone: () => DEEP,
});
const middleLie = cut.skirtLie(MIDDLE);
export const middleSkirt = (): Geometry => still({
  cols: 70, rows: 9,
  // (drawn in under the outer skirt, whose folds go deeper than it stands off, but where it's open ahead)
  at: (u, v, out) => {
    middleLie(u, v, out);
    const under = 1 - 0.2 * smooth(0.06, 0.16, Math.min(u, 1 - u)) * smooth(0, 0.3, v);
    out.x *= under;
    out.z *= under;
  }, hem: tornHem(4, 11, 0.36), hole, size: [1.8, 1.06],
  tone: (u, v) => worn(MAGENTA, u, v),
});

/** The outer skirt's edge: rounded up to its opening ahead, longest at the back, its folds dipping. */
const overHem = (u: number): number => 0.66 + 0.34 * smooth(0, 0.26, Math.min(u, 1 - u)) + Math.sin(u * 21) * 0.025;
const overFray = frayed(6, 72, 0.075);
export const overSkirt = (): Geometry => still({
  cols: 72, rows: 9, at: cut.skirtLie(OVER), hem: (u) => overHem(u) + 0.03 - overFray(u), hole, size: [1.8, 1],
  tone: (u, v) => worn(PLUM, u, v),
});

export function skirtBands(): Geometry[] {
  const lie = cut.lifted(cut.skirtLie(OVER), 1.006);
  const hem = cut.plait(lie, { along: (u) => [0.004 + u * 0.992, overHem(u) * 0.9], high: 0.021, loops: 17, steps: 119, wide: 0.0036, tone: THREAD });
  const sides = [0.028, 0.972].map((across) => cut.plait(lie, {
    along: (u) => [across, 0.12 + u * (overHem(across) * 0.9 - 0.14)], high: 0, loops: 1, steps: 14, wide: 0.0032, tone: STITCH,
  }));
  return [hem, ...sides];
}

export const bodice = (waistY: number, chestY: number): Geometry => cut.bodice({
  shape: [
    [1.05, 0.128, 0.108], [1.12, 0.121, 0.1], [1.2, 0.121, 0.098], [1.3, 0.14, 0.108], [1.4, 0.172, 0.118],
    [1.48, 0.186, 0.112], [1.55, 0.14, 0.088], [1.63, 0.066, 0.062],
  ],
  waistY, chestY, sash: { top: 1.29, turns: 14, deep: 0.0105 }, tone: (y) => (y < 1.25 ? SASH : PLUM),
});

const MANTLE: cut.Mantle = {
  line: [[0.058, 0.262], [0.07, 0.286], [0.096, 0.288], [0.14, 0.27], [0.21, 0.25], [0.275, 0.21], [0.306, 0.12], [0.315, 0.015]],
  folds: 12, deep: 0.011, dips: [0.055, 0.1], round: 0.58,
};
/** its edge: scalloped, and drawn up before each shoulder, where her arms come out from under it */
const raised = (u: number): number => Math.exp(-(((Math.min(u, 1 - u) * TURN - 0.95) / 0.42) ** 2));
const mantleHem = (u: number): number => 0.95 + 0.05 * Math.cos(u * TURN * 8) - 0.3 * raised(u);
/** the mantle's own surface, for the beads lying on it */
export const mantleLie = cut.mantleLie(MANTLE);
const mantleFray = frayed(7, 64, 0.11);
export const mantle = (): Geometry => still({
  cols: 64, rows: 8, at: mantleLie, hem: (u) => mantleHem(u) + 0.03 - mantleFray(u), hole, size: [1.4, 0.4], closed: true,
  tone: (u, v) => worn(PLUM, u, v),
});
const torn = tornHem(12, 10, 0.16);
const underHem = (u: number): number => torn(u) - 0.36 * raised(u);
const underFray = frayed(8, 64, 0.1);
export const underMantle = (): Geometry => still({
  cols: 64, rows: 6, at: cut.mantleLie({ ...MANTLE, under: 0.06 }), hem: (u) => underHem(u) - underFray(u), hole, size: [1.4, 0.4],
  tone: (u, v) => worn(MAGENTA, u, v),
});
export const mantleBand = (): Geometry => cut.plait(cut.lifted(mantleLie, 1.008), {
  along: (u) => [u, 0.8 - 0.24 * raised(u)], high: 0.04, loops: 18, steps: 126, wide: 0.0034, tone: THREAD,
});

const SLEEVE: cut.Sleeve = { upper: 0.066, fore: 0.06, bell: 0.034, hang: 0.17, round: 0.75 };

/** The rolls of cloth round her neck, one lying in the other; and her sash, wound round her waist. */
export const collar = (): Geometry => cut.rolls([
  { wide: 0.078, deep: 0.067, y: 0.324, dip: 0.022, r: 0.0205, start: 2.6 },
  { wide: 0.108, deep: 0.093, y: 0.304, dip: 0.036, r: 0.0215, start: 3.4 },
], () => PLUM);
export const sash = (): Geometry => cut.rolls([
  { wide: 0.123, deep: 0.1, y: 0.205, dip: -0.012, r: 0.019, start: 1.2 }, { wide: 0.13, deep: 0.108, y: 0.172, dip: 0.016, r: 0.021, start: 2.8 },
  { wide: 0.138, deep: 0.116, y: 0.14, dip: -0.01, r: 0.021, start: 0.4 }, { wide: 0.145, deep: 0.123, y: 0.118, dip: 0.014, r: 0.019, start: 4 },
], (i) => (i % 2 ? SASH : mixed(SASH, MAGENTA, 0.5)));
export const sleeve = (arm: cut.Arm, side: 1 | -1): Geometry => (
  cut.sleeve(arm, SLEEVE, side, { tone: (_, v) => mixed(PLUM, MAGENTA, 0.25 + 0.2 * v) })
);
export const cuff = (arm: cut.Arm, side: 1 | -1): Geometry => cut.cuff(arm, SLEEVE, side, THREAD);

/** A torn ribbon hanging from its joint, twisting as it falls. */
export const ribbon = (long: number, seed: number): Geometry => still({
  cols: 4, rows: 10, hem: tornHem(seed, 2, 0.3), hole, size: [0.1, long], tone: () => (seed % 2 ? SASH : MAGENTA),
  at: (u, v, out) => {
    const twist = Math.sin(v * 3.2 + seed * 2) * 0.8;
    const across = (u - 0.5) * (0.11 - 0.02 * v);
    // (its top tucked in under her sash: it stood off her back as a blade)
    const tucked = smooth(0.22, 0, v);
    const aside = across * Math.sin(twist) * (1 - tucked) - 0.02 + 0.07 * tucked;
    out.set(across * Math.cos(twist) + Math.sin(v * 4 + seed) * 0.02, 0.07 - v * long, 0.05 * v + aside);
  },
});
