// The Rootmother's head (m, its joint's space, +z ahead): the top of her trunk, and a mother's face grown in its bark.
// A brow that is a roll of bark, two knot hollows with her sap's light in them and no eye in either, a ridge of wood for a
// nose, a mouth that is one long quiet fold between two others. Nothing of a person's skin: she is a tree with a face.
import type { Geometry, Vec3Tuple } from '../../../../../engine/api/index.ts';
import type { Brush, Tone } from '../../../form/bodyForm';
import { emberParts, eyeball } from '../../../form/eyes';
import { smoothed, strand } from '../../../form/strand';
import { ellipsoid } from '../../../sdf';
import { BARK, BARK_DARK, FACE, FACE_WORN, HIDE, HIDE_PALE, SAP, SAP_HOT } from './tones';

/** her left hollow's middle and its half sizes, and how it slants down to its outer end (rad) */
const HOLLOW = { at: [0.1, 0.168, 0.222] as Vec3Tuple, half: [0.068, 0.037, 0.07] as Vec3Tuple, slant: -0.16 };

/** the roots down her head's side from her crown to her neck (her left's): they frame her face as a veil would */
const VEIL: { points: Vec3Tuple[]; r: number; tone: Tone }[] = [
  { points: [[0.05, 0.56, 0.06], [0.12, 0.4, 0.17], [0.2, 0.24, 0.16], [0.225, 0.06, 0.115], [0.185, -0.12, 0.11],
    [0.15, -0.27, 0.05]], r: 0.047, tone: BARK },
  { points: [[0.08, 0.58, 0.0], [0.17, 0.42, 0.08], [0.245, 0.22, 0.065], [0.25, 0.0, 0.03], [0.2, -0.2, 0.04],
    [0.17, -0.4, 0.05]], r: 0.052, tone: HIDE },
  { points: [[0.07, 0.6, -0.08], [0.17, 0.44, -0.04], [0.25, 0.22, -0.05], [0.245, -0.02, -0.07], [0.2, -0.24, -0.05],
    [0.19, -0.42, -0.03]], r: 0.055, tone: BARK },
  { points: [[0.04, 0.6, -0.13], [0.11, 0.42, -0.17], [0.16, 0.18, -0.19], [0.15, -0.06, -0.18], [0.13, -0.3, -0.13]],
    r: 0.06, tone: HIDE },
];

