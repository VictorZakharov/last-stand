// The Rootmother's stump (m, the tree's space): a hollow trunk of deep bark plates, cut off low before her and broken into
// tall splinters behind; split down its whole front between two doors of bark; and in the split old wood alight, its
// grain flowing round the knot that is her heart.
import { Vec3, type Geometry } from '../../../../../engine/api/index.ts';
import { clamp, mulberry } from '../../../../../util';
import type { Tone } from '../../../form/bodyForm';
import { smooth } from '../../../form/cloth';
import { litAt } from '../../../form/eyes';
import { mixed } from '../../../form/robes';
import { tinted } from '../../../form/pieces';
import { noise3, taperTube } from '../../../shapes';
import { joined } from '../../barkhulk/growth';
import { grid } from './grid';
import { FLOOR_Y, HEART_Y, HINGE, ROOTS, round, trunkAt } from './rig';
import { BARK, BARK_DARK, BARK_WORN, EARTH, EMBERLIT, FIRE_DEEP, FIRE_HOT, MOSS, MOSS_DEEP, WOOD_DARK, WOOD_WARM } from './tones';

const TURN = Math.PI * 2;
/** the bark's plates round the trunk, and how deep the furrows between them go (m) */
const PLATES = 36;
const FURROW = 0.085;
const WAVER = noise3(61);
const STREAK = noise3(62);
const shares = mulberry(63);
/** each plate's own: where its edge is, how proud it stands, how high it broke off */
const PLATE = Array.from({ length: PLATES }, () => ({ edge: (shares() - 0.5) * 0.5, proud: shares(), high: shares() }));

/** How deep in the shade of the roots that lie on it the trunk is at `turn` and `y` (0 to 1). */
function besideRoots(turn: number, y: number): number {
  let shade = 0;
  for (const root of ROOTS) {
    const off = Math.abs(Math.atan2(Math.sin(turn - root.turn - root.bend * 0.4),
      Math.cos(turn - root.turn - root.bend * 0.4)));
    shade = Math.max(shade, smooth(root.thick * 1.15, root.thick * 0.55, off) * (root.over ? 1 : smooth(2.1, 1.5, y)));
  }
  return shade;
}

/** The bark at `turn` round the trunk and `y` up: how far out it stands (m) and its colour. */
function barkAt(turn: number, y: number): { off: number; tone: Tone; plate: number } {
  const [s, c] = [Math.sin(turn), Math.cos(turn)];
  const along = (((turn / TURN) % 1) + 1) % 1 * PLATES + 0.9 * (WAVER(s * 5 + 9, y * 0.9, c * 5 + 9) - 0.5);
  const cell = Math.floor(along);
  const edgeOf = (i: number): number => i + PLATE[((i % PLATES) + PLATES) % PLATES].edge;
  const plate = along < edgeOf(cell) ? cell - 1 : along >= edgeOf(cell + 1) ? cell + 1 : cell;
  const [low, high] = [edgeOf(plate), edgeOf(plate + 1)];
  const inside = Math.min(along - low, high - along);
  const own = PLATE[((plate % PLATES) + PLATES) % PLATES];
  const streak = STREAK(s * 21 + 40, y * 1.3 + own.proud * 9, c * 21 + 40);
  // (a plate cracked across, here and there up it)
  const across = Math.abs(((y * (0.7 + own.proud * 0.5) + own.high * 3) % 1) - 0.5);
  const crack = 1 - smooth(0.012, 0.05, across);
  const face = smooth(0.02, 0.24, inside) * (1 - 0.6 * crack);
  const worn = smooth(0.35, 0.75, streak) * 0.75 + 0.2 * own.proud;
  const moss = smooth(0.62, 0.8, WAVER(s * 3 + 3, y * 1.5, c * 3 + 3)
    + 0.22 * smooth(0.7, 0, y) + 0.1 * smooth(2.7, 3.2, y));
  const bare = mixed(mixed(BARK_DARK, mixed(BARK, BARK_WORN, worn), face), MOSS, moss * 0.7 * face);
  const tone = mixed(bare, BARK_DARK, Math.max(0.8 * besideRoots(turn, y), 0.55 * smooth(0.55, 0.05, y)));
  return { off: FURROW * (face - 0.6) + 0.05 * (own.proud - 0.5) + 0.02 * (streak - 0.5), tone, plate };
}

