// The keep's inside as a shell (data/castleKeep.ts: its plan): its floors, its outer walls with their
// lancets, the walls between the hall and the rooms off it with their round-topped doorways, and its ceilings. From above
// the ceilings and the inner walls over their lowest courses are left out, and an outer wall the camera stands outside of
// (`cutAway` in keepRoom.ts), so every room is seen into. The upper floor's own, its floors, galleries and stairs, are
// storey.ts'.
import { Color, Geometry, LitMaterial, Mat4, Mesh, Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { DOORWAY, HALL, INSIDE, UPPER } from '../../data/castleKeep';
import type { Obstacle } from '../../types';
import { TAU } from '../../util';
import { boxWithUV } from '../propKit';
import { block } from './kit';
import type { CastleMats } from './mats';
import type { KeepOff } from './balustrade';
import { glaze, lancetMap } from './glass';
import { buildStorey } from './storey';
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

/** A lancet in a wall's inner face (its frame: the face at z = 0, the room to +z), its sill at `y`. */
function lancet(parent: Node, x: number, y: number, half: number, high: number, mats: CastleMats, glass: LitMaterial): void {
  // A pair of tied wool curtains upstairs. Fold each strip in the wall's frame, including
  // the braid at its foot, so the whole treatment vanishes with the wall when seen from above.
  if (y > UPPER.top) {
    const rod = y + high + half + 0.23;
    const fabric = parent.name.endsWith('north') || parent.name.endsWith('west') ? mats.blue : mats.wine;
    put(parent, shapes.cylinder(0.023, 0.023, 1.98, 8).rotateZ(Math.PI / 2), mats.timber, x, rod, 0.21);
    for (const sign of [-1, 1]) {
      put(parent, shapes.sphere(0.06, 9, 6), mats.gold, x + sign, rod, 0.21);
      const fold = (top: number, bottom: number, lift: number) => {
        const cloth = shapes.plane(1, 1, 12, 12);
        const p = cloth.attributes.position;
        for (let k = 0; k < p.count; k++) {
          const across = p.getX(k), f = top + (bottom - top) * (0.5 - p.getY(k));
          const tied = Math.exp(-(((f - 0.65) * 5) ** 2));
          p.setXYZ(k, sign * (0.548 + 0.16 * tied) + across * (0.58 - 0.41 * tied),
            -f * 2.23 + 0.019 * f * Math.cos(across * 19), 0.23 + lift + 0.058 * Math.sin(across * 20) * (1 - 0.68 * tied));
        }
        cloth.computeVertexNormals();
        return cloth;
      };
      put(parent, fold(0, 1, 0), fabric, x, rod, 0);
      put(parent, fold(0.944, 0.969, 0.008), mats.straw, x, rod, 0);
      put(parent, shapes.torus(0.095, 0.025, 5, 12).rotateX(Math.PI / 2), mats.straw, x + sign * 0.71, rod - 1.45, 0.231);
      put(parent, shapes.cone(0.041, 0.164, 8), mats.straw, x + sign * 0.71, rod - 1.548, 0.319);
    }
  }
  put(parent, glaze(opening(half, high), parent.name, x, half, high, y > UPPER.top), glass, x, y, 0.03).castShadow = false;
  block(parent, half * 2 + 0.36, 0.14, 0.26, x, y - 0.14, 0.1, mats.trim);
  for (const side of [-1, 1]) block(parent, 0.16, high, 0.16, x + side * (half + 0.08), y, 0.07, mats.trim);
  put(parent, shapes.torus(half + 0.08, 0.085, 6, 16, Math.PI), mats.trim, x, y + high, 0.07);
  // A second order of stone inside the arch and a leaded roundel at its spring.
  put(parent, shapes.torus(half - 0.01, 0.024, 5, 18, Math.PI), mats.marble, x, y + high, 0.14);
  for (const side of [-1, 1]) {
    const jamb = x + side * (half + 0.075);
    block(parent, 0.21, 0.07, 0.206, jamb, y + high - 0.055, 0.088, mats.marble);
    block(parent, 0.2, 0.12, 0.19, jamb, y, 0.084, mats.marble);
    block(parent, 0.038, high - 0.18, 0.042, jamb, y + 0.12, 0.151, mats.marble);
    block(parent, 0.11, 0.155, 0.143, jamb, y - 0.294, 0.095, mats.trim);
  }
  put(parent, shapes.torus(half * 0.42, 0.016, 5, 16), mats.iron, x, y + high, 0.087);
  put(parent, shapes.box(0.12, 0.12, 0.03).rotateZ(Math.PI / 4), mats.blue, x, y + high, 0.101);
  put(parent, shapes.sphere(0.036, 8, 5), mats.gold, x, y + high, 0.124);
  // Two narrow saddle bars leave the central emblem unobstructed.
  for (const bar of [0.215, 0.707]) block(parent, half * 2, 0.016, 0.024, x, y + bar * (high + half), 0.06, mats.iron);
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

/** The way out in the south wall's inner face: the keep's two leaves, shut, their straps and their rings. */
function wayOut(face: Node, mats: CastleMats): void {
  put(face, opening(DOOR.half, DOOR.spring), mats.planks, 0, 0.02, 0.05);
  surround(face, DOOR.half, DOOR.spring, 0.1, mats);
  block(face, 0.05, DOOR.spring + DOOR.half, 0.04, 0, 0, 0.07, mats.dark);
  for (const y of [0.54, 1.45, 2.35]) block(face, DOOR.half * 2 - 0.05, 0.12, 0.05, 0, y, 0.08, mats.iron);
  for (const side of [-1, 1]) put(face, shapes.torus(0.12, 0.022, 6, 16), mats.iron, side * 0.26, 1.2, 0.14);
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
    // (a string course round the rooms, open at the way out)
    const end = along === halfX ? halfX : halfZ - 0.075;
    const door = side === 'south' ? DOOR.half + 0.45 : 0;
    for (const [begins, ends] of door ? [[-end, -door], [door, end]] : [[-end, end]]) {
      const length = ends - begins, centre = (begins + ends) / 2;
      block(node, length - 0.14, 0.112, 0.081, centre, 0.045, 0.043, mats.timber);
      block(node, length - 0.14, 0.05, 0.102, centre, 1.059, 0.044, mats.timber);
      for (let k = begins + 0.35; k < ends - 0.3; k += 0.82) {
        if (side === 'east' && k > 0) continue; // behind the library shelves
        block(node, 0.058, 0.76, 0.059, k, 0.148, 0.028, mats.timber);
      }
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
    // (upstairs, two to a room's end and two along it)
    for (const x of [9.4, 12.8]) {
      lancet(sides.north, s * x, UPPER.top + 1.05, 0.38, 1.4, mats, glass);
      lancet(sides.south, s * x, UPPER.top + 1.05, 0.38, 1.4, mats, glass);
    }
    for (const z of [3.4, 8.6]) {
      lancet(sides.west, s * z, UPPER.top + 1.05, 0.38, 1.4, mats, glass);
      lancet(sides.east, s * z, UPPER.top + 1.05, 0.38, 1.4, mats, glass);
    }
  }
  wayOut(sides.south, mats);
  rose(sides.south, 6.75, mats, stained);
  return sides;
}

/** A woven landscape on a brass-ended rail. Folds are in the mesh to catch passing light. */
function arras(wall: Node, mats: CastleMats, x: number, y: number, z: number, reverse: boolean, moon: boolean): void {
  const frame = new Node();
  frame.position.set(x, y, z);
  frame.rotation.y = reverse ? Math.PI : 0;
  wall.add(frame);
  const cloth = shapes.plane(2.14, 1.89, 48, 8);
  const p = cloth.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i), v = p.getY(i);
    p.setXYZ(i, u, v - 0.038 * Math.cos(u * 4), 0.079 + 0.038 * Math.cos(u * 17 + v * 0.33));
  }
  cloth.computeVertexNormals();
  put(frame, cloth, moon ? mats.pass : mats.valley, 0, 0, 0);
  put(frame, shapes.cylinder(0.031, 0.031, 2.52, 10).rotateZ(Math.PI / 2), mats.timber, 0, 1.024, 0.073);
  for (const sign of [-1, 1]) {
    put(frame, shapes.sphere(0.072, 10, 7), mats.gold, sign * 1.26, 1.024, 0.073);
    block(frame, 0.072, 0.15, 0.12, sign * 1.14, 0.936, 0.038, mats.iron);
  }
  for (let k = -3; k <= 3; k++) {
    block(frame, 0.088, 0.19, 0.022, k * 0.32, 0.875, 0.079, mats.straw);
    put(frame, shapes.cone(0.035, 0.132, 6).rotateZ(Math.PI), mats.straw, k * 0.32, -0.997 - 0.038 * Math.cos(k * 1.28), 0.077);
  }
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
        const frame = new Node();
        frame.position.set(at, floor, 0);
        node.add(frame);
        surround(frame, half, spring, 0, mats);
      }
      // The backs of the gallery walls face the private rooms. Cut the hangings away with the masonry.
      for (const z of [-2.15, 7.68]) {
        arras(node, mats, side * z, floor + 2.32, -thick, true, (z < 0) !== aloft);
      }
      for (const { middle, long } of lengths(-halfZ, halfZ, along)) {
        if (long < 0.5) continue;
        block(node, long - 0.092, 0.13, 0.12, middle, high - 0.36, -thick, mats.timber);
        block(node, long - 0.13, 0.026, 0.075, middle, high - 0.401, -thick - 0.023, mats.gold);
      }
      // --- between the two rooms off it ---
      const long = halfX - HALL.half - thick;
      const middle = side * (HALL.half + thick + long / 2);
      const [from, to] = [middle - long / 2, middle + long / 2];
      put(stump, courses(from, to, floor, cut, thick), mats.plaster);
      put(nodes.between, courses(from, to, cut, high, thick), mats.plaster);
      // Painted frieze and carved corbels on both faces of the central partition.
      for (const sign of [-1, 1]) {
        const z = sign * (thick / 2 + 0.022);
        block(nodes.between, long - 0.12, 0.25, 0.056, middle, high - 0.59, z, aloft ? mats.blue : mats.timber);
        for (const h of [0.578, 0.389]) block(nodes.between, long - 0.17, 0.02, 0.032, middle, high - h, z + sign * 0.025, mats.straw);
        for (let k = -8; k <= 8; k++) {
          const x = middle + k * 0.51;
          put(nodes.between, shapes.box(0.09, 0.09, 0.021).rotateZ(Math.PI / 4), mats.gold, x, high - 0.47, z + sign * 0.039);
          if (k % 4) continue;
          block(nodes.between, 0.204, 0.23, 0.208, x, high - 0.33, z + sign * 0.064, mats.timber);
          put(nodes.between, shapes.box(0.136, 0.35, 0.143).rotateX(sign * 0.56), mats.planks, x, high - 0.7, z + sign * 0.073);
        }
      }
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

