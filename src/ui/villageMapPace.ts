// Whether this device keeps up with the large map drawn whole from its shapes every frame as it's brought closer. The two
// lowest levels never ask it to (`mapPace` in data/quality.ts); above them most devices do it with room to spare, and an Apple
// M1 took 100 ms of each frame for it. Told by the frames themselves, since a browser there gives no times of the GPU's: a few
// that take far longer than the ones before it moved, and from then on it's painted a share a frame here too (`slowShapes`).

/** a frame this long (s) is one a player sees, and only one this many times as long as those at rest is the map's doing */
const LONG = 1 / 40, LONGER = 1.5;
/** how many running are enough: one alone is a task's or another program's */
const RUNNING = 2;
/** the share of each frame at rest that goes into what one takes */
const EASE = 0.1;

export class MapPace {
  private atRest = 0;
  private running = 0;
  private moved = false;

  /** A frame begins, `dt` s after the last, and draws the map at another size or not. Whether it's too much for this device. */
  step(dt: number, moves: boolean): boolean {
    // (what the frame before this one drew is what `dt` waited for)
    if (!this.moved) {
      this.atRest = this.atRest ? this.atRest + (dt - this.atRest) * EASE : dt;
      this.running = 0;
    } else if (dt > Math.max(LONG, this.atRest * LONGER)) this.running++;
    else this.running = 0;
    this.moved = moves;
    return this.running >= RUNNING;
  }
}