/** the splinters left standing round the rim: where (rad), how high over it and how wide (m); before her it's cut off low */
const SPLINTERS: [turn: number, high: number, wide: number][] = [
  [1.02, 0.12, 0.16], [1.62, 0.34, 0.17], [1.82, 0.62, 0.17], [2.02, 0.46, 0.16], [2.2, 0.95, 0.2], [2.4, 0.7, 0.17], [2.62, 1.12, 0.21],
  [2.84, 0.6, 0.17], [3.06, 0.9, 0.2], [3.28, 0.66, 0.17], [3.5, 1.05, 0.21], [3.72, 0.62, 0.17], [3.94, 0.98, 0.2], [4.14, 0.55, 0.16],
  [4.34, 0.7, 0.18], [4.56, 0.32, 0.16], [5.3, 0.12, 0.16],
];
/** How high the wall stands at `turn`: broken off plate by plate, splinters over it. */
export function rimAt(turn: number): number {
  const { plate } = barkAt(turn, 3.1);
  const whole = ((turn % TURN) + TURN) % TURN;
  let high = 0.02 + 0.1 * PLATE[((plate % PLATES) + PLATES) % PLATES].high;
  for (const [at, up, wide] of SPLINTERS) {
    const off = Math.abs(whole - at) * 1.35 / wide;
    // (broken off, not whittled to a point)
    if (off < 1) high = Math.max(high, up * Math.min(1, (1 - off) * 2.1) * (0.86 + 0.14 * Math.sin(whole * 60)));
  }
  return 3.16 + high;
}

const WALL = 0.28;
/** the shares of a wall's height its rows lie at, more of them by its foot and its rim */
const RISES = [0, 0.07, 0.17, 0.29, 0.42, 0.55, 0.68, 0.8, 0.89, 0.95, 1];
/** The trunk's wall, up its outside, over its rim and down inside to the hollow's floor; open before her heart. */
export function wall(): Geometry {
  const cols = 160;
  const from = HINGE - 0.005;
  return grid(cols, RISES.length + 1, (col, row) => {
    const turn = from + (col / cols) * (TURN - from * 2);
    const top = rimAt(turn);
    const outside = row < RISES.length;
    const y = outside ? RISES[row] * top : row === RISES.length ? top - 0.1 : FLOOR_Y - 0.06;
    const { off, tone } = barkAt(turn, y);
    // (a splinter thins to its tip, leaning in)
    const thin = smooth(3.12, top + 0.02, y) * clamp((top - 3.2) / 0.4, 0, 1);
    if (outside) {
      const pale = mixed(tone, BARK_WORN, 0.55 * smooth(2.9, 3.5, y));
      return { at: round(turn, trunkAt(y) + off - 0.13 * thin, y), tone: pale };
    }
    const inner = trunkAt(3.2) - WALL + (row === RISES.length ? 0.16 : 0);
    return { at: round(turn, inner + off * 0.5, y),
      tone: mixed(BARK_DARK, BARK_WORN, row === RISES.length ? 0.7 : 0.15) };
  });
}

/** The hollow's floor round her waist: moss and old leaves, higher against the wall. */
export function hollowFloor(): Geometry {
  return grid(40, 5, (col, row) => {
    const turn = -(col / 40) * TURN;
    // (short of the lintel over her heart: through it, its edge was a blade of grass in the air)
    const out = 0.3 + (row / 5) * (1.52 - 0.3 * smooth(HINGE + 0.25, HINGE, Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))));
    const lump = WAVER(Math.sin(turn) * out * 3 + 20, 1, Math.cos(turn) * out * 3 + 20);
    const y = FLOOR_Y + 0.12 * (lump - 0.5) + 0.12 * smooth(1.2, 1.7, out) + 0.14 * smooth(0.8, 0.4, out);
    return { at: round(turn, out, y), tone: mixed(mixed(EARTH, MOSS_DEEP, 0.5), MOSS, 0.7 * smooth(0.45, 0.8, lump)) };
  });
}

