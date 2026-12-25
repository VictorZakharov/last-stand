// Face harness, the fit's problem (fit.mjs): the values it moves (the reference's pose, the mask's knots and the
// shape's broad scalars), and how far off they leave our skin, as the residuals its least squares takes down
// (fitSolve.mjs).

/** The mask's lists of knots, from the chin up: how far its front, its half and its side reach (mm), then the powers
 *  its outline is bent by. */
export const MASK_LISTS = ['front', 'half', 'side', 'p', 'pz'];
const POWERS = ['p', 'pz'];
/** the scalars that are shares, not millimetres */
const SHARES = ['cheek', 'brow', 'nosePro', 'tip', 'lips', 'mouthW'];

/** the front view's outline is seen in perspective, as the harness's camera sees it, from this far ahead of the pupils,
 *  which stand this far forward (mm) */
const CAMERA_AHEAD = 1385;
const PUPILS_FORWARD = 83;
/** a point farther off our skin than this (mm) counts less the farther it is: the reference is a guess there, or a
 *  feature we shape apart */
const FAR_OFF = 3;
/** how much more than a point the eyes count, and the smoothness of a power against a millimetre's, and the pull to
 *  where a value started against `pull` */
const EYES_WEIGHT = 3;
const POWER_WEIGHT = 10;
const PULL_WEIGHT = 4;
/** the mask's front stays this far ahead of its widest point (mm) */
const FRONT_AHEAD = 5;

const AXES = [0, 1, 2];

/**
 * A value the fit moves: read and set, the step its slope is taken over, its size (what the pull is measured against;
 * none for the pose, which nothing pulls), and its limits.
 * @typedef {{ get: () => number, set: (value: number) => void, step: number, size: number | null, low: number,
 *   high: number }} FitValue
 */

/**
 * The reference to fit to: its points (x, y, z and a weight each), its eyes and ours, and the front view's half-widths
 * (height, half-width, weight).
 * @typedef {{ points: Float32Array, eyesT: number[][], eyesO: number[][], widths: [number, number, number][] }} Target
 */

/** The rotation matrix, row by row, of a turn about x, then y, then z (rad). */
function rotation(x, y, z) {
  const [cosX, sinX] = [Math.cos(x), Math.sin(x)];
  const [cosY, sinY] = [Math.cos(y), Math.sin(y)];
  const [cosZ, sinZ] = [Math.cos(z), Math.sin(z)];
  return [
    cosZ * cosY, cosZ * sinY * sinX - sinZ * cosX, cosZ * sinY * cosX + sinZ * sinX,
    sinZ * cosY, sinZ * sinY * sinX + cosZ * cosX, sinZ * sinY * cosX - cosZ * sinX,
    -sinY, cosY * sinX, cosY * cosX,
  ];
}

/** The fit of one hero's shape to a reference: what moves, and how far off it leaves our skin. */
export class FaceFit {
  /**
   * @param {{ distance: (x: number, y: number, z: number, shape: object) => number, shape: object, target: Target,
   *   held: number[], scalars: string[], smooth: number, pull: number }} options our skin's distance field, the shape
   *   (moved in place), the target, the knots held where they are, the scalars moved, and how strongly the mask is kept
   *   smooth and every value pulled to where it was
   */
  constructor(options) {
    Object.assign(this, options);
    /** the reference's turn (rad) and move (mm) onto ours */
    this.pose = [0, 0, 0, 0, 0, 0];
    this.count = this.target.points.length / 4;
    this.robust = new Float64Array(this.count).fill(1);
    let weights = 0;
    for (let i = 0; i < this.count; i++) weights += this.weight(i);
    this.pointScale = Math.sqrt(1000 / weights);
    const [left, right] = this.target.eyesT;
    /** the reference turns about the middle of its eyes */
    this.pivot = AXES.map((axis) => (left[axis] + right[axis]) / 2);
    /** @type {FitValue[]} */
    this.values = [...this.poseValues(), ...this.maskValues(), ...this.scalarValues()];
    this.started = this.values.map((value) => value.get());
  }

  /** how many residuals there are */
  get size() {
    const bends = MASK_LISTS.reduce((sum, list) => sum + this.shape.mask[list].length - 2, 0);
    return this.count + 6 + this.target.widths.length + bends + this.values.length;
  }

  /** the weight of the reference's point `i` */
  weight(i) {
    return this.target.points[i * 4 + 3];
  }

  /** the reference's turn and move */
  poseValues() {
    return this.pose.map((_, i) => ({
      get: () => this.pose[i],
      set: (value) => {
        this.pose[i] = value;
      },
      step: i < 3 ? 0.002 : 0.2,
      size: null,
      low: -1e9,
      high: 1e9,
    }));
  }

  /** the mask's knots that aren't held, and its hollow where it has one */
  maskValues() {
    const { mask } = this.shape;
    const values = [];
    for (const list of MASK_LISTS) {
      const kind = POWERS.includes(list)
        ? { step: 0.03, size: 0.3, low: 1.2, high: 6 }
        : { step: 0.3, size: 4, low: list === 'side' ? -40 : 4, high: 200 };
      for (const i of mask[list].keys()) {
        if (!this.held.includes(i)) values.push({ ...this.field(mask[list], i), ...kind });
      }
    }
    if (mask.hollow !== undefined) values.push({ ...this.field(mask, 'hollow'), step: 0.2, size: 1, low: 0, high: 6 });
    return values;
  }

