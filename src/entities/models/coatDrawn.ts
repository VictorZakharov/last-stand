// A coat simulated as cloth (coatCloth.ts), as it's drawn: its full rings laid smooth through the simulation's coarser
// grid, its folds and its hem's cut kept in the cloth's own frame at each point, and its cords laid along it.
import { Vec3, type Attribute, type Mesh } from '../../engine/api/index.ts';
import { tunable } from '../../core/tuning';
import { lerp } from '../../util';

/** how far the cords down its front and along its hem lie off it (m) */
const CORD_LIFT = tunable('coatClothCord', { off: 0.0015 });

/** The cords a coat is trimmed with: the ring and the point round it each place along them lies on (two numbers a
 *  place, between two rings or points a share of the way), and how many points each has round the cord there. */
export interface TrimLies { on: Float32Array; round: number }
/** A coat's points, waist to hem, ring after ring (a ring's last point its first again): as cut, and `plain`, without
 *  its folds and its hem's cut. */
export interface CoatShape { cut: Float32Array; plain: Float32Array }

/** The coat as it's drawn: its full rings laid smooth through the grid's points, and at each a frame (across it, down
 *  it and out of it) its folds and its hem's cut are kept in. */
export class Drawn {
  /** each point's three ways, nine numbers a point */
  readonly frames: Float32Array;
  private readonly smoothed: Float32Array;

  constructor(readonly rings: number, readonly around: number) {
    this.frames = new Float32Array(rings * around * 9);
    this.smoothed = new Float32Array(rings * around * 3);
  }

  /** how far `shape` as cut is from the smooth cloth through `grid`, in its frames */
  foldsOf(shape: CoatShape, grid: Float32Array): Float32Array {
    this.smooth(grid);
    this.frame(this.smoothed);
    const folds = new Float32Array(shape.cut.length);
    for (let i = 0; i < folds.length; i += 3) for (let way = 0; way < 3; way++) {
      for (let axis = 0; axis < 3; axis++) {
        folds[i + way] += (shape.cut[i + axis] - this.smoothed[i + axis]) * this.frames[i * 3 + way * 3 + axis];
      }
    }
    return folds;
  }

  /** the coat through `grid` in `points`, its folds `up` of the way from `sat` to `hanging` */
  lay(grid: Float32Array, points: Float32Array, sat: Float32Array, hanging: Float32Array, up: number): void {
    this.smooth(grid);
    this.frame(this.smoothed);
    const { frames, smoothed } = this;
    for (let i = 0; i < points.length; i += 3) {
      const across = lerp(sat[i], hanging[i], up), down = lerp(sat[i + 1], hanging[i + 1], up);
      const out = lerp(sat[i + 2], hanging[i + 2], up), at = i * 3;
      for (let axis = 0; axis < 3; axis++) {
        points[i + axis] = smoothed[i + axis] + frames[at + axis] * across + frames[at + 3 + axis] * down
          + frames[at + 6 + axis] * out;
      }
    }
  }

  /** the rings through `grid`'s points, and halfway between them along a curve through the two either side */
  private smooth(grid: Float32Array): void {
    const { rings, around, smoothed } = this, columns = (around - 1) / 2, row = around * 3;
    for (let ring = 0; ring < rings; ring += 2) {
      const from = ring / 2 * columns, to = ring * around;
      for (let column = 0; column < columns; column++) for (let axis = 0; axis < 3; axis++) {
        const pick = (by: number): number => grid[(from + (column + by + columns) % columns) * 3 + axis];
        smoothed[(to + column * 2) * 3 + axis] = pick(0);
        smoothed[(to + column * 2 + 1) * 3 + axis] = (9 * (pick(0) + pick(1)) - pick(-1) - pick(2)) / 16;
      }
      for (let axis = 0; axis < 3; axis++) smoothed[(to + around - 1) * 3 + axis] = smoothed[to * 3 + axis];
    }
    for (let ring = 1; ring < rings; ring += 2) for (let at = ring * row; at < (ring + 1) * row; at++) {
      const over = smoothed[at - row], under = smoothed[at + row];
      if (ring === 1) smoothed[at] = (3 * over + 6 * under - smoothed[at + 3 * row]) / 8;
      else if (ring === rings - 2) smoothed[at] = (6 * over + 3 * under - smoothed[at - 3 * row]) / 8;
      else smoothed[at] = (9 * (over + under) - smoothed[at - 3 * row] - smoothed[at + 3 * row]) / 16;
    }
  }

