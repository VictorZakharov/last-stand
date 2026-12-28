// The houses' plain furniture, each piece a table of its parts (world/propRows.ts): what's built, what keeps bodies off,
// where it's sat on and what's checked of it (world/propFaults.ts, `npm run lab:test`) all follow from these.
import type { Prop, Row } from '../world/propRows.ts';
import { footRing, legRows, stretcherRows, type Legs } from '../world/propFrames.ts';

/** a stool's top's radius (m), its thickness, and its chamfer underneath */
export const STOOL_R = 0.17;
const STOOL_THICK = 0.05, CHAMFER = 0.016;

/** A stool its top at `high`: four splayed legs wedged through a thick seat, four stretchers, and a foot ring at `ring`
 *  if it has one (a bar stool's). */
export function stoolProp(high: number, ring?: number): Prop {
  const under = high - STOOL_THICK;
  const legs: Legs = { under, in: [0.1 * Math.SQRT1_2, 0.1 * Math.SQRT1_2], splay: 0.14, round: [0.019, 0.024], into: 0.02, wood: 'frame' };
  return {
    texel: 0.5,
    rows: [
      { from: [0, under + CHAMFER, 0], to: [0, high, 0], r: STOOL_R, sides: 14, role: 'seat', wood: 'seat' },
      { from: [0, under, 0], to: [0, under + CHAMFER, 0], r: [STOOL_R - CHAMFER, STOOL_R], sides: 14, open: true, role: 'rail', wood: 'seat' },
      ...legRows(legs, high),
      ...stretcherRows(legs, 0.012, 0.26, 0.34),
      ...ring === undefined ? [] : [footRing(legs, ring, 0.012)],
    ],
  };
}

/** A trestle bench `w` long along x, as a joiner builds one (from play, "they will break on first day of service"):
 *  its two ends joined by a stretcher through them, wedged outside each, and an apron along each side under its top.
 *  Sat on along its top, either side, its ends' legs left out. */
export function benchProp(w: number): Prop {
  const end = w / 2 - 0.15;
  return {
    texel: 0.5,
    sat: { sit: 0.02, ends: 0.3 },
    rows: [
      { size: [w, 0.06, 0.32], at: [0, 0.42, 0], role: 'seat', wood: 'seat' },
      { size: [0.06, 0.42, 0.28], at: [end, 0, 0], role: 'leg', wood: 'frame', mirror: 'x' },
      { size: [0.03, 0.055, 0.025], at: [end + 0.045, 0.12, 0], role: 'rail', wood: 'frame', mirror: 'x' },
      { size: [w - 0.25, 0.06, 0.022], at: [0, 0.36, 0.13], role: 'rail', wood: 'frame', mirror: 'z' },
      { size: [end * 2 + 0.14, 0.07, 0.045], at: [0, 0.1, 0], role: 'rail', wood: 'frame' },
    ],
  };
}

/** A backed settle of the square's, sat on between its arms' posts. */
export const SETTLE: Prop = {
  texel: 0.85,
  sat: { sit: 0.15, ends: 0.33 },
  rows: [
    { size: [1.94, 0.09, 0.21], at: [0, 0.39, 0.115], role: 'seat' },
    { size: [1.94, 0.09, 0.23], at: [0, 0.39, -0.115], role: 'seat' },
    // (let into the arms' rails: 5 cm under them it touched nothing, `propFaults.ts`)
    { size: [1.6, 0.1, 0.12], at: [0, 0.215, 0], role: 'rail' },
    { size: [1.85, 0.18, 0.065], at: [0, 0.71, -0.23], role: 'back' },
    { size: [1.92, 0.075, 0.09], at: [0, 0.9045, -0.23], role: 'back' },
    { size: [0.12, 0.39, 0.12], at: [0.78, 0, 0.14], role: 'leg', mirror: 'x' },
    { size: [0.12, 1.02, 0.12], at: [0.78, 0, -0.29], role: 'leg', mirror: 'x' },
    { size: [0.15, 0.09, 0.55], at: [0.78, 0.3, -0.06], role: 'rail', mirror: 'x' },
    { size: [0.15, 0.05, 0.15], at: [0.78, 1.005, -0.29], role: 'leg', mirror: 'x' },
  ],
};