  /** the shape's broad scalars */
  scalarValues() {
    return this.scalars.map((name) => ({
      ...this.field(this.shape, name),
      step: SHARES.includes(name) ? 0.02 : 0.3,
      size: SHARES.includes(name) ? 0.15 : 4,
      low: -1e9,
      high: 1e9,
    }));
  }

  /** `owner[key]` read and set */
  field(owner, key) {
    return {
      get: () => owner[key],
      set: (value) => {
        owner[key] = value;
      },
    };
  }

  /** what lays the reference's points on ours, as it's posed now */
  posed() {
    const turn = rotation(this.pose[0], this.pose[1], this.pose[2]);
    const [pivotX, pivotY, pivotZ] = this.pivot;
    return (pointX, pointY, pointZ) => {
      const x = pointX - pivotX;
      const y = pointY - pivotY;
      const z = pointZ - pivotZ;
      return [
        turn[0] * x + turn[1] * y + turn[2] * z + pivotX + this.pose[3],
        turn[3] * x + turn[4] * y + turn[5] * z + pivotY + this.pose[4],
        turn[6] * x + turn[7] * y + turn[8] * z + pivotZ + this.pose[5],
      ];
    };
  }

  /** how far off our skin each of the reference's points is (mm; inside, negative) */
  offsets() {
    const { points } = this.target;
    const place = this.posed();
    const offsets = new Float64Array(this.count);
    for (let i = 0; i < this.count; i++) {
      const [x, y, z] = place(points[i * 4], points[i * 4 + 1], points[i * 4 + 2]);
      offsets[i] = this.distance(x, y, z, this.shape);
    }
    return offsets;
  }

  /** the front view's half-width at height `y`, as the harness's camera sees it (mm) */
  halfWidth(y) {
    let widest = 0;
    for (let z = -30; z <= 110; z += 3) {
      let x = 110;
      for (let i = 0; i < 80; i++) {
        const off = this.distance(x, y, z, this.shape);
        if (off < 0.05) break;
        x -= Math.max(0.15, off * 0.9);
        if (x < 0) break;
      }
      if (x > 0) widest = Math.max(widest, x * CAMERA_AHEAD / (CAMERA_AHEAD + PUPILS_FORWARD - z));
    }
    return widest;
  }

  /** the points far off our skin made to count less, as it stands now */
  reweigh() {
    this.offsets().forEach((offset, i) => {
      const off = Math.abs(offset);
      this.robust[i] = off < FAR_OFF ? 1 : FAR_OFF / off;
    });
  }

  /** the mask's front kept ahead of its widest point */
  settle() {
    const { front, side } = this.shape.mask;
    for (const i of front.keys()) front[i] = Math.max(front[i], side[i] + FRONT_AHEAD);
  }

  /** every residual written into `out`: the points, the eyes, the front view's widths, the mask's bends along its
   *  heights, and each value's pull to where it started */
  residuals(out) {
    let at = 0;
    this.offsets().forEach((offset, i) => {
      out[at++] = this.pointScale * Math.sqrt(this.weight(i) * this.robust[i]) * offset;
    });
    const place = this.posed();
    const { eyesT, eyesO, widths } = this.target;
    for (const eye of [0, 1]) {
      const placed = place(...eyesT[eye]);
      for (const axis of AXES) out[at++] = EYES_WEIGHT * (placed[axis] - eyesO[eye][axis]);
    }
    for (const [y, halfWidth, weight] of widths) out[at++] = weight * (this.halfWidth(y) - halfWidth);
    for (const list of MASK_LISTS) {
      const knots = this.shape.mask[list];
      const weight = this.smooth * (POWERS.includes(list) ? POWER_WEIGHT : 1);
      for (let i = 1; i < knots.length - 1; i++) out[at++] = weight * (knots[i - 1] - 2 * knots[i] + knots[i + 1]);
    }
    this.values.forEach((value, i) => {
      out[at++] = value.size === null
        ? 0
        : this.pull * PULL_WEIGHT * (value.get() - this.started[i]) / value.size;
    });
  }

  /** how far off the reference our skin and the front view's widths are now, in words */
  report() {
    const offsets = this.offsets();
    let squares = 0;
    let weights = 0;
    offsets.forEach((offset, i) => {
      squares += this.weight(i) * offset * offset;
      weights += this.weight(i);
    });
    const median = offsets.map(Math.abs).sort()[this.count >> 1];
    const widths = this.target.widths.map(([y, halfWidth]) =>
      `${(this.halfWidth(y) - halfWidth).toFixed(1)} at y ${y.toFixed(0)}`);
    return `the reference's surface off ours by ${Math.sqrt(squares / weights).toFixed(2)} mm rms, ` +
      `${median.toFixed(2)} median; widths off (mm) ${widths.join(', ')}`;
  }
}
