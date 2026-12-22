// The Sporecaller's cloth: a long brown under-robe trailing to his feet, a rough over-robe open down its front with moss
// growing up from its torn hem, a wound sash, a ragged mantle in two layers, and wide sleeves.
import type { Geometry } from '../../../../engine/api/index.ts';
import type { Tone } from '../../form/bodyForm';
import { smooth, still, tornHem, type Sheet } from '../../form/cloth';
import { sprigs } from '../../form/moss';
import * as cut from '../../form/robes';
import { noise3 } from '../../shapes';
import { BROWN, MOSS, SPRIG_TIPS, UMBER } from './tones';

const { NO_HOLES: hole, WHOLE, mixed } = cut;
const patches = noise3(37);
/** cloth going from brown to moss where it's grown over: `grown` 0 to 1 */
const mossy = (cloth: Tone, u: number, v: number, grown: number): Tone => (
  mixed(cloth, MOSS, smooth(0.62, 0.3, patches(u * 9 + 3, v * 4 + 3, 2)) * grown)
);

const UNDER: cut.Skirt = { top: 0.155, foot: 0.295, long: 0.8, folds: 12, deep: 0.026, seed: 8 };
const OVER: cut.Skirt = { top: 0.172, foot: 0.375, long: 0.73, folds: 9, deep: 0.036, seed: 5, open: 0.34 };
/** the over-robe's own surface, for what grows on it */
export const overLie = cut.skirtLie(OVER);
const overTorn = tornHem(6, 9, 0.2);
const overHem = (u: number): number => overTorn(u) * (0.8 + 0.2 * smooth(0, 0.2, Math.min(u, 1 - u)));

export const underSkirt = (): Geometry => still({
  cols: 60, rows: 9, at: cut.skirtLie(UNDER), hem: tornHem(3, 21, 0.05), hole, size: [1.6, 0.8], closed: true,
  tone: (u, v) => mixed(BROWN, UMBER, smooth(0.5, 1, v) * 0.6 + 0.3 * patches(u * 7 + 2, v * 3 + 2, 5)),
});
const OVER_SHEET: Omit<Sheet, 'hung'> = {
  cols: 60, rows: 9, at: overLie, hem: overHem, hole, size: [1.8, 0.73],
  tone: (u, v) => mossy(BROWN, u, v, 0.25 + 0.75 * smooth(0.35, 0.85, v)),
};
export const overSkirt = (): Geometry => still(OVER_SHEET);

/** Moss grown on the lower part of `sheet`, from `from` of the way down it. */
function mossOn(sheet: Omit<Sheet, 'hung'>, from: number, count: number, seed: number): Geometry {
  const band = still({
    ...sheet, cols: 48, rows: 4, hole: (u, v) => patches(u * 9 + 3, (from + v * (1 - from)) * 4 + 3, 2) > 0.52,
    at: (u, v, out) => sheet.at(u, (from + v * (1 - from)) * sheet.hem(u), out), hem: WHOLE,
  });
  return sprigs(band, { count, long: 0.021, wide: 0.0072, stand: 0.45, root: [0.05, 0.06, 0.014], tips: SPRIG_TIPS, seed });
}
export const skirtMoss = (): Geometry => mossOn(OVER_SHEET, 0.45, 1000, 9);

export const bodice = (waistY: number, chestY: number): Geometry => cut.bodice({
  shape: [
    [0.7, 0.158, 0.138], [0.78, 0.152, 0.132], [0.88, 0.152, 0.13], [0.98, 0.16, 0.126], [1.07, 0.172, 0.128],
    [1.14, 0.166, 0.118], [1.2, 0.12, 0.096], [1.26, 0.07, 0.068],
  ],
  waistY, chestY, sash: { top: 0.98, turns: 13 }, tone: (y) => (y < 0.96 ? UMBER : BROWN),
});

const MANTLE: cut.Mantle = {
  line: [[0.075, 0.262], [0.13, 0.248], [0.205, 0.226], [0.276, 0.18], [0.312, 0.085], [0.33, -0.02], [0.345, -0.1]],
  folds: 9, deep: 0.024, dips: [0.05, 0.05], round: 0.64,
};
/** the mantle's own surface, for the shelf fungi that grow on it */
export const mantleLie = cut.mantleLie(MANTLE);
/** its edge drawn up before each shoulder, where his arms come out from under it */
const raised = (u: number): number => Math.exp(-(((Math.min(u, 1 - u) * Math.PI * 2 - 0.95) / 0.42) ** 2));
const [upperTorn, lowerTorn] = [tornHem(14, 11, 0.13), tornHem(21, 13, 0.2)];
const UPPER: Omit<Sheet, 'hung'> = {
  cols: 48, rows: 8, at: mantleLie, hem: (u) => upperTorn(u) * 0.94 - 0.24 * raised(u), hole, size: [1.5, 0.45],
  // (its torn edge frayed pale)
  tone: (u, v) => mixed(mossy(BROWN, u, v + 7, 0.85), [0.2, 0.125, 0.06], smooth(0.8, 0.95, v) * 0.6),
};
export const mantle = (): Geometry => still(UPPER);
export const underMantle = (): Geometry => still({
  ...UPPER, rows: 6, at: cut.mantleLie({ ...MANTLE, under: 0.06 }), hem: (u) => lowerTorn(u) - 0.3 * raised(u), tone: (u, v) => mossy(UMBER, u, v + 3, 0.5),
});
export const mantleMoss = (): Geometry => mossOn(UPPER, 0.35, 760, 4);
/** his cowl, rolled round his neck */
export const cowl = (): Geometry => still({
  cols: 26, rows: 7, hem: WHOLE, hole, size: [0.7, 0.2], closed: true, tone: (u, v) => mossy(BROWN, u, v + 1, 0.7),
  at: (u, v, out) => {
    const turn = u * Math.PI * 2;
    const roll = v * Math.PI * 1.5 - 0.5;
    const r = 0.094 + 0.03 * Math.sin(roll) + 0.006 * Math.sin(turn * 3 + v * 5);
    out.set(Math.sin(turn) * r, 0.262 + 0.032 * Math.cos(roll) - 0.03 * Math.cos(turn), Math.cos(turn) * r * 0.92 - 0.004);
  },
});

const SLEEVE: cut.Sleeve = { upper: 0.074, fore: 0.066, bell: 0.04, hang: 0.12 };
export const sleeve = (arm: cut.Arm, side: 1 | -1): Geometry => cut.sleeve(arm, SLEEVE, side, {
  tone: (u, v) => mossy(BROWN, u, v + 5, 0.35 + 0.5 * v),
});
