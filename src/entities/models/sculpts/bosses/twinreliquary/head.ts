// Reliquary's face: long and narrow, its crown drawn up and back, a sorrowful brow rising to the middle, hollow cheeks
// under small high cheekbones, a third socket sunk in its brow with a light deep in it, small even teeth, a thin
// circlet of bronze.
import { Vec3, type Geometry, type Vec3Tuple } from '../../../../../engine/api/index.ts';
import type { BoneFace } from '../../../form/boneFace';
import { hoop } from '../../../form/ropes';
import { lit } from './casket';
import * as tones from './tones';

const UPPER: Vec3Tuple[] = [
  [0, 0.0135, 0.0795], [0.0155, 0.014, 0.0755], [0.028, 0.0155, 0.0625], [0.0335, 0.0185, 0.042],
];
const LOWER: Vec3Tuple[] = [
  [0, -0.0075, 0.077], [0.015, -0.007, 0.073], [0.0275, -0.0055, 0.06], [0.033, -0.0015, 0.039],
];
const GUM: Vec3Tuple[] = UPPER.map(([x, y, z]) => [x, y + 0.0055, z - 0.0085]);
/** its cranium: the middle, and half its size */
const CROWN = { at: [0, 0.108, -0.018] as Vec3Tuple, half: [0.0715, 0.067, 0.095] as Vec3Tuple };

export const FACE: BoneFace = {
  size: 1.2, hinge: [0, 0.03, -0.018],
  swells: [
    [CROWN.at, CROWN.half, 0.01], [[0, 0.062, -0.036], [0.052, 0.038, 0.058], 0.022],
    [[0, 0.047, 0.033], [0.034, 0.042, 0.0415], 0.018], [[0, 0.0315, 0.0365], [0.0325, 0.021, 0.0425], 0.012],
  ],
  ridges: [[GUM, [0.0072, 0.0068], 0.011], [
    [[0, 0.1, 0.0735], [0, 0.082, 0.0785], [0, 0.066, 0.0815]], [0.0085, 0.0072, 0.0062], 0.012,
  ]],
  // (its cheekbone, the knob before its ear, the bone behind the socket's outer wall)
  sideSwells: [[[0.0555, 0.0755, 0.029], [0.0088, 0.02, 0.019], 0.009], [
    [0.0525, 0.0475, 0.0405], [0.0165, 0.0128, 0.019], 0.013,
  ], [[0.059, 0.046, -0.012], [0.0095, 0.011, 0.015], 0.012]],
  sideRidges: [
    [GUM, [0.0072, 0.0068], 0.011],
    // (its brow, highest by the middle and falling away outward; the socket's outer wall; the arch back to the ear)
    [[
      [0.0085, 0.099, 0.0765], [0.0155, 0.111, 0.0795], [0.03, 0.1115, 0.0765], [0.0475, 0.102, 0.066],
      [0.0615, 0.087, 0.048],
    ], [0.0062, 0.0076, 0.0084, 0.0082, 0.0076], 0.0095],
    [[[0.0615, 0.087, 0.048], [0.063, 0.07, 0.042], [0.0575, 0.056, 0.042]], [0.0076, 0.0068, 0.0082], 0.009],
    [[[0.057, 0.05, 0.034], [0.0655, 0.0505, 0.008], [0.0595, 0.048, -0.018]], [0.0084, 0.0062, 0.006], 0.008],
  ],
  hollows: [
    [[0.0565, 0.0215, 0.032], [0.0145, 0.018, 0.026], 0.013], [[0.0905, 0.09, 0.008], [0.0145, 0.024, 0.031], 0.016],
  ],
  orbit: { at: [0.0315, 0.0785, 0.045], turned: 0.32, half: [0.0208, 0.0216, 0.04], light: 0.0062, ahead: -0.012 },
  third: { at: [0, 0.1255, 0.053], turned: 0, half: [0.0118, 0.0125, 0.028], light: 0.005, ahead: 0.008 },
  nose: { edge: [
    [0.0018, 0.06], [0.005, 0.058], [0.0092, 0.0485], [0.0112, 0.041], [0.0095, 0.037], [0.0052, 0.037], [0.002, 0.041],
  ], middle: [0.0055, 0.0455] },
  cracks: [
    { line: [[0.017, 0.166], [0.0145, 0.1605], [0.018, 0.1555], [0.015, 0.15]], r: 0.0009 },
    { line: [[0.036, 0.139], [0.0335, 0.133], [0.0385, 0.128], [0.036, 0.121]], r: 0.0009 },
    { line: [[-0.031, 0.1405], [-0.0335, 0.134], [-0.0295, 0.1285]], r: 0.0008 },
  ],
  upper: UPPER, lower: LOWER,
  teeth: { count: 5, upper: [0.0122, 0.0165, 0.0095], lower: [0.0112, 0.0142, 0.009], back: 0.86, uneven: 0.07 },
  chin: [[[0, -0.0465, 0.0625], [0.019, 0.011, 0.0132], 0.012]],
  jawSwells: [],
  jawRidges: [
    [[
      ...LOWER.map(([x, y, z]): Vec3Tuple => [x, y - 0.0065, z - 0.004]), [0.0445, -0.003, 0.016],
    ], [0.0084, 0.008, 0.007], 0.006],
    [[
      [0, -0.0255, 0.0695], [0.017, -0.025, 0.065], [0.03, -0.021, 0.049], [0.043, -0.0135, 0.024],
      [0.0505, -0.006, 0.005],
    ], [0.0082, 0.008, 0.0072], 0.01],
    [[
      [0, -0.0435, 0.0655], [0.0165, -0.0425, 0.0605], [0.029, -0.035, 0.043], [0.042, -0.0235, 0.019],
      [0.0505, -0.0095, 0.0],
    ], [0.0084, 0.0082, 0.0074, 0.0072], 0.01],
    [[[0.0505, -0.009, 0.006], [0.0535, 0.01, -0.002], [0.0545, 0.03, -0.013]], [0.0088, 0.0084, 0.0074], 0.01],
    [[[0.05, -0.004, 0.017], [0.0515, 0.013, 0.012]], [0.007, 0.0052], 0.01],
  ],
  tones: {
    bone: tones.BONE, tooth: tones.TOOTH, socket: tones.SOCKET, dark: tones.DARK, crack: tones.CRACK, hot: tones.HOT,
    light: tones.COLD,
  },
};

