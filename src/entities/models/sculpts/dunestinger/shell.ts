// The Dunestinger's hard parts, each a piece on one joint: the beads of its tail with a pair of thorns on each, the sting
// at its end with the venom showing in it, its pincers' moving fingers and teeth, its small legs, thorns and nippers.
import { mergeGeometries, type Geometry, type Vec3Tuple } from '../../../../engine/api/index.ts';
import * as shapes from '../../../../engine/api/shapes/index.ts';
import type { Tone } from '../../form/bodyForm';
import { smooth, still } from '../../form/cloth';
import { mixed, NO_HOLES, WHOLE } from '../../form/robes';
import { bothSides, spikes } from '../../form/spikes';
import { LINKS } from './rig';
import { AMBER, DARK, HORN, JOINT, PALE_HORN, SHELL } from './tones';

const TURN = Math.PI * 2;
const flat = (parts: Geometry[]): Geometry => mergeGeometries(parts.map((part) => (part.index ? part.toNonIndexed() : part)))!;

/** A link of the tail from its joint back along -z: a flared bead of shell over a pale joint. */
export function link(i: number): Geometry {
  const long = LINKS[i], r = 0.112 - i * 0.0072;
  return still({
    cols: 22, rows: 14, size: [0.6, long], closed: true, hem: WHOLE, hole: NO_HOLES,
    at: (u, v, out) => {
      const turn = u * TURN;
      const round = r * (0.72 + 0.36 * smooth(0.02, 0.3, v) + 0.1 * smooth(0.4, 0.86, v) - 0.62 * smooth(0.87, 1, v));
      // (keeled down its back and flat below)
      const keel = 1 + 0.1 * Math.max(0, Math.cos(turn)) ** 6 - 0.12 * Math.max(0, -Math.cos(turn)) ** 2;
      out.set(Math.sin(turn) * round * 1.06, Math.cos(turn) * round * keel, 0.035 - (long + 0.045) * v);
    },
    tone: (u, v): Tone => {
      const below = smooth(-0.35, -0.75, Math.cos(u * TURN));
      const shell = mixed(mixed(JOINT, SHELL, smooth(0.08, 0.2, v)), DARK, smooth(0.72, 0.86, v) * 0.8);
      return mixed(shell, AMBER, below * 0.8);
    },
  });
}

/** The two thorns on a link's back. */
export function linkThorns(i: number): Geometry {
  const long = LINKS[i], r = 0.112 - i * 0.0072;
  return spikes(bothSides([{
    at: [r * 0.5, r * 0.84, -long * 0.66], way: [0.45, 1, -0.5], long: 0.082, r: 0.022, hook: [0, 0.0, -0.022], sides: 7, segments: 5, taper: 0.8,
  }]), ...HORN);
}

/** The bulb at its tail's end, from the last link's end back. */
export function bulb(): Geometry {
  const z = -LINKS[LINKS.length - 1];
  return still({
    cols: 24, rows: 16, size: [0.7, 0.3], closed: true, hem: WHOLE, hole: NO_HOLES,
    at: (u, v, out) => {
      const turn = u * TURN, r = 0.128 * Math.max(0.02, Math.sin(Math.PI * (0.1 + 0.86 * v))) ** 0.75;
      out.set(Math.sin(turn) * r, Math.cos(turn) * r * 0.98 - 0.02 * v, z + 0.02 - 0.27 * v);
    },
    tone: (_, v): Tone => mixed(AMBER, SHELL, smooth(0.1, 0.55, v)),
  });
}

