// A staged camera's eased flight (renderer.ts's `Shot.ease`): from where it stands to a new shot in a set time, easing
// in and out, and asked for another shot mid-way it sets off from where it is at the speed it has, so a flight turned
// aside never jerks (a cubic Hermite curve on each number: the camera's place, the point it looks at, its view's
// width).
// From Victor's review of #1321: "cancelling out of curio placement view is abrupt and not pleasant. Same with moving
// between curios" (the stage's glide was a `damp`, at its fastest in its first frame).

/** A flight of `n` numbers: where it set off, how fast they moved then, where it goes, how far along it is (s). */
export class Flight {
  private readonly from: Float64Array;
  private readonly speed: Float64Array;
  private readonly to: Float64Array;
  private t = 0;
  private time = 0;

  constructor(readonly n: number) {
    this.from = new Float64Array(n);
    this.speed = new Float64Array(n);
    this.to = new Float64Array(n);
  }

  /** Whether `to` is where it is going already (a shot asked for again each frame starts no new flight). */
  bound(to: ArrayLike<number>): boolean {
    for (let i = 0; i < this.n; i++) if (Math.abs(this.to[i]! - to[i]!) > 1e-5) return false;
    return true;
  }

  /** Stood still at `at` (staged afresh, or cut to a shot). */
  rest(at: ArrayLike<number>): void {
    for (let i = 0; i < this.n; i++) {
      this.from[i] = this.to[i] = at[i]!;
      this.speed[i] = 0;
    }
    this.t = this.time = 0;
  }

  /** Off to `to` over `time` s from where it is now, at the speed it has now. */
  aim(to: ArrayLike<number>, time: number): void {
    const here = new Float64Array(this.n);
    const speed = new Float64Array(this.n);
    this.read(here, speed);
    for (let i = 0; i < this.n; i++) {
      this.from[i] = here[i]!;
      this.speed[i] = speed[i]!;
      this.to[i] = to[i]!;
    }
    this.t = 0;
    this.time = time;
  }

  /** Moved on `dt` s and its numbers written into `out`. */
  step(dt: number, out: Float64Array): void {
    this.t = Math.min(this.time, this.t + dt);
    this.read(out, null);
  }

  /** Where its numbers are now and how fast each moves (per s): the curve from `from` at `speed` to `to` at rest. */
  private read(out: Float64Array, speed: Float64Array | null): void {
    const time = this.time;
    const s = time > 0 ? this.t / time : 1;
    const [s2, s3] = [s * s, s * s * s];
    for (let i = 0; i < this.n; i++) {
      const [p0, v0, p1] = [this.from[i]!, this.speed[i]! * time, this.to[i]!];
      out[i] = (2 * s3 - 3 * s2 + 1) * p0 + (s3 - 2 * s2 + s) * v0 + (3 * s2 - 2 * s3) * p1;
      if (!speed) continue;
      speed[i] = time > 0 ? ((6 * s2 - 6 * s) * p0 + (3 * s2 - 4 * s + 1) * v0 + (6 * s - 6 * s2) * p1) / time : 0;
    }
  }
}
