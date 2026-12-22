// What grows on the Mossback: cushions of moss over its hump, its shoulders and the small of its back, on its forearms
// and knees; ferns, stones and glowcaps out of them; and moss hanging from its jaw, its arms and under its belly.
import { mergeGeometries, type Geometry, type Node, type Vec3Tuple } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import { mulberry } from '../../../../util';
import { BodyForm, type Tone } from '../../form/bodyForm';
import type { Strand } from '../../form/moss';
import { placed, tinted } from '../../form/pieces';
import type { Joints } from '../../rig';
import { ellipsoid } from '../../sdf';
import { frond, lathe, noise3, organic } from '../../shapes';
import { FERN, MOSS, MOSS_TIPS, STONE } from './tones';

/** The cushions as a form of their own, laid over the hide. */
export function mossForm(j: Joints, joints: Node[]): BodyForm {
  const form = new BodyForm(j.root, joints);
  form.size = 2;
  form.darkest = 0.8;
  const random = mulberry(29);
  const tone = (): Tone => {
    const tip = MOSS_TIPS[Math.floor(random() * MOSS_TIPS.length)];
    return [0, 1, 2].map((axis) => MOSS[axis] * 0.75 + tip[axis] * 0.2) as Tone;
  };
  const chest = form.on(j.chest, MOSS);
  chest.hide(ellipsoid(0, 0.31, -0.13, 0.4, 0.235, 0.32), 0.05);
  chest.hide(ellipsoid(0, 0.1, -0.2, 0.29, 0.2, 0.14), 0.05);
  for (let i = 0; i < 6; i++) {
    const across = (i / 5 - 0.5) * 2;
    chest.in(tone()).hide(ellipsoid(across * 0.24, 0.08 + random() * 0.05, -0.3 + across * across * 0.08, 0.095, 0.085, 0.07), 0.022);
  }
  // cushions over the hump, in rings from its crown down
  for (const [ring, up, count] of [[0.12, 0.98, 4], [0.55, 0.78, 8], [0.86, 0.42, 11], [1.0, 0.02, 12]]) {
    for (let i = 0; i < count; i++) {
      const turn = ((i + random() * 0.6) / count) * Math.PI * 2;
      const at: Vec3Tuple = [Math.cos(turn) * ring * 0.385, 0.31 + up * 0.215 + (random() - 0.5) * 0.03, -0.13 + Math.sin(turn) * ring * 0.305];
      // (none over the face)
      if (at[2] > 0.0 && Math.abs(at[0]) < 0.25 && up < 0.6) continue;
      const r = 0.088 + random() * 0.05;
      chest.in(tone()).hide(ellipsoid(...at, r * 1.15, r * 0.85, r), 0.022);
    }
  }
  // its crown, down to the brow and round behind its ears
  const crown = form.on(j.head, MOSS);
  crown.hide(ellipsoid(0, 0.2, 0.0, 0.17, 0.075, 0.125), 0.05);
  for (let i = 0; i < 7; i++) {
    const across = (i / 6 - 0.5) * 2;
    crown.in(tone()).hide(ellipsoid(across * 0.15, 0.205 - across * across * 0.05, 0.085 - across * across * 0.1, 0.05, 0.036 + random() * 0.01, 0.042), 0.014);
  }
  const spine = form.on(j.spine, MOSS);
  spine.hide(ellipsoid(0, 0.17, -0.16, 0.24, 0.16, 0.15), 0.05);
  for (let i = 0; i < 7; i++) {
    const turn = Math.PI + (i / 6) * Math.PI;
    const r = 0.075 + random() * 0.03;
    spine.in(tone()).hide(ellipsoid(Math.cos(turn) * 0.19, 0.11 + random() * 0.12, -0.17 + Math.sin(turn) * 0.1, r * 1.2, r, r), 0.022);
  }
  form.pair(j.shoulderL, j.shoulderR, (s, side) => {
    const own = mulberry(side > 0 ? 5 : 11);
    s.hide(ellipsoid(0.03, 0.055, -0.01, 0.165, 0.135, 0.165), 0.05);
    for (let i = 0; i < 9; i++) {
      const turn = (i / 9) * Math.PI * 2;
      const r = 0.062 + own() * 0.035;
      s.in(tone()).hide(ellipsoid(0.045 + Math.cos(turn) * 0.125, 0.0 + own() * 0.09 - 0.03, Math.sin(turn) * 0.13, r, r * 1.1, r), 0.018);
    }
  }, MOSS);
  form.pair(j.elbowL, j.elbowR, (s) => {
    s.in(tone()).hide(ellipsoid(0.105, -0.1, -0.03, 0.04, 0.085, 0.06), 0.02).hide(ellipsoid(0.1, -0.19, -0.03, 0.034, 0.06, 0.045), 0.02);
  }, MOSS);
  form.pair(j.kneeL, j.kneeR, (s) => {
    s.in(tone()).hide(ellipsoid(0.005, 0.01, 0.112, 0.056, 0.055, 0.04), 0.02);
  }, MOSS);
  const lump = noise3(61);
  form.lumps = (x, y, z) => (lump(x * 17, y * 17, z * 17) - 0.5) * 0.034 + (lump(x * 44, y * 44, z * 44 + 7) - 0.5) * 0.016;
  form.mottle = (x, y, z, out) => {
    const patch = lump(x * 6 + 3, y * 6, z * 6);
    const light = 0.62 + patch * 0.8;
    out.set(light * (0.86 + patch * 0.4), light, light * 0.9);
  };
  return form;
}

