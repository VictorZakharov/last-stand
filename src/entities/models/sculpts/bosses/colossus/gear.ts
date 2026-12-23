// What the Hollow Colossus wears (m, before its scale): forged lames over its left shoulder with two ivory spikes, a
// strap across its chest through an iron ring, a belt with an amethyst in its buckle, chains and iron tassets hung from
// it, and shackles rimmed in bronze.
import { mergeGeometries, Vec3, type Geometry } from '../../../../../engine/api/index.ts';
import * as shapes from '../../../../../engine/api/shapes/index.ts';
import type { Tone } from '../../../form/bodyForm';
import { crystals } from '../../../form/crystals';
import { chain, hungBetween, lame, plate, rivet, together, type Lame } from '../../../form/forged';
import { met, strapped, type Strap } from '../../../form/laid';
import { placed, tinted } from '../../../form/pieces';
import { spikes } from '../../../form/spikes';
import { lathe } from '../../../shapes';
import type { Field } from '../../../surfaceNets';
import { AMETHYST, BRONZE, HORN, IRON, LEATHER, STITCH, WORN } from './tones';

/** The pauldron (its left shoulder's space): a cap and two plates fanned out from under it down the arm, each tilted
 *  further out than the one over it. */
export function pauldron(): Geometry {
  const plates: [out: number, up: number, tilt: number, plate: Lame][] = [
    [0.03, 0.045, -0.24, { half: [0.27, 0.25, 0.276], high: 0.03, low: 0.84, dip: 0.34,
        round: 2.5, flare: 0.03, rivets: 6 }],
    [0.05, -0.03, -0.36, { half: [0.262, 0.252, 0.264], high: 0.66, low: 0.86, dip: 0.36,
        round: 1.8, flare: 0.026, rivets: 5 }],
    [0.064, -0.105, -0.48, { half: [0.25, 0.254, 0.25], high: 0.66, low: 0.86, dip: 0.36,
        round: 1.7, flare: 0.024, rivets: 5 }],
  ];
  return together(plates.map(([out, up, tilt, plate]) =>
    placed(lame(plate, IRON, WORN, 0.0095), [out, up, 0], [0, 0, tilt])));
}
export const shoulderSpikes = (): Geometry => spikes([
  { at: [0.045, 0.255, 0.05], way: [0.1, 1, 0.12], long: 0.21, r: 0.043, hook: [0.01, 0, -0.03], segments: 8, sides: 10, taper: 0.62 },
  { at: [0.105, 0.24, -0.09], way: [0.35, 1, -0.2], long: 0.16, r: 0.036, hook: [0.01, 0, -0.03], segments: 8, sides: 10, taper: 0.62 },
], ...HORN);

const hide = (u: number, v: number): Tone => (v === 0 || v === 1 ? STITCH : LEATHER)
  .map((share) => share * (0.86 + 0.28 * Math.abs(Math.sin(u * 37)))) as Tone;

export const belt = (body: Field, y: number, hung: (y: number) => [number, number][]): Geometry => strapped(body, {
  middle: [0, y, 0], ahead: [0, 0, 1], up: [1, 0, 0], wide: 0.105, off: 0.034, reach: 0.6, cols: 52, taut: 9,
}, hide, hung);

/** the strap over its left shoulder and down to its right hip, `y` its middle's height */
const strapAt = (y: number): Strap => ({
  middle: [0.11, y, -0.02], ahead: [0, 0, 1], up: [0.5, 1, 0], wide: 0.092, off: 0.027, reach: 0.75, cols: 64, taut: 14,
});
export const strap = (body: Field, y: number, hung: (y: number) => [number, number][]): Geometry => strapped(body, strapAt(y), hide, hung);

/** The ring in the strap on its left breast, laid on `body`; in the chest's space (it stands at `chest`). */
export function strapRing(body: Field, y: number, chest: Vec3): Geometry {
  const strapped = strapAt(y);
  const up = new Vec3(...strapped.up).normalize();
  const middle = new Vec3(...strapped.middle).addScaledVector(up, 0.15);
  const on = met(body, middle.clone().add(new Vec3(0, 0, 0.7)), middle)!;
  const out = met(body, middle.clone().addScaledVector(up, 0.08).add(new Vec3(0, 0, 0.7)), middle.clone().addScaledVector(up, 0.08))!;
  const lean = Math.atan2(on.z - out.z, 0.08);
  const ring = tinted(shapes.torus(0.068, 0.0135, 8, 26), WORN);
  return placed(ring, [on.x - chest.x, on.y - chest.y, on.z - chest.z + 0.034], [-lean, 0.25, 0]);
}

