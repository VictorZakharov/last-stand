// The keep's inside as a shell (data/castleKeep.ts: its plan): its floors, its outer walls with their
// lancets, the walls between the hall and the rooms off it with their round-topped doorways, and its ceilings. From above
// the ceilings and the inner walls over their lowest courses are left out, and an outer wall the camera stands outside of
// (`cutAway` in keepRoom.ts), so every room is seen into. The upper floor's own, its floors, galleries and stairs, are
// storey.ts'.
import { DOORWAY, HALL, INSIDE, UPPER } from '../../data/castleKeep';
import { Color, Geometry, LitMaterial, Mat4, Mesh, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import type { Obstacle } from '../../types';
import { TAU } from '../../util';
import { boxWithUV } from '../propKit';
import type { KeepOff } from './balustrade';
import { windowCurtains } from './curtains';
import { leadedGlass, leadedWindow } from './glazing';
import { ceilings } from './hallRoof';
import { board, panel, pull, SECTIONS, strap, trim } from './joinery';
import { block } from './kit';
import type { CastleMats } from './mats';
import { dressWalls } from './roomWalls';
import { doorCase } from './stonework';
import { buildStorey } from './storey';
import { opening } from './wallwork';

/** the keep's outer walls */
export const SIDES = ['north', 'south', 'west', 'east'] as const;
export type Side = (typeof SIDES)[number];

/** how high the courses left of an inner wall are, seen from above, and of an outer one (m) */
const LEFT = { inner: 1.0, outer: 0.35 };
/** metres of wall a repeat of its stones covers, as ward.ts' `TEXEL` */
const TEXEL = 0.5;
/** the way out's door: its half width and its spring (m) */
const DOOR = { half: 1.25, spring: 2.3 };

/** The shell as built. */
export interface Shell {
  sides: Record<Side, Node>;
  /** what's over the inner walls' lowest courses under the upper floor: `west` and `east` of the hall, each with what
   *  hangs on it, and between the rooms */
  inner: Record<'west' | 'east' | 'between', Node>;
  /** the upper floor with all that stands on it, and its own inner walls over their lowest courses, as `inner` */
  storey: Node;
  above: Record<'west' | 'east' | 'between', Node>;
  ceiling: Node;
  /** the windows' glass, lit by the day outside (keepRoom.ts sets it by the hour): each its colour by day */
  glass: { material: LitMaterial; day: Color }[];
  /** (`inner`: between two rooms, floor either side of it; `aloft`: on that floor of the two alone) */
  solids: { geometry: Geometry; at: Mat4; name: string; inner?: true; aloft?: boolean }[];
  /** what keeps a body alone from the upper floor's edges */
  offs: KeepOff[];
}

/** A wall from `from` to `to` (x) and `low` to `high` (y), `thick` deep about z = 0, open at a doorway about each of
 *  `doors`, each from its `floor`. */
function pierced(from: number, to: number, low: number, high: number, thick: number, doors: readonly number[], floor = 0): Geometry {
  const { half } = DOORWAY;
  const spring = floor + DOORWAY.spring;
  const outline = new shapes.Outline();
  outline.moveTo(from, low);
  for (const door of [...doors].sort((one, other) => one - other)) {
    outline.lineTo(door - half, low);
    if (high > spring + half) {
      outline.lineTo(door - half, spring);
      outline.absarc(door, spring, half, Math.PI, 0, true);
    } else {
      outline.lineTo(door - half, high);
      outline.lineTo(to, high);
      // (too low for its head: the length past this doorway is a wall of its own)
      throw new Error('keep: a pierced wall stands over its doorways');
    }
    outline.lineTo(door + half, low);
  }
  outline.lineTo(to, low);
  outline.lineTo(to, high);
  outline.lineTo(from, high);
  const geometry = shapes.extrude(outline, { depth: thick, bevelEnabled: false, curveSegments: 10 }).translate(0, 0, -thick / 2);
  // (its outline's metres to the stones' repeats)
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * TEXEL, uv.getY(i) * TEXEL);
  return geometry;
}

/** A length of wall from `from` to `to` (x) and `low` to `high` (y), its stones laid on from the walls' beside and
 *  under it. */
