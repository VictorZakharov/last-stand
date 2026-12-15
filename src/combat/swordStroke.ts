// One-handed opening cut in the travelling root frame. The hand and
// torso carry one rigid rotation. The lift joins the swing plane before
// release. After that only the sweep angle changes, even on a miss.
const keys = [
  // beat  turn  fold  bank  sink shift  lead     grip x y z      sweep lift   free arm
  [0.00,  0.00, 0.00, 0.00,0.00, 0.00, 0.00, -0.24,0.91,-0.15, -3.42,1.35,  0.00],
  [0.16, -0.22, 0.02,-0.03,0.03,-0.03,-0.03, -0.35,0.97,-0.09, -2.47,1.18, -0.32],
  [0.30, -0.49, 0.02,-0.09,0.07,-0.08,-0.07, -0.49,1.14,-0.01, -2.02,0.86, -0.71],
  [0.51, -0.68,-0.04,-0.15,0.12,-0.12,-0.08, -0.61,1.45, 0.12, -1.69,0.24, -1.00],
  [0.65, -0.55, 0.01,-0.11,0.11,-0.08,-0.01, -0.60,1.55, 0.29, -1.37,0.00, -0.95],
  [0.76, -0.28, 0.08,-0.01,0.09,-0.03, 0.04, -0.49,1.48, 0.45, -0.89,0.00, -0.61],
  [0.87,  0.00, 0.12, 0.09,0.07, 0.02, 0.06, -0.36,1.33, 0.52, -0.63,0.00, -0.24],
  [1.00,  0.26, 0.16, 0.17,0.09, 0.07, 0.06, -0.27,1.12, 0.37, -0.49,0.00,  0.11],
  [1.12,  0.45, 0.20, 0.21,0.12, 0.10, 0.05, -0.19,0.96, 0.49, -0.38,0.00,  0.29],
  [1.26,  0.62, 0.24, 0.23,0.16, 0.13, 0.04, -0.07,0.85, 0.57, -0.20,0.00,  0.46],
  [1.46,  0.80, 0.30, 0.22,0.19, 0.15, 0.04,  0.21,0.82, 0.42,  0.24,0.00,  0.55],
  [1.72,  0.90, 0.27, 0.14,0.17, 0.14, 0.00,  0.42,0.85, 0.25,  0.75,0.00,  0.52],
  [2.00,  0.80, 0.20, 0.05,0.13, 0.11,-0.03,  0.38,0.86, 0.22,  0.92,0.00,  0.27],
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
      tx: x + 1.12 * (0.60 * u + 0.48 * v - 0.64 * n),
      ty: y + 1.12 * (-0.80 * u + 0.36 * v - 0.48 * n),
      tz: z + 1.12 * (0.80 * v + 0.60 * n) };
  }
}