/** Her head laid on its joint; `side` 1 or -1 lays what each side has of its own. */
export function headOf(b: Brush, side: 1 | -1): void {
  const line = (points: Vec3Tuple[], radii: number[], tone: Tone, blend: number): void => {
    const drawn = smoothed(points, 3);
    b.in(tone).hide(strand(drawn, drawn.map((_, k) => {
      const at = (k / (drawn.length - 1)) * (radii.length - 1);
      const from = Math.min(radii.length - 2, Math.floor(at));
      return radii[from] + (radii[from + 1] - radii[from]) * (at - from);
    })), blend);
  };
  if (side > 0) {
    // the top of her trunk, and the swelling in it her face is in
    b.in(BARK).hide(strand([[0, -0.36, -0.01], [0, -0.1, 0.0], [0, 0.2, -0.01], [0, 0.44, -0.03], [0, 0.56, -0.04]],
      [0.16, 0.172, 0.236, 0.196, 0.12]), 0.06);
    b.in(FACE).hide(ellipsoid(0, 0.12, 0.055, 0.178, 0.27, 0.175), 0.05);
    // her chin a burl, and her throat's two roots under it
    b.in(FACE).hide(ellipsoid(0, -0.128, 0.168, 0.058, 0.05, 0.055), 0.05);
    // her nose: one ridge of wood from between her brows, broad and soft at its foot
    line([[0, 0.29, 0.212], [0, 0.2, 0.238], [0, 0.12, 0.264], [0, 0.076, 0.276]], [0.023, 0.025, 0.031, 0.034],
      FACE_WORN, 0.03);
  }
  VEIL.forEach(({ points, r, tone }) => line(points, [r * 0.8, r, r * 1.05, r, r * 0.8], tone, 0.013));
  // her jaw, from under her ear round to her chin, clear over her throat
  line([[0.0, -0.172, 0.15], [0.06, -0.158, 0.142], [0.12, -0.112, 0.105], [0.165, -0.03, 0.05]],
    [0.036, 0.034, 0.031, 0.026], FACE, 0.022);
  // her nose's wing, her cheek a full swelling of the wood, and the fold from the one down round the other
  b.in(FACE).hide(ellipsoid(0.026, 0.066, 0.25, 0.022, 0.019, 0.027), 0.014);
  b.in(FACE_WORN).hide(ellipsoid(0.112, 0.06, 0.178, 0.068, 0.056, 0.05), 0.04);
  b.in(FACE).hide(ellipsoid(0.085, -0.03, 0.16, 0.07, 0.07, 0.055), 0.04);
  line([[0.05, 0.062, 0.24], [0.09, 0.026, 0.222], [0.12, -0.03, 0.186], [0.115, -0.09, 0.158], [0.07, -0.135, 0.17]],
    [0.007, 0.012, 0.013, 0.012, 0.008], FACE, 0.02);
  // her hollow: the bark gathered round it, opened, and dark within
  const { at, half, slant } = HOLLOW;
  b.in(FACE).hide(ellipsoid(at[0], at[1], at[2] - 0.045, 0.082, 0.056, 0.05), 0.022);
  const seat = b.placed(at, [0, 0.3, slant]);
  seat.cut(ellipsoid(0, 0, 0.012, ...half), 0.01);
  seat.stain(ellipsoid(0, 0, 0.0, half[0] * 1.06, half[1] * 1.12, half[2]), BARK_DARK, 0.01);
  // its lower lip, and its upper: a heavy lid of bark, low over it at its outer end
  line([[0.036, 0.15, 0.236], [0.072, 0.13, 0.243], [0.118, 0.124, 0.228], [0.16, 0.138, 0.182]],
    [0.009, 0.0135, 0.0145, 0.009], FACE_WORN, 0.009);
  line([[0.032, 0.172, 0.24], [0.066, 0.184, 0.254], [0.112, 0.18, 0.243], [0.154, 0.155, 0.202], [0.178, 0.126, 0.152]],
    [0.013, 0.021, 0.024, 0.023, 0.015], FACE, 0.009);
  // her brow, a roll of bark: its inner end high and its outer end down round the hollow (low between them, she frowned)
  line([[0.012, 0.258, 0.232], [0.06, 0.27, 0.238], [0.118, 0.26, 0.21], [0.172, 0.216, 0.158], [0.208, 0.146, 0.104],
    [0.212, 0.076, 0.078]], [0.021, 0.031, 0.034, 0.031, 0.025, 0.014], FACE_WORN, 0.011);
  // furrows over it, spreading up into her crown
  line([[0.0, 0.318, 0.2], [0.07, 0.33, 0.196], [0.145, 0.308, 0.146], [0.196, 0.25, 0.1]], [0.017, 0.022, 0.022, 0.014],
    HIDE, 0.011);
  line([[0.0, 0.37, 0.158], [0.055, 0.38, 0.152], [0.12, 0.366, 0.1]], [0.02, 0.023, 0.016], HIDE_PALE, 0.013);
  // her mouth: a long split in one swelling of the bark, turned up a little at its end (a fold over it and one under it
  // were a person's lips)
  b.in(FACE).hide(ellipsoid(0.03, -0.042, 0.178, 0.085, 0.052, 0.05), 0.03);
  const split = smoothed([[0, -0.045, 0.24], [0.034, -0.043, 0.234], [0.07, -0.034, 0.212], [0.106, -0.012, 0.182]] as Vec3Tuple[], 3);
  b.cut(strand(split, [0.0095, 0.0095, 0.006]), 0.006);
  b.stain(strand(split, [0.017, 0.015, 0.011]), BARK_DARK, 0.007);
}

/** The light in her left hollow, on the head's joint: her sap's, hottest in its middle, no pupil in it. */
export function eye(): Geometry {
  const { at, half, slant } = HOLLOW;
  const light = eyeball({ r: 1, iris: 0.5, pupil: 0.2, glint: 0, parts: emberParts(SAP_HOT, SAP) });
  return light.scale(half[0] * 0.84, half[1] * 0.86, 0.014).rotateZ(slant).rotateY(0.3).translate(at[0], at[1], at[2] - 0.034);
}
