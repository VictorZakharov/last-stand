// One-handed opening cut in the travelling root frame. The hand and
// torso carry one rigid rotation. The lift joins the swing plane before
// release. After that only the sweep angle changes, even on a miss.
const keys = [
  // beat  turn  fold  bank  sink shift  lead     grip x y z      sweep lift   free arm
  [0.00,  0.00, 0.00, 0.00,0.00, 0.00, 0.00, -0.24,0.91,-0.15, -2.59,1.18,  0.00],
  [0.16, -0.22, 0.03,-0.03,0.03,-0.03,-0.03, -0.33,0.99,-0.14, -2.29,0.97, -0.13],
  [0.30, -0.48, 0.04,-0.08,0.07,-0.08,-0.06, -0.48,1.15,-0.09, -2.07,0.64, -0.24],
  [0.49, -0.72, 0.00,-0.13,0.11,-0.12,-0.08, -0.63,1.39, 0.03, -1.86,0.22, -0.33],
  [0.63, -0.58, 0.01,-0.09,0.10,-0.09,-0.05, -0.66,1.49, 0.24, -1.54,0.00, -0.30],
  [0.76, -0.32, 0.05,-0.01,0.08,-0.04,-0.02, -0.55,1.40, 0.36, -0.92,0.00, -0.20],
  [0.87, -0.06, 0.10, 0.07,0.07, 0.01, 0.02, -0.38,1.23, 0.40, -0.31,0.00, -0.03],
  [0.94,  0.09, 0.13, 0.11,0.08, 0.04, 0.03, -0.34,1.17, 0.38, -0.23,0.00,  0.07],
  [1.00,  0.23, 0.16, 0.15,0.09, 0.07, 0.04, -0.30,1.12, 0.42, -0.17,0.00,  0.17],
  [1.12,  0.46, 0.20, 0.20,0.12, 0.10, 0.05, -0.21,1.00, 0.52, -0.04,0.00,  0.33],
  [1.26,  0.65, 0.24, 0.21,0.15, 0.13, 0.04, -0.02,0.93, 0.51,  0.29,0.00,  0.45],
  [1.46,  0.93, 0.28, 0.18,0.17, 0.15, 0.03,  0.24,0.92, 0.38,  0.73,0.00,  0.52],
  [1.72,  1.34, 0.28, 0.13,0.18, 0.16, 0.00,  0.44,0.97, 0.19,  1.22,0.00,  0.48],
  [2.00,  1.53, 0.24, 0.07,0.16, 0.13,-0.03,  0.52,1.01, 0.04,  1.57,0.00,  0.29],
];

export const STROKE_HZ = 240;
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
const clamp = (a: number) => Math.max(0, Math.min(1, a));
export type StrokeFrame = ReturnType<SwordStroke['at']>;

// Sample in seconds, including the unequal durations before and after
// fireAt. One velocity at each knot, including the knot at contact.
export class SwordStroke {
  private samples: number[][] = [];
  constructor(wind: number, out: number, gap: number) {
    const times = keys.map(([t]) => t <= 1 ? wind * t : wind + (t - 1) * out);
    const slope = (i: number, j: number) => {
      if (j === 11 && keys[i][j] === 0) return 0;
      const a = Math.max(0, i - 1), b = Math.min(keys.length - 1, i + 1);
      return (keys[b][j] - keys[a][j]) / (times[b] - times[a]);
    };
    let i = 0;
    for (let k = 0; k <= Math.ceil((wind + out) * STROKE_HZ); k++) {
      const t = Math.min(k / STROKE_HZ, wind + out);
      while (i < keys.length - 2 && times[i + 1] < t) i++;
      const h = times[i + 1] - times[i], u = clamp((t - times[i]) / h);
      const row = keys[i].map((v, j) => mix(v, keys[i + 1][j], u * u * (3 - 2 * u))
        + h * u * (1 - u) * ((1 - u) * slope(i, j) - u * slope(i + 1, j)));
      // Move the contact plane with the committed distance, easing
      // both ends back to the same guard. Never stretch the upper arm.
      const fit = clamp(Math.min((row[0] - 0.51) / 0.4, (1.7 - row[0]) / 0.4));
      const offset = Math.max(-0.19, Math.min(0.23, gap - 1.26)) * fit * fit * (3 - 2 * fit);
      row[9] += offset;
      this.samples.push(row);
    }
  }

  at(time: number) {
    const t = Math.max(0, Math.min(this.samples.length - 1, time * STROKE_HZ)), i = Math.floor(t);
    const a = this.samples[i], b = this.samples[i + 1] ?? a;
    const read = (k: number) => mix(a[k], b[k], t - i);
    // Orthonormal basis in root space. Interpolate angles before
    // constructing the axis so even subframes have the same length.
    const sweep = read(10), lift = read(11);
    const u = Math.sin(sweep) * Math.cos(lift), v = Math.cos(sweep) * Math.cos(lift), n = Math.sin(lift);
    const x = read(7), y = read(8), z = read(9);
    return { turn: read(1), fold: read(2), bank: read(3), sink: read(4), shift: read(5), lead: read(6),
      x, y, z, arm: read(12),
      tx: x + 1.12 * (0.8 * u + 0.6 * (v - n) * Math.SQRT1_2),
      ty: y + 1.12 * (-0.6 * u + 0.8 * (v - n) * Math.SQRT1_2),
      tz: z + 1.12 * (v + n) * Math.SQRT1_2 };
  }
}
