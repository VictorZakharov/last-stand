// What's left of the keep as it's seen through from over it: its ground floor cut a little over the boards, as a mason's
// plan has it. The outer walls as thick as they are, the corner towers hollow with their winding steps, and the walls
// between its rooms with their doorways (data/castleRooms.ts). It stands inside the keep, so it's seen only then. Paved flat
// from wall to wall it read as a foundation nobody had built on (from the owner: "we need better indication that its a
// keep, visually, looks like leveled foundation").
import { BACK, FRONT, KEEP } from '../../data/castlePlan';
import { DOORWAY, INSIDE } from '../../data/castleKeep';
import { INNER_WALLS, KEEP_ROOMS, type InnerWall, type KeepRoomId } from '../../data/castleRooms';
import { Node, Vec3, type Material } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { mulberry, TAU } from '../../util';
import { Laid } from './eased';
import { keepCutRooms } from './keepCutRooms';
import type { CastleMats } from './mats';
import { ringWall } from './raising';
import { block, put, TEXEL } from './wallwork';

/** how high the outer walls and the towers are cut over the floor, the walls between the rooms, how thick a wall's pale
 *  cut face is, and how wide a thick wall's dressed stones are either side (m) */
const CUT = { outer: 1.15, inner: 0.95, tower: 2.1, face: 0.05, dressed: 0.42 };
/** how far a cut wall stands in from the whole one's faces, so the two never share a plane (m) */
const WITHIN = 0.03;
/** the towers' walls, their newels' radius and the steps a turn */
const DRUM = { thick: 0.85, newel: 0.2, steps: 14 };
/** the rooms with boards underfoot; the rest are flagged */
const BOARDED: readonly KeepRoomId[] = ['armoury', 'council', 'guardRoom', 'muniments', 'treasury'];

type Span = readonly [from: number, to: number];

/** `from` to `to` less the doorways at `doors`, each `half` to either side. */
function parted(from: number, to: number, doors: readonly number[], half: number): Span[] {
  const spans: Span[] = [];
  let begun = from;
  for (const door of [...doors].sort((one, other) => one - other)) {
    if (door - half > begun) spans.push([begun, door - half]);
    begun = door + half;
  }
  if (to > begun) spans.push([begun, to]);
  return spans;
}