  /** each of `points`' frame: across the cloth, down it and out of it */
  frame(points: Float32Array): void {
    const { rings, around, frames } = this, last = around - 1;
    for (let ring = 0; ring < rings; ring++) for (let i = 0; i < around; i++) {
      const row = ring * around, own = (row + i) * 9;
      const next = (row + (i + 1) % last) * 3, prior = (row + (i + last - 1) % last) * 3;
      const over = (Math.max(ring - 1, 0) * around + i) * 3, under = (Math.min(ring + 1, rings - 1) * around + i) * 3;
      const ax = points[next] - points[prior];
      const ay = points[next + 1] - points[prior + 1];
      const az = points[next + 2] - points[prior + 2];
      let dx = points[under] - points[over];
      let dy = points[under + 1] - points[over + 1];
      let dz = points[under + 2] - points[over + 2];
      const down = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1);
      dx *= down; dy *= down; dz *= down;
      let nx = ay * dz - az * dy, ny = az * dx - ax * dz, nz = ax * dy - ay * dx;
      const out = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
      nx *= out; ny *= out; nz *= out;
      frames[own] = dy * nz - dz * ny; frames[own + 1] = dz * nx - dx * nz; frames[own + 2] = dx * ny - dy * nx;
      frames[own + 3] = dx; frames[own + 4] = dy; frames[own + 5] = dz;
      frames[own + 6] = nx; frames[own + 7] = ny; frames[own + 8] = nz;
    }
  }
}

/** The cords down the coat's front and along its hem, laid along the cloth as it's drawn. Left turned as they were
 *  made, a cord made lying along his lap was flat as a ribbon hanging. */
export class Cords {
  private readonly trim: Attribute;
  private readonly places: number;
  /** each of their points from the cord's middle there, in the cloth's frame at that place */
  private readonly round: Float32Array;
  private readonly middle = new Float32Array(3);
  private readonly ways = new Float32Array(9);

  constructor(
    private readonly mesh: Mesh, private readonly lies: TrimLies, private readonly over: Drawn, made: Float32Array,
  ) {
    this.trim = mesh.geometry.attributes.position as Attribute;
    this.places = lies.on.length / 2;
    if (this.trim.count !== this.places * lies.round) {
      throw new Error(`a coat's trim of ${this.places} places has ${this.trim.count} points`);
    }
    this.round = new Float32Array(this.trim.count * 3);
    over.frame(made);
    const { round } = lies, points = this.trim.array as Float32Array;
    for (let place = 0; place < this.places; place++) {
      this.placed(place, made);
      const first = place * round * 3, middle = [0, 1, 2].map((axis) => {
        let sum = 0;
        for (let k = 0; k < round - 1; k++) sum += points[first + k * 3 + axis];
        return sum / (round - 1);
      });
      for (let k = 0; k < round; k++) for (let way = 0; way < 3; way++) for (let axis = 0; axis < 3; axis++) {
        this.round[first + k * 3 + way] += (points[first + k * 3 + axis] - middle[axis]) * this.ways[way * 3 + axis];
      }
    }
  }

  /** the cords along `points`, the coat as drawn */
  lay(points: Float32Array): void {
    this.over.frame(points);
    const { round } = this.lies, edge = this.trim.array as Float32Array, { middle, ways } = this;
    for (let place = 0; place < this.places; place++) {
      this.placed(place, points);
      for (let k = 0; k < round; k++) {
        const at = (place * round + k) * 3;
        for (let axis = 0; axis < 3; axis++) {
          edge[at + axis] = middle[axis] + ways[6 + axis] * CORD_LIFT.off + this.round[at] * ways[axis]
            + this.round[at + 1] * ways[3 + axis] + this.round[at + 2] * ways[6 + axis];
        }
      }
    }
    this.trim.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }

  /** the cloth's `middle` and `ways` at `place`, between the four points round it */
  private placed(place: number, points: Float32Array): void {
    const { rings, around, frames } = this.over, { on } = this.lies;
    const ring = Math.min(Math.floor(on[place * 2]), rings - 2);
    const i = Math.min(Math.floor(on[place * 2 + 1]), around - 2);
    const down = on[place * 2] - ring, across = on[place * 2 + 1] - i, corner = ring * around + i;
    const between = (of: Float32Array, each: number, axis: number): number => {
      const over = corner * each + axis, under = over + around * each;
      return lerp(lerp(of[over], of[over + each], across), lerp(of[under], of[under + each], across), down);
    };
    for (let axis = 0; axis < 3; axis++) this.middle[axis] = between(points, 3, axis);
    for (let way = 0; way < 9; way += 3) {
      const [x, y, z] = [0, 1, 2].map((axis) => between(frames, 9, way + axis));
      const long = Math.hypot(x, y, z) || 1;
      this.ways[way] = x / long; this.ways[way + 1] = y / long; this.ways[way + 2] = z / long;
    }
  }
}

/** The light evened over the seam each ring closes on: its first and last points are one. */
export function seamLit(light: Attribute, rings: number, around: number): void {
  const one = new Vec3(), other = new Vec3();
  for (let ring = 0; ring < rings; ring++) {
    const first = ring * around, last = first + around - 1;
    one.fromBufferAttribute(light, first).add(other.fromBufferAttribute(light, last)).normalize();
    light.setXYZ(first, one.x, one.y, one.z);
    light.setXYZ(last, one.x, one.y, one.z);
  }
}
