// The keep from outside, free of the walls on every side: a splayed foot that stays when it's cut away, three storeys whose
// windows (keepWindows.ts) are small and barred below, grand on the first floor and square over that, the great door at the
// head of its steps under a gable between two turrets, what's built out of each side (keepFeatures.ts), the kitchen's door by
// its own stair in the west, a tower at each corner, and the slated roof within its walk (keepRoof.ts).
import { BACK, BACK_FOOT, COURT, FRONT, KEEP, KEEP_ROOF, STEP, type Frame } from '../../data/castlePlan';
import { OPEN_TOPS, topGap, topOver } from '../../data/castleRoof';
import { Node, Vec3, type LitMaterial } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Obstacle } from '../../types';
import type { Updater } from '../propKit';
import { railing } from './curtain';
import { banner, cage } from './fittings';
import { leadedWindow } from './glazing';
import { buttress, chimneyBreast, gallery, oriel, steppedGable, tourelle } from './keepFeatures';
import { barred, greatWindow, mullioned, twinWindow } from './keepWindows';
import { PORTAL, portal } from './greatDoor';
import { board, fine, framed, frieze, SECTIONS, stud, trim, turned } from './joinery';
import { keepCut } from './keepCut';
import { keepRoof } from './keepRoof';
import type { CastleMats } from './mats';
import { boxed, cuttable, kept, meetBox, meetDrum, ringWall, rounded, slabbed, type Cut, type Raising } from './raising';
import { topMoved } from './roofHatch';
import { meetRoof, roofWalk } from './roofWalk';
import { spout } from './spout';
import { archLine, moulded } from './stonework';
import { crown as roundParapet, drumTo, tower, towerDoor } from './towers';
import { band, battlement, block, corbelTable, drumStones, loop, put, TEXEL } from './wallwork';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
const { half: HALF, deep: DEEP, floor: FOOT } = KEEP;
/** how high its roof's walk is over the court (m) */
const HIGH = FOOT + KEEP.roof;
/** The storeys: their windows' sills, and the strings over the first two. */
const SILL = { ground: FOOT + 1.9, first: 7.05, second: 11.3 };
const STRINGS = [6.25, 10.75] as const;
/** the emblems the outside shows, by their place on the glass's sheet (glass.ts) */
const EMBLEM = { tower: 0, blades: 1, moon: 2, sheaf: 3, nib: 4, horseshoe: 5, crown: 6, harp: 7, star: 8 };
const KEEP_AT: Frame = { x: KEEP.x, z: KEEP.z, turn: 0 };
const { blades, moon, sheaf, nib, horseshoe, crown, harp, star } = EMBLEM;

/** the front's middle: how far to either side of the door its turrets stand, and how far its gable goes (m) */
const MIDDLE = { turret: 4.35, gable: 3.62 };
/** A face of it (its frame: x across, its wall at z = 0, out to +z) `half` wide each side between its towers: where its
 *  crown, its upper string and its lower one are broken, its buttresses, its spouts, and what else is on it. */
