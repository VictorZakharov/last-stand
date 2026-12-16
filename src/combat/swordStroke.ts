import { Quat, Vec3 } from '../engine/api/index.ts';
import { curve, type Keys } from '../entities/models/motion.ts';

export const STROKE_HZ = 240;
const deg = Math.PI / 180;
const X = new Vec3(1, 0, 0), Y = new Vec3(0, 1, 0), Z = new Vec3(0, 0, 1);
const rot = (axis: Vec3, angle: number) => new Quat().setFromAxisAngle(axis, angle * deg);

// One action from low carry. The torso leads the arm into the upswing.
// Time, body yaw/fold/bank, drop/side/depth in cm, free arm,
// upper Z/X/Y, elbow, forearm roll, wrist X/Z and palm diagonal.
const rise = [
  [0,     0,  0,  0,  0,  0,  0,   0, -14, 18, 41, 25,-85,-13,-25,  5],
  [0.27,-25, 10,  4, 11, -8, -6, -26, -22, 21, 13, 40,-70, -9,-25, 12],
  [0.50,-43, 14,  7, 17,-13, -8, -39, -28, 13,  0, 55,-46, -4,-26, 33],
  [0.70,-30, 11,  4, 15, -8,  0, -27, -34,  6, -2, 69,-20, -1,-27, 51],
  [0.83, -5,  8,  3, 12,  0, 19,  -6, -37,  0, -4, 84,  4,  0,-27, 52],
  [1.00,  6,  5,  0, 10,  5, 21,  10, -39,  2, -6, 95, 12,  0,-27, 52],
  [1.22, 17,  3, -3,  8,  9, 24,  24, -41,  6, -9,108, 22, -1,-27, 52],
  [1.37, 42,  0, -7,  5, 13,  7,  42, -41,  4, -8,114, 31, -2,-27, 52],
  [1.59, 80,  5,-10,  6, 15, -9,  51, -26, -9,  2,106, 18, -4,-27, 51],
  [1.78, 97, 10, -5,  8, 12,-10,  38, -13,-16, 26, 89,-14, -7,-26, 43],
  [2.00, 89, 12,  5, 12,  9,-10,  22,  -5,-10, 44, 71,-65,-11,-25, 25],
];

// The crowded cut leaves the hand close to the body and carries it
// across the opening. No preliminary trip out to the far side.
const close = [
  rise[0],
  [0.35,-11,  6,  2,  7, -4, -4, -10, -15, 14,  6, 45,-67, -8,-26, 22],
  [0.66,-17,  9,  3,  9, -6,-14, -15, -28, 27,-12, 92,-34, -4,-27, 47],
  [0.88, -10,  8,  0,  9, -5,-18,  -4, -28, 34,-10,106, -6,  0,-27, 52],
  [1.00,  2,  6, -1,  8,  0,-22,   4, -28, 37, -6,116,  4,  0,-27, 52],
  [1.17, 17,  2, -4,  7,  3,-24,  16, -27, 37,  1,125, 19, -1,-27, 52],
  [1.42, 40, -2, -7,  4,  8,-20,  33, -24, 24, 13,119, 28, -4,-27, 52],
  [1.73, 77,  2, -3,  6, 12,-11,  35, -15, 12, 22,101,  1, -7,-26, 43],
  rise[rise.length - 1],
];

const tracks = (poses: number[][]): Keys[] => poses[0].slice(1).map((_, i) => poses.map(row => [row[0], row[i + 1]] as const));
const open = tracks(rise), tight = tracks(close);

export type StrokeFrame = ReturnType<SwordStroke['at']>;
export class SwordStroke {
  // The actual unsolved prop endpoints, recorded by the rig before
  // surface separation. The contact test cannot earn travel from IK.
  readonly from = new Vec3();
  readonly to = new Vec3();
  constructor(readonly wind: number, readonly out: number, readonly gap: number, readonly lead = 0) {}

  at(t: number, reverse = false) {
    const beat = t <= this.wind ? Math.max(0, t / this.wind) : 1 + Math.min(1, (t - this.wind) / this.out);
    const b = reverse ? 2 - beat : beat;
    const crowd = Math.max(0, Math.min(1, (1.21 - this.gap) / 0.57));
    const values = open.map((track, i) => {
      const a = curve(track, b);
      const value = a + (curve(tight[i], b) - a) * crowd;
      if (!this.lead || i < 7 || b >= 0.88) return value;
      // Continue the same forearm movement the held draw has started.
      const fromDraw = curve(tight[i], 0.55 + b * (0.88 - 0.55) / 0.88);
      const join = Math.min(1, (0.88 - b) / 0.42);
      return value + (fromDraw - value) * this.lead * join * join * (3 - 2 * join);
    });
    const [turn, fold, bank, drop, side, depth, arm, z, x, y, elbow, roll, flex, radial, diagonal] = values;
    const reach = Math.max(-0.12, Math.min(0.28, this.gap - 1.26 + crowd * 0.57));
    return {
      plan: this, turn: turn * deg, fold: fold * deg, bank: bank * deg, arm: arm * deg,
      sink: drop / 100, shift: side / 100, lead: depth / 100 + reach * Math.sin(b * Math.PI / 2) ** 2,
      upper: rot(Z, z).multiply(rot(X, x)).multiply(rot(Y, y)), elbow: elbow * deg,
      palm: rot(Y, roll - 90).multiply(rot(X, flex)).multiply(rot(Z, radial)), cant: diagonal * deg,
    };
  }
}