/** The ceilings: the hall's great beams and their braces, the rooms' joists. */
function ceilings(group: Node, mats: CastleMats): Node {
  const ceiling = new Node();
  ceiling.name = 'keep ceiling';
  group.add(ceiling);
  const { x: halfX, z: halfZ } = INSIDE;
  block(ceiling, HALL.half * 2 + 1, 0.12, halfZ * 2 + 1, 0, HALL.high, 0, mats.boards).castShadow = false;
  for (let z = -10; z <= 10; z += 4) {
    block(ceiling, HALL.half * 2 - 0.004, 0.34, 0.3, 0, HALL.high - 0.36, z, mats.timber);
    for (const side of [-1, 1]) {
      // Seat the heel against the wall and the head under the transverse beam.
      const x = side * (HALL.half - 0.14);
      block(ceiling, 0.31, 1.54, 0.35, x, HALL.high - 1.87, z, mats.timber);
      block(ceiling, 0.36, 0.092, 0.40, x, HALL.high - 1.79, z, mats.gold);
      block(ceiling, 0.39, 0.13, 0.41, x, HALL.high - 1.92, z, mats.timber);
      const brace = block(ceiling, 0.19, 1.79, 0.18, side * (HALL.half - 0.81), HALL.high - 1.862, z, mats.timber);
      brace.rotation.z = side * 0.78;
    }
  }
  const wide = halfX - HALL.half;
  for (const side of [-1, 1]) {
    const x = side * (HALL.half + wide / 2);
    block(ceiling, wide, 0.12, halfZ * 2 + 1, x + side * 0.5, HALL.high, 0, mats.boards).castShadow = false;
    for (let z = -10.8; z <= 10.8; z += 1.8) block(ceiling, wide - 0.04, 0.22, 0.18, x, HALL.high - 0.22, z, mats.timber);
  }
  return ceiling;
}