/** The sting hooked down out of the bulb. */
export function stingHook(): Geometry {
  const z = -LINKS[LINKS.length - 1];
  return spikes([{
    at: [0, -0.01, z - 0.18], way: [0, 0.1, -1], long: 0.3, r: 0.066, sides: 12, segments: 18, taper: 0.7,
    path: [[0, 0.0, z - 0.17], [0, 0.012, z - 0.26], [0, -0.03, z - 0.34], [0, -0.13, z - 0.37]],
  }], SHELL, DARK);
}
/** The venom in it: a blister either side, and its drop on the sting's tip. */
export const venom = (): Geometry => {
  const z = -LINKS[LINKS.length - 1] - 0.115;
  return flat([
    ...[1, -1].map((s) => shapes.sphere(1, 14, 10).scale(0.04, 0.06, 0.075).translate(s * 0.103, 0.004, z)),
    shapes.sphere(1, 14, 10).scale(0.052, 0.03, 0.07).translate(0, 0.108, z),
    shapes.sphere(1, 10, 8).scale(0.017, 0.025, 0.017).translate(0, -0.15, z - 0.257),
  ]);
};

/** A pincer's moving finger (the left's), and the teeth along both. */
export const finger = (): Geometry => spikes([{
  at: [0, 0.03, 0], way: [-0.4, -1, 0], long: 0.36, r: 0.074, sides: 12, segments: 18, taper: 0.62,
  path: [[0.01, 0.05, 0], [-0.035, -0.08, 0], [-0.03, -0.2, 0], [0.045, -0.315, 0]],
}, ...[0, 1, 2].map((i) => ({
  at: [0.018 - i * 0.004, -0.1 - i * 0.055, 0] as Vec3Tuple, way: [1, -0.25, 0] as Vec3Tuple, long: 0.055 - i * 0.008, r: 0.022, sides: 7, segments: 4, taper: 0.7,
}))], SHELL, DARK);
export const palmTeeth = (): Geometry => spikes([0, 1, 2].map((i) => ({
  at: [0.066 + (i === 1 ? 0.008 : 0), -0.35 - i * 0.056, 0.004] as Vec3Tuple, way: [-1, -0.2, 0] as Vec3Tuple, long: 0.066 - i * 0.008, r: 0.024, sides: 7, segments: 4, taper: 0.7,
})), ...PALE_HORN);

/** A small leg, from its joint out, up and down to a point (the left's). */
export const smallLeg = (behind: number): Geometry => spikes([{
  at: [0, 0, 0], way: [1, 0, 0], long: 0.6, r: 0.046, sides: 8, segments: 24, taper: 0.62,
  path: [[0, 0, 0], [0.17, 0.09, behind * 0.05], [0.27, 0.06, behind * 0.09], [0.33, -0.12, behind * 0.13], [0.345, -0.32, behind * 0.16]],
}, { at: [0.25, 0.085, behind * 0.085], way: [0.4, 1, 0], long: 0.06, r: 0.018, sides: 6, segments: 3, taper: 0.8 }], AMBER, DARK);

/** Its nippers, on their own hinge. */
export const nippers = (): Geometry => spikes(bothSides([
  { at: [0.045, 0.0, 0.0], way: [0.35, -0.5, 1], long: 0.125, r: 0.03, hook: [-0.055, -0.02, 0], sides: 9, segments: 10, taper: 0.65 },
]), ...PALE_HORN);

/** The thorns on its shoulders, elbows and knees (the left's), and down its back. */
export const shoulderThorns = (): Geometry => spikes([
  { at: [0.4, 0.34, -0.02], way: [0.35, 1, -0.15], long: 0.17, r: 0.047, hook: [0.03, 0, -0.03], sides: 9, segments: 8, taper: 0.8 },
  { at: [0.52, 0.27, -0.01], way: [1, 0.6, -0.1], long: 0.13, r: 0.04, hook: [0, 0.03, -0.02], sides: 9, segments: 7, taper: 0.8 },
], ...HORN);
export const elbowThorn = (): Geometry => spikes([
  { at: [0.045, -0.14, -0.085], way: [0.4, 0.2, -1], long: 0.11, r: 0.034, hook: [0, 0.03, 0], sides: 8, segments: 6, taper: 0.8 },
], ...HORN);
export const kneeThorn = (): Geometry => spikes([
  { at: [0.0, 0.035, 0.095], way: [0, 0.65, 1], long: 0.085, r: 0.031, hook: [0, 0.02, 0], sides: 8, segments: 6, taper: 0.8 },
], ...HORN);
