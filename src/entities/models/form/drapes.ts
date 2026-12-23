// Heavy cloth on a tall figure (the Ossuary Cantor's vestments): a garment hung round the body by its radius at each
// height, open ahead or whole, its pleats broad on their crests and narrow in their valleys, wandering as they fall; a
// hem torn into long tongues; and a band of trim laid along any line of it, corded at its edges, a vine of thread down
// its middle. Each is a rule for form/cloth.ts to weave (`Lie`), as form/robes.ts's are, which are cut for a slim body.
import { floats, Geometry, Vec3 } from '../../../engine/api/index.ts';
import { mulberry } from '../../../util';
import { noise3 } from '../shapes';
import type { Tone } from './bodyForm';
import type { Sheet } from './cloth';
import type { Lie } from './robes';

const TURN = Math.PI * 2;

/** `line`'s second number at the height `y`, its points from the lowest up: carried on past both ends. */
export function alongLine(line: readonly [number, number][], y: number): number {
  let k = 0;
  while (k < line.length - 2 && y > line[k + 1][0]) k++;
  const [[low, from], [high, to]] = [line[k], line[k + 1]];
  return from + (to - from) * ((y - low) / (high - low));
}

/** How far along `line` each of its points is from its top, a share of the whole. */
function sharesDown(line: readonly [number, number][]): number[] {
  const down = [0];
  for (let k = line.length - 1; k > 0; k--) {
    down.push(down[down.length - 1] + Math.hypot(line[k][0] - line[k - 1][0], line[k][1] - line[k - 1][1]));
  }
  return down.map((far) => far / down[down.length - 1]);
}
/** `x` of the way through `from` as the same way through `to` (both rising), carried on past their ends. */
function carried(from: number[], to: number[], x: number): number {
  let k = 0;
  while (k < from.length - 2 && x > from[k + 1]) k++;
  return to[k] + ((to[k + 1] - to[k]) * (x - from[k])) / (from[k + 1] - from[k]);
}
/** A share of the way down `line` by its height, as one along it: what an `even` drape's `v` is. */
export function evenShare(line: readonly [number, number][], share: number): number {
  const [foot, top] = [line[0][0], line[line.length - 1][0]];
  const heights = [...line].reverse().map(([y]) => (top - y) / (top - foot));
  return carried(heights, sharesDown(line), share);
}

/** A garment hung round the body, in the space of the joint it hangs on. */
export interface Drape {
  /** its radius by height, from its foot up: [height, radius] (m) */
  line: [number, number][];
  /** its depth against its width */
  round: number;
  /** its pleats round it, how deep each is by height (m), and how far their crests lean over their valleys (0 to 1) */
  folds: number;
  deep: (y: number) => number;
  lean?: number;
  /** half the angle left open ahead, by height (rad) */
  open?: (y: number) => number;
  /** its rows evenly along its line, not by their height: lying nearly flat over the shoulders, two rows by height
   *  spanned the whole of them */
  even?: boolean;
  seed: number;
}

/** Where a point of the garment lies: `u` round it from the opening's left edge (+x), `v` from its top (0) to its foot
 *  (1), or past it for a tongue. */
export function drapeLie({ line, round, folds, deep, lean = 0.45, open = () => 0, even, seed }: Drape): Lie {
  const wander = noise3(seed);
  const [foot, top] = [line[0][0], line[line.length - 1][0]];
  const [shares, heights] = [sharesDown(line), [...line].reverse().map(([y]) => y)];
  return (u, v, out) => {
    const y = even ? carried(shares, heights, v) : top + (foot - top) * v;
    const gap = open(y);
    const turn = gap + u * (TURN - gap * 2);
    const [x, z] = [Math.sin(turn), Math.cos(turn)];
    const phase = turn * folds + (wander(x * 1.5 + 7, z * 1.5 + 7, y * 0.55 + 3) - 0.5) * 7;
    // (a crest broad and a valley narrow: a plain sine's folds read as a corrugated sheet)
    const valley = ((1 - Math.cos(phase)) / 2) ** 2.2;
    const share = 0.55 + 0.9 * wander(x * 2.2 + 3, z * 2.2 + 3, 5);
    const depth = deep(y) * share;
    const r = Math.max(0.02, alongLine(line, y) + depth * (0.45 - 1.25 * valley));
    const swung = turn + (lean * Math.sin(phase) * Math.min(1, depth / 0.05)) / folds;
    out.set(Math.sin(swung) * r, y, Math.cos(swung) * r * round);
  };
}

/** A hem torn into `count` tongues, each to a point of its own length, up to `deep` (a share of the cloth's length)
 *  short between them, its edge frayed by `fray`. */
