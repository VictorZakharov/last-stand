// The keep's joined furniture, each piece built once and stood where a room wants it (dressing.ts below stairs,
// upperRooms.ts above): tables, chairs, stools, chests, presses, settles, beds and a lectern, of eased and turned walnut
// with carving, gilt and velvet on them (joinery.ts), to the Homestead's furniture's measure (src/furniture). What lies
// on them is wares.ts'. Each takes its node (its frame: its own middle on the floor, or a wall's face at z = 0, the
// room to +z).
import { Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { openBook } from './bound';
import { coverlet, pillow, ticking } from './bedding';
import { roundMoulding } from './eased';
import {
  board, boss, crest, cushion, fine, framed, frieze, padded, panel, pull, raked, relief, roundFrieze, SECTIONS, strap, stud, trim,
  turned, type Paint,
} from './joinery';
import { add, drum } from './kit';
import type { CastleMats } from './mats';
import { rest } from './rest';
import type { Woven } from './woollens';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);

/** A table: a moulded top, a carved arcade under it, four turned legs and the stretchers between them. */
export function table(node: Node, mats: CastleMats, wide: number, deep: number, high = 0.78): void {
  const lip = 0.02;
  board(node, wide - lip * 2, 0.045, deep - lip * 2, 0, high - 0.045, 0, mats.planks);
  trim(node, SECTIONS.rail, wide - lip * 2, deep - lip * 2, lip, 0.042, 0, high - 0.044, -deep / 2 + lip, mats.timber, false);
  const [halfX, halfZ] = [wide / 2 - 0.09, deep / 2 - 0.09];
  const under = high - 0.045;
  for (const side of [-1, 1]) {
    board(node, halfX * 2 - 0.05, 0.1, 0.024, 0, under - 0.1, side * halfZ, mats.timber);
    board(node, 0.024, 0.1, halfZ * 2 - 0.05, side * halfX, under - 0.1, 0, mats.timber);
    frieze(node, mats, 'arcade', halfX * 2 - 0.08, 0.082, 0, under - 0.05, side * (halfZ + 0.012), { turn: side < 0 ? Math.PI : 0 });
    frieze(node, mats, 'arcade', halfZ * 2 - 0.08, 0.082, side * (halfX + 0.012), under - 0.05, 0, { turn: side * Math.PI / 2 });
    for (const end of [-1, 1]) {
      const [x, z] = [side * halfX, end * halfZ];
      board(node, 0.075, 0.13, 0.075, x, under - 0.13, z, mats.timber);
      for (const [turn, dx, dz] of [[side * Math.PI / 2, side, 0], [end < 0 ? Math.PI : 0, 0, end]]) {
        boss(node, mats, 'rosette', 0.028, x + dx * 0.0375, under - 0.055, z + dz * 0.0375, { turn });
      }
      turned(node, 'leg', 0.043, under - 0.13 - 0.12, x, 0.12, z, mats.timber, 10);
      board(node, 0.07, 0.075, 0.07, x, 0.05, z, mats.timber);
      turned(node, 'bun', 0.042, 0.05, x, 0, z, mats.timber, 9);
    }
    fine(board(node, 0.045, 0.04, halfZ * 2 - 0.07, side * halfX, 0.068, 0, mats.timber));
  }
  if (wide > 0.8) fine(board(node, halfX * 2 - 0.045, 0.04, 0.06, 0, 0.068, 0, mats.timber));
}

/** A round table: a moulded top, a carved band under it, and a turned pillar on four sawn feet. */
export function roundTable(node: Node, mats: CastleMats, r: number, high = 0.78): void {
  const sides = r > 1 ? 44 : 30;
  drum(node, r - 0.022, r - 0.022, 0.045, 0, high - 0.045, 0, mats.planks, sides);
  add(node, roundMoulding(r - 0.022, SECTIONS.rail, 0.022, 0.042, sides), mats.timber, 0, high - 0.044, 0);
  drum(node, r - 0.14, r - 0.14, 0.1, 0, high - 0.145, 0, mats.timber, sides);
  roundFrieze(node, mats, 'arcade', r - 0.137, 0.086, high - 0.138, sides);
  const stout = Math.min(0.24, 0.1 + r * 0.09);
  turned(node, 'pillar', stout, high - 0.145 - 0.09, 0, 0.09, 0, mats.timber, 16);
  roundFoot(node, mats, Math.min(r - 0.2, 0.85), stout);
}

