// The tour's camera path (game/tour.ts flies it): keys in time, each a place for the camera and a point it looks at,
// joined by a monotone cubic Hermite curve per axis (Fritsch-Carlson). It is smooth in position and speed, never
// overshoots a key, and eases to a stop wherever the path turns back on itself, so a view held and then left starts
// and ends gently; the look is angles, not a point. Pure maths over arrays: the lab reads its speed and acceleration without the game.

/** A key: a time (s), where the camera stands and the point it looks at (m). */
export interface PathKey { t: number; pos: [number, number, number]; look: [number, number, number] }

/** What a path gives at a time. */
export interface PathPoint { pos: [number, number, number]; look: [number, number, number] }

/** A curve through (t, v) with monotone cubic slopes at every key: zero where it turns, the weighted harmonic mean of
 *  the two sides' slopes elsewhere, and zero at its ends. */
export class Curve {
  private readonly m: number[];
  constructor(private readonly t: number[], private readonly v: number[]) {
    const n = t.length;
    const h = t.slice(1).map((time, i) => time - t[i]);
    const d = h.map((step, i) => (v[i + 1] - v[i]) / step);
    this.m = new Array<number>(n).fill(0);
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) continue;
      const w1 = 2 * h[i] + h[i - 1];
      const w2 = h[i] + 2 * h[i - 1];
      this.m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
  }

  /** The value at `time`. */
  at(time: number): number {
    const { t, v, m } = this;
    if (time <= t[0]) return v[0];
    if (time >= t[t.length - 1]) return v[v.length - 1];
    let i = 0;
    while (t[i + 1] < time) i++;
    const h = t[i + 1] - t[i];
    const s = (time - t[i]) / h;
    const s2 = s * s;
    const s3 = s2 * s;
    return (2 * s3 - 3 * s2 + 1) * v[i] + (s3 - 2 * s2 + s) * h * m[i]
      + (-2 * s3 + 3 * s2) * v[i + 1] + (s3 - s2) * h * m[i + 1];
  }
}

/** A path through `keys` (in time order, strictly increasing). The camera's place is a curve per axis; where it looks is a
 *  curve of angles (yaw, pitch) and distance from it, not of the point looked at: a point carried across a camera that
 *  stands near both of two views passes beside it and the view whips round, where angles turn the way a head does. */
export class Path {
  private readonly curves: Curve[];
  readonly start: number;
  readonly end: number;
  constructor(keys: readonly PathKey[]) {
    const t = keys.map((k) => k.t);
    this.start = t[0];
    this.end = t[t.length - 1];
    const yaw: number[] = [];
    const pitch: number[] = [];
    const reach: number[] = [];
    for (const k of keys) {
      const dx = k.look[0] - k.pos[0];
      const dy = k.look[1] - k.pos[1];
      const dz = k.look[2] - k.pos[2];
      let turn = Math.atan2(dx, dz);
      // (unwrapped: each yaw the nearest to the one before, so a curve never takes the long way round)
      if (yaw.length) turn += Math.round((yaw[yaw.length - 1] - turn) / (2 * Math.PI)) * 2 * Math.PI;
      yaw.push(turn);
      pitch.push(Math.atan2(dy, Math.hypot(dx, dz)));
      reach.push(Math.hypot(dx, dy, dz));
    }
    const lists = [0, 1, 2].map((axis) => keys.map((k) => k.pos[axis]));
    this.curves = [...lists, yaw, pitch, reach].map((values) => new Curve(t, values));
  }

  /** Where the camera stands and looks at `time`. */
  at(time: number): PathPoint {
    const c = this.curves.map((curve) => curve.at(time));
    const flat = Math.cos(c[4]) * c[5];
    return {
      pos: [c[0], c[1], c[2]],
      look: [c[0] + Math.sin(c[3]) * flat, c[1] + Math.sin(c[4]) * c[5], c[2] + Math.cos(c[3]) * flat],
    };
  }
}
