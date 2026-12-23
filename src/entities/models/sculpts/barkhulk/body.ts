// The Barkhide Hulk's body (m, before its scale): a giant grown of great roots wound round one another, thick as trunks at
// its legs, a barrel of them for a chest with a hollow its sap glows in, arms to its knees and hands as big as its head.
import type { Node, Vec3Tuple } from '../../../../engine/api/index.ts';
import { BodyForm, type Brush } from '../../form/bodyForm';
import { smoothed, strand } from '../../form/strand';
import { basket, braid, wound } from '../../form/braid';
import { toe } from '../../form/digits';
import { looseHand } from '../../form/hands';
import { atRest } from '../../form/pieces';
import { mixed } from '../../form/robes';
import type { Joints } from '../../rig';
import { ellipsoid, type Shape } from '../../sdf';
import { noise3 } from '../../shapes';
import { headOf } from './head';
import { DARK, INSIDE, LICHEN, MOSS, NAIL, PALE, ROOTS, WOOD } from './tones';

const wind = (b: Brush, strands: Shape[], blend = 0.0035): void => wound(b, strands, ROOTS, blend);

/** the hollow its sap glows in, in its chest's space: its middle and its half sizes */
export const HOLLOW = { at: [0, -0.06, 0.215] as Vec3Tuple, half: [0.092, 0.125, 0.09] as Vec3Tuple };

/** What a giant of roots has of its own: its head, the hollow in its chest, and its feet. */
export interface TreeLook {
  head(form: BodyForm, j: Joints): void;
  hollow(form: BodyForm, j: Joints): void;
  foot(b: Brush): void;
  trueSize?: boolean;
}

function trunk(form: BodyForm, j: Joints): void {
  const hips = form.on(j.hips, WOOD).hide(ellipsoid(0, 0.02, 0, 0.215, 0.14, 0.165), 0.03);
  wind(hips, basket([0, 0.03, 0], [0.275, 0.2, 0.22], { count: 11, turns: 0.32, low: -0.85, high: 0.9, r: 0.046 }));
  const spine = form.on(j.spine, WOOD).hide(ellipsoid(0, 0.14, 0, 0.205, 0.21, 0.16), 0.03);
  wind(spine, basket([0, 0.13, 0], [0.285, 0.26, 0.225], { count: 11, turns: 0.38, low: -0.8, high: 0.8, r: 0.045, from: 0.03 }));
  const chest = form.on(j.chest, WOOD).hide(ellipsoid(0, 0.1, -0.04, 0.305, 0.235, 0.19), 0.04);
  wind(chest, basket([0, 0.1, -0.035], [0.375, 0.29, 0.27], { count: 13, turns: 0.42, low: -0.85, high: 0.92, r: 0.056 }));
  form.pair(j.chest, j.chest, (b) => {
    wind(b, [
      // over its shoulders, and down across its breast to its side
      strand(smoothed([[0.02, 0.35, 0.05], [0.2, 0.32, 0.09], [0.38, 0.22, 0.04]], 3), [0.062, 0.078]),
      strand(smoothed([[0.03, 0.34, -0.14], [0.2, 0.31, -0.16], [0.37, 0.2, -0.07]], 3), [0.07, 0.078]),
      strand(smoothed([[0.34, 0.2, 0.11], [0.22, 0.12, 0.215], [0.1, 0.08, 0.245]], 3), [0.062, 0.036]),
      strand(smoothed([[0.36, 0.1, 0.06], [0.26, 0.0, 0.185], [0.12, -0.12, 0.225], [0.03, -0.2, 0.205]], 3), [0.052, 0.034]),
      strand(smoothed([[0.3, 0.2, -0.17], [0.14, 0.06, -0.27], [-0.02, -0.12, -0.24]], 3), [0.056, 0.042]),
    ], 0.012);
  }, WOOD);
  form.on(j.neck, WOOD).hide(strand([[0, -0.08, -0.16], [0, 0.03, -0.02]], [0.16, 0.13]), 0.05);
}