interface Face {
  turn: number; out: number; half: number; broken?: number; buttresses: readonly number[]; spouts: readonly number[];
  dressed: (node: Node, mats: CastleMats, glass: LitMaterial) => void;
}
const FACES: readonly Face[] = [
  // --- to the court: the great window over the door; the hall's pairs and a gallery to the west, the solar's oriel to the east ---
  { turn: 0, out: DEEP, half: HALF - 3.4, broken: MIDDLE.gable - 0.1, buttresses: [-9.7, 7.05], spouts: [-13.6, -5.9, 6.2, 11.4], dressed: (node, mats, glass) => {
    greatWindow(node, mats, 8.75, glass);
    for (const x of [-7.4, -12.1]) barred(node, mats, x, SILL.ground);
    twinWindow(node, mats, -7.35, SILL.first, 0.98, 2.2, glass, [blades, sheaf, star]);
    twinWindow(node, mats, -12.05, SILL.first, 0.98, 2.2, glass, [harp, horseshoe, crown]);
    gallery(node, mats, -9.75, 10.98, 7.6, 6);
    for (const x of [9.0, 10.2]) loop(node, mats, x, 2.9, -0.008);
    barred(node, mats, 12.2, SILL.ground);
    oriel(node, mats, 9.9, 6.6, glass, [moon, crown, nib]);
    mullioned(node, mats, 6.7, SILL.second, 2, glass);
    mullioned(node, mats, 11.75, SILL.second, 2, glass);
    leadedWindow(framed(node, 6.7, 0, 0), mats, 0, SILL.first + 0.5, 0.4, 1.5, glass, moon);
    chimneyBreast(node, mats, 13.6, 7.3, 1.5, 3.1);
  } },
  // --- to the north: two chimneys, the kitchens' small lights under the chambers' ---
  { turn: Math.PI, out: DEEP, half: HALF - 3.4, buttresses: [-5.2, 5.2], spouts: [-11.6, 0, 11.6], dressed: (node, mats, glass) => {
    for (const x of [-12.4, -2.6, 2.6, 12.4]) barred(node, mats, x, SILL.ground);
    for (const x of [-8.6, 8.6]) loop(node, mats, x, 2.9, -0.008);
    twinWindow(node, mats, 0, SILL.first, 1.05, 2.15, glass, [crown, harp, star]);
    for (const [x, emblem] of [[-12.4, moon], [-3.4, nib], [3.4, sheaf], [12.4, blades]] as const) leadedWindow(framed(node, x, 0, 0), mats, 0, SILL.first + 0.4, 0.42, 1.6, glass, emblem);
    mullioned(node, mats, 0, SILL.second, 3, glass);
    for (const x of [-12.2, -4.4, 4.4, 12.2]) mullioned(node, mats, x, SILL.second, 2, glass);
    chimneyBreast(node, mats, -8.6, 6.95, 2.0, 2.6);
    chimneyBreast(node, mats, 8.6, 6.95, 1.6, 3.4);
  } },
  // --- to the garden: an oriel over the walks, and a gallery to stand and look at it from ---
  { turn: Math.PI / 2, out: HALF, half: DEEP - 3.4, buttresses: [-3.6, 9.4], spouts: [-7.4, 7.4], dressed: (node, mats, glass) => {
    for (const x of [-7.6, 0.4, 6.6]) barred(node, mats, x, SILL.ground);
    oriel(node, mats, -6.6, 6.6, glass, [sheaf, moon, horseshoe]);
    twinWindow(node, mats, -0.4, SILL.first, 0.98, 2.2, glass, [moon, nib, star]);
    twinWindow(node, mats, 6.2, SILL.first, 0.98, 2.2, glass, [sheaf, crown, harp]);
    gallery(node, mats, 4.4, 10.98, 6.3, 5);
    mullioned(node, mats, -2.2, SILL.second, 2, glass);
    mullioned(node, mats, -8.9, SILL.second, 2, glass);
  } },
  // --- to the west: the kitchen's door and its great chimney ---
  { turn: -Math.PI / 2, out: HALF, half: DEEP - 3.4, buttresses: [-9.0], spouts: [-6.4, 6.4], dressed: (node, mats, glass) => {
    for (const x of [-6.6, -1.4, 4.4]) barred(node, mats, x, SILL.ground);
    for (const [x, emblem] of [[-8.6, sheaf], [-5.6, horseshoe]] as const) leadedWindow(framed(node, x, 0, 0), mats, 0, SILL.first + 0.4, 0.42, 1.6, glass, emblem);
    twinWindow(node, mats, 6.2, SILL.first, 0.98, 2.2, glass, [blades, horseshoe, star]);
    mullioned(node, mats, -6.8, SILL.second, 3, glass);
    for (const x of [3.0, 7.6]) mullioned(node, mats, x, SILL.second, 2, glass);
    chimneyBreast(node, mats, -1.4, 6.7, 2.4, 3.6);
  } },
];

/** A course along a face from `from` to `to`, or either side of where it's broken. */
function runs(half: number, broken = 0): (readonly [mid: number, long: number])[] {
  return broken ? [-1, 1].map((side) => [side * (broken + half) / 2, half - broken] as const) : [[0, half * 2]];
}

