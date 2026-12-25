// The Sandnip's head: broad and low, a digger's toothed shovel for a brow, two great round eyes under it at its sides, a
// small glad mouth between a pair of nippers, a forked horn and two fans of feelers. On the head's joint (m), +z ahead.
import { mergeGeometries, Vec3, type Geometry, type Vec3Tuple } from '../../../../engine/api/index.ts';
import type { BodyForm } from '../../form/bodyForm';
import { eyeball, eyeParts } from '../../form/eyes';
import { placed, tinted } from '../../form/pieces';
import { bothSides, spikes } from '../../form/spikes';
import { smoothed, strand } from '../../form/strand';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { taperTube } from '../../shapes';
import { BRONZE, DEEP, FACE, GOLD, HORN, INSIDE, SHELL } from './tones';

const EYE = { at: [0.082, 0.098, 0.062] as Vec3Tuple, turn: [-0.04, 0.24, 0] as Vec3Tuple, r: 0.052 };

export function headOf(form: BodyForm, j: Joints): void {
  const b = form.on(j.head, SHELL);
  b.hide(ellipsoid(0, 0.105, -0.012, 0.128, 0.082, 0.11), 0.02);
  b.in(FACE).hide(ellipsoid(0, 0.062, 0.04, 0.09, 0.056, 0.072), 0.014);
  // the shovel over its face, five blunt teeth along its edge
  b.in(SHELL).hide(ellipsoid(0, 0.142, 0.082, 0.078, 0.018, 0.058), 0.014);
  for (const x of [-0.056, -0.029, 0, 0.029, 0.056]) {
    b.in(GOLD).hide(ellipsoid(x, 0.139, 0.135 - (x * x) * 9, 0.0125, 0.01, 0.019), 0.005);
  }
  form.pair(j.head, j.head, (s) => {
    // each eye's socket, a lid over it, a cheek under it
    s.in(FACE).hide(ellipsoid(0.074, 0.092, 0.05, 0.058, 0.058, 0.05), 0.008);
    s.in(SHELL).hide(strand(smoothed([[0.036, 0.152, 0.095], [0.08, 0.158, 0.098], [0.125, 0.135, 0.06]], 3), [0.012, 0.015, 0.012]), 0.006);
    s.in(FACE).hide(ellipsoid(0.056, 0.036, 0.076, 0.026, 0.02, 0.024), 0.01);
    s.hide(strand(smoothed([[0.034, 0.066, 0.1], [0.082, 0.045, 0.1], [0.128, 0.07, 0.066]], 3), [0.009, 0.012, 0.01]), 0.006);
    s.cut(ellipsoid(...EYE.at, 0.0535, 0.0535, 0.0535), 0.003);
  });
  // its mouth, turned up at its ends
  b.cut(strand(smoothed([[-0.04, 0.054, 0.1], [0, 0.036, 0.122], [0.04, 0.054, 0.1]], 4), [0.007, 0.0115, 0.007]), 0.003);
  b.stain(strand([[-0.04, 0.054, 0.1], [0, 0.036, 0.12], [0.04, 0.054, 0.1]], [0.009, 0.0125, 0.009]), INSIDE, 0.002);
  b.stain(ellipsoid(0, 0.2, -0.03, 0.05, 0.05, 0.12), DEEP, 0.03);
}

export const eye = (): Geometry => placed(eyeball({
  r: EYE.r, iris: 0.86, pupil: 0.62, parts: eyeParts([1.0, 0.46, 0.05], 0.5, [0.8, 0.68, 0.46]), glint: 0.27,
}), EYE.at, EYE.turn);

/** Its nippers, on their own hinge. */
export const nippers = (): Geometry => spikes(bothSides([
  { at: [0.04, 0.004, 0.0], way: [0.6, -0.1, 1], long: 0.1, r: 0.0165, hook: [-0.075, 0.008, 0.0], sides: 8, segments: 10, taper: 0.7 },
  { at: [0.068, 0.0, 0.05], way: [-1, 0, 0.35], long: 0.026, r: 0.009, sides: 6, segments: 3, taper: 0.8 },
]), ...HORN);

/** Its horn, forked at its tip, and the spurs on its shield. */
export const horn = (): Geometry => spikes([
  { at: [0, 0.165, 0.045], way: [0, 1, 0.62], long: 0.17, r: 0.029, hook: [0, 0.012, -0.05], ridges: 5, depth: 0.08, sides: 10, segments: 14, taper: 0.42 },
  ...bothSides([{ at: [0.004, 0.278, 0.095], way: [0.62, 1, 0.12], long: 0.072, r: 0.0155, hook: [-0.006, 0.006, -0.012], sides: 8, segments: 7, taper: 0.75 }]),
], ...HORN);

/** Its feelers: a bent stalk each, three leaves fanned at its end. */
export function feelers(): Geometry {
  const parts: Geometry[] = [];
  for (const s of [1, -1]) {
    const at = (x: number, y: number, z: number): Vec3 => new Vec3(s * x, y, z);
    parts.push(tinted(taperTube([at(0.075, 0.15, 0.06), at(0.115, 0.21, 0.1), at(0.16, 0.225, 0.125)], () => 0.0068, 10, 6), BRONZE));
    for (const [y, z] of [[0.028, 0.002], [0.012, 0.022], [-0.008, 0.032]]) {
      parts.push(tinted(taperTube([at(0.158, 0.224, 0.124), at(0.185, 0.224 + y, 0.126 + z), at(0.207, 0.224 + y * 1.7, 0.126 + z * 1.5)],
        (t) => 0.006 + 0.0085 * Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.75), 8, 6), GOLD));
    }
  }
  return mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)))!;
}