/** Four feet sawn to a curve under a pillar, each reaching `reach` out. */
function roundFoot(node: Node, mats: CastleMats, reach: number, stout: number): void {
  drum(node, stout * 0.9, stout, 0.06, 0, 0.06, 0, mats.timber, 16);
  for (let k = 0; k < 4; k++) {
    const foot = framed(node, 0, 0, 0, (TAU * k) / 4 + Math.PI / 4);
    raked(foot, 'post', 0.045, V(0, 0.09, reach * 0.1), V(0, 0.055, reach * 0.92), mats.timber);
    board(foot, 0.1, 0.05, 0.16, 0, 0.035, reach * 0.9, mats.timber);
    turned(foot, 'bun', 0.045, 0.036, 0, 0, reach * 0.92, mats.timber, 9);
  }
}

/** A high-backed chair, its velvet where `velvet` says: turned in front, posts to its back, a carved crest over it. */
export function chair(node: Node, mats: CastleMats, x: number, z: number, turn: number, velvet: Paint | null = mats.velvet): void {
  const seat = framed(node, x, 0, z, turn);
  rest(node, { kind: 'chair', height: velvet ? 0.52 : 0.46, yaw: turn, slide: turn === 0 ? seat : undefined });
  board(seat, 0.52, 0.045, 0.49, 0, 0.415, 0, mats.planks);
  if (velvet) cushion(seat, mats, 0.45, 0.075, 0.41, 0, 0.452, 0.025, velvet);
  for (const side of [-1, 1]) {
    const post = side * 0.215;
    turned(seat, 'short', 0.034, 0.35, post, 0, 0.2, mats.timber, 8);
    board(seat, 0.056, 0.07, 0.056, post, 0.345, 0.2, mats.timber);
    boss(seat, mats, 'rosette', 0.022, post, 0.38, 0.228);
    board(seat, 0.048, 0.5, 0.048, post, 0, -0.2, mats.timber);
    turned(seat, 'post', 0.027, 0.55, post, 0.5, -0.2, mats.timber, 8);
    turned(seat, 'finial', 0.032, 0.1, post, 1.05, -0.2, mats.timber, 8);
    fine(board(seat, 0.03, 0.035, 0.36, post, 0.15, 0, mats.timber));
    fine(board(seat, 0.022, 0.065, 0.36, post, 0.35, 0, mats.timber));
    frieze(seat, mats, 'braid', 0.33, 0.045, side * 0.226, 0.382, 0, { turn: side * Math.PI / 2 });
  }
  fine(board(seat, 0.4, 0.035, 0.03, 0, 0.15, 0.02, mats.timber));
  fine(board(seat, 0.385, 0.068, 0.022, 0, 0.347, 0.205, mats.timber));
  frieze(seat, mats, 'vine', 0.37, 0.052, 0, 0.381, 0.216);
  // --- its back: a panel carved behind, padded before, and a crest on two rails ---
  board(seat, 0.385, 0.045, 0.034, 0, 0.555, -0.2, mats.timber);
  board(seat, 0.385, 0.045, 0.034, 0, 0.945, -0.2, mats.timber);
  board(seat, 0.36, 0.35, 0.016, 0, 0.598, -0.2, mats.timber);
  relief(seat, mats, 'lozenge', 0.33, 0.33, 0, 0.773, -0.208, { turn: Math.PI });
  if (velvet) {
    padded(seat, 0.34, 0.325, 0, 0.773, -0.187, velvet);
    for (let k = 0; k < 7; k++) for (const side of [-1, 1]) stud(seat, side * 0.17, 0.63 + k * 0.047, -0.187, 0.006, mats.gold);
  } else relief(seat, mats, 'lozenge', 0.33, 0.33, 0, 0.773, -0.192);
  crest(seat, 0.385, 0.15, 0.03, 0, 0.985, -0.2, mats.timber);
  for (const side of [0, Math.PI]) boss(seat, mats, 'rosette', 0.05, 0, 1.067, side ? -0.215 : -0.185, { turn: side });
}

