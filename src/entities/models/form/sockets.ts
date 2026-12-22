// The skin round an eye: a deep dark socket with folds ringing it, and lids lying on the ball. A ball in a hole of its own
// size reads as a button: what makes it an eye is the dark round it and a lid's edge across it.
import type { Vec3Tuple } from '../../../engine/api/index.ts';
import { ellipsoid } from '../sdf';
import type { Brush, Tone } from './bodyForm';
import { smoothed, strand } from './strand';

/** Where an eye sits on its joint: its middle, its ball's radius (m), and how it's turned from looking ahead. */
export interface EyeSeat {
  at: Vec3Tuple;
  r: number;
  turn?: Vec3Tuple;
}

export interface Socket {
  /** the bowl's reach from the eye's middle (shares of its radius: across, up) */
  wide: [number, number];
  /** the folds round it: each a share of the radius past the bowl's edge, its thickness (m) and its tone */
  folds: [number, number, Tone][];
  inside: Tone;
  /** how far ahead of the eye's middle the face lies at a place across and up from it (m) */
  lie: (x: number, y: number) => number;
}

const AROUND = 14;

/** A socket cut in the face, dark inside, its folds laid round it. */
export function socket(b: Brush, { at, r, turn }: EyeSeat, { wide, folds, inside, lie }: Socket): void {
  const own = b.placed(at, turn);
  const [across, up] = [wide[0] * r, wide[1] * r];
  own.cut(ellipsoid(0, 0, r * 0.95, across, up, r * 1.7), r * 0.2);
  own.stain(ellipsoid(0, 0, r * 0.6, across * 1.05, up * 1.05, r * 1.7), inside, r * 0.22);
  for (const [past, thick, tone] of folds) {
    const line = Array.from({ length: AROUND + 1 }, (_, i): Vec3Tuple => {
      const round = (i / AROUND) * Math.PI * 2;
      const [x, y] = [Math.cos(round) * (across + past * r), Math.sin(round) * (up + past * r)];
      return [x, y, lie(x, y)];
    });
    own.in(tone).over(strand(line, [thick, thick]), thick * 0.7);
  }
}

export interface Lid {
  /** the height of its edge on the ball at a turn round it (rad: the turn is 0 ahead, more to its outer side) */
  edge: (round: number) => number;
  /** 1 the upper lid, -1 the lower */
  over: 1 | -1;
  tone: Tone;
  /** its thickness (m), and how many folds of it lie on the ball from the edge on */
  thick: number;
  rows: number;
  /** how far round the ball it goes to either side (rad) */
  reach?: number;
}

/** A lid lying on the ball, its edge the thickest. */
export function lid(b: Brush, { at, r, turn }: EyeSeat, { edge, over, tone, thick, rows, reach = 1.2 }: Lid): void {
  const own = b.placed(at, turn).in(tone);
  const off = r + thick * 0.5;
  for (let row = 0; row < rows; row++) {
    const line = [-1, -0.6, -0.2, 0.2, 0.6, 1].map((share): Vec3Tuple => {
      const round = share * reach;
      const up = edge(round) + (over * row * thick * 1.35) / off;
      return [Math.sin(round) * Math.cos(up) * off, Math.sin(up) * off, Math.cos(round) * Math.cos(up) * off];
    });
    own.over(strand(smoothed(line, 2), [thick, thick]), row ? thick * 0.7 : thick * 0.25);
  }
}