/** Half the gap between her doors at `y` (m): a split from the earth to the rim, widest about her heart, its edges broken. */
const gapAt = (y: number): number => (
  0.045 + 0.135 * smooth(0.25, 1.05, y) * smooth(2.95, 2.35, y) + 0.03 * Math.exp(-(((y - HEART_Y) / 0.4) ** 2))
    + 0.022 * Math.sin(y * 9 + 1) + 0.017 * Math.sin(y * 23) + 0.01 * Math.sin(y * 41)
);
const DOOR = { front: 13, back: 3, thick: 0.17, rows: 30 };
/** One of her heart's doors, on its hinge: a slab of the trunk's own bark, its edge lit by what is behind it. */
export function door(side: 1 | -1): Geometry {
  const { front, back, thick, rows } = DOOR;
  const slab = grid(front + back + 1, rows + 1, (col, row) => {
    const capped = row > rows;
    const onFront = col <= front;
    const share = onFront ? col / front : 1 - (col - front - 1) / back;
    const flat = -0.08 + (Math.min(row, rows) / rows) * 3.19;
    const open = side * ((gapAt(flat) + side * 0.012 * Math.sin(flat * 17)) / trunkAt(flat));
    // (its columns run from her right to her left round the trunk, its back's the other way)
    const [from, to] = side > 0 ? [open, HINGE + 0.012] : [-HINGE - 0.012, open];
    const turn = from + (to - from) * share;
    const broken = 0.12 * PLATE[((barkAt(turn, 3).plate % PLATES) + PLATES) % PLATES].high;
    const y = flat + (row < rows ? 0 : broken);
    const { off, tone } = barkAt(turn, y);
    const edge = side > 0 ? 1 - share : share;
    const out = trunkAt(y) + 0.03 + (onFront ? off * (1 - 0.7 * smooth(0.93, 1, edge)) : -thick);
    // (its light on the split's own faces, and a little on the bark by it: lit further out, the bark was a pair of lips)
    const lit = onFront ? 0.5 * smooth(0.8, 1, edge) : smooth(0.35, 1, edge);
    const near = lit * (0.16 + 0.84 * Math.exp(-(((y - HEART_Y) / 0.8) ** 2)));
    return { at: round(turn, capped ? out - (onFront ? 0.06 : -0.06) : out, capped ? y + 0.03 : y),
      tone: mixed(tone, EMBERLIT, near * (onFront ? 0.6 : 1)) };
  });
  const around = trunkAt(HEART_Y);
  return slab
    .translate(-Math.sin(side * HINGE) * around, -HEART_Y, -Math.cos(side * HINGE) * around - 0.02)
    .rotateY(-side * HINGE);
}

/** the knot her heart is, against the split it's seen through: its half sizes (m) */
const KNOT = { wide: 0.2, tall: 0.3 };
/** Which ring of the wood round her heart a point lies on, before her: close about the knot, drawn out up and down the split
 *  as grain is past a knot. */
function ringOf(x: number, y: number): number {
  const up = y - HEART_Y;
  const from = Math.hypot(x / KNOT.wide, up / (KNOT.tall * (1 + 0.5 * smooth(0.3, 1.4, Math.abs(up)))));
  return from + 0.16 * (WAVER(x * 5 + 7, y * 3.4, 2) - 0.5);
}
/** The wood behind the split at (x, y): how far out it lies, and how much of it there is the stump's own, the lintel over
 *  the hollow under the moss (cut off level, it was a box's back). */
