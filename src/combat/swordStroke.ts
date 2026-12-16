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
  [0.00,   0,   0,   0,   0,   0,   0,   0, -14,  18,  41,  25, -85, -23, -25,   6],
  [0.26, -17,  10,   4,  10,  -6,  -4, -23, -23,  16,  17,  30, -56, -12, -23,  12],
  [0.44, -37,  14,   8,  15, -11,  -7, -36, -34,  17,   8,  35, -33,  -9, -23,  19],
  [0.57, -43,  14,   7,  17, -13,  -4, -34, -40,  10,   6,  39, -13,  -6, -23,  22],
  [0.68, -33,  12,   5,  16, -11,   6, -15, -41,  -4,   4,  43,   4,  -5, -24,  24],
  [0.84,  -9,   9,   2,  14,  -4,  19,   4, -35, -19,   0,  41,  15,  -4, -24,  24],
  [1.00,  15,   6,  -2,  11,   4,  26,  21, -26, -29,  -6,  36,  22,  -5, -24,  24],
  [1.19,  36,   3,  -5,   9,  10,  27,  30, -22, -40, -11,  32,  24,  -6, -24,  24],
  [1.39,  58,   0,  -9,   7,  15,  14,  35, -19, -49, -10,  28,  20,  -7, -24,  24],
  [1.55,  73,   2, -10,   7,  14,   0,  31, -18, -50,  -7,  35,  11,  -6, -23,  24],
  [1.74,  80,   5,  -6,   9,  11,  -8,  24, -13, -42,   5,  53, -11,  -7, -22,  23],
  [2.00,  69,   8,   0,  10,   7,  -8,  14, -10, -18,  26,  63, -45, -10, -22,  20],
];

// The crowded cut leaves the hand close to the body and carries it
// across the opening. No preliminary trip out to the far side.
const close = [
  [0.00,   0,   0,   0,   0,   0,   0,   0, -14,  18,  41,  25, -85, -23, -25,   6],
  [0.24, -11,   7,   3,   7,  -4,  -3, -18, -21,  16,  19,  31, -58, -11, -23,  11],
  [0.46, -23,  11,   5,  11,  -8,  -8, -27, -31,  12,  10,  42, -32,  -8, -23,  18],
  [0.63, -25,  12,   4,  13,  -9, -11, -24, -37,  14,   6,  56, -10,  -6, -24,  22],
  [0.79, -12,  10,   3,  13,  -5, -13,  -9, -39,  17,   3,  68,  13,  -5, -24,  24],
  [0.94,  10,   6,  -1,  11,   2, -16,   8, -35,  17,   0,  72,  30,  -4, -24,  24],
  [1.10,  33,   4,  -6,   8,   9, -17,  22, -30,   9,  -2,  70,  35,  -4, -24,  24],
  [1.35,  56,   1,  -8,   7,  13, -14,  33, -22, -16,   1,  60,  29,  -4, -24,  24],
  [1.56,  74,   2,  -6,   8,  12, -11,  31, -16, -34,   5,  60,  12,  -7, -23,  24],
  [2.00,  69,   8,   0,  10,   7,  -8,  14, -10, -18,  26,  63, -45, -10, -22,  20],
];

// The hand starts where the belt animation leaves it. The torso
// unwinds outwards, then follows the arm out to the open side.
const draw = [
  [0.00,  10,   4,   0,   8,   0, -10,   1, -56, -45,  18,  78,  53,  -3,  -5,   8],
  [0.23,  12,   6,   3,  10,   2, -12,  10, -48, -49,  17,  79,  69,  -8, -16,  18],
  [0.40,  12,   8,   4,  12,   4, -12,  17, -37, -47,  15,  84,  77, -12, -21,  22],
  [0.55,   8,  10,   5,  13,   5, -12,  20, -29, -44,  15,  80,  81, -15, -22,  23],
  [0.70,   1,  11,   3,  14,   4, -12,  18, -24, -43,  14,  73,  84, -17, -22,  24],
  [0.86, -10,   9,  -2,  14,  -3, -13,  12, -28, -43,  10,  62,  86, -19, -23,  24],
  [1.00, -21,   7,  -7,  13, -10, -14,   3, -36, -45,   6,  46,  80, -21, -24,  24],
  [1.16, -35,   4,  -9,  10, -14, -13,  -8, -40, -48,   0,  33,  65, -19, -24,  24],
  [1.34, -48,   2,  -6,   8, -16,  -9, -14, -46, -52, -10,  23,  43, -10, -23,  24],
  [1.53, -56,   3,  -2,   9, -15,  -6, -19, -51, -47, -17,  21,  23,  -7, -23,  24],
  [1.77, -54,   5,   0,  10, -10,  -3, -19, -42, -26, -22,  23,   5,  -4, -22,  24],
  [2.00, -37,   6,   0,  10,  -7,  -2, -11, -29,   0, -22,  25, -21,  -6, -22,  22],
];

const tracks = (poses: number[][]): Keys[] => poses[0].slice(1).map((_, i) => poses.map(row => [row[0], row[i + 1]] as const));
const open = tracks(rise), tight = tracks(close), opening = tracks(draw);

export type StrokeFrame = ReturnType<SwordStroke['at']>;
export class SwordStroke {
  // The actual unsolved prop endpoints, recorded by the rig before
  // surface separation. The contact test cannot earn travel from IK.
  readonly from = new Vec3();
  readonly to = new Vec3();
  constructor(readonly wind: number, readonly out: number, readonly gap: number, readonly fromDraw = false) {}

  // The held entry has already started to move on leaving the belt.
  get start() { return this.fromDraw ? 0.52 : 0.72; }

  at(t: number, reverse = false) {
    const beat = t <= this.wind ? Math.max(0, t / this.wind) : 1 + Math.min(1, (t - this.wind) / this.out);
    const b = reverse ? 2 - beat : beat;
    const crowd = Math.max(0, Math.min(1, (1.21 - this.gap) / 0.57));
    const values = this.fromDraw ? opening.map(track => curve(track, b)) : open.map((track, i) => {
      const a = curve(track, b);
      return a + (curve(tight[i], b) - a) * crowd;
    });
    const [turn, fold, bank, drop, side, depth, arm, z, x, y, elbow, roll, flex, radial, diagonal] = values;
    const reach = this.fromDraw ? Math.min(0.48, Math.max(-0.11, this.gap - 0.5)) : Math.max(-0.12, Math.min(0.28, this.gap - 1.26 + crowd * 0.57));
    return {
      plan: this, turn: turn * deg, fold: fold * deg, bank: bank * deg, arm: arm * deg,
      sink: drop / 100, shift: side / 100, lead: depth / 100 + reach * Math.sin(b * Math.PI / 2) ** 2,
      upper: rot(Z, z).multiply(rot(X, x)).multiply(rot(Y, y)), elbow: elbow * deg,
      palm: rot(Y, roll - 90).multiply(rot(X, flex)).multiply(rot(Z, radial)), cant: diagonal * deg,
    };
  }
}