/** A three-legged stool: a dished seat on turned legs, a rung between each two. */
export function stool(node: Node, mats: CastleMats, x: number, z: number, high = 0.46): void {
  const at = framed(node, x, 0, z);
  // (a rider's isn't sat on: his bed is made and his stool stands by it, as he left them)
  if (x === 0 && z === 0 && node.name !== "a rider's stool") rest(node, { kind: 'stool', height: high - 0.008 });
  const seat = [[0, 0], [0.13, 0], [0.165, 0.012], [0.172, 0.026], [0.166, 0.04], [0.15, 0.045], [0.08, 0.036], [0, 0.034]] as const;
  const top = shapes.lathe(seat.map(([r, y]) => new Vec2(r, y)), 20);
  // (a board's grain across it: as turned, it ran out from the middle)
  const { position, uv } = top.attributes;
  for (let k = 0; k < position.count; k++) uv.setXY(k, position.getX(k), position.getZ(k) + position.getY(k));
  add(at, top, mats.planks, 0, high - 0.045, 0);
  const feet = [0, 1, 2].map((k) => {
    const angle = (TAU * k) / 3 + 0.4;
    const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
    const [foot, head] = [V(cos * 0.18, 0, sin * 0.18), V(cos * 0.09, high - 0.035, sin * 0.09)];
    raked(at, 'short', 0.024, foot, head, mats.timber);
    return foot.lerp(head, 0.32);
  });
  feet.forEach((from, k) => fine(raked(at, 'post', 0.011, from, feet[(k + 1) % 3], mats.timber, 6)));
}