function courses(from: number, to: number, low: number, high: number, thick: number): Geometry {
  const geometry = boxWithUV(to - from, high - low, thick, TEXEL);
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + from * TEXEL, uv.getY(i) + low * TEXEL);
  return geometry.translate((from + to) / 2, (low + high) / 2, 0);
}

/** The lengths of wall between `doors` along `from` to `to`: each its middle and how long it is. */
function lengths(from: number, to: number, doors: readonly number[]): { middle: number; long: number }[] {
  const { half } = DOORWAY;
  const edges = [from, ...[...doors].sort((one, other) => one - other).flatMap((door) => [door - half, door + half]), to];
  const found = [];
  for (let k = 0; k < edges.length; k += 2) found.push({ middle: (edges[k] + edges[k + 1]) / 2, long: edges[k + 1] - edges[k] });
  return found;
}

function put(parent: Node, geometry: Geometry, material: LitMaterial, x = 0, y = 0, z = 0): Mesh {
  const mesh = new Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

/** The floors: the hall's and the west rooms' slabs, the east rooms' boards. */
function floors(group: Node, mats: CastleMats): void {
  const wide = INSIDE.x - HALL.half;
  const slab = (w: number, d: number, x: number, z: number, material: LitMaterial): void => {
    block(group, w, 0.2, d, x, -0.2, z, material).castShadow = false;
  };
  slab(HALL.half * 2, INSIDE.z * 2, 0, 0, mats.flags);
  slab(wide, INSIDE.z * 2, -(HALL.half + wide / 2), 0, mats.flags);
  slab(wide, INSIDE.z * 2, HALL.half + wide / 2, 0, mats.floor);
}

/** The way out in the south wall's inner face: the keep's two great leaves, shut, each framed and carved, on straps of iron. */
function wayOut(face: Node, mats: CastleMats): void {
  const { half, spring } = DOOR;
  put(face, opening(half, spring), mats.planks, 0, 0.02, 0.05);
  doorCase(face, mats, half, spring);
  board(face, 0.09, spring + half - 0.03, 0.06, 0, 0.02, 0.08, mats.timber);
  for (const side of [-1, 1]) {
    for (const [name, y0, high] of [['lozenge', 0.1, 0.52], ['linen', 0.68, 0.86], ['tracery', 1.6, 0.86]] as const) {
      for (const column of [0, 1]) panel(face, mats, name, 0.55, high, side * (0.34 + column * 0.57), y0, 0.054, { wide: 0.05 });
    }
    for (const y of [0.65, 1.57, 2.49]) strap(face, 1.08, side * (half - 0.02), y, 0.088, -side, mats.iron);
    pull(face, mats, side * 0.14, 1.2, 0.092, 0.075);
  }
}

/** The outer walls, each a node with its inner face at z = 0 and the room to +z. */
function outerWalls(group: Node, mats: CastleMats, glass: LitMaterial, stained: Stained, solids: Shell['solids']): Shell['sides'] {
  const { x: halfX, z: halfZ, thick } = INSIDE;
  const wall = (side: Side, x: number, z: number, turn: number): Node => {
    const node = new Node();
    node.name = `keep ${side}`;
    node.position.set(x, 0, z);
    node.rotation.y = turn;
    group.add(node);
    const left = new Node();
    left.position.copy(node.position);
    left.rotation.y = turn;
    group.add(left);
    const along = side === 'north' || side === 'south' ? halfX : halfZ;
    const stretch = (from: number, to: number, high: number): void => {
      put(left, courses(from, to, 0, LEFT.outer, thick), mats.plaster, 0, 0, -thick / 2);
      put(node, courses(from, to, LEFT.outer, high, thick), mats.plaster, 0, 0, -thick / 2);
    };
    if (along === halfX) {
      stretch(-halfX - thick, halfX + thick, HALL.high);
    } else stretch(-halfZ, halfZ, HALL.high);
    // (a string course round the kitchen; the other rooms are panelled or boarded: roomWalls.ts)
    const course = side === 'west' ? [thick / 2, halfZ] : side === 'south' ? [HALL.half + thick, halfX] : null;
    if (course) trim(node, SECTIONS.rail, course[1] - course[0], 0.02, 0.05, 0.13, (side === 'west' ? -1 : 1) * (course[0] + course[1]) / 2, 0.9, 0, mats.trim);
    const at = new Mat4().makeRotationY(turn).setPosition(x, 0, z);
    solids.push({ geometry: boxWithUV((along + thick) * 2, HALL.high, thick, TEXEL).translate(0, HALL.high / 2, -thick / 2), at,
      name: `keep ${side}` });
    return node;
  };
  const sides = {
    north: wall('north', 0, -halfZ, 0), south: wall('south', 0, halfZ, Math.PI),
    west: wall('west', -halfX, 0, Math.PI / 2), east: wall('east', halfX, 0, -Math.PI / 2),
  };
  // (the hall's great lancets over the seat, and the rooms')
  for (const s of [-1, 1]) {
    leadedWindow(sides.north, mats, s * 3.7, 2.7, 0.42, 2.4, glass);
    leadedWindow(sides.north, mats, s * 11, 1.75, 0.34, 1.2, glass);
    leadedWindow(sides.south, mats, s * 3.6, 2.7, 0.42, 2.4, glass);
    leadedWindow(sides.south, mats, s * 11, 1.75, 0.34, 1.2, glass);
    leadedWindow(sides.west, mats, s * 8.6, 1.75, 0.34, 1.2, glass);
    // (over what stands under it, its arch under the plate its joists rest on)
    leadedWindow(sides.east, mats, s * 3.4, 2.72, 0.34, 0.48, glass);
    // (upstairs, two to a room's end and two along it)
    const [sill, half, high] = [UPPER.top + 1.05, 0.38, 1.4];
    for (const [side, places, wool] of [
      [sides.north, [9.4, 12.8], mats.velvet], [sides.south, [9.4, 12.8], mats.crimson],
      [sides.west, [3.4, 8.6], mats.velvet], [sides.east, [3.4, 8.6], mats.crimson],
    ] as const) {
      for (const at of places) {
        leadedWindow(side, mats, s * at, sill, half, high, glass);
        windowCurtains(side, mats, s * at, sill + high + half + 0.23, wool);
      }
    }
  }
  wayOut(sides.south, mats);
  rose(sides.south, 6.75, mats, stained);
  return sides;
}

/** The walls between the hall and the rooms, and between the rooms: their lowest courses, and the rest over them. */
function innerWalls(group: Node, storey: Node, mats: CastleMats, solids: Shell['solids']): Pick<Shell, 'inner' | 'above'> {
  const { thick, x: halfX, z: halfZ } = INSIDE;
  const { half, spring } = DOORWAY;
  const nodeOf = (name: string): Node => {
    const node = new Node();
    node.name = `keep ${name}`;
    group.add(node);
    return node;
  };
  const inner = { west: nodeOf('inner west'), east: nodeOf('inner east'), between: nodeOf('inner between') };
  const above = { west: nodeOf('above west'), east: nodeOf('above east'), between: nodeOf('above between') };
  // (the lower floor's and the upper's: where its doors are, from what height to what, what's left of it from above)
  const floors = [
    { nodes: inner, doors: DOORWAY.below, floor: 0, high: HALL.sideHigh, stump: group, aloft: false },
    { nodes: above, doors: DOORWAY.above, floor: UPPER.top, high: HALL.high, stump: storey, aloft: true },
  ];
  for (const { nodes, doors, floor, high, stump, aloft } of floors) {
    // (a body's kept off by a wall from the ground up whichever floor it's on: its outline's read from there)
    const [solidLow, solidHigh] = aloft ? [0, HALL.high] : [0, HALL.sideHigh];
    const cut = floor + LEFT.inner;
    for (const side of [-1, 1]) {
      const node = side < 0 ? nodes.west : nodes.east;
      // (its frame: its inner face to the hall at z = 0, the hall to +z; so a door's z runs the other way to the east)
      node.position.set(side * HALL.half, 0, 0);
      node.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
      const along = doors.map((z) => side * z);
      put(node, pierced(-halfZ, halfZ, cut, high, thick, along, floor), mats.plaster, 0, 0, -thick / 2);
      const left = new Node();
      left.position.copy(node.position);
      left.rotation.copy(node.rotation);
      stump.add(left);
      node.updateMatrix();
      const solid = (long: number, middle: number, low: number, top: number, name: string): void => {
        solids.push({ geometry: shapes.box(long, top - low, thick).translate(middle, (top + low) / 2, -thick / 2), at: node.matrix.clone(),
          name, inner: true, aloft });
      };
      for (const { middle, long } of lengths(-halfZ, halfZ, along)) {
        put(left, courses(middle - long / 2, middle + long / 2, floor, cut, thick), mats.plaster, 0, 0, -thick / 2);
        solid(long, middle, solidLow, solidHigh, 'keep inner');
      }
      for (const at of along) {
        solid(half * 2, at, floor + spring + half * 0.8, high, 'keep doorway');
      }
      // --- between the two rooms off it ---
      const long = halfX - HALL.half - thick;
      const middle = side * (HALL.half + thick + long / 2);
      const [from, to] = [middle - long / 2, middle + long / 2];
      put(stump, courses(from, to, floor, cut, thick), mats.plaster);
      put(nodes.between, courses(from, to, cut, high, thick), mats.plaster);
      solids.push({ geometry: shapes.box(long, solidHigh - solidLow, thick), aloft,
        at: new Mat4().makeTranslation(middle, (solidLow + solidHigh) / 2, 0), name: 'keep between', inner: true });
    }
  }
  return { inner, above };
}

/** The rose window's glass: three colours and the lead between them. */
type Stained = readonly LitMaterial[];

/** The rose window over the way out, in the wall's inner face: a boss, eight petals and sixteen roundels in its ring. */
function rose(face: Node, y: number, mats: CastleMats, [blue, red, gold]: Stained): void {
  const node = new Node();
  node.position.set(0, y, 0);
  face.add(node);
  const pane = (r: number, x: number, up: number, z: number, material: LitMaterial): void => {
    put(node, shapes.circle(r, 20), material, x, up, z).castShadow = false;
  };
  put(node, shapes.circle(1.3, 48), mats.dark, 0, 0, 0.02).castShadow = false;
  put(node, shapes.torus(1.36, 0.12, 8, 48), mats.trim, 0, 0, 0.05);
  put(node, shapes.torus(1.0, 0.03, 6, 40), mats.trim, 0, 0, 0.05);
  put(node, shapes.torus(0.3, 0.035, 6, 24), mats.trim, 0, 0, 0.05);
  pane(0.27, 0, 0, 0.04, gold);
  for (let k = 0; k < 8; k++) {
    const angle = (TAU * k) / 8;
    pane(0.23, Math.cos(angle) * 0.66, Math.sin(angle) * 0.66, 0.035, k % 2 ? blue : red);
    put(node, shapes.torus(0.235, 0.02, 5, 20), mats.trim, Math.cos(angle) * 0.66, Math.sin(angle) * 0.66, 0.045);
  }
  for (let k = 0; k < 16; k++) {
    const angle = (TAU * (k + 0.5)) / 16;
    pane(0.105, Math.cos(angle) * 1.14, Math.sin(angle) * 1.14, 0.035, k % 2 ? gold : blue);
  }
}

/** The keep's shell built under `group`; what stands on its floor told in `obstacles`. */
export function buildShell(group: Node, mats: CastleMats, obstacles: Obstacle[]): Shell {
  const pane = (day: number): Shell['glass'][number] =>
    ({ material: new LitMaterial({ color: 0x20242c, roughness: 0.4 }), day: new Color(day) });
  const stained = [0x3f74ff, 0xff3a2c, 0xffb43a].map(pane);
  const clear: Shell['glass'][number] = { material: leadedGlass(), day: new Color(0xfff4e1) };
  const solids: Shell['solids'] = [];
  floors(group, mats);
  const storey = new Node();
  storey.name = 'keep upper floor';
  group.add(storey);
  const sides = outerWalls(group, mats, clear.material, stained.map(({ material }) => material), solids);
  const { inner, above } = innerWalls(group, storey, mats, solids);
  const offs = buildStorey(group, storey, mats, obstacles);
  const ceiling = ceilings(group, mats);
  for (const node of [...SIDES.map((side) => sides[side]), ...Object.values(inner), ...Object.values(above), storey, ceiling]) {
    node.userData.mergeApart = true;
  }
  const shell: Shell = { sides, inner, above, storey, ceiling, glass: [clear, ...stained], solids, offs };
  dressWalls(shell, group, mats);
  return shell;
}
