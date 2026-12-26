// The keep from outside, free of the walls on every side: a splayed foot that stays when it's cut away, three storeys of
// leaded windows between pilasters, the great door at the head of its steps, the kitchen's by its own stair in the west, a
// turret at each corner, and the slated roof within its walk (keepRoof.ts).
import { BACK, BACK_FOOT, COURT, FRONT, KEEP, STEP, type Frame } from '../../data/castlePlan';
import { Node, Vec3, type LitMaterial } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Updater } from '../propKit';
import { railing } from './curtain';
import { banner } from './fittings';
import { leadedWindow } from './glazing';
import { PORTAL, portal } from './greatDoor';
import { board, fine, framed, frieze, SECTIONS, stud, trim, turned } from './joinery';
import { keepRoof } from './keepRoof';
import type { CastleMats } from './mats';
import { boxed, cuttable, kept, meetBox, meetDrum, slabbed, type Raising } from './raising';
import { spout } from './spout';
import { archLine, moulded } from './stonework';
import { tower } from './towers';
import { band, battlement, block, corbelTable, drumStones, loop, put, TEXEL } from './wallwork';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const { half: HALF, deep: DEEP, floor: FOOT } = KEEP;
/** how high its roof's walk is over the court (m) */
const HIGH = FOOT + KEEP.roof;
/** The storeys' windows: their sills, half how wide they are, and their height to the spring; and the strings over the first two. */
const ROWS = [{ y: FOOT + 1.75, half: 0.42, high: 1.65 }, { y: 7.55, half: 0.5, high: 2.0 }, { y: 11.45, half: 0.38, high: 1.4 }] as const;
const STRINGS = [6.25, 10.75] as const;
/** the lancets' emblems the outside shows, by their place on the glass's sheet (glass.ts) */
const EMBLEM = { tower: 0, blades: 1, sheaf: 3, horseshoe: 5, crown: 7, star: 8 };
const KEEP_AT: Frame = { x: KEEP.x, z: KEEP.z, turn: 0 };

/** A face of it (its frame: x across, its wall at z = 0, out to +z) `half` wide each side between its turrets: strings, pilasters
 *  at `piers`, and each storey's windows at their own x, by emblem. */
interface Face { turn: number; out: number; half: number; piers: readonly number[]; windows: readonly (readonly (readonly [x: number, emblem: number])[])[] }
const mirrored = (spots: readonly (readonly [number, number])[]): (readonly [number, number])[] => spots.flatMap(([x, emblem]) => [[-x, emblem], [x, emblem]] as const);
const { tower: TOWER_EMBLEM, blades, sheaf, horseshoe, crown, star } = EMBLEM;
const FACES: readonly Face[] = [
  { turn: 0, out: DEEP, half: HALF - 3.4, piers: [7.5, 11.2], windows: [mirrored([[5.6, blades], [9.35, sheaf], [12.9, blades]]),
    [[0, TOWER_EMBLEM], ...mirrored([[5.6, horseshoe], [9.35, crown], [12.9, horseshoe]])], [[0, star], ...mirrored([[5.6, sheaf], [9.35, star], [12.9, sheaf]])]] },
  { turn: Math.PI, out: DEEP, half: HALF - 3.4, piers: [4.2, 9.4], windows: [mirrored([[2.1, sheaf], [6.8, blades]]), mirrored([[2.1, star], [6.8, crown], [12, horseshoe]]),
    mirrored([[6.8, blades], [12, sheaf]])] },
  { turn: Math.PI / 2, out: HALF, half: DEEP - 3.4, piers: [3.6], windows: [mirrored([[1.8, blades], [7, sheaf]]), mirrored([[1.8, crown], [7, horseshoe]]), mirrored([[1.8, star], [7, blades]])] },
  { turn: -Math.PI / 2, out: HALF, half: DEEP - 3.4, piers: [3.6], windows: [[[-7, sheaf], [-1.8, blades], [1.8, blades]], mirrored([[1.8, crown], [7, horseshoe]]),
    mirrored([[1.8, star], [7, blades]])] },
];

