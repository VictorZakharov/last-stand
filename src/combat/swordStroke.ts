// Close, forward single-Sword opener. Coordinates in metres in the
// travelling root frame, independent of the spine's rotation. A chest-
// relative track applied the torso turn twice, then relied on the
// collision solver to push the arm back out of the other actor.
const keys = [
  // beat   turn  fold  bank  sink shift  lead     grip x y z       point x y z         free arm
  [0.00,   0.00, 0.00, 0.00,0.00, 0.00, 0.00, -0.26,0.88,-0.10, -1.12,0.17,0.42, 0.00],
  [0.16,  -0.22, 0.02,-0.03,0.03,-0.03,-0.03, -0.37,0.98,-0.05, -1.39,0.54,0.36,-0.32],
  [0.30,  -0.49, 0.02,-0.09,0.07,-0.08,-0.07, -0.50,1.14,0.02, -1.68,1.12,0.24, -0.71],
  [0.51,  -0.68,-0.04,-0.15,0.12,-0.12,-0.08, -0.61,1.45,0.09, -1.62,2.13,0.06, -1.00],
  [0.65,  -0.55, 0.01,-0.11,0.11,-0.08,-0.01, -0.62,1.57,0.27, -1.43,2.46,0.50, -0.95],
  [0.76,  -0.22, 0.10, 0.01,0.08,-0.02, 0.04, -0.58,1.46,0.43, -0.98,2.38,1.12, -0.56],
  [0.87,   0.08, 0.13, 0.12,0.07, 0.03, 0.06, -0.49,1.24,0.50, -0.27,2.15,1.29, -0.12],
  [1.00,   0.28, 0.15, 0.18,0.09, 0.07, 0.05, -0.36,1.10,0.40, -0.15,2.03,1.19,  0.12],
  [1.11,   0.46, 0.19, 0.21,0.12, 0.10, 0.04, -0.18,0.99,0.38, -0.02,1.81,1.28,  0.30],
  [1.24,   0.62, 0.24, 0.23,0.16, 0.13, 0.04,  0.06,0.93,0.38,  0.14,1.53,1.46,  0.46],
  [1.43,   0.80, 0.32, 0.22,0.19, 0.15, 0.06,  0.36,0.89,0.34,  0.76,0.98,1.51,  0.55],
  [1.69,   0.90, 0.29, 0.14,0.18, 0.14, 0.01,  0.46,0.86,0.21,  1.36,0.50,0.98,  0.52],
  [2.00,   0.80, 0.20, 0.05,0.13, 0.11,-0.03,  0.38,0.88,0.22,  1.34,0.29,0.78,  0.27],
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
      row[12] += offset;
      this.samples.push(row);
    }
  }

  at(time: number) {
    const t = Math.max(0, Math.min(this.samples.length - 1, time * STROKE_HZ)), i = Math.floor(t);
    const a = this.samples[i], b = this.samples[i + 1] ?? a;
    const read = (k: number) => mix(a[k], b[k], t - i);
    return { turn: read(1), fold: read(2), bank: read(3), sink: read(4), shift: read(5), lead: read(6),
      x: read(7), y: read(8), z: read(9), tx: read(10), ty: read(11), tz: read(12), arm: read(13) };
  }
}