/** A table's four square legs and the two rails low between them, under a top `w` by `d` whose underside is `under`. */
const tableFrame = (w: number, d: number, under: number): Row[] => [
  ...legRows({ under, in: [w / 2 - 0.1, d / 2 - 0.1], square: 0.07, wood: 'timber' }),
  { size: [w - 0.24, 0.06, 0.04], at: [0, 0.2, d / 2 - 0.1], role: 'rail', mirror: 'z', wood: 'timber' },
];

/** A plain table (a desk), `w` by `d` and `high`. */
export const tableProp = (w: number, d: number, high: number): Prop => ({
  texel: 0.5,
  rows: [{ size: [w, 0.06, d], at: [0, high - 0.06, 0], role: 'rail', wood: 'oak' }, ...tableFrame(w, d, high - 0.06)],
});

/** The foot of a round table `w` across whose top ends at `high`. */
export const pedestalRows = (w: number, high: number): Row[] => [
  { from: [0, 0, 0], to: [0, high - 0.06, 0], r: [0.09, 0.07], sides: 10, role: 'leg', wood: 'timber' },
  { from: [0, 0, 0], to: [0, 0.06, 0], r: [w * 0.3, w * 0.25], sides: 14, role: 'leg', wood: 'timber' },
];

/** A plain round table, `w` across and `high`. */
export const roundTableProp = (w: number, high: number): Prop => ({
  texel: 0.5,
  rows: [
    { from: [0, high - 0.06, 0], to: [0, high, 0], r: w / 2, sides: 24, role: 'rail', wood: 'oak' },
    ...pedestalRows(w, high),
  ],
});

/** The tavern's long table: a framed panel worn pale by the tankards, strung with brass, over pegged aprons. Butt
 *  joints, including at each corner; the thin string is set into the panel. `worn`: how thick the panel lies. */
export function supperTableProp(w: number, d: number, high: number, worn: number): Prop {
  const lx = w / 2 - 0.1, lz = d / 2 - 0.1, laid = high - worn;
  const collar = (size: readonly [number, number, number], y: number, wood: string): Row =>
    ({ size, at: [lx, y, lz], role: 'rail', mirror: 'xz', wood });
  const peg = (y: number, out: number): Row =>
    ({ from: [lx, y, lz + out - 0.007], to: [lx, y, lz + out + 0.007], r: [0.013, 0.01], sides: 8, role: 'rail', mirror: 'xz', wood: 'brass' });
  return {
    texel: 0.5,
    rows: [
      { size: [w, 0.06, d], at: [0, laid - 0.06, 0], role: 'rail', wood: 'oak' },
      ...tableFrame(w, d, laid - 0.06),
      { size: [w - 0.12, worn, d - 0.12], at: [0, laid, 0], role: 'rail', casts: false, wood: 'top' },
      { size: [0.006, worn, d - 0.12], at: [w / 2 - 0.057, laid, 0], role: 'rail', mirror: 'x', casts: false, wood: 'brass' },
      { size: [w - 0.108, worn, 0.006], at: [0, laid, d / 2 - 0.057], role: 'rail', mirror: 'z', casts: false, wood: 'brass' },
      { size: [0.054, worn, d - 0.108], at: [w / 2 - 0.027, laid, 0], role: 'rail', mirror: 'x', casts: false, wood: 'band' },
      { size: [w, worn, 0.054], at: [0, laid, d / 2 - 0.027], role: 'rail', mirror: 'z', casts: false, wood: 'band' },
      { size: [0.045, 0.082, d - 0.27], at: [lx, high - 0.154, 0], role: 'rail', mirror: 'x', wood: 'panel' },
      { size: [w - 0.27, 0.082, 0.045], at: [0, high - 0.154, lz], role: 'rail', mirror: 'z', wood: 'panel' },
      { size: [0.054, 0.014, d - 0.27], at: [lx, high - 0.158, 0], role: 'rail', mirror: 'x', wood: 'band' },
      { size: [w - 0.27, 0.014, 0.054], at: [0, high - 0.158, lz], role: 'rail', mirror: 'z', wood: 'band' },
      collar([0.102, 0.075, 0.102], high - 0.759, 'band'),
      collar([0.09, 0.095, 0.09], high - 0.167, 'band'),
      collar([0.095, 0.009, 0.095], high - 0.152, 'brass'),
      collar([0.095, 0.009, 0.095], high - 0.103, 'brass'),
      peg(high - 0.12, 0.045),
      peg(high - 0.53, 0.035),
    ],
  };
}
