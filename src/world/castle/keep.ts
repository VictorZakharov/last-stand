// The keep's inside as a shell (data/castleKeep.ts: its plan): its floors and the dais, its outer walls with their
// lancets, the walls between the hall and the rooms off it with their round-topped doorways, and its ceilings. From above
// the ceilings and the inner walls over their lowest courses are left out, and an outer wall the camera stands outside of
// (`cutAway` in keepRoom.ts), so every room is seen into.
import { Geometry, LitMaterial, Mat4, Mesh, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { DAIS, DOORWAY, HALL, INSIDE } from '../../data/castleKeep';
import { boxWithUV } from '../propKit';
import { block } from './kit';
import type { CastleMats } from './mats';
import { opening, SIDES, surround, type Side } from './ward';

/** how high the courses left of an inner wall are, seen from above, and of an outer one (m) */
const LEFT = { inner: 1.0, outer: 0.35 };
/** metres of wall a repeat of its stones covers, as ward.ts' `TEXEL` */
const TEXEL = 0.5;
/** the way out's door: its half width and its spring (m) */
const DOOR = { half: 1.25, spring: 2.3 };

/** The shell as built. */
export interface Shell {
  sides: Record<Side, Node>;
  /** what's over the inner walls' lowest courses: `west` and `east` of the hall, each with what hangs on it, and between
   *  the rooms */
  inner: Record<'west' | 'east' | 'between', Node>;
  ceiling: Node;
  /** the lancets' glass, lit by the day outside (keepRoom.ts sets it by the hour) */
  glass: LitMaterial;
  /** (`inner`: between two rooms, floor either side of it) */
  solids: { geometry: Geometry; at: Mat4; name: string; inner?: true }[];
}

/** A wall from `from` to `to` (x) and `low` to `high` (y), `thick` deep about z = 0, open at a doorway about each of
 *  `doors`. */
function pierced(from: number, to: number, low: number, high: number, thick: number, doors: readonly number[]): Geometry {
  const { half, spring } = DOORWAY;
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

/** A lancet in a wall's inner face (its frame: the face at z = 0, the room to +z), its sill at `y`. */
function lancet(parent: Node, x: number, y: number, half: number, high: number, mats: CastleMats, glass: LitMaterial): void {
  put(parent, opening(half, high), glass, x, y, 0.03).castShadow = false;
  block(parent, half * 2 + 0.36, 0.14, 0.26, x, y - 0.14, 0.1, mats.trim);
  for (const side of [-1, 1]) block(parent, 0.16, high, 0.16, x + side * (half + 0.08), y, 0.07, mats.trim);
  put(parent, shapes.torus(half + 0.08, 0.085, 6, 16, Math.PI), mats.trim, x, y + high, 0.07);
  block(parent, 0.045, high + half, 0.03, x, y, 0.06, mats.iron);
  for (let bar = 0.45; bar < high; bar += 0.45) block(parent, half * 2, 0.03, 0.024, x, y + bar, 0.06, mats.iron);
}

/** The floors: the hall's and the west rooms' slabs, the east rooms' boards, and the dais. */
function floors(group: Node, mats: CastleMats): void {
  const wide = INSIDE.x - HALL.half;
  const slab = (w: number, d: number, x: number, z: number, material: LitMaterial): void => {
    block(group, w, 0.2, d, x, -0.2, z, material).castShadow = false;
  };
  slab(HALL.half * 2, INSIDE.z * 2, 0, 0, mats.flags);
  slab(wide, INSIDE.z * 2, -(HALL.half + wide / 2), 0, mats.flags);
  slab(wide, INSIDE.z * 2, HALL.half + wide / 2, 0, mats.floor);
  DAIS.edges.forEach((edge, k) => {
    const deep = INSIDE.z + edge;
    const half = DAIS.half - k * 0.5;
    block(group, half * 2, DAIS.step, deep, 0, k * DAIS.step, edge - deep / 2, mats.trim);
  });
}

/** The way out in the south wall's inner face: the keep's two leaves, shut, their straps and their rings. */
function wayOut(face: Node, mats: CastleMats): void {
  put(face, opening(DOOR.half, DOOR.spring), mats.planks, 0, 0.02, 0.05);
  surround(face, DOOR.half, DOOR.spring, 0.1, mats);
  block(face, 0.05, DOOR.spring + DOOR.half, 0.04, 0, 0, 0.07, mats.dark);
  for (const y of [0.54, 1.45, 2.35]) block(face, DOOR.half * 2 - 0.05, 0.12, 0.05, 0, y, 0.08, mats.iron);
  for (const side of [-1, 1]) put(face, shapes.torus(0.12, 0.022, 6, 16), mats.iron, side * 0.26, 1.2, 0.14);
}

/** The outer walls, each a node with its inner face at z = 0 and the room to +z. */
function outerWalls(group: Node, mats: CastleMats, glass: LitMaterial, solids: Shell['solids']): Shell['sides'] {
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
      stretch(-halfX - thick, -HALL.half, HALL.sideHigh);
      stretch(-HALL.half, HALL.half, HALL.high);
      stretch(HALL.half, halfX + thick, HALL.sideHigh);
    } else stretch(-halfZ, halfZ, HALL.sideHigh);
    // (a string course round the rooms, open at the way out)
    const end = along === halfX ? halfX : halfZ - 0.075;
    const door = side === 'south' ? DOOR.half + 0.45 : 0;
    for (const [begins, ends] of door ? [[-end, -door], [door, end]] : [[-end, end]]) {
      block(node, ends - begins, 0.16, 0.09, (begins + ends) / 2, 0.9, 0.03, mats.trim);
    }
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
    lancet(sides.north, s * 3.7, 2.7, 0.42, 2.4, mats, glass);
    lancet(sides.north, s * 11, 1.75, 0.34, 1.2, mats, glass);
    lancet(sides.south, s * 3.6, 2.7, 0.42, 2.4, mats, glass);
    lancet(sides.south, s * 11, 1.75, 0.34, 1.2, mats, glass);
    lancet(sides.west, s * 8.6, 1.75, 0.34, 1.2, mats, glass);
    lancet(sides.east, s * 3.4, 2.72, 0.34, 0.95, mats, glass);
  }
  wayOut(sides.south, mats);
  return sides;
}