export function tongues(seed: number, count: number, deep: number, fray: number): (u: number) => number {
  const random = mulberry(seed);
  const long = Array.from({ length: count + 1 }, () => 0.3 + 0.7 * random());
  const tip = Array.from({ length: count + 1 }, () => 0.3 + 0.4 * random());
  const threads = noise3(seed + 9);
  return (u) => {
    const at = Math.min(0.99999, Math.max(0, u)) * count;
    const i = Math.floor(at);
    const across = at - i;
    const up = across < tip[i] ? across / tip[i] : (1 - across) / (1 - tip[i]);
    return 1 - deep * (1 - long[i] * up ** 0.8) - fray * threads(u * count * 5.3, seed, 2);
  };
}

/** A torn hem: `count` tongues of every width, some to a point and some blunt, up to `deep` (a share of the cloth's
 *  length) short between them, its edge frayed by `fray`, and `rips` narrow tears running up to `ripped` further. */
export function torn(seed: number, count: number, [deep, fray]: [number, number],
  [rips, ripped]: [number, number] = [0, 0]): (u: number) => number {
  const random = mulberry(seed);
  const wide = Array.from({ length: count }, () => 0.3 + 1.7 * random() ** 1.6);
  const whole = wide.reduce((sum, one) => sum + one, 0);
  let from = 0;
  const parts = wide.map((one) => {
    const part = { from, wide: one / whole, long: 0.25 + 0.75 * random(), tip: 0.12 + 0.76 * random(),
      blunt: 0.35 + 0.9 * random() };
    from += part.wide;
    return part;
  });
  const tears = Array.from({ length: rips }, (_, i) => (
    { at: (i + 0.15 + 0.7 * random()) / rips, wide: 0.009 + 0.008 * random(), up: ripped * (0.4 + 0.6 * random()) }));
  const threads = noise3(seed + 9);
  return (u) => {
    const at = Math.min(0.99999, Math.max(0, u));
    const part = parts.find((one) => at < one.from + one.wide) ?? parts[count - 1];
    const across = (at - part.from) / part.wide;
    const up = across < part.tip ? across / part.tip : (1 - across) / (1 - part.tip);
    const rip = tears.reduce((most, tear) => Math.max(most, tear.up * (1 - Math.abs(at - tear.at) / tear.wide)), 0);
    return 1 - deep * (1 - part.long * Math.max(0, up) ** part.blunt) - fray * threads(u * 97, seed, 2) - rip;
  };
}

/** `lie` as its cloth is woven, flat between its `cols` and `rows`: what's laid by this lies on the cloth as drawn. (By
 *  the rule itself, a band of trim stood off the cloth wherever its faces cut a corner, the world seen between.) */
export function asWoven(lie: Lie, { cols, rows, hem }: Pick<Sheet, 'cols' | 'rows' | 'hem'>): Lie {
  const hems = Array.from({ length: cols + 1 }, (_, c) => hem(c / cols));
  const points = hems.map((foot, c) => Array.from({ length: rows + 1 }, (_, r) => {
    const point = new Vec3();
    lie(c / cols, (r / rows) * foot, point);
    return point;
  }));
  const other = new Vec3();
  const onColumn = (c: number, v: number, out: Vec3): Vec3 => {
    const row = Math.max(0, (v / hems[c]) * rows);
    const r = Math.min(rows - 1, Math.floor(row));
    return out.copy(points[c][r]).lerp(points[c][r + 1], row - r);
  };
  return (u, v, out) => {
    const across = Math.min(1, Math.max(0, u)) * cols;
    const c = Math.min(cols - 1, Math.floor(across));
    onColumn(c, v, out).lerp(onColumn(c + 1, v, other), across - c);
  };
}

/** A band of trim on a cloth. */
export interface Trim {
  /** the line its outer edge follows, `t` from 0 to 1 along it, and a point inwards of it: [u, v] of the cloth */
  along: (t: number) => [number, number];
  inward: (t: number) => [number, number];
  /** how wide it is and how far off the cloth it's laid (m) */
  wide: number;
  lift: number;
  steps: number;
  /** its ground, the cord at both its edges, and the thread of its vine, which winds `waves` times from end to end */
  ground: Tone;
  cord: Tone;
  thread: Tone;
  waves: number;
  /** where the cloth's middle is (x, z), which the band faces away from: the body's own, or a sleeve's */
  middle?: [number, number];
  /** the joints a point of it hangs on, where the cloth is skinned */
  hung?: (u: number, v: number) => [number, number][];
}

/** the band's section, from under the cloth's edge round it and across to where it's sewn down: where each of its
 *  points is across it (a share of `wide`), how many times `lift` it's off the cloth and how much higher (a share of
 *  `wide`), what it's of, and its normal's shares out of the cloth and across the band */
