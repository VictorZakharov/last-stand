// The Rootmother's stump (m, the tree's space): a hollow trunk of deep bark plates, its rim broken into splinters,
// split down its front by two doors of bark; and in the hollow behind them her heart, a
// burl knotted of charred roots alight.
import { Vec3, type Geometry } from '../../../../../engine/api/index.ts';
import { clamp, mulberry } from '../../../../../util';
import type { Tone } from '../../../form/bodyForm';
import { smooth } from '../../../form/cloth';
import { litAt } from '../../../form/eyes';
import { mixed } from '../../../form/robes';
import { noise3 } from '../../../shapes';
import { grid } from './grid';
import { FLOOR_Y, HEART_Y, HINGE, ROOTS, round, trunkAt } from './rig';
import { BARK, BARK_DARK, BARK_WORN, EARTH, CHAR, FIRE, FIRE_DEEP, MOSS, MOSS_DEEP, MOSS_TIPS } from './tones';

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
  const bare = mixed(mixed(BARK_DARK, mixed(BARK, BARK_WORN, worn), face), MOSS_TIPS[1], moss * 0.75 * face);
  const tone = mixed(bare, BARK_DARK, Math.max(0.8 * besideRoots(turn, y), 0.55 * smooth(0.55, 0.05, y)));
  return { off: FURROW * (face - 0.6) + 0.05 * (own.proud - 0.5) + 0.02 * (streak - 0.5), tone, plate };
}

/** the splinters left standing round the rim: where (rad), how high over it and how wide (m) */
const SPLINTERS: [turn: number, high: number, wide: number][] = [
  [0.4, 0.22, 0.14], [0.8, 0.5, 0.17], [1.52, 0.62, 0.17], [1.72, 0.36, 0.14], [2.32, 0.78, 0.2], [2.52, 0.4, 0.15],
  [3.06, 0.55, 0.18], [3.26, 0.3, 0.13], [3.86, 0.74, 0.19], [4.04, 0.42, 0.14], [4.62, 0.66, 0.18], [4.78, 0.35, 0.14],
  [5.5, 0.52, 0.16], [5.88, 0.24, 0.14],
];
/** How high the wall stands at `turn`: broken off plate by plate, splinters over it. */
export function rimAt(turn: number): number {
  const { plate } = barkAt(turn, 3.1);
  const whole = ((turn % TURN) + TURN) % TURN;
  let high = 0.02 + 0.1 * PLATE[((plate % PLATES) + PLATES) % PLATES].high;
  for (const [at, up, wide] of SPLINTERS) {
    const off = Math.abs(whole - at) * 1.8 / wide;
    if (off < 1) high = Math.max(high, up * (1 - off) ** 0.85);
  }
  return 3.16 + high;
}

const WALL = 0.28;
/** the shares of a wall's height its rows lie at, more of them by its foot and its rim */
const RISES = [0, 0.07, 0.17, 0.29, 0.42, 0.55, 0.68, 0.8, 0.89, 0.95, 1];
/** The trunk's wall, up its outside, over its rim and down inside to the hollow's floor; open before her heart. */
export function wall(): Geometry {
  const cols = 150;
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
  return grid(30, 5, (col, row) => {
    const turn = -(col / 30) * TURN;
    const out = 0.3 + (row / 5) * 1.4;
    const lump = WAVER(Math.sin(turn) * out * 3 + 20, 1, Math.cos(turn) * out * 3 + 20);
    const y = FLOOR_Y + 0.12 * (lump - 0.5) + 0.12 * smooth(1.2, 1.7, out) + 0.14 * smooth(0.8, 0.4, out);
    return { at: round(turn, out, y), tone: mixed(mixed(EARTH, MOSS_DEEP, 0.6), MOSS, smooth(0.35, 0.75, lump)) };
  });
}

/** Half the gap between her doors at `y` (m): a crack no wider than a finger, its edges splintered, and round her heart
 *  a knothole as wide as it's tall (drawn out to a long slit, it was no tree's). */
const KNOTHOLE = { wide: 0.31, tall: 0.33 };
const gapAt = (y: number): number => (
  0.018 + KNOTHOLE.wide * Math.sqrt(Math.max(0, 1 - ((y - HEART_Y) / KNOTHOLE.tall) ** 2)) ** 0.8
    + 0.012 * Math.sin(y * 23) + 0.01 * Math.sin(y * 57)
);
const DOOR = { front: 13, back: 3, thick: 0.17, rows: 30 };
/** How far up a door its row at `share` of them is (0 to 1): most of them round its knothole, or that's cut in straights. */
const upDoor = (share: number): number =>
  share - 0.12 * (Math.sin((share - 0.53) * TURN) + Math.sin(0.53 * TURN));