/** One face over the foot. */
function face(node: Node, mats: CastleMats, { half, piers, windows }: Face, glass: LitMaterial, front: boolean): void {
  const wide = half * 2;
  // (a vine cut along the string over the lowest windows, the front's broken where the portal's gable stands)
  for (const side of front ? [-1, 1] : [0]) {
    const [from, to] = front ? [PORTAL.half * 0.3, half] : [-half, half];
    const [mid, long] = front ? [side * (from + to) / 2, to - from] : [0, wide];
    board(node, long, 0.42, 0.06, mid, STRINGS[0] - 0.42, 0.02, mats.trim, { ease: 0.012, texel: TEXEL });
    frieze(node, mats, 'vine', long - 0.06, 0.32, mid, STRINGS[0] - 0.23, 0.05, { material: mats.carvedStone });
  }
  for (const y of STRINGS) trim(node, SECTIONS.cornice, wide, 0.08, 0.13, 0.22, 0, y, 0, mats.trim);
  for (const x of piers.flatMap((at) => [-at, at])) {
    // (each set back as it goes up)
    for (const [foot, top, w, d] of [[FOOT, STRINGS[0] - 0.44, 0.62, 0.24], [STRINGS[0] + 0.2, STRINGS[1] - 0.05, 0.54, 0.18], [STRINGS[1] + 0.2, HIGH - 1.45, 0.46, 0.12]]) {
      board(node, w, top - foot, d, x, foot, d / 2 - 0.02, mats.keep, { ease: 0.02, texel: TEXEL });
      board(node, w + 0.06, 0.1, d + 0.06, x, top, d / 2 - 0.02, mats.trim, { ease: 0.03, texel: TEXEL }).castShadow = false;
    }
  }
  windows.forEach((row, storey) => {
    for (const [x, emblem] of row) leadedWindow(framed(node, x, 0, 0), mats, 0, ROWS[storey].y, ROWS[storey].half, ROWS[storey].high, glass, emblem);
  });
  // --- its crown ---
  corbelTable(node, mats, wide, HIGH - 0.46, 0, 0.32);
  battlement(node, -half - 0.5, half + 0.5, HIGH, 0.16, mats, mats.keep);
  const spouts = front ? [-11.2, -3.8, 3.8, 11.2] : [-piers[0], piers[0]];
  for (const x of spouts) spout(framed(node, x, HIGH - 0.22, 0.34), mats);
}

/** The stair up to the great door: a landing, its steps the width of it, and a cheek each side stepped down to a pier. */
function frontSteps(raising: Raising): void {
  const { mats } = raising;
  const { half, wall, edge, going } = FRONT;
  const at: Frame = { x: KEEP.x, z: wall, turn: 0 };
  const node = framed(kept(raising, 'castle keep steps', at), 0, COURT, 0);
  const deep = edge - wall, risers = Math.round(FOOT / STEP.rise);
  block(node, half * 2, FOOT - 0.12, deep - 0.06, 0, 0, deep / 2 - 0.03, mats.wall);
  // (the landing's flags, two rows of them)
  for (let row = 0; row < 2; row++) {
    const count = 5 + row, wide = (half * 2) / count;
    for (let k = 0; k < count; k++) {
      board(node, wide - 0.008, 0.12, deep / 2 - 0.008, (k + 0.5) * wide - half, FOOT - 0.12 - ((k + row) % 2) * 0.0015, (row + 0.5) * (deep / 2), mats.trim, { ease: 0.014, texel: TEXEL });
    }
  }
  for (let k = 1; k < risers; k++) {
    const stones = 4 + (k % 2), wide = (half * 2) / stones;
    for (let nth = 0; nth < stones; nth++) {
      board(node, wide - 0.006, STEP.rise + 0.03, going + 0.06, (nth + 0.5) * wide - half, FOOT - (k + 1) * STEP.rise - 0.03 - (nth % 2) * 0.0015,
        deep + (k - 0.5) * going, mats.trim, { ease: 0.03, texel: TEXEL });
    }
  }
  const long = deep + (risers - 1) * going;
  for (const side of [-1, 1]) {
    const x = side * (half + 0.24);
    // (along the landing, then down in three)
    for (const [from, to, high] of [[0, deep + 0.1, FOOT + 0.78], [deep + 0.1, deep + 1.0, FOOT + 0.36], [deep + 1.0, deep + 1.95, FOOT - 0.12], [deep + 1.95, long + 0.12, FOOT - 0.6]]) {
      block(node, 0.46, high, to - from, x, 0, (from + to) / 2, mats.wall);
      board(node, 0.6, 0.12, to - from + 0.06, x, high, (from + to) / 2, mats.trim, { ease: 0.03, texel: TEXEL });
    }
    const pier = framed(node, x, 0, long + 0.3);
    board(pier, 0.8, 0.3, 0.8, 0, 0, 0, mats.trim, { ease: 0.05, texel: TEXEL });
    board(pier, 0.62, 1.16, 0.62, 0, 0.3, 0, mats.wall, { ease: 0.03, texel: TEXEL });
    board(pier, 0.78, 0.13, 0.78, 0, 1.46, 0, mats.trim, { ease: 0.045, texel: TEXEL });
    turned(pier, 'finial', 0.17, 0.2, 0, 1.58, 0, mats.trim, 12);
    put(pier, shapes.sphere(0.22, 16, 11), mats.trim, 0, 1.95, 0);
    meetBox(raising, at, 'castle keep steps', { x: [x - 0.25, x + 0.25], y: [0, COURT + FOOT + 0.8], z: [0, long + 0.65] }, { aloft: false });
  }
}