function hollowOf(form: BodyForm, j: Joints): void {
  form.pair(j.chest, j.chest, (b) => {
    // its lips
    b.in(PALE).hide(strand(smoothed([[0, 0.047, 0.232], [0.07, 0.015, 0.232], [0.098, -0.082, 0.222], [0.07, -0.182, 0.205], [0, -0.212, 0.198]], 4), [0.021, 0.027]), 0.012);
  }, WOOD);
  form.on(j.chest, WOOD).cut(ellipsoid(...HOLLOW.at, ...HOLLOW.half), 0.012)
    .stain(ellipsoid(0, HOLLOW.at[1], 0.14, 0.096, 0.131, 0.062), INSIDE, 0.012);
}

function arm(form: BodyForm, shoulder: Node, elbow: Node, hand: Node, side: 1 | -1): void {
  form.sided(shoulder, side, WOOD, (b) => {
    b.hide(ellipsoid(0, 0.0, 0, 0.13, 0.14, 0.135), 0.03).hide(strand([[0, 0, 0], [0.01, -0.4, 0]], [0.098, 0.078]), 0.02);
    wind(b, braid({ along: [[0, 0.07, 0], [0.018, -0.16, 0.0], [0.012, -0.42, 0]], radii: [0.16, 0.162, 0.128], count: 6, turns: 0.55, thick: 0.36 }));
  });
  form.sided(elbow, side, WOOD, (b) => {
    b.hide(ellipsoid(0.01, 0, -0.01, 0.118, 0.115, 0.115), 0.03).hide(strand([[0.012, 0, 0], [0, -0.4, 0]], [0.095, 0.066]), 0.02);
    wind(b, braid({ along: [[0.012, 0.03, 0], [0.024, -0.16, 0.012], [0, -0.42, 0]], radii: [0.13, 0.17, 0.112], count: 6, turns: 0.65, from: 0.1, thick: 0.36 }));
    // a knot on its forearm
    b.in(PALE).hide(ellipsoid(0.15, -0.15, 0.02, 0.03, 0.05, 0.042), 0.02).in(DARK).cut(ellipsoid(0.186, -0.15, 0.022, 0.014, 0.02, 0.017), 0.006);
  });
  form.sided(hand, side, WOOD, (b) => {
    // (its wrist, out of the roots of the forearm down into the palm: a step there read as a sleeve's end)
    b.hide(strand([[0, 0.09, 0], [0, 0.0, 0], [0, -0.075, 0.006]], [0.12, 0.104, 0.088]), 0.045);
    wind(b, [strand([[-0.05, 0.05, 0.04], [-0.03, -0.09, 0.052]], [0.03, 0.02]), strand([[0.05, 0.05, 0.04], [0.02, -0.1, 0.05]], [0.03, 0.02])], 0.01);
    looseHand(b.placed([0, 0.0, 0], [0, 1.15, 0], 2.85), { skin: WOOD, nail: NAIL, stout: 1.5, claw: { long: 0.013, r: 0.0065, drop: 0.001 } });
  });
}

function leg(form: BodyForm, thigh: Node, knee: Node, ankle: Node, side: 1 | -1, foot: TreeLook['foot']): void {
  form.sided(thigh, side, WOOD, (b) => {
    b.hide(strand([[0, 0, 0], [0.004, -0.4, 0]], [0.112, 0.09]), 0.02);
    wind(b, braid({ along: [[-0.01, 0.06, 0], [0.012, -0.17, 0.012], [0.004, -0.42, 0.006]], radii: [0.158, 0.17, 0.138], count: 7, turns: 0.48, thick: 0.33 }));
  });
  form.sided(knee, side, WOOD, (b) => {
    b.hide(ellipsoid(0, 0.0, 0.04, 0.105, 0.095, 0.09), 0.03).hide(strand([[0, 0, 0], [0, -0.38, 0]], [0.09, 0.088]), 0.02);
    wind(b, braid({ along: [[0.004, 0.04, 0.01], [0.008, -0.16, -0.012], [0, -0.38, 0]], radii: [0.138, 0.142, 0.125], count: 7, turns: 0.5, from: 0.15, thick: 0.33 }));
  });
  form.sided(ankle, side, WOOD, foot);
}