/** The walls between the hall and the rooms, and between the rooms: their lowest courses, and the rest over them. */
function innerWalls(group: Node, mats: CastleMats, glass: LitMaterial, solids: Shell['solids']): Shell['inner'] {
  const { thick, x: halfX, z: halfZ } = INSIDE;
  const { z: door, half, spring } = DOORWAY;
  const nodeOf = (name: string): Node => {
    const node = new Node();
    node.name = `keep inner ${name}`;
    group.add(node);
    return node;
  };
  const inner = { west: nodeOf('west'), east: nodeOf('east'), between: nodeOf('between') };
  for (const side of [-1, 1]) {
    const node = side < 0 ? inner.west : inner.east;
    // (its frame: its inner face to the hall at z = 0, the hall to +z)
    node.position.set(side * HALL.half, 0, 0);
    node.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
    const doors = [-door, door];
    put(node, pierced(-halfZ, halfZ, LEFT.inner, HALL.high, thick, doors), mats.plaster, 0, 0, -thick / 2);
    const left = new Node();
    left.position.copy(node.position);
    left.rotation.copy(node.rotation);
    group.add(left);
    node.updateMatrix();
    for (const { middle, long } of lengths(-halfZ, halfZ, doors)) {
      put(left, courses(middle - long / 2, middle + long / 2, 0, LEFT.inner, thick), mats.plaster, 0, 0, -thick / 2);
      solids.push({ geometry: shapes.box(long, HALL.high, thick).translate(middle, HALL.high / 2, -thick / 2), at: node.matrix.clone(),
        name: 'keep inner', inner: true });
    }
    for (const at of doors) {
      const head = spring + half * 0.8;
      solids.push({ geometry: shapes.box(half * 2, HALL.high - head, thick).translate(at, (HALL.high + head) / 2, -thick / 2),
        at: node.matrix.clone(), name: 'keep doorway', inner: true });
      const frame = new Node();
      frame.position.set(at, 0, 0);
      node.add(frame);
      surround(frame, half, spring, 0, mats);
    }
    // (over the side rooms' roofs, the hall's own light)
    for (const at of [-8.6, -3.4, 3.4, 8.6]) lancet(node, at, 5.0, 0.32, 1.1, mats, glass);
    // --- between the two rooms off it ---
    const long = halfX - HALL.half - thick;
    const middle = side * (HALL.half + thick + long / 2);
    const [from, to] = [middle - long / 2, middle + long / 2];
    put(group, courses(from, to, 0, LEFT.inner, thick), mats.plaster);
    put(inner.between, courses(from, to, LEFT.inner, HALL.sideHigh, thick), mats.plaster);
    solids.push({ geometry: shapes.box(long, HALL.sideHigh, thick), at: new Mat4().makeTranslation(middle, HALL.sideHigh / 2, 0),
      name: 'keep between', inner: true });
  }
  return inner;
}

/** The ceilings: the hall's great beams and their braces, the rooms' joists. */
function ceilings(group: Node, mats: CastleMats): Node {
  const ceiling = new Node();
  ceiling.name = 'keep ceiling';
  group.add(ceiling);
  const { x: halfX, z: halfZ } = INSIDE;
  block(ceiling, HALL.half * 2 + 1, 0.12, halfZ * 2 + 1, 0, HALL.high, 0, mats.boards).castShadow = false;
  for (let z = -10; z <= 10; z += 4) {
    block(ceiling, HALL.half * 2, 0.34, 0.3, 0, HALL.high - 0.36, z, mats.timber);
    for (const side of [-1, 1]) {
      const brace = block(ceiling, 0.2, 2.1, 0.2, side * (HALL.half - 0.72), HALL.high - 2.0, z, mats.timber);
      brace.rotation.z = side * -0.72;
    }
  }
  const wide = halfX - HALL.half;
  for (const side of [-1, 1]) {
    const x = side * (HALL.half + wide / 2 + 0.3);
    block(ceiling, wide, 0.12, halfZ * 2 + 1, x, HALL.sideHigh, 0, mats.boards).castShadow = false;
    for (let z = -10.8; z <= 10.8; z += 1.8) block(ceiling, wide, 0.22, 0.18, x, HALL.sideHigh - 0.22, z, mats.timber);
  }
  return ceiling;
}

/** The keep's shell built under `group`. */
export function buildShell(group: Node, mats: CastleMats): Shell {
  const glass = new LitMaterial({ color: 0x20242c, roughness: 0.4 });
  const solids: Shell['solids'] = [];
  floors(group, mats);
  const sides = outerWalls(group, mats, glass, solids);
  const inner = innerWalls(group, mats, glass, solids);
  const ceiling = ceilings(group, mats);
  for (const node of [...SIDES.map((side) => sides[side]), ...Object.values(inner), ceiling]) node.userData.mergeApart = true;
  return { sides, inner, ceiling, glass, solids };
}