/** The kitchen's door in the west side, and its stair down along the wall. */
function backStair(raising: Raising, up: Node): void {
  const { mats } = raising;
  const { z, half, wall, out, going } = BACK;
  // (its frame: the wall's face at z = 0, out to the west along +z, its +x to the south)
  const at: Frame = { x: wall, z, turn: -Math.PI / 2 };
  const node = framed(kept(raising, 'castle kitchen stair', at), 0, COURT, 0);
  const risers = Math.round(FOOT / STEP.rise);
  block(node, half * 2, FOOT - 0.1, out, 0, 0, out / 2, mats.wall);
  board(node, half * 2 + 0.03, 0.1, out + 0.03, 0, FOOT - 0.1, out / 2, mats.trim, { ease: 0.016, texel: TEXEL });
  for (let k = 1; k < risers; k++) {
    board(node, going + 0.02, FOOT - k * STEP.rise, out - (k % 2) * 0.004, -(half + (k - 0.5) * going), 0, out / 2, mats.trim, { ease: 0.022, texel: TEXEL });
  }
  const long = z - half - BACK_FOOT;
  railing(node, mats, V(half - 0.06, FOOT, out - 0.06), V(-half, FOOT, out - 0.06));
  railing(node, mats, V(-half, FOOT, out - 0.06), V(-half - long, STEP.rise * 0.4, out - 0.06));
  railing(node, mats, V(half - 0.06, FOOT, 0.15), V(half - 0.06, FOOT, out - 0.06));
  meetBox(raising, at, 'castle kitchen stair', { x: [-half - long, half], y: [0, COURT + FOOT + 1], z: [out - 0.1, out + 0.06] }, { aloft: false, line: true });
  meetBox(raising, at, 'castle kitchen stair', { x: [half - 0.1, half + 0.06], y: [0, COURT + FOOT + 1], z: [0, out] }, { aloft: false, line: true });
  // --- its door, plain and strapped, in a dressed case ---
  const door = framed(up, -HALF, FOOT, z - KEEP.z, -Math.PI / 2);
  const [wide, spring] = [0.62, 1.62];
  for (let k = 0; k < 5; k++) {
    const x = ((k + 0.5) / 5 - 0.5) * wide * 2;
    board(door, (wide * 2) / 5 - 0.01, spring + Math.sqrt(wide ** 2 - x ** 2) * 0.94, 0.05, x, 0.02, 0.04, mats.planks, { ease: 0.01 });
  }
  for (const y of [0.35, 1.45]) {
    fine(board(door, wide * 1.7, 0.08, 0.016, -0.06, y, 0.073, mats.iron, { ease: 0.004 }));
    for (let k = 0; k < 5; k++) stud(door, (k / 4 - 0.5) * wide * 1.5 - 0.06, y + 0.04, 0.083, 0.015, mats.iron);
  }
  put(door, moulded(archLine(wide + 0.08, spring), [[-0.1, -0.05], [-0.1, 0.12], [0, 0.18], [0.14, 0.14], [0.16, -0.05]], 16), mats.trim, 0, 0, 0);
  for (const side of [-1, 1]) board(door, 0.28, spring, 0.2, side * (wide + 0.12), 0, 0.03, mats.trim, { ease: 0.025, texel: TEXEL });
}

