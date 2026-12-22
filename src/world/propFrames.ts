// What a prop stands on, said as a joiner says it: four legs under its top, how far in, how wide they splay, and the
// stretchers between them (`propRows.ts`). Each stretcher's ends are read off the legs at its height, so a top raised or
// a leg splayed wider carries them with it: typed as points, each moved alone.
import type { Row } from './propRows.ts';

/** Four legs, one in each quarter: where each goes into the top (`in`: x, z from the prop's middle), how high the top's
 *  underside is, how far each leans out from the middle as it comes down (rad), and how thick it is: round (its radius at
 *  foot and top) or square (its side). `into`: how far it goes up into the top. */
export interface Legs {
  under: number;
  in: readonly [number, number];
  splay?: number;
  round?: readonly [number, number];
  square?: number;
  into?: number;
  wood?: string;
}

/** The middle of the leg in the prop's +x +z quarter at `y`. */
export function legAt({ under, in: [x, z], splay = 0 }: Legs, y: number): [number, number, number] {
  const out = 1 + (under - y) * Math.tan(splay) / Math.hypot(x, z);
  return [x * out, y, z * out];
}

/** The four legs; `wedged`: each leg's tenon shows on the seat's top at that height, its end grain. */
export function legRows(legs: Legs, wedged?: number): Row[] {
  const { under, square, round = [0.02, 0.02], into = 0, wood } = legs;
  if (square) return [{ size: [square, under, square], at: [legs.in[0], 0, legs.in[1]], role: 'leg', mirror: 'xz', wood }];
  const rows: Row[] = [
    { from: legAt(legs, 0), to: legAt(legs, under + into), r: round, sides: ROD_SIDES, open: true, role: 'leg', mirror: 'xz', wood },
  ];
  if (wedged !== undefined) {
    const [x, , z] = legAt(legs, under);
    rows.push({ disc: round[1] * 0.8, at: [x, wedged + 0.0005, z], sides: ROD_SIDES, role: 'rail', mirror: 'xz', wood });
  }
  return rows;
}

/** a leg's and a stretcher's sides round */
const ROD_SIDES = 6;

/** Stretchers between the legs, `r` round: the pair along x at `alongX` of the legs' height, the pair along z at
 *  `alongZ` (two heights, so no two meet in a leg at one point). */
export function stretcherRows(legs: Legs, r: number, alongX: number, alongZ: number): Row[] {
  const [x, low, z] = legAt(legs, legs.under * alongX);
  const [across, high, deep] = legAt(legs, legs.under * alongZ);
  const rod = { r, sides: ROD_SIDES, open: true, role: 'rail', wood: legs.wood } as const;
  return [
    { ...rod, from: [x, low, z], to: [-x, low, z], mirror: 'z' },
    { ...rod, from: [across, high, deep], to: [across, high, -deep], mirror: 'x' },
  ];
}

/** A hoop through the legs at `y`, where feet rest. */
export function footRing(legs: Legs, y: number, thick: number): Row {
  const [x, , z] = legAt(legs, y);
  return { ring: Math.hypot(x, z), thick, at: [0, y, 0], sides: [4, 16], role: 'rail', wood: legs.wood };
}
