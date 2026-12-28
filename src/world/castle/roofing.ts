// The ward's roofs: slates hung one by one on boards, or round a tower's cone, and thatch laid in courses under a ridge
// pegged with hazel. And the lean-to that wears either, against a wall: its posts, its plate and its rafters.
//
// A roof's own frame: its head along x at z = 0, its eave at z = `long`, y out of it.
import type { Frame } from '../../data/castlePlan';
import { type Geometry, Mat4, Mesh, Node, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { Laid } from './eased';
import { board, fine, framed, stud, type Paint } from './joinery';
import { add } from './kit';
import type { CastleMats } from './mats';
import { thatch } from './thatch';
import { bent, vessel } from './wares';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** a slate: how wide, how much of it shows under the course over it, how thick (m) */
const SLATE = { wide: 0.28, shows: 0.21, thick: 0.017 };
/** a small roof's, over a well, a shed or a stall */
export const SMALL_SLATE = { wide: 0.19, shows: 0.145, thick: 0.013 };
/** the part of the slates' picture (core/textures.ts `slate`, two slabs by two) one slate is cut from, and where in either of its
 *  courses one starts clear of the joints, which fall at 0.39 and 0.75 of the first and 0.47 and 0.94 of the other: one of
 *  them in a slate's tail read as a hole */
const SLAB = { from: 0.07, across: 0.34, down: 0.36, starts: [[0.77, 0.99], [0.05, 0.57]] };

/** One slate laid from its head `a`,`b` to its tail `d`,`c` (left, right, then right, left), `up` out of the roof: its face, its tail and its two edges,
 *  the tail down to the course `under` it (m): open there, the boards showed in stripes from a man's height. */
function slateAt(laid: Laid, [a, b, c, d]: readonly [Vec3, Vec3, Vec3, Vec3], up: Vec3, rng: () => number, under = SLATE.thick): void {
  const course = Math.floor(rng() * 2);
  const [u, v] = [SLAB.starts[course][Math.floor(rng() * 2)] + rng() * 0.02, course / 2 + SLAB.from];
  const thick = up.clone().multiplyScalar(-SLATE.thick);
  const place = (point: Vec3, across: number, down: number, way: Vec3): number => laid.corner(point, way, u + across * SLAB.across, v + down * SLAB.down);
  laid.quad(place(a, 0, 1, up), place(b, 1, 1, up), place(c, 1, 0, up), place(d, 0, 0, up), up);
  const edge = (from: Vec3, to: Vec3, out: Vec3, by: readonly [Vec3, Vec3]): void => {
    const [low, high] = [from.clone().add(by[0]), to.clone().add(by[1])];
    laid.quad(place(from, 0, 0, out), place(to, 1, 0, out), place(high, 1, 0.06, out), place(low, 0, 0.06, out), out);
  };
  const down = d.clone().sub(a).normalize(), across = b.clone().sub(a).normalize();
  const drop = up.clone().multiplyScalar(-under);
  // (its tail lit half as the roof is: lit as it faces, down the slope, each course was a dark line by a light one, and
  // from across the yard the lines closed up into broad bands)
  edge(d, c, down.clone().multiplyScalar(0.55).add(up).normalize(), [drop, drop]);
  edge(b, c, across, [thick, drop]);
  edge(a, d, across.negate(), [thick, drop]);
}

/** A share of a roof's slates, where it's laid in two: which (its courses counted down from the ridge), and whether what's under
 *  them all goes with it. */
export interface Share { which: (row: number, k: number, rows: number, count: number) => boolean; under: boolean }

/** Slates over a roof `wide` by `long`, each a little out of true, every other course half a slate along. */
export function slates(node: Node, mats: CastleMats, wide: number, long: number, seed = 5, slate = SLATE,
  share?: Share): Mesh {
  const [laid, aside] = [new Laid(), new Laid()];
  const rng = mulberry(seed);
  const rows = Math.round(long / slate.shows), count = Math.round(wide / slate.wide);
  const [shows, broad] = [long / rows, wide / count];
  const up = V(0, 1, 0);
  // (slate under them all: through their joints the boards showed as bright chips)
  const under = [[-1, 0], [1, 0], [1, 1], [-1, 1]].map(([side, down]) => laid.corner(V(side * (wide / 2 - 0.02), 0.013, down * (long - 0.02)), up, 0.6 + side * 0.01, 0.75 + down * 0.01));
  if (!share || share.under) laid.quad(under[0], under[1], under[2], under[3], up);
  for (let row = 0; row < rows; row++) {
    for (let k = row % 2 ? -1 : 0; k < count; k++) {
      // (each course's ends a little in from the last's: where they lap, their edges were one plane)
      const ends = wide / 2 - (row % 2) * 0.004;
      const left = Math.max(-ends, (k + (row % 2 ? 0.5 : 0)) * broad - wide / 2) + 0.004;
      const right = Math.min(ends, (k + 1 + (row % 2 ? 0.5 : 0)) * broad - wide / 2) - 0.004;
      if (right - left < 0.05) continue;
      const [head, tail] = [row * shows - 0.02, (row + 1) * shows + 0.035 + (rng() - 0.5) * 0.024];
      const lift = 0.05 + rng() * 0.008;
      // (one left out is laid aside, so every other lies as it did)
      slateAt(!share || share.which(row, k, rows, count) ? laid : aside, [V(left, 0.018, head), V(right, 0.018, head), V(right, lift, tail), V(left, lift, tail)], up, rng, lift - 0.022);
    }
  }
  return add(node, laid.geometry(), mats.slate);
}

/** Slates round a cone `r` at its foot and `high`, its foot at y0, narrowing as they near its point, which lead caps. */
export function coneSlates(node: Node, mats: CastleMats, r: number, high: number, y0: number, seed = 3): void {
  const laid = new Laid();
  const rng = mulberry(seed);
  const slope = Math.hypot(r, high);
  const rows = Math.round((slope * 0.93) / 0.29);
  const out = V(0, r / slope, high / slope);
  for (let row = 0; row < rows; row++) {
    const at = (share: number, lift: number, angle: number): Vec3 => {
      const [round, y] = [r * share + out.z * lift, high * (1 - share) + out.y * lift];
      return V(Math.sin(angle) * round, y0 + y, Math.cos(angle) * round);
    };
    const [tail, head] = [1 - row / rows * 0.93 + 0.012, 1 - ((row + 1) / rows) * 0.93];
    const count = Math.max(7, Math.round((TAU * r * tail) / 0.36));
    for (let k = 0; k < count; k++) {
      const [from, to] = [(k + (row % 2) * 0.5 + 0.02) * (TAU / count), (k + 0.98 + (row % 2) * 0.5) * (TAU / count)];
      const mid = (from + to) / 2;
      const up = V(Math.sin(mid) * out.z, out.y, Math.cos(mid) * out.z);
      const lift = 0.055 + rng() * 0.012, low = tail + (rng() - 0.5) * 0.008;
      slateAt(laid, [at(head, 0.018, from), at(head, 0.018, to), at(low, lift, to), at(low, lift, from)], up, rng, lift - 0.022);
    }
  }
  // (the cone under them casts for them all)
  fine(add(node, laid.geometry(), mats.slate));
  add(node, shapes.cone(r, high, 28, 1, true), mats.slate, 0, y0 + high / 2, 0);
  // (the lead over its point, and the ball and vane on it)
  const cap = r * 0.115;
  vessel(node, [[cap + 0.04, high * 0.885], [cap + 0.05, high * 0.9], [cap * 0.5, high * 0.965], [0.055, high + 0.02], [0.05, high + 0.07], [0.12, high + 0.15],
    [0.13, high + 0.21], [0.05, high + 0.3], [0.03, high + 0.36], [0, high + 0.36]], 0, y0, 0, mats.iron, 14);
}

/** how high a lean-to's eaves are, and how much higher it meets the wall (m) */
export const EAVES = { high: 2.55, rise: 1.25 };

/** A post of the frame on its stone: chamfered oak shod in iron, a curved brace each way asked, up to the plate. */
function post(node: Node, mats: CastleMats, x: number, z: number, high: number, braces: readonly (readonly [number, number])[]): void {
  board(node, 0.32, 0.14, 0.32, x, 0, z, mats.trim, { ease: 0.03 });
  board(node, 0.19, high - 0.14, 0.19, x, 0.14, z, mats.timber, { ease: 0.022 });
  for (const y of [0.17, 1.86, 2.26]) {
    board(node, 0.206, 0.055, 0.206, x, y, z, mats.iron, { ease: 0.006 });
    for (const side of [-1, 1]) stud(node, x + side * 0.05, y + 0.028, z + 0.103, 0.011, mats.iron);
  }
  for (const [bx, bz] of braces) {
    const reach = 0.62;
    bent(node, [V(x + bx * 0.08, high - reach, z + bz * 0.08), V(x + bx * 0.2, high - reach * 0.52, z + bz * 0.2), V(x + bx * reach, high + 0.05,
      z + bz * reach)], 0.045, mats.timber, 6, 7);
  }
}

/** What the camera meets of a `leanTo`'s roof stood in `frame`. */
export function roofMet(frame: Frame, wide: number, deep: number): { geometry: Geometry; at: Mat4 } {
  const { high, rise } = EAVES;
  const geometry = shapes.box(wide + 0.5, 0.3, Math.hypot(rise, deep) + 0.6).rotateX(Math.atan2(rise, deep))
    .translate(0, high + rise / 2 + 0.05, deep / 2 + 0.2);
  return { geometry, at: new Mat4().makeRotationY(frame.turn).setPosition(frame.x, 0, frame.z) };
}

/** A lean-to against a wall: posts along its open front, rafters back to the wall, slated or thatched. Its frame: the
 *  wall at z = 0, its front at +deep, `wide` across. */
export function leanTo(node: Node, mats: CastleMats, wide: number, deep: number, cover: 'slates' | 'thatch', posts: number): void {
  const { high, rise } = EAVES;
  const front = deep - 0.15;
  for (let k = 0; k < posts; k++) {
    const x = (k / (posts - 1) - 0.5) * (wide - 0.3);
    post(node, mats, x, front, high - 0.1, [...(k ? [[-1, 0]] as const : []), ...(k < posts - 1 ? [[1, 0]] as const : []), [0, -1]]);
  }
  board(node, wide, 0.2, 0.18, 0, high - 0.1, front, mats.timber, { ease: 0.016 });
  board(node, wide, 0.18, 0.12, 0, high + rise - 0.2, 0.06, mats.timber, { ease: 0.012 });
  const slope = Math.atan2(rise, deep), long = Math.hypot(rise, deep) + 0.6;
  const roof = framed(node, 0, high + rise / 2 + 0.13, deep / 2 + 0.2);
  roof.rotation.x = slope;
  const over = framed(roof, 0, 0, -long / 2);
  // (the rafters, their tails sawn past the plate; the boards on them)
  const rafters = Math.round(wide / 0.72);
  for (let k = 0; k <= rafters; k++) board(over, 0.09, 0.13, long - 0.05, (k / rafters - 0.5) * (wide - 0.12), -0.195, long / 2, mats.timber, { ease: 0.01 });
  board(over, wide + 0.5, 0.03, long, 0, -0.065, long / 2, mats.boards, { ease: 0 });
  for (const side of [-1, 1]) board(over, 0.05, 0.2, long + 0.02, side * (wide / 2 + 0.25), -0.16, long / 2, mats.timber, { ease: 0.01 });
  if (cover === 'thatch') thatch(over, mats, wide + 0.62, long + 0.05);
  else {
    const hung = framed(over, 0, -0.035, 0);
    slates(hung, mats, wide + 0.56, long + 0.02);
    board(over, wide + 0.52, 0.12, 0.04, 0, -0.15, long + 0.01, mats.timber, { ease: 0.008 });
    // (the lead where it meets the wall)
    board(over, wide + 0.572, 0.03, 0.34, 0, 0.0, 0.1, mats.iron, { ease: 0.008 });
  }
}

/** A gutter's or an eave's ring of small sawn feet round a cone roof, `r` out at y. */
export function eaveFeet(node: Node, mats: CastleMats, r: number, y: number, material: Paint = mats.timber): void {
  const count = Math.round((TAU * r) / 0.42);
  for (let k = 0; k < count; k++) {
    const foot = framed(node, 0, 0, 0, (TAU * k) / count);
    fine(board(foot, 0.1, 0.13, 0.42, 0, y - 0.13, r - 0.14, material, { ease: 0 }));
  }
}


/** Slates over a dome `r` at its foot (y 0) and `rise` high, their courses narrowing to its crown, over a shell that casts for
 *  them all. */
export function domeSlates(node: Node, mats: CastleMats, r: number, rise: number, seed = 3): void {
  const laid = new Laid();
  const rng = mulberry(seed);
  const rows = Math.round((Math.PI * (r + rise)) / 4 / 0.155);
  const at = (up: number, angle: number, lift: number): Vec3 =>
    V(Math.sin(angle) * Math.cos(up) * (r + lift), Math.sin(up) * (rise + lift), Math.cos(angle) * Math.cos(up) * (r + lift));
  for (let row = 0; row < rows; row++) {
    const [tail, head] = [(row / rows) * 1.46 - 0.025, ((row + 1) / rows) * 1.46];
    const count = Math.max(8, Math.round((TAU * r * Math.cos(Math.max(0, tail))) / 0.215));
    for (let k = 0; k < count; k++) {
      const [from, to] = [(k + (row % 2) * 0.5 + 0.02) * (TAU / count), (k + 0.98 + (row % 2) * 0.5) * (TAU / count)];
      const [mid, middle] = [(from + to) / 2, (tail + head) / 2];
      const up = V((Math.sin(mid) * Math.cos(middle)) / r, Math.sin(middle) / rise, (Math.cos(mid) * Math.cos(middle)) / r).normalize();
      const lift = 0.034 + rng() * 0.008, low = tail + (rng() - 0.5) * 0.01;
      slateAt(laid, [at(head, from, 0.008), at(head, to, 0.008), at(low, to, lift), at(low, from, lift)], up, rng);
    }
  }
  fine(add(node, laid.geometry(), mats.slate));
  add(node, shapes.sphere(1, 36, 12, 0, TAU, 0, Math.PI / 2).scale(r, rise, r), mats.slate);
}