const SECTION: { at: number; lifts: number; high: number; of: 'cord' | 'ground'; facing: [number, number] }[] = [
  { at: 0.08, lifts: -1, high: 0, of: 'cord', facing: [-1, 0] },
  { at: -0.035, lifts: 0, high: 0, of: 'cord', facing: [0, -1] },
  { at: 0.07, lifts: 1, high: 0.085, of: 'cord', facing: [0.9, -0.4] },
  { at: 0.17, lifts: 1, high: 0.015, of: 'ground', facing: [1, 0] },
  { at: 0.83, lifts: 1, high: 0.015, of: 'ground', facing: [1, 0] },
  { at: 0.92, lifts: 1, high: 0.085, of: 'cord', facing: [0.9, 0.4] },
  { at: 1, lifts: 0.12, high: 0, of: 'cord', facing: [0.5, 0.85] },
];

/** `trim` laid on the cloth of `lie` (`asWoven`): a band wrapped round its edge, and the vine raised on it. */
export function trimmed(lie: Lie, trim: Trim): Geometry {
  const { along, inward, wide, lift, steps, ground, cord, thread, waves, middle = [0, 0], hung } = trim;
  const [positions, normals, colours, bones, shares, index]: number[][] = [[], [], [], [], [], []];
  const [edge, inner, next, across, way, out, point, facing] = Array.from({ length: 8 }, () => new Vec3());
  let reach = 1;
  /** the cloth's own frame at `t`: its edge there, the way across the band and the way out of the cloth */
  const frameAt = (t: number): void => {
    lie(...along(t), edge);
    lie(...inward(t), inner);
    lie(...along(Math.min(1, t + 0.004)), next);
    if (t > 0.996) {
      lie(...along(t - 0.004), next);
      way.subVectors(edge, next).normalize();
    } else way.subVectors(next, edge).normalize();
    across.subVectors(inner, edge);
    across.addScaledVector(way, -across.dot(way));
    reach = Math.max(0.01, across.length());
    across.normalize();
    out.crossVectors(way, across).normalize();
    // (out of the body, not into it)
    if (out.x * (edge.x - middle[0]) + out.z * (edge.z - middle[1]) < 0) out.negate();
  };
  /** a point of the band at `t`, `share` across it and `off` m off the cloth under it */
  const put = (t: number, share: number, off: number, tone: Tone, [outward, aside]: [number, number]): void => {
    const [[u, v], [toU, toV]] = [along(t), inward(t)];
    const far = (Math.max(0, share) * wide) / reach;
    const on: [number, number] = [u + (toU - u) * far, v + (toV - v) * far];
    lie(...on, point);
    point.addScaledVector(across, Math.min(0, share) * wide).addScaledVector(out, off);
    positions.push(...point.toArray());
    normals.push(...facing.copy(out).multiplyScalar(outward).addScaledVector(across, aside).normalize().toArray());
    colours.push(...tone);
    if (!hung) return;
    const joints = hung(...on);
    for (let k = 0; k < 4; k++) {
      bones.push(joints[k]?.[0] ?? 0);
      shares.push(joints[k]?.[1] ?? 0);
    }
  };
  const strip = (count: number, row: (t: number) => number): void => {
    const first = positions.length / 3;
    let wideness = 0;
    for (let i = 0; i <= count; i++) {
      frameAt(i / count);
      wideness = row(i / count);
      if (!i) continue;
      const a = first + (i - 1) * wideness;
      for (let k = 0; k < wideness - 1; k++) index.push(a + k, a + k + wideness, a + k + 1, a + k + 1,
        a + k + wideness, a + k + wideness + 1);
    }
  };
  strip(steps, (t) => {
    for (const { at, lifts, high, of, facing } of SECTION) {
      put(t, at, lifts * lift + high * wide, of === 'cord' ? cord : ground, facing);
    }
    return SECTION.length;
  });
  if (waves > 0) {
    strip(Math.round(waves * 8), (t) => {
      const middle = 0.5 + 0.22 * Math.sin(t * waves * TURN);
      for (const side of [-1, 0, 1]) {
        put(t, middle + side * 0.075, lift + (side ? 0.02 : 0.085) * wide, thread, [1, side * 0.8]);
      }
      return 3;
    });
  }
  const count = positions.length / 3;
  const geometry = new Geometry();
  geometry.setAttribute('position', floats(positions, 3));
  geometry.setAttribute('normal', floats(normals, 3));
  geometry.setAttribute('color', floats(colours, 3));
  geometry.setAttribute('uv', floats(new Float32Array(count * 2), 2));
  if (hung) {
    geometry.setAttribute('skinIndex', floats(bones, 4));
    geometry.setAttribute('skinWeight', floats(shares, 4));
  }
  geometry.setIndex(index);
  return geometry;
}