/** The keep's shell built under `group`; what stands on its floor told in `obstacles`. */
export function buildShell(group: Node, mats: CastleMats, obstacles: Obstacle[]): Shell {
  const pane = (day: number): Shell['glass'][number] =>
    ({ material: new LitMaterial({ color: 0x20242c, roughness: 0.4 }), day: new Color(day) });
  const [clear, ...stained] = [0xb8d4ff, 0x3f74ff, 0xff3a2c, 0xffb43a].map(pane);
  const solids: Shell['solids'] = [];
  floors(group, mats);
  const storey = new Node();
  storey.name = 'keep upper floor';
  group.add(storey);
  clear.material.emissiveMap = clear.material.map = lancetMap();
  clear.material.color.set(0x85796f);
  clear.day.set(0xfff4e1);
  const sides = outerWalls(group, mats, clear.material, stained.map(({ material }) => material), solids);
  const { inner, above } = innerWalls(group, storey, mats, solids);
  const offs = buildStorey(group, storey, mats, obstacles);
  const ceiling = ceilings(group, mats);
  for (const node of [...SIDES.map((side) => sides[side]), ...Object.values(inner), ...Object.values(above), storey, ceiling]) {
    node.userData.mergeApart = true;
  }
  return { sides, inner, above, storey, ceiling, glass: [clear, ...stained], solids, offs };
}