/** A round-lidded chest, its front to +z: three carved panels, a staved lid, iron straps, a lock and a ring at each end. */
export function chest(node: Node, mats: CastleMats, x: number, z: number, wide = 0.95, turn = 0): void {
  const box = framed(node, x, 0, z, turn);
  const [deep, high] = [0.5, 0.42];
  trim(box, SECTIONS.foot, wide - 0.03, deep - 0.03, 0.026, 0.07, 0, 0.018, -deep / 2 + 0.015, mats.timber, false);
  for (const side of [-1, 1]) for (const end of [-1, 1]) turned(box, 'bun', 0.045, 0.035, side * (wide / 2 - 0.06), 0, end * 0.18, mats.timber, 9);
  board(box, wide - 0.03, high - 0.03, deep - 0.03, 0, 0.03, 0, mats.planks);
  frieze(box, mats, 'braid', wide - 0.06, 0.04, 0, high - 0.03, deep / 2 - 0.015);
  const strapAt = wide * 0.27;
  const [mid, side] = [strapAt * 2 - 0.08, wide / 2 - strapAt - 0.07];
  // (a palmette here read as coals behind a grate: lit tongues, dark between)
  relief(box, mats, 'vine', mid, 0.17, 0, 0.215, deep / 2 - 0.015);
  for (const end of [-1, 1]) {
    relief(box, mats, 'lozenge', Math.min(side, 0.2), 0.2, end * (strapAt + 0.035 + side / 2), 0.225, deep / 2 - 0.015);
    relief(box, mats, 'lozenge', 0.24, 0.24, end * (wide / 2 - 0.015), 0.225, 0, { turn: end * Math.PI / 2 });
    pullRing(box, mats, end * (wide / 2 - 0.012), 0.24, end);
  }
  chestLid(box, mats, wide, deep, high);
  for (const end of [-1, 1]) {
    const at = end * strapAt;
    fine(board(box, 0.045, high - 0.05, 0.01, at, 0.05, deep / 2 - 0.011, mats.iron));
    fine(add(box, shapes.torus(deep / 2 + 0.006, 0.02, 4, 14, Math.PI).scale(1, 1, 1).rotateY(Math.PI / 2), mats.iron, at, high + 0.012, 0));
    for (const y of [0.09, 0.19, 0.29, 0.38]) stud(box, at, y, deep / 2 - 0.006, 0.009, mats.gold);
  }
  // (its lock)
  fine(board(box, 0.12, 0.13, 0.012, 0, 0.3, deep / 2 - 0.006, mats.gold));
  fine(board(box, 0.05, 0.12, 0.016, 0, 0.37, deep / 2 + 0.006, mats.iron));
  fine(add(box, shapes.circle(0.011, 8), mats.dark, 0, 0.335, deep / 2 + 0.0145));
}
/** A ring hung on a chest's end. */
function pullRing(box: Node, mats: CastleMats, x: number, y: number, end: number): void {
  pull(framed(box, x, 0, 0, end * Math.PI / 2), mats, 0, y, 0, 0.042);
}
/** A chest's lid, coopered of nine staves between two arched ends. */
export function chestLid(box: Node, mats: CastleMats, wide: number, deep: number, high: number): void {
  const staves = 9, r = deep / 2 - 0.004;
  for (let k = 0; k < staves; k++) {
    const angle = Math.PI * ((k + 0.5) / staves);
    const stave = board(box, wide - 0.05, 0.022, 2 * r * Math.sin(Math.PI / staves / 2) + 0.004, 0, 0, 0, k % 2 ? mats.planks : mats.boards);
    stave.position.set(0, high + 0.012 + Math.sin(angle) * (r - 0.012), Math.cos(angle) * (r - 0.012));
    stave.rotation.x = Math.PI / 2 - angle;
  }
  for (const end of [-1, 1]) {
    const arch = add(box, shapes.cylinder(r + 0.006, r + 0.006, 0.03, 16, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), mats.timber, end * (wide / 2 - 0.02),
      high + 0.01, 0);
    arch.name = 'lid end';
  }
  trim(box, SECTIONS.rail, wide - 0.03, deep - 0.02, 0.02, 0.028, 0, high - 0.008, -deep / 2 + 0.01, mats.timber, false);
}

/** The back of what stands against a wall, framed up: stiles and rails about its boards, the wall's face at z = 0. From above, the wall
 *  cut away, it's what's seen of a piece by a south one, and a bare board there read as cardboard. */
function framedBack(node: Node, mats: CastleMats, wide: number, low: number, high: number): void {
  const bays = Math.max(2, Math.round(wide / 0.6));
  for (let k = 0; k <= bays; k++) board(node, 0.075, high, 0.012, (k / bays - 0.5) * (wide - 0.075), low, 0.0065, mats.timber, { ease: 0.003 });
  for (const y of [low, low + high - 0.08]) board(node, wide - 0.02, 0.08, 0.01, 0, y, 0.0075, mats.timber, { ease: 0.003 });
}