/** One of her heart's doors, on its hinge: a slab of the trunk's own bark, its edge lit by what is behind it. */
export function door(side: 1 | -1): Geometry {
  const { front, back, thick, rows } = DOOR;
  const slab = grid(front + back + 1, rows + 1, (col, row) => {
    const capped = row > rows;
    const onFront = col <= front;
    const share = onFront ? col / front : 1 - (col - front - 1) / back;
    const flat = 0.05 + upDoor(Math.min(row, rows) / rows) * 3;
    const open = side * (gapAt(flat) / trunkAt(flat));
    // (its columns run from her right to her left round the trunk, its back's the other way)
    const [from, to] = side > 0 ? [open, HINGE + 0.012] : [-HINGE - 0.012, open];
    const turn = from + (to - from) * share;
    const broken = 0.12 * PLATE[((barkAt(turn, 3).plate % PLATES) + PLATES) % PLATES].high;
    const y = flat + (row < rows ? 0 : broken);
    const { off, tone } = barkAt(turn, y);
    const edge = side > 0 ? 1 - share : share;
    const out = trunkAt(y) + 0.03 + (onFront ? off * (1 - 0.7 * smooth(0.93, 1, edge)) : -thick);
    // (its light on the bark either side of the crack, strongest by her heart)
    const lit = onFront ? 0.95 * smooth(0.45, 1, edge) ** 2.2 : 0.7 * smooth(0.4, 1, edge);
    const near = lit * (0.05 + 0.95 * Math.exp(-(((y - HEART_Y) / 0.6) ** 2)));
    // (its rim burnt black: lit whole, the bark either side of her heart was a pair of lips)
    const burnt = onFront ? smooth(0.5, 0.8, edge) * Math.exp(-(((y - HEART_Y) / 0.5) ** 4)) : 0;
    return { at: round(turn, capped ? out - (onFront ? 0.06 : -0.06) : out, capped ? y + 0.03 : y),
      tone: mixed(mixed(tone, [0.85, 0.2, 0.035], near * (onFront ? 0.4 : 1)), CHAR, burnt) };
  });
  const around = trunkAt(HEART_Y);
  return slab
    .translate(-Math.sin(side * HINGE) * around, -HEART_Y, -Math.cos(side * HINGE) * around - 0.02)
    .rotateY(-side * HINGE);
}

/** The hollow her heart hangs in, seen through her doors: strata of old wood, their ridges alight, its edges dark. */
export function hollow(): Geometry {
  const [cols, rows] = [18, 44];
  return grid(cols, rows, (col, row) => {
    const share = col / cols;
    const y = 0.02 + (row / rows) * (FLOOR_Y + 0.05);
    const edge = trunkAt(y) - 0.06;
    const [wide, ahead] = [Math.sin(HINGE + 0.05) * edge, Math.cos(HINGE + 0.05) * edge];
    const arc = Math.PI * share;
    // (old wood split into embers, dark between them: in even strata it was a flat orange ribbon)
    const ridge = smooth(0.52, 0.66, WAVER(share * 7, y * 4.2, 3)) * (0.75 + 0.25 * Math.sin(y * 31 + share * 9));
    const deep = Math.sin(arc) ** 0.6 * (0.62 + 0.09 * ridge);
    const at = new Vec3(-Math.cos(arc) * wide, y, ahead - deep);
    // (dark up under the moss of her floor: lit there, it stood over it as a red band)
    const near = Math.exp(-(((y - HEART_Y) / 0.62) ** 2)) * smooth(FLOOR_Y, FLOOR_Y - 0.4, y)
      * smooth(0.05, 0.45, Math.sin(arc));
    const glow = near * (0.03 + 0.97 * ridge) * smooth(0, 0.35, Math.sin(arc));
    return { at, tone: mixed([0.012, 0.006, 0.004], mixed(FIRE_DEEP, FIRE, near * ridge), glow),
      lit: litAt(0.01 + glow * 0.8) };
  });
}

/** the roots her heart is knotted of: how many, and how far each winds round it from its foot to its crown (rad) */
const KNOT = { roots: 7, winds: 1.5 };
/** Her heart, on its joint: a burl of charred wood in a heart's shape, fire in its cracks (in rings, one within another,
 *  it was a target, or an eye; wound of smooth roots, a striped sweet). */
export function heart(): Geometry {
  const [around, rings] = [72, 34];
  const wound = grid(around, rings, (col, row) => {
    const share = row / rings;
    const turn = (col / around) * TURN;
    // (across the roots: 1 on the back of one, 0 in the crack between two)
    const across = Math.abs(Math.sin((turn + (share - 0.5) * KNOT.winds + 0.5 * WAVER(Math.sin(turn) * 2 + 4,
      share * 4, Math.cos(turn) * 2 + 4)) * KNOT.roots * 0.5));
    // (two lobes above, drawn in to a point below)
    const [aside, ahead] = [Math.sin(turn), Math.cos(turn)];
    const full = Math.sin(share ** 1.35 * Math.PI) ** 0.72;
    const cleft = 0.2 * smooth(0.55, 1, share) * smooth(0.42, 0, Math.abs(aside * full));
    // (the cracks: between its roots, and across them where the wood split as it burnt)
    const split = Math.abs(WAVER(aside * 3.1 + 7, share * 5.4, ahead * 3.1 + 2) - 0.5) * 5;
    const crack = Math.min(across * 1.5, split + 0.12);
    const back = smooth(0.1, 0.6, crack);
    const out = full * (0.86 + 0.14 * back) + 0.001;
    const at = new Vec3(aside * out * 0.34, -Math.cos(share * Math.PI) * 0.36 - cleft, ahead * out * 0.23 - 0.13);
    // (charcoal, red along each crack and fire only in it)
    const fire = smooth(0.34, 0.1, crack);
    const edge = smooth(0.75, 0.25, crack) * (0.4 + 0.6 * WAVER(at.x * 16 + 3, at.y * 13, at.z * 16));
    return { at, tone: mixed(mixed(CHAR, FIRE_DEEP, 0.8 * edge), FIRE, fire),
      lit: litAt(0.02 + 0.22 * edge + 0.95 * fire) };
  });
  return wound;
}