/** The circlet round its brow, on the skull's joint, the face's space standing at `at`: a flat band, its edges
 *  raised. */
export function circlet(at: Vec3Tuple): Geometry {
  const { size } = FACE;
  const [middle, half] = [CROWN.at, CROWN.half];
  const steps = 26;
  const loop = Array.from({ length: steps }, (_, i) => {
    const turn = (i / steps) * Math.PI * 2;
    // (a little lower at the back than over the brow)
    const y = 0.1475 + 0.006 * Math.cos(turn);
    const round = Math.sqrt(1 - ((y - middle[1]) / half[1]) ** 2);
    const place = new Vec3(
      Math.sin(turn) * (half[0] * round + 0.0012), y, middle[2] + Math.cos(turn) * (half[2] * round + 0.0012)
    );
    return place.multiplyScalar(size).add(new Vec3(...at));
  });
  const [thick, high] = [0.003, 0.0066];
  // (leaning in with the crown, which draws in as it rises)
  const lean = (y: number): number => -y * 0.8;
  const profile: [number, number][] = [
    [-0.003 + lean(-high), -high], [thick + lean(-high), -high], [thick * 0.5 + lean(-high * 0.45), -high * 0.45],
    [thick * 0.5 + lean(high * 0.45), high * 0.45], [thick + lean(high), high], [-0.004 + lean(high), high],
  ];
  return lit(hoop(loop, profile, (face) => (face === 2 ? tones.BRONZE : tones.BRONZE_WORN)), 0);
}