/** A tall press against a wall: two carved doors over two drawers, turned columns at its corners, a vine under its cornice. */
export function press(node: Node, mats: CastleMats, wide: number, high: number, deep = 0.55): void {
  const [inner, front] = [wide - 0.08, deep - 0.05];
  board(node, inner, high - 0.1, front - 0.012, 0, 0.05, front / 2 + 0.006, mats.planks);
  framedBack(node, mats, inner, 0.05, high - 0.1);
  // (its top boarded within the cornice)
  for (let k = 0; k < 3; k++) fine(board(node, inner - 0.02, 0.014, front / 3 - 0.006, 0, high - 0.05, ((k + 0.5) * front) / 3, mats.planks, { ease: 0.003 }));
  trim(node, SECTIONS.foot, inner, front, 0.045, 0.12, 0, 0, 0, mats.timber);
  trim(node, SECTIONS.cornice, inner, front, 0.085, 0.15, 0, high - 0.15, 0, mats.timber);
  frieze(node, mats, 'vine', inner - 0.02, 0.1, 0, high - 0.215, front);
  for (const side of [-1, 1]) {
    frieze(node, mats, 'vine', front - 0.04, 0.1, side * inner / 2, high - 0.215, front / 2, { turn: side * Math.PI / 2 });
    relief(node, mats, 'tracery', front - 0.1, (front - 0.1) * 1.47, side * inner / 2, high * 0.62, front / 2, { turn: side * Math.PI / 2 });
    relief(node, mats, 'lozenge', front - 0.1, front - 0.1, side * inner / 2, 0.42, front / 2, { turn: side * Math.PI / 2 });
  }
  const [sill, head] = [0.36, high - 0.285];
  fine(trim(node, SECTIONS.rail, inner, front, 0.018, 0.03, 0, sill - 0.03, 0, mats.timber));
  fine(trim(node, SECTIONS.rail, inner, front, 0.018, 0.03, 0, head, 0, mats.timber));
  for (const side of [-1, 1]) {
    const leaf = inner / 2 - 0.085;
    const x = side * (leaf / 2 + 0.006);
    // (a drawer, and over it a door: linenfold below, tracery above)
    fine(board(node, leaf, 0.17, 0.022, x, 0.14, front + 0.011, mats.planks));
    frieze(node, mats, 'braid', leaf - 0.05, 0.05, x, 0.262, front + 0.022);
    for (const along of [-0.25, 0.25]) pull(node, mats, x + leaf * along, 0.215, front + 0.022);
    const low = (head - sill) * 0.36;
    for (const half of [-1, 1]) panel(node, mats, 'linen', leaf / 2, low, x + half * leaf / 4, sill, front, { wide: 0.035 });
    panel(node, mats, 'tracery', leaf, head - sill - low, x, sill + low, front, { wide: 0.055, deep: 0.026 });
    for (const y of [sill + low * 0.5, sill + low + 0.03, head - 0.04]) strap(node, leaf * 0.42, side * (leaf + 0.004), y, front + 0.026, -side, mats.iron);
    pull(node, mats, side * 0.036, sill + low + 0.2, front + 0.026, 0.022);
    turned(node, 'post', 0.036, head - sill - 0.03, side * (inner / 2 - 0.038), sill, front + 0.03, mats.timber, 9);
  }
}

/** A bed for one, its head to -z, made up under `cover`; the hero's to lie on unless it's `kept`. */
export function cot(node: Node, mats: CastleMats, cover: Woven, kept = false): void {
  if (!kept) rest(node, { kind: 'bed', height: 0.545, side: 0.46 });
  for (const side of [-1, 1]) {
    board(node, 0.045, 0.16, 1.9, side * 0.43, 0.24, 0, mats.timber);
    frieze(node, mats, 'braid', 1.8, 0.07, side * 0.4525, 0.32, 0, { turn: side * Math.PI / 2 });
    for (const [z, high] of [[-0.98, 0.95], [0.98, 0.62]]) {
      board(node, 0.066, 0.4, 0.066, side * 0.44, 0.03, z, mats.timber);
      turned(node, 'bun', 0.038, 0.032, side * 0.44, 0, z, mats.timber, 8);
      turned(node, 'post', 0.032, high - 0.43, side * 0.44, 0.43, z, mats.timber, 8);
      turned(node, 'finial', 0.034, 0.09, side * 0.44, high, z, mats.timber, 8);
    }
  }
  board(node, 0.82, 0.36, 0.03, 0, 0.4, -0.98, mats.timber);
  frieze(node, mats, 'arcade', 0.76, 0.14, 0, 0.665, -0.965);
  crest(node, 0.82, 0.16, 0.03, 0, 0.76, -0.98, mats.timber);
  boss(node, mats, 'star', 0.055, 0, 0.845, -0.965);
  board(node, 0.82, 0.22, 0.03, 0, 0.28, 0.98, mats.timber);
  frieze(node, mats, 'arcade', 0.76, 0.14, 0, 0.4, 0.995);
  ticking(node, mats, 0.8, 0.16, 1.88, 0.36, 0);
  coverlet(node, mats, cover, 0.815, 0.53, 1.32, 0.29, 0.12);
  pillow(node, mats, 0.56, 0.13, 0.34, 0, 0.53, -0.74);
}