/** One face over the foot. */
function face(node: Node, mats: CastleMats, { half, broken, spouts, dressed }: Face, glass: LitMaterial): void {
  // (a vine cut along the string over the lowest windows, the front's broken where the portal's gable stands)
  for (const [mid, long] of runs(half, broken && PORTAL.half * 0.3)) {
    // (both on into the tower or the turret they end at: square to a round one, they stopped short of it)
    board(node, long + 0.4, 0.42, 0.06, mid, STRINGS[0] - 0.42, 0.02, mats.trim, { ease: 0.012, texel: TEXEL });
    frieze(node, mats, 'vine', long + 0.4, 0.32, mid, STRINGS[0] - 0.23, 0.05, { material: mats.carvedStone });
    trim(node, SECTIONS.cornice, long, 0.08, 0.13, 0.22, mid, STRINGS[0], 0, mats.trim);
  }
  for (const [mid, long] of runs(half, broken)) {
    trim(node, SECTIONS.cornice, long, 0.08, 0.13, 0.22, mid, STRINGS[1], 0, mats.trim);
    corbelTable(framed(node, mid, 0, 0), mats, long, HIGH - 0.46, 0, 0.32);
  }
  if (broken) for (const side of [-1, 1]) battlement(node, side > 0 ? broken : -half - 0.5, side > 0 ? half + 0.5 : -broken, HIGH, 0.16, mats, mats.keep);
  else battlement(node, -half - 0.5, half + 0.5, HIGH, 0.16, mats, mats.keep);
  for (const x of spouts) spout(framed(node, x, HIGH - 0.22, 0.34), mats);
  dressed(node, mats, glass);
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
  // (its edge over the steps a step's depth: thinner, the wall under it was a dark slot)
  board(node, 0.3, 0.215, out + 0.02, -half + 0.13, FOOT - 0.22, out / 2, mats.trim, { ease: 0.012, texel: TEXEL });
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

/** how much is left of the keep's slates, and of the pale stone among them, as they're seen through alone (cutaway.ts): the rafters
 *  under them and the stacks' feet stay (keepRoof.ts), or what was left read as a deck with crates on it */
const LEFT = { slates: 0.4, stacks: 0 };

/** Something of the keep's that stands over its roof's walk: a part of its own, left out while it hides whoever is up there, and
 *  with the keep. */
function risen(raising: Raising, keep: Node, name: string, outline: Cut['outline'], high: number, { left, goes }: Pick<Cut, 'left' | 'goes'> = {}): Node {
  const node = cuttable(raising, name, KEEP_AT, outline, KEEP_ROOF + high);
  Object.assign(raising.cuts[raising.cuts.length - 1], { on: keep, left, goes });
  return framed(node, 0, COURT, 0);
}

/** A tower at the corner to (sx, sz): open at its top with its own parapet, up steps from the walk, or under a cone a little
 *  way over it (no two alike: the one by the garden stands over them all). */
function turret(raising: Raising, keep: Node, up: Node, foot: Node, sx: -1 | 1, sz: -1 | 1): void {
  const { mats } = raising;
  const { turret: { x: across, z: down, r } } = KEEP;
  const [x, z] = [sx * across, sz * down];
  const node = framed(up, x, 0, z);
  const out = Math.atan2(x, z);
  const open = OPEN_TOPS.find((top) => top.sx === sx && top.sz === sz);
  if (open) {
    const floor = HIGH + topOver(open);
    drumTo(node, mats, r, floor, [-0.95, 0, 0.95].map((off) => out + off), 0);
    // (its steps come in along the parapet, toward the keep's middle)
    const { aside, piers } = topGap(open);
    roundParapet(node, mats, r + 0.13, floor, (px, pz) => Math.abs(px - aside) < 1.3 && pz * sz < 0, (px, pz, way, long) => {
      meetBox(raising, { x: KEEP.x + x + px, z: KEEP.z + z + pz, turn: way }, 'castle keep turret parapet',
        { x: [-long / 2, long / 2], y: [0, KEEP_ROOF + topOver(open) + 1.2], z: [-0.24, 0.24] }, { aloft: true, line: true });
    });
    for (const [px, pz] of piers) {
      meetBox(raising, { x: KEEP.x + x + px, z: KEEP.z + z + pz, turn: 0 }, 'castle keep turret pier',
        { x: [-0.25, 0.25], y: [0, KEEP_ROOF + topOver(open) + 1.2], z: [-0.24, 0.24] }, { aloft: true, line: true });
    }
  } else {
    // (high enough for the door onto the walk to stand clear of the corbels)
    const over = sx > 0 ? 4.1 : 2.9;
    const name = `castle keep turret ${sx > 0 ? 'east' : 'west'}`;
    tower(node, framed(risen(raising, keep, name, rounded(r + 0.5, x, z), over + 9), x, 0, z), r, HIGH + over, mats);
    // (its door onto the walk, shut)
    towerDoor(framed(node, -Math.sin(out) * (r - 0.03), HIGH, -Math.cos(out) * (r - 0.03), out + Math.PI), mats);
    meetDrum(raising, 'castle keep turret', KEEP.x + x, KEEP.z + z, r + 0.05, KEEP_ROOF + over + 6, true);
  }
  for (const y of STRINGS) band(node, mats, r, y, 0.1, 0.2);
  for (const y of [2.6, 11.9]) for (const off of [-0.95, 0, 0.95]) loop(framed(node, 0, 0, 0, out + off), mats, 0, y, r + (y < 4 ? 0.0 : -0.008));
  put(foot, drumStones(r + 0.36, r + 0.36, FOOT - 0.05), mats.wall, x, FOOT / 2 - 0.025, z);
  // (open in its middle: shut, the tower cut away was a pale disc on the ground)
  put(foot, ringWall(r - 0.4, r + 0.36, FOOT - 0.05, FOOT + 0.06), mats.trim, x, 0, z);
  put(foot, drumStones(r + 0.03, r + 0.36, 0.12, 28, true), mats.trim, x, FOOT + 0.12, z);
  meetDrum(raising, 'castle keep turret', KEEP.x + x, KEEP.z + z, r + 0.36, KEEP_ROOF + 2.6, false);
}

/** The keep. */
export function* keepOutside(raising: Raising, glass: LitMaterial, obstacles: Obstacle[]): Generator<void, Node, undefined> {
  const { mats } = raising;
  const { turret: { x: cornerX, z: cornerZ, r } } = KEEP;
  const top = COURT + HIGH;
  // (as high as its parapet, so it stays while he's on its roof: what stands over that goes alone, `risen`)
  const cut = cuttable(raising, 'castle keep', KEEP_AT, boxed(-cornerX - r, cornerX + r, -cornerZ - r, cornerZ + r), top + 1.3);
  raising.cuts[raising.cuts.length - 1].opens = true;
  const up = framed(cut, 0, COURT, 0);
  const foot = framed(kept(raising, 'castle keep foot', KEEP_AT), 0, COURT, 0);
  // --- its foot, which stays: the splayed plinth and the ground floor's flags over it ---
  block(foot, HALF * 2, FOOT - 0.03, DEEP * 2, 0, 0, 0, mats.keep);
  for (const { turn, out, half } of FACES) {
    const side = framed(foot, Math.sin(turn) * out, 0, Math.cos(turn) * out, turn);
    block(side, half * 2 + 0.7, FOOT - 0.28, 0.72, 0, 0, 0, mats.wall);
    trim(side, SECTIONS.cornice, half * 2 + 0.7, 0.42, 0.1, 0.24, 0, FOOT - 0.3, -0.066, mats.trim);
    // (its top weathered: what's seen of it from over it, once the keep's cut away)
    board(side, half * 2 + 0.88, 0.06, 0.45, 0, FOOT - 0.1, 0.226, mats.trim, { ease: 0.012, texel: TEXEL });
  }
  slabbed(foot, mats, shapes.plane(HALF * 2, DEEP * 2), 0, FOOT - 0.028, 0);
  keepCut(foot, mats, FOOT);
  frontSteps(raising);
  // --- what's cut away with him behind it ---
  // Leave room behind the arch for the open leaves and a spearman. The keep's
  // playable interior remains a separate place, reached at the usual threshold.
  const { half, height, depth } = FRONT.passage;
  // (its walk, and all that lies or stands on it, goes when the keep does, never by itself: a ghost of its paving lay over the
  //  yard's grass as more paving, where the walls, their parapet and the towers alone say what it is)
  const walk = framed(risen(raising, cut, 'castle keep walk', boxed(-0.1, 0.1, -0.1, 0.1), -1000, { goes: true }), 0, HIGH, 0);
  topMoved(block(up, HALF * 2, HIGH - FOOT, DEEP * 2 - depth, 0, FOOT, -depth / 2, mats.keep), walk, HIGH);
  const middle = DEEP - depth / 2;
  for (const side of [-1, 1]) {
    block(up, HALF - half, height, depth, side * (HALF + half) / 2, FOOT, middle, mats.keep);
  }
  topMoved(block(up, HALF * 2, HIGH - FOOT - height, depth, 0, FOOT + height, middle, mats.keep), walk, HIGH);
  board(up, half * 2, 0.04, depth + 0.04, 0, FOOT - 0.04, middle + 0.02, mats.flags, { ease: 0.006, texel: TEXEL });
  // The door into the hall at the far end of the passage.
  const hall = framed(up, 0, FOOT, DEEP - depth);
  for (const side of [-1, 1]) {
    board(hall, 0.16, 2.68, 0.14, side * 0.98, 0, 0.08, mats.beams);
    for (let i = 0; i < 5; i++) {
      board(hall, 0.175, 2.64, 0.07, side * (0.09 + i * 0.18), 0.02, 0.045, mats.planks);
    }
    for (const y of [0.38, 1.97]) board(hall, 0.84, 0.095, 0.026, side * 0.47, y, 0.092, mats.iron);
    put(hall, shapes.torus(0.073, 0.012, 6, 16), mats.iron, side * 0.16, 1.1, 0.1);
  }
  board(hall, 2.22, 0.19, 0.21, 0, 2.68, 0.11, mats.beams);
  board(hall, 0.045, 0.058, 0.36, 0, 2.82, 0.36, mats.iron);
  cage(hall, mats, 0, 2.42, 0.47);
  yield;
  for (const one of FACES) {
    face(framed(up, Math.sin(one.turn) * one.out, 0, Math.cos(one.turn) * one.out, one.turn), mats, one, glass);
    // (a buttress's foot is met, so it stays with the plinth)
    const frame: Frame = { x: KEEP.x + Math.sin(one.turn) * one.out, z: KEEP.z + Math.cos(one.turn) * one.out, turn: one.turn };
    const [low, high] = [foot, up].map((node) => framed(node, Math.sin(one.turn) * one.out, 0, Math.cos(one.turn) * one.out, one.turn));
    for (const x of one.buttresses) {
      block(framed(low, x, 0, 0), 1.0, FOOT, 0.92, 0, 0, 0.44, mats.wall);
      board(low, 1.08, 0.1, 0.94, x, FOOT, 0.474, mats.trim, { ease: 0.03, texel: TEXEL });
      buttress(high, mats, x, FOOT + 0.1, STRINGS[0] - 0.75);
      meetBox(raising, frame, 'castle keep', { x: [x - 0.5, x + 0.5], y: [0, COURT + FOOT + 3], z: [-0.1, 0.9] }, { aloft: false });
    }
    yield;
  }
  topMoved(block(up, HALF * 2 + 0.74, 0.46, DEEP * 2 + 0.74, 0, HIGH - 0.462, 0, mats.keep), walk, HIGH);
  // --- the front's middle: a gable between two turrets, over the walk ---
  const middleWide = MIDDLE.turret + 1.1;
  const gable = framed(risen(raising, cut, 'castle keep gable', boxed(-middleWide, middleWide, DEEP - 0.9, DEEP + 1.1), 5.5), 0, 0, DEEP);
  for (const side of [-1, 1]) {
    tourelle(gable, mats, side * MIDDLE.turret);
    meetDrum(raising, 'castle keep gable', KEEP.x + side * MIDDLE.turret, KEEP.z + DEEP + 0.12, 1.02, KEEP_ROOF + 5.4, true);
  }
  steppedGable(gable, mats, MIDDLE.gable);
  backStair(raising, up);
  yield;
  for (const sx of [-1, 1] as const) for (const sz of [-1, 1] as const) turret(raising, cut, up, foot, sx, sz);
  yield;
  const [slates, stacks] = (['slates', 'stacks'] as const).map((part) =>
    framed(risen(raising, cut, `castle keep ${part}`, boxed(-13.1, 13.1, -6.4, 10.8), 9.5, { left: LEFT[part], goes: true }), 0, HIGH, 0));
  keepRoof(walk, slates, stacks, mats, glass);
  yield;
  roofWalk(raising, walk, stacks, obstacles);
  meetRoof(raising);
  // --- what's met of it, on the ground and from the walls: its walls, the door shut in its portal, the portal's piers ---
  meetBox(raising, KEEP_AT, 'castle keep', { x: [-HALF - 0.36, HALF + 0.36], y: [0, top + 1.2], z: [-DEEP - 0.36, DEEP + 0.02] }, { aloft: false });
  const plinth: Frame = { ...KEEP_AT, z: KEEP.z + DEEP };
  for (const side of [-1, 1]) {
    meetBox(raising, plinth, 'castle keep', { x: side > 0 ? [FRONT.half, HALF] : [-HALF, -FRONT.half], y: [0, COURT + FOOT], z: [-0.2, 0.36] }, { aloft: false });
    meetBox(raising, plinth, 'castle keep pillar', { x: side > 0 ? [1.4, 2.7] : [-2.7, -1.4], y: [0, COURT + FOOT + 4], z: [-0.1, 1.07] }, { aloft: false });
  }
  meetBox(raising, plinth, 'castle keep door', { x: [-1.45, 1.45], y: [0, COURT + FOOT + 4], z: [-0.1, 0.45] }, { aloft: false });
  return cut;
}

/** Attach moving parts to the same cutaway after static masonry is restored. */
export function* hangEntrance(keep: Node, mats: CastleMats, updaters: Updater[]): Generator<void, (open: number) => void> {
  const front = framed(keep, 0, COURT, DEEP);
  const swing = yield* portal(framed(front, 0, FOOT, 0), mats);
  for (const side of [-1, 1]) banner(front, side * 2.62, 11.7, 0.3, 0.95, 3.0, mats, updaters);
  return swing;
}
