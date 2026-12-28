// The lines the pass is laid along: its two roads and its stream, each a smooth line with a height of its own all along it,
// asked about a spot of ground at a time (some hundred thousand times a visit), so their pieces are kept by the ground they
// lie on.
import type { Spot } from '../../../data/castlePlan.ts';

/** A line over the land as it's asked about from a spot: how far the spot is to its left or right (m, right more than 0,
 *  `Infinity` past its reach), how far along it that is, and how high the line lies there. */
export interface Beside { off: number; along: number; high: number }

/** how wide the squares are that a line's pieces are kept by (m) */
const SQUARE = 8;
/** how far apart a line's points are (m) */
const APART = 3;

/** `through` made smooth, a point every `APART` m or so. */
export function smoothed(through: readonly Spot[]): Spot[] {
  const line: Spot[] = [];
  const at = (k: number): Spot => through[Math.min(through.length - 1, Math.max(0, k))];
  for (let k = 0; k + 1 < through.length; k++) {
    const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
    const steps = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / APART));
    for (let n = 0; n < steps; n++) {
      const t = n / steps;
      const part = (i: 0 | 1): number => 0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t
        + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t);
      line.push([part(0), part(1)]);
    }
  }
  line.push(at(through.length - 1));
  return line;
}

/** A line laid over the land. */
export class Course {
  /** how far from its middle it's asked about (m) */
  readonly reach: number;
  readonly line: readonly Spot[];
  /** how high it lies at each of its points */
  readonly highs: Float64Array;
  /** how far along it each is */
  readonly alongs: Float64Array;
  private readonly squares = new Map<number, number[]>();

  /** `through`: the points it goes by. `reach`: how far from it it's asked about (m). `heightAt`: how high the land lies
   *  under it; it's evened out over `even` m either way, rising no steeper than `steepest`. `set`: how high it must lie at
   *  a spot, where something says so. */
  constructor(through: readonly Spot[], reach: number, heightAt: (x: number, z: number) => number, even: number, steepest: number,
    set?: (x: number, z: number) => number | undefined) {
    this.reach = reach;
    this.line = smoothed(through);
    const count = this.line.length;
    this.alongs = new Float64Array(count);
    for (let k = 1; k < count; k++) {
      this.alongs[k] = this.alongs[k - 1] + Math.hypot(this.line[k][0] - this.line[k - 1][0], this.line[k][1] - this.line[k - 1][1]);
    }
    const lies = this.line.map(([x, z]) => heightAt(x, z));
    this.highs = Float64Array.from(lies, (_, k) => {
      let [sum, much] = [0, 0];
      for (let n = 0; n < count; n++) {
        const share = 1 - Math.abs(this.alongs[n] - this.alongs[k]) / even;
        if (share <= 0) continue;
        sum += lies[n] * share;
        much += share;
      }
      return sum / much;
    });
    const kept = this.line.map(([x, z]) => set?.(x, z));
    kept.forEach((high, k) => { if (high !== undefined) this.highs[k] = high; });
    for (let pass = 0; pass < 4; pass++) {
      for (let k = 1; k < count; k++) if (kept[k] === undefined) this.held(k, k - 1, steepest);
      for (let k = count - 2; k >= 0; k--) if (kept[k] === undefined) this.held(k, k + 1, steepest);
    }
    for (let k = 1; k < count; k++) this.keep(k);
  }

  private held(k: number, by: number, steepest: number): void {
    const most = steepest * Math.abs(this.alongs[k] - this.alongs[by]);
    this.highs[k] = Math.min(this.highs[by] + most, Math.max(this.highs[by] - most, this.highs[k]));
  }

  private static square(x: number, z: number): number {
    return (Math.floor(x / SQUARE) + 512) * 1024 + Math.floor(z / SQUARE) + 512;
  }

  private keep(k: number): void {
    const [[ax, az], [bx, bz]] = [this.line[k - 1], this.line[k]];
    for (let x = Math.min(ax, bx) - this.reach; x <= Math.max(ax, bx) + this.reach + SQUARE; x += SQUARE) {
      for (let z = Math.min(az, bz) - this.reach; z <= Math.max(az, bz) + this.reach + SQUARE; z += SQUARE) {
        const square = Course.square(x, z);
        const held = this.squares.get(square);
        if (held) held.push(k);
        else this.squares.set(square, [k]);
      }
    }
  }

  /** The line from (x, z). */
  beside(x: number, z: number, into: Beside = { off: Infinity, along: 0, high: 0 }): Beside {
    into.off = Infinity;
    const held = this.squares.get(Course.square(x, z));
    if (!held) return into;
    let near = Infinity;
    for (const k of held) {
      const [[ax, az], [bx, bz]] = [this.line[k - 1], this.line[k]];
      const [dx, dz] = [bx - ax, bz - az];
      const share = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
      const [offX, offZ] = [x - ax - dx * share, z - az - dz * share];
      const square = offX * offX + offZ * offZ;
      if (square >= near) continue;
      near = square;
      into.off = Math.sqrt(square) * (dx * offZ - dz * offX >= 0 ? 1 : -1);
      into.along = this.alongs[k - 1] + (this.alongs[k] - this.alongs[k - 1]) * share;
      into.high = this.highs[k - 1] + (this.highs[k] - this.highs[k - 1]) * share;
    }
    if (near > this.reach * this.reach) into.off = Infinity;
    return into;
  }

  /** Its point `along` it, and the way it goes there. */
  at(along: number): { x: number; z: number; high: number; dx: number; dz: number } {
    let k = 1;
    while (k < this.line.length - 1 && this.alongs[k] < along) k++;
    const [[ax, az], [bx, bz]] = [this.line[k - 1], this.line[k]];
    const long = this.alongs[k] - this.alongs[k - 1], share = Math.min(1, Math.max(0, (along - this.alongs[k - 1]) / long));
    return { x: ax + (bx - ax) * share, z: az + (bz - az) * share, high: this.highs[k - 1] + (this.highs[k] - this.highs[k - 1]) * share,
      dx: (bx - ax) / long, dz: (bz - az) / long };
  }

  get long(): number { return this.alongs[this.alongs.length - 1]; }
}