/** A lectern: a turned pillar on a stepped foot, a carved slope and an open book on it (read from +z). */
export function lectern(node: Node, mats: CastleMats): void {
  for (const [r, y, high] of [[0.25, 0, 0.045], [0.2, 0.045, 0.04]]) drum(node, r, r + 0.012, high, 0, y, 0, mats.timber, 8);
  roundFrieze(node, mats, 'braid', 0.207, 0.036, 0.047, 24);
  turned(node, 'pillar', 0.12, 0.92, 0, 0.085, 0, mats.timber, 12);
  const slope = framed(node, 0, 1.08, 0);
  slope.rotation.x = 0.5;
  board(slope, 0.64, 0.035, 0.46, 0, 0, 0, mats.planks);
  board(slope, 0.64, 0.055, 0.03, 0, 0.012, 0.225, mats.timber);
  frieze(slope, mats, 'vine', 0.6, 0.046, 0, 0.04, 0.24);
  for (const side of [-1, 1]) turned(slope, 'knob', 0.026, 0.05, side * 0.3, 0.064, 0.225, mats.gold, 9);
  openBook(slope, mats, 0.52, 0.36, 0, 0.036, -0.02);
}

/** A bench with a back against a wall (its frame: the wall's face at z = 0): linenfold behind, turned arms, velvet squabs. */
export function settle(node: Node, mats: CastleMats, wide: number, velvet: Paint = mats.velvet): void {
  rest(node, { kind: 'bench', height: 0.54, span: wide / 2 - 0.33, depth: 0.27 });
  const bays = Math.max(2, Math.round(wide / 0.55));
  const bay = (wide - 0.1) / bays;
  board(node, wide - 0.06, 0.32, 0.36, 0, 0.1, 0.25, mats.timber);
  trim(node, SECTIONS.foot, wide - 0.04, 0.43, 0.03, 0.11, 0, 0, 0.005, mats.timber);
  board(node, wide + 0.04, 0.045, 0.47, 0, 0.42, 0.26, mats.planks);
  board(node, wide - 0.02, 0.9, 0.023, 0, 0.44, 0.0235, mats.planks);
  framedBack(node, mats, wide - 0.02, 0.44, 0.9);
  for (let k = 0; k < bays; k++) {
    const x = (k - (bays - 1) / 2) * bay;
    panel(node, mats, 'linen', bay, 0.56, x, 0.62, 0.035, { wide: 0.045 });
    relief(node, mats, 'palmette', bay - 0.07, 0.19, x, 0.27, 0.43);
    cushion(node, mats, bay - 0.02, 0.095, 0.38, x, 0.455, 0.27, velvet);
  }
  frieze(node, mats, 'vine', wide - 0.06, 0.12, 0, 1.25, 0.035);
  trim(node, SECTIONS.cornice, wide - 0.02, 0.05, 0.065, 0.1, 0, 1.34, 0, mats.timber);
  for (const side of [-1, 1]) {
    const x = side * (wide / 2 - 0.02);
    turned(node, 'short', 0.03, 0.26, x, 0.465, 0.43, mats.timber, 9);
    board(node, 0.075, 0.04, 0.46, x, 0.725, 0.25, mats.timber);
    boss(node, mats, 'rosette', 0.032, x, 0.745, 0.48);
  }
}