/** The keep's cut courses under `foot`, its ground floor at `floor`. */
export function keepCut(foot: Node, mats: CastleMats, floor: number): void {
  const cut = new Node();
  cut.name = 'castle keep plan';
  foot.add(cut);
  const wall = (west: number, east: number, north: number, south: number, high: number): void => {
    const [wide, deep, x, z] = [east - west, south - north, (east + west) / 2, (south + north) / 2];
    block(cut, wide, high, deep, x, floor - 0.03, z, mats.wall);
    // (a thick wall's core is rubble between two dressed faces: capped whole, it was a plain pale band two metres wide, and in laid
    //  courses a paved way)
    const top = floor - 0.03 + high;
    if (Math.min(wide, deep) < CUT.dressed * 3) return void block(cut, wide + 0.012, CUT.face, deep + 0.012, x, top, z, mats.trim);
    const core = CUT.dressed * 2 - 0.02;
    block(cut, wide > deep ? wide : wide - core, 0.022, wide > deep ? deep - core : deep, x, top - 0.01, z, mats.rubble);
    for (const side of [-1, 1]) {
      if (wide > deep) block(cut, wide, CUT.face, CUT.dressed, x, top, z + (side * (deep - CUT.dressed)) / 2, mats.trim);
      else block(cut, CUT.dressed, CUT.face, deep, x + (side * (wide - CUT.dressed)) / 2, top, z, mats.trim);
    }
  };
  // --- the outer walls, open at the great door and the kitchen's ---
  const [half, deep] = [KEEP.half - WITHIN, KEEP.deep - WITHIN];
  for (const [from, to] of parted(-half, half, [0], FRONT.passage.half + WITHIN)) wall(from, to, INSIDE.z, deep, CUT.outer);
  wall(-half, half, -deep, -INSIDE.z, CUT.outer);
  wall(INSIDE.x, half, -INSIDE.z, INSIDE.z, CUT.outer);
  for (const [from, to] of parted(-INSIDE.z, INSIDE.z, [BACK.z - KEEP.z], BACK.half + WITHIN)) wall(-half, -INSIDE.x, from, to, CUT.outer);
  // --- the walls between its rooms ---
  const inner = ({ along, at, from, to, thick, doors }: InnerWall): void => {
    for (const [begin, end] of parted(from, to, doors, DOORWAY.half)) {
      if (along === 'x') wall(begin, end, at - thick / 2, at + thick / 2, CUT.inner);
      else wall(at - thick / 2, at + thick / 2, begin, end, CUT.inner);
    }
  };
  for (const one of INNER_WALLS) if (!one.up) inner(one);
  // --- the boards ---
  for (const id of BOARDED) {
    const { west, east, north, south } = KEEP_ROOMS[id];
    laid(cut, mats.planks, (west + east) / 2, floor - 0.012, (north + south) / 2, east - west, south - north);
  }
  // --- the towers, their steps winding up to the cut ---
  const { x: across, z: down, r } = KEEP.turret;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const tower = new Node();
    tower.position.set(sx * across, 0, sz * down);
    cut.add(tower);
    const room = r - DRUM.thick;
    put(tower, ringWall(room, r - WITHIN, floor - 0.03, floor + CUT.tower), mats.wall, 0, 0, 0);
    put(tower, ringWall(room - 0.006, r - WITHIN + 0.006, floor + CUT.tower, floor + CUT.tower + CUT.face), mats.trim, 0, 0, 0);
    put(tower, shapes.cylinder(DRUM.newel, DRUM.newel, CUT.tower + 0.2, 12), mats.trim, 0, floor + (CUT.tower + 0.14) / 2, 0);
    for (let k = 0; k < DRUM.steps; k++) {
      const top = floor + 0.02 + (CUT.tower * k) / DRUM.steps;
      put(tower, ringWall(DRUM.newel - 0.02, room + 0.02, floor - 0.1, top, (k / DRUM.steps) * TAU, ((k + 1) / DRUM.steps) * TAU), mats.rubble, 0, 0, 0);
    }
  }
  keepCutRooms(cut, mats, floor, CUT.inner);
  cut.traverse((node) => { node.castShadow = false; });
}

/** how wide a board is, and how long at the least and the most (m) */
const BOARD = { wide: 0.26, least: 1.7, most: 3.4 };
/** Boards laid flat under `parent`, each a piece of the picture of its own: as one sheet, one knot stood in rows over a room. */
function laid(parent: Node, material: Material, x: number, y: number, z: number, wide: number, long: number): void {
  const rng = mulberry(Math.round(977 + x * 13 + z * 7));
  const boards = new Laid();
  const up = new Vec3(0, 1, 0);
  const rows = Math.round(long / BOARD.wide), each = long / rows;
  for (let row = 0; row < rows; row++) {
    const [near, far] = [row * each - long / 2 + 0.006, (row + 1) * each - long / 2 - 0.006];
    for (let from = -wide / 2 - rng() * BOARD.least; from < wide / 2;) {
      const to = from + BOARD.least + rng() * (BOARD.most - BOARD.least);
      const [begins, ends] = [Math.max(from + 0.006, -wide / 2), Math.min(to - 0.006, wide / 2)];
      const [aside, along] = [rng(), rng()];
      const corner = (px: number, pz: number): number => boards.corner(new Vec3(px, 0, pz), up, pz * TEXEL + aside, px * TEXEL + along);
      if (ends - begins > 0.05) boards.quad(corner(begins, near), corner(ends, near), corner(ends, far), corner(begins, far), up);
      from = to;
    }
  }
  put(parent, boards.geometry(), material, x, y, z);
}
