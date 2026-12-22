// The breakable props a big foe might walk into, listed by the square of the floor it stands in: a thousand of them
// each measured against every breakable of the arena were 0.2 ms a frame, and nearly all touch none.
import type { Obstacle } from '../types';

/** how wide a square of the floor is (m) */
const CELL = 4;
/** more than the squares across any arena, so each has a number of its own */
const ACROSS = 65536;

export class PropSquares {
  /** the widest body asked about so far (m, its radius): each square's list holds what it might touch */
  private most = 0;
  /** each square's props, listed as it's first asked about */
  private readonly squares = new Map<number, Obstacle[]>();

  /** The props have changed: every square is listed again. */
  clear(): void {
    this.squares.clear();
  }

  /** Those of `props` a body of `radius` at (x, z) might touch, and few others. */
  near(props: readonly Obstacle[], x: number, z: number, radius: number): readonly Obstacle[] {
    if (radius > this.most) {
      this.most = radius;
      this.clear();
    }
    const column = Math.floor(x / CELL), row = Math.floor(z / CELL), key = column * ACROSS + row;
    let near = this.squares.get(key);
    if (!near) {
      near = props.filter((prop) => this.reaches(prop, column * CELL, row * CELL));
      this.squares.set(key, near);
    }
    return near;
  }

  /** Whether the widest body, standing anywhere in the square from (left, top), might touch `prop`. */
  private reaches(prop: Obstacle, left: number, top: number): boolean {
    const dx = prop.x - Math.min(Math.max(prop.x, left), left + CELL);
    const dz = prop.z - Math.min(Math.max(prop.z, top), top + CELL);
    const limit = prop.r + this.most;
    return dx * dx + dz * dz < limit * limit;
  }
}