/** Ferns out of the hump's crown, on the chest's joint. */
export function ferns(): Geometry {
  const random = mulberry(7);
  const fans = Array.from({ length: 7 }, (_, i) => {
    const turn = (i / 7) * Math.PI * 2 + random() * 0.4;
    const long = 0.32 + random() * 0.17;
    const own = tinted(frond(long, 7, 0.5, 60 + i), FERN.map((v) => v * (0.75 + random() * 0.6)) as Vec3Tuple);
    const lean = 0.25 + random() * 0.4;
    return placed(own.rotateX(lean), [0.03 + Math.sin(turn) * 0.05, 0.5, -0.17 + Math.cos(turn) * 0.05], [0, turn, 0]);
  });
  return mergeGeometries(fans.map((fan) => (fan.index ? fan.toNonIndexed() : fan)))!;
}

/** Weathered stones half sunk in it. */
export function stones(): Geometry {
  const list: [number, number, number, number][] = [
    [0.15, 0.545, -0.15, 0.085], [-0.13, 0.545, -0.2, 0.07], [0.02, 0.555, -0.03, 0.05], [0.06, 0.44, -0.44, 0.1], [0.35, 0.4, -0.12, 0.062], [-0.34, 0.41, -0.2, 0.058],
  ];
  return mergeGeometries(list.map(([x, y, z, r], i) => {
    const stone = organic(shapes.icosahedron(1, r > 0.07 ? 2 : 1), 0.16, 1.7, 40 + i).scale(r, r * 0.82, r * 0.95);
    return tinted(placed(stone.index ? stone.toNonIndexed() : stone, [x, y, z], [i, i * 2, 0]), STONE.map((v) => v * (0.8 + (i % 3) * 0.2)) as Vec3Tuple);
  }))!;
}

const CAPS: [number, number, number, number][] = [[-0.05, 0.3, -0.45, 0.05], [0.075, 0.25, -0.46, 0.042], [-0.13, 0.22, -0.43, 0.036], [0.0, 0.19, -0.46, 0.03], [0.14, 0.32, -0.42, 0.03]];

/** The glowcaps on its back (their caps) and their stems. */
export const caps = (): Geometry => mergeGeometries(CAPS.map(([x, y, z, r]) => {
  const cap = lathe([[0.001, 0.02 * r], [0.7 * r, -0.05 * r], [r, -0.02 * r], [0.92 * r, 0.16 * r], [0.55 * r, 0.4 * r], [0.001, 0.48 * r]], 12);
  return placed((cap.index ? cap.toNonIndexed() : cap), [x, y + r * 1.25, z - r * 0.7], [-0.25, 0, 0]);
}))!;
export const stems = (): Geometry => mergeGeometries(CAPS.map(([x, y, z, r]) => {
  const stem = shapes.cylinder(r * 0.17, r * 0.24, r * 1.6, 6).translate(0, r * 0.5, 0);
  return tinted(placed(stem.index ? stem.toNonIndexed() : stem, [x, y, z - r * 0.4], [-0.25, 0, 0]), [0.42, 0.4, 0.28]);
}))!;

const row = (count: number, at: (t: number, i: number) => Strand): Strand[] => Array.from({ length: count }, (_, i) => at(i / (count - 1), i));

/** Where moss hangs: a fringe on the hips, a tail of it on the back, off each forearm. */
export const HANGING = {
  hips: row(9, (t, i) => ({ from: [(t - 0.5) * 0.4, 0.045 + (t - 0.5) ** 2 * 0.12, 0.215 - (t - 0.5) ** 2 * 0.55], long: 0.12 + ((i * 5) % 4) * 0.035, out: [(t - 0.5) * 1.4, 0, 1], wide: 0.055 } as Strand)),
  // (its rear, the longest in the middle)
  seat: row(11, (t, i) => ({
    from: [(t - 0.5) * 0.46, 0.2 - (i % 3) * 0.025, -0.235 + (t - 0.5) ** 2 * 0.42], long: 0.36 + ((i * 5) % 4) * 0.03 - (t - 0.5) ** 2 * 0.3,
    out: [(t - 0.5) * 1.5, 0, -1], wide: 0.075,
  } as Strand)),
  back: row(7, (t, i) => ({ from: [(t - 0.5) * 0.3, 0.17, -0.43 + (t - 0.5) ** 2 * 0.3], long: 0.17 + ((i * 3) % 4) * 0.035, out: [(t - 0.5) * 0.8, 0, -1], wide: 0.06 } as Strand)),
  forearm: row(4, (t, i) => ({ from: [0.135 - Math.abs(t - 0.5) * 0.03, -0.12 - (i % 2) * 0.05, -0.07 + t * 0.08], long: 0.17 + (i % 3) * 0.03, out: [1, 0, -0.3 + t * 0.4], wide: 0.05 } as Strand)),
};