function woodAt(x: number, y: number): { z: number; lintel: number; ring: number } {
  const edge = trunkAt(y) - 0.06;
  const ahead = Math.cos(HINGE + 0.05) * edge;
  const across = clamp(x / (Math.sin(HINGE + 0.05) * edge), -1, 1);
  const ring = ringOf(x, y);
  const lintel = smooth(FLOOR_Y - 0.42, FLOOR_Y - 0.1, y + 0.1 * WAVER(across * 3.5 + 3.5, y * 2, 5));
  // (swollen out to her heart as wood is round a burl, and rolled over its rim: flat behind it, her heart was a slice
  //  of log hung there)
  const swell = 0.36 * smooth(2.9, 1.25, ring) + 0.09 * Math.exp(-(((ring - 1.2) / 0.22) ** 2)) - 0.3 * smooth(1, 0.65, ring);
  const groove = Math.abs(Math.cos((ring - RINGS[0]) * Math.PI * 1.7)) ** 6;
  const z = ahead - (1 - across * across) ** 0.35 * 0.36 * (1 - 0.9 * lintel) - 0.018 * groove * (1 - lintel) + swell;
  return { z: z + barkAt(Math.atan2(x, z), y).off * lintel, lintel, ring };
}
/** the rings of the wood about her heart that are cracked and alight (`ringOf`) */
const RINGS = [1.52, 2.11, 2.7];
/** and the cracks up and down its grain: each from (x, y from her heart's middle) to (m) */
const CHECKS: [from: [number, number], to: [number, number]][] = [
  [[0.02, 0.4], [-0.05, 0.86]], [[-0.13, 0.36], [-0.2, 0.7]], [[0.14, 0.34], [0.17, 0.62]],
  [[-0.02, -0.4], [0.04, -1.3]], [[-0.14, -0.36], [-0.17, -0.95]], [[0.15, -0.37], [0.13, -0.8]],
];
/** The wood behind the split: old wood burnt dark, its grain up it and round the burl her heart is. (All of it
 *  alight, smooth and red, it was the inside of a throat.) */
export function hollow(): Geometry {
  const [cols, rows] = [22, 44];
  const sheet = grid(cols, rows, (col, row) => {
    // (its columns and its rows closer about her heart: farther apart than its rings, it was all facets)
    const aside = (col / cols) * 2 - 1;
    const along = row / rows - 0.075 * Math.sin((row / rows - 0.06) * TURN);
    const y = -0.12 + along * (FLOOR_Y + 0.2 + 0.09 * WAVER(aside * 4.5 + 4.5, 4, 7));
    const wide = Math.sin(HINGE + 0.05) * (trunkAt(y) - 0.06);
    const x = Math.sign(aside) * (0.5 * Math.abs(aside) + 0.5 * Math.abs(aside) ** 2.2) * wide;
    const { z, lintel, ring } = woodAt(x, y);
    const warm = Math.exp(-(((ring - 0.9) / 1.5) ** 2));
    const old = mixed(WOOD_DARK, WOOD_WARM, 0.2 + 0.22 * WAVER(x * 9 + 30, y * 1.6, 4) - 0.2 * smooth(0.6, 1, Math.abs(aside)));
    return { at: new Vec3(x, y, z), tone: mixed(mixed(old, EMBERLIT, 0.3 * warm), mixed(WOOD_DARK, BARK_WORN, 0.55), lintel) };
  });
  const { uv, position } = sheet.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / 0.42, position.getY(i) / 0.42);
  return sheet;
}
/** `thread` as light, as bright as `glow` says along it. */
function alight(thread: Geometry, glow: (t: number) => number): Geometry {
  const { uv } = thread.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, litAt(glow(uv.getY(i))));
  return thread;
}
/** The light in the cracks of that wood: its rings', broken, and those down its grain, brightest by her heart. */
export function hollowLight(): Geometry {
  const rings = RINGS.map((ring, which) => {
    const around = 40;
    const line = Array.from({ length: around + 1 }, (_, i) => {
      const turn = (i / around) * TURN;
      const [aside, up] = [Math.sin(turn), Math.cos(turn)];
      let [near, far] = [0.05, 4];
      for (let k = 0; k < 18; k++) {
        const middle = (near + far) / 2;
        if (ringOf(aside * middle, HEART_Y + up * middle) < ring) near = middle; else far = middle;
      }
      const [x, y] = [aside * near, HEART_Y + up * near];
      return new Vec3(x, y, woodAt(x, y).z - 0.002);
    });
    const thick = (t: number): number => {
      const at = line[Math.min(around, Math.round(t * around))];
      const inside = smooth(0.2, 0.05, woodAt(at.x, at.y).lintel);
      return 0.0008 + (0.021 - 0.003 * which) * inside * smooth(0.36, 0.6, WAVER(at.x * 6 + which * 5, at.y * 3.2, which));
    };
    return alight(taperTube(line, thick, around, 3), () => 0.95 - 0.2 * which);
  });
  const checks = CHECKS.map(([[x0, y0], [x1, y1]], which) => {
    const steps = 12;
    const line = Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps;
      const [x, y] = [x0 + (x1 - x0) * t + 0.022 * Math.sin(t * 7 + which * 2), HEART_Y + y0 + (y1 - y0) * t];
      return new Vec3(x, y, woodAt(x, y).z - 0.002);
    });
    return alight(taperTube(line, (t) => 0.001 + 0.019 * Math.sin(Math.PI * t ** 0.6) * (0.6 + 0.4 * Math.sin(t * 19)), steps, 3),
      (t) => 0.9 - 0.65 * t);
  });
  return tinted(joined([...rings, ...checks]), FIRE_DEEP);
}