/** A turret at one of its corners, strings and loops at the storeys, a cone over it where it's `roofed`. */
function turret(raising: Raising, up: Node, foot: Node, x: number, z: number, roofed: boolean): void {
  const { mats } = raising;
  const { r } = KEEP.turret;
  const node = framed(up, x, 0, z);
  tower(node, r, HIGH + 1.4, mats, roofed);
  for (const y of STRINGS) band(node, mats, r, y, 0.1, 0.2);
  const out = Math.atan2(x, z);
  for (const y of [2.6, 11.9]) for (const off of [-0.95, 0, 0.95]) loop(framed(node, 0, 0, 0, out + off), mats, 0, y, r + (y < 4 ? 0.0 : -0.008));
  put(foot, drumStones(r + 0.36, r + 0.36, FOOT - 0.05), mats.wall, x, FOOT / 2 - 0.025, z);
  slabbed(foot, mats, shapes.circle(r + 0.34, 28), x, FOOT - 0.045, z);
  meetDrum(raising, 'castle keep turret', KEEP.x + x, KEEP.z + z, r + 0.36, COURT + HIGH + 2.6);
}

/** The keep. */
export function* keepOutside(raising: Raising, glass: LitMaterial, updaters: Updater[]): Generator<void, Node, undefined> {
  const { mats } = raising;
  const { turret: { x: cornerX, z: cornerZ, r } } = KEEP;
  const top = COURT + HIGH;
  const cut = cuttable(raising, 'castle keep', KEEP_AT, boxed(-cornerX - r, cornerX + r, -cornerZ - r, cornerZ + r), top + 6);
  const up = framed(cut, 0, COURT, 0);
  const foot = framed(kept(raising, 'castle keep foot', KEEP_AT), 0, COURT, 0);
  // --- its foot, which stays: the splayed plinth and the ground floor's flags over it ---
  block(foot, HALF * 2, FOOT - 0.03, DEEP * 2, 0, 0, 0, mats.keep);
  for (const { turn, out, half } of FACES) {
    const side = framed(foot, Math.sin(turn) * out, 0, Math.cos(turn) * out, turn);
    block(side, half * 2 + 0.7, FOOT - 0.28, 0.72, 0, 0, 0, mats.wall);
    trim(side, SECTIONS.cornice, half * 2 + 0.7, 0.42, 0.1, 0.24, 0, FOOT - 0.3, 0.1, mats.trim);
  }
  slabbed(foot, mats, shapes.plane(HALF * 2, DEEP * 2), 0, FOOT - 0.028, 0);
  frontSteps(raising);
  // --- what's cut away with him behind it ---
  block(up, HALF * 2, HIGH - FOOT, DEEP * 2, 0, FOOT, 0, mats.keep);
  yield;
  for (const one of FACES) {
    face(framed(up, Math.sin(one.turn) * one.out, 0, Math.cos(one.turn) * one.out, one.turn), mats, one, glass, one === FACES[0]);
    yield;
  }
  block(up, HALF * 2 + 0.74, 0.46, DEEP * 2 + 0.74, 0, HIGH - 0.462, 0, mats.keep);
  const front = framed(up, 0, 0, DEEP);
  portal(framed(front, 0, FOOT, 0), mats);
  for (const side of [-1, 1]) banner(front, side * 3.5, 10.4, 0.3, 1.1, 3.0, mats, updaters);
  backStair(raising, up);
  yield;
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) turret(raising, up, foot, x * cornerX, z * cornerZ, x < 0 && z < 0);
  yield;
  keepRoof(framed(up, 0, HIGH, 0), mats, glass);
  // --- what's met of it, on the ground and from the walls: its walls, the door shut in its portal, the portal's piers ---
  meetBox(raising, KEEP_AT, 'castle keep', { x: [-HALF - 0.36, HALF + 0.36], y: [0, top + 1.2], z: [-DEEP - 0.36, DEEP + 0.02] });
  const plinth: Frame = { ...KEEP_AT, z: KEEP.z + DEEP };
  for (const side of [-1, 1]) {
    meetBox(raising, plinth, 'castle keep', { x: side > 0 ? [FRONT.half, HALF] : [-HALF, -FRONT.half], y: [0, COURT + FOOT], z: [-0.2, 0.36] }, { aloft: false });
    meetBox(raising, plinth, 'castle keep pillar', { x: side > 0 ? [1.4, 2.7] : [-2.7, -1.4], y: [0, COURT + FOOT + 4], z: [-0.1, 1.07] }, { aloft: false });
  }
  meetBox(raising, plinth, 'castle keep door', { x: [-1.45, 1.45], y: [0, COURT + FOOT + 4], z: [-0.1, 0.45] }, { aloft: false });
  return cut;
}