/** The belt's buckle: a round boss, an amethyst set in it. */
export const buckle = (z: number): Geometry => together([
  tinted(lathe([[0.086, 0], [0.09, 0.012], [0.082, 0.024], [0.068, 0.02], [0.05, 0.016], [0.042, 0.024], [0.034, 0.018], [0.001, 0.016]], 26), IRON),
  tinted(shapes.torus(0.0765, 0.0085, 6, 26).rotateX(Math.PI / 2).translate(0, 0.022, 0), WORN),
  tinted(shapes.torus(0.04, 0.0065, 6, 20).rotateX(Math.PI / 2).translate(0, 0.022, 0), WORN),
  ...[0, 1, 2, 3].map((k) => rivet(0.008, [Math.sin(k * Math.PI / 2) * 0.058, 0.018, Math.cos(k * Math.PI / 2) * 0.058], [0, 1, 0], WORN)),
]).rotateX(Math.PI / 2).translate(0, 0.0, z);
export const buckleGem = (z: number): Geometry => crystals([{ at: [0, 0, 0], way: [0, 0, 1], long: 0.03, r: 0.034, foot: 0.1, neck: 0.35 }], {
  ...AMETHYST, glow: [0.06, 0.24], seed: 4, sides: 8,
}).translate(0, 0, z + 0.01);

/** The tassets hung from under the belt before or behind it: `top` where they begin, `at` how far out
 *  (the hips' space). */
export function tassets(ahead: 1 | -1, top: number, at: number): Geometry {
  const tongue = (wide: number, long: number, x: number, out: number, turn: number): Geometry => {
    const half = wide / 2;
    const edge: [number, number][] = [[-half, 0], [-half * 0.94, -long * 0.8], [0, -long], [half * 0.94, -long * 0.8], [half, 0]];
    const iron = together([plate(edge, 0.016, 0.009, IRON, WORN), rivet(0.009, [0, -long * 0.8, 0.016], [0, 0, 1], WORN), rivet(0.009, [0, -0.06, 0.016], [0, 0, 1], WORN)]);
    return iron.rotateX(-0.07).rotateY(turn).translate(x, top, out);
  };
  const plates = [tongue(0.112, 0.33, 0, at, 0),
    ...[1, -1].map((side) => tongue(0.098, 0.25, side * 0.104, at - 0.02, side * 0.3))];
  return together(plates).rotateY(ahead > 0 ? 0 : Math.PI);
}

/** The chains swagged from the belt over its left hip (the hips' space). */
export const beltChains = (): Geometry => mergeGeometries([
  chain(hungBetween([0.17, 0.028, 0.236], [0.348, 0.028, 0.07], 0.15, [0.05, 0, 0.06]), 0.056, 0.0085, WORN),
  chain(hungBetween([0.17, 0.028, -0.236], [0.348, 0.028, 0.01], 0.16, [0.05, 0, -0.05]), 0.056, 0.0085, WORN),
])!;

/** The shackle on a forearm, `y` down its elbow's space, standing clear of its rock all round: an iron band with a
 *  bronze rim over it. */
export const shackle = (y: number): Geometry => together([
  tinted(lathe([[0.082, -0.036], [0.132, -0.042], [0.153, -0.05], [0.158, -0.042], [0.15, -0.032],
    [0.148, 0.03], [0.156, 0.038], [0.13, 0.042]], 26), IRON),
  tinted(lathe([[0.13, 0.036], [0.163, 0.036], [0.17, 0.047], [0.17, 0.06], [0.162, 0.07], [0.13, 0.07]], 26), BRONZE),
  ...[0.35, 1.4, 2.45, 3.5, 4.55, 5.6].map((turn) => rivet(0.0125, [Math.sin(turn) * 0.148, 0, Math.cos(turn) * 0.148], [Math.sin(turn), 0, Math.cos(turn)], WORN)),
]).scale(1.16, 1.1, 1.16).translate(0.014, y, 0.002);

/** The shackle's eye, its chain's first link through it. */
export const link = (turned: boolean): Geometry => (
  tinted(shapes.torus(0.034, 0.0115, 6, 12).scale(0.8, 1.42, 1), WORN).rotateY(turned ? Math.PI / 2 : 0).translate(0, -0.038, 0)
);