const TOES = { skin: WOOD, joint: PALE, nail: NAIL };
/** A foot of roots spreading into broad toes, its sole 10 cm under its joint. */
function footOf(b: Brush): void {
  b.hide(ellipsoid(0, -0.01, -0.015, 0.108, 0.1, 0.11), 0.03);
  for (const [x, ahead, r] of [[-0.108, 0.135, 0.033], [-0.03, 0.19, 0.036], [0.052, 0.185, 0.035], [0.13, 0.13, 0.032]]) {
    b.in(ROOTS[Math.round(ahead * 100) % 5]).hide(strand([[x * 0.6, 0.09, 0.03], [x * 0.9, 0.0, ahead * 0.55], [x, -0.05, ahead * 0.85]], [0.04, 0.038, 0.032]), 0.008);
    toe(b, { from: [x * 0.8, -0.04, ahead * 0.5], ball: [x, -0.062, ahead], long: 0.055, r, claw: { long: 0.02, r: 0.017, drop: 0.01 } }, TOES);
  }
  // one behind
  b.in(DARK).hide(strand([[0, 0.0, -0.05], [0.02, -0.06, -0.135], [0.03, -0.085, -0.18]], [0.055, 0.036, 0.016]), 0.02);
  b.cut(ellipsoid(0, -8.1, 0, 14, 8, 14), 0.004);
}

const HULK: TreeLook = { head: headOf, hollow: hollowOf, foot: footOf };

/** A giant of roots on the joints `j` (the Hulk; the Elder Thornheart, bosses/thornheart/body.ts). */
export function treeForm(j: Joints, bones: Node[], look: TreeLook = HULK): BodyForm {
  const form = new BodyForm(j.root, bones);
  form.size = 1.6;
  form.trueSize = look.trueSize ?? false;
  look.head(form, j);
  trunk(form, j);
  look.hollow(form, j);
  arm(form, j.shoulderL, j.elbowL, j.handL, 1);
  arm(form, j.shoulderR, j.elbowR, j.handR, -1);
  leg(form, j.thighL, j.kneeL, j.ankleL, 1, look.foot);
  leg(form, j.thighR, j.kneeR, j.ankleR, -1, look.foot);
  const coarse = noise3(41);
  const fine = noise3(59);
  const [head] = atRest(j.root, j.head);
  // (its bark ridged along the grain)
  form.lumps = (x, y, z) => (coarse(x * 15, y * 5, z * 15) - 0.5) * 0.011 + (fine(x * 44, y * 9, z * 44) - 0.5) * 0.0075;
  const [grown, crusted]: [Vec3Tuple, Vec3Tuple] = [[0, 1, 2].map((k) => MOSS[k] / WOOD[k]) as Vec3Tuple, [0, 1, 2].map((k) => LICHEN[k] / WOOD[k]) as Vec3Tuple];
  form.mottle = (x, y, z, out) => {
    const light = 0.7 + coarse(x * 9 + 9, y * 4, z * 9) * 0.5 + (fine(x * 40, y * 9 + 5, z * 40) - 0.5) * 0.5;
    // moss in patches, the most on its shoulders and its crown, lichen in small crusts
    // (his face kept clear of it)
    const face = z > head.z + 0.02 && y > head.y - 0.1 && y < head.y + 0.21 ? 0.6 : 0;
    const high = Math.max(0, Math.min(0.2, (y - (head.y - 0.28)) * 0.7)) - face;
    const moss = Math.max(0, Math.min(1, (coarse(x * 6 + 40, y * 6, z * 6) * 0.6 + fine(x * 24, y * 24, z * 24 + 9) * 0.3 + high - 0.56) * 9));
    const lichen = Math.max(0, Math.min(1, (coarse(x * 8 + 80, y * 8, z * 8) * 0.55 + fine(x * 34 + 3, y * 34, z * 34) * 0.42 - 0.66) * 14)) * (1 - moss);
    const tone = mixed(mixed([1, 1, 1], grown, moss * 0.8), crusted, lichen * 0.75);
    out.set(tone[0] * light, tone[1] * light, tone[2] * light);
  };
  form.mapped = (x, y, z) => [x * 0.9 + z * 0.7, y * 0.9 + z * 0.2];
  return form;
}