/** the plates her heart's crust is broken in: where each one's middle lies on it (its half sizes) */
const CRUST = Array.from({ length: 19 }, (_, i): [number, number] => {
  // (spread as a sunflower's seeds are: by chance, two gaps and a plate made a face)
  const [out, turn] = [Math.sqrt((i + 0.7) / 19), i * 2.4];
  return [out * Math.sin(turn), out * Math.cos(turn)];
});
/** Her heart, on its joint: a great coal in the burl, its crust in plates burnt dark and between them the fire in it,
 *  brightest in its middle. (Rings round a pale middle were an eye in the split, whatever their colour.) */
export function heart(): Geometry {
  // (a square sheet drawn in to a round: laid in rings, its cracks were smeared between its spokes)
  const cells = 34;
  return grid(cells, cells, (col, row) => {
    const [a, b] = [(col / cells) * 2 - 1, (row / cells) * 2 - 1];
    const [aside, up] = [a * Math.sqrt(1 - (b * b) / 2), b * Math.sqrt(1 - (a * a) / 2)];
    const share = Math.min(1, Math.hypot(aside, up));
    const turn = Math.atan2(aside, up);
    const bent = [aside + 0.16 * (WAVER(aside * 4 + 9, up * 4, 1) - 0.5), up + 0.16 * (WAVER(aside * 4, up * 4 + 9, 2) - 0.5)];
    const [first, second] = CRUST.map(([x, y]) => Math.hypot(bent[0] - x, bent[1] - y)).sort((a, b) => a - b);
    const plate = smooth(0.012, 0.1, second - first);
    const round = 1 + 0.12 * (WAVER(Math.sin(turn) * 1.6 + 3, Math.cos(turn) * 1.6, 6) - 0.5);
    const high = 0.13 * Math.sqrt(Math.max(0, 1 - share * share)) + 0.045 * plate * smooth(1, 0.8, share);
    const at = new Vec3(aside * round * KNOT.wide, up * round * KNOT.tall, high - 0.05 - 0.2 * smooth(0.85, 1, share));
    const hot = 1 - 0.7 * smooth(0.15, 0.95, share);
    // (its middle alight through its crust: dark plates all over it were an egg's)
    const core = Math.exp(-((share / 0.42) ** 2));
    const crust = plate * (1 - 0.8 * core);
    const lit = hot * (1 - 0.94 * crust) * (1 - 0.6 * smooth(0.88, 1, share));
    return { at, tone: mixed(mixed(FIRE_DEEP, FIRE_HOT, 0.7 * hot), [0.04, 0.013, 0.008], crust), lit: litAt(lit) };
  });
}
