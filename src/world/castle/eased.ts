// The castle's joinery's shapes: a board with its edges eased (a plain box has no edge a light can catch, and reads as
// cardboard), a moulding run along a front or round a top, a board with something carved on its faces, and an outline
// stood up into a thin board. Each is made on few triangles, as the keep has a thousand of them.
import { floats, Geometry, indexOf, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util.ts';

/** the part of a picture a face shows: from (u0, v0) at its lower left to (u1, v1) at its upper right */
export interface Patch { u0: number; v0: number; u1: number; v1: number }

/** how far a board's edges are eased: at most (m), and as a share of its thinnest side */
const EASE = { most: 0.011, share: 0.24 };
/** thinner than this a board's edges are left square: nothing of them would show (m) */
const THIN = 0.009;

/** the ways a box's faces look: the axis, and the two axes its picture is read along */
const FACES = [[0, 2, 1], [1, 0, 2], [2, 0, 1]] as const;

/** Triangles gathered with their normals and uvs, each wound to face the way it's told is out. */
export class Laid {
  private readonly at: number[] = [];
  private readonly ways: number[] = [];
  private readonly uvs: number[] = [];
  private readonly index: number[] = [];

  corner(at: Vec3, way: Vec3, u: number, v: number): number {
    this.at.push(at.x, at.y, at.z);
    this.ways.push(way.x, way.y, way.z);
    this.uvs.push(u, v);
    return this.at.length / 3 - 1;
  }

  private point(k: number): Vec3 {
    return new Vec3(this.at[k * 3], this.at[k * 3 + 1], this.at[k * 3 + 2]);
  }

  triangle(a: number, b: number, c: number, out: Vec3): void {
    const [pa, pb, pc] = [this.point(a), this.point(b), this.point(c)];
    const facing = pb.sub(pa).cross(pc.sub(pa)).dot(out);
    if (facing >= 0) this.index.push(a, b, c);
    else this.index.push(a, c, b);
  }

  /** four corners in turn round a quad */
  quad(a: number, b: number, c: number, d: number, out: Vec3): void {
    this.triangle(a, b, c, out);
    this.triangle(a, c, d, out);
  }

  geometry(): Geometry {
    const made = new Geometry();
    made.setAttribute('position', floats(this.at, 3));
    made.setAttribute('normal', floats(this.ways, 3));
    made.setAttribute('uv', floats(this.uvs, 2));
    made.setIndex(indexOf(this.index));
    return made;
  }
}

/** A point from its three numbers, by axis. */
const pointOf = ([x, y, z]: readonly number[]): Vec3 => new Vec3(x, y, z);

/** Boards aren't all sawn from one end of one plank: each takes its grain from further along (its turn in the count). */
let sawn = 0;

/** What a board is laid with: metres of picture a metre (`texel`), how far its edges are eased, and what's carved on its
 *  front (+z), its back too where `both`, its other faces then in the picture's `plain` patch. */
export interface Board { texel?: number; ease?: number; front?: Patch; both?: boolean; plain?: Patch }

const RING = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;

/** The 24 face corners are always in the same order. Wind the faces once on a
 * unit sample, then add the twelve bevels and eight corners for thicker boards. */
function boardLayout() {
  const laid = new Laid();
  /** each face's four corners by their two signs, for its axis and its side */
  const corners = new Map<string, number>();
  const keyOf = (axis: number, signs: readonly number[]): string => `${axis}|${signs.join()}`;
  for (const [axis, across, up] of FACES) {
    for (const side of [-1, 1]) {
      const facing = [0, 0, 0];
      facing[axis] = side;
      const way = pointOf(facing);
      const ring: number[] = [];
      for (const [a, b] of RING) {
        const signs = [0, 0, 0];
        signs[axis] = side;
        signs[across] = a;
        signs[up] = b;
        const corner = laid.corner(pointOf(signs.map((sign, i) => sign * (axis === i ? 1 : 0.75))), way, 0, 0);
        corners.set(keyOf(axis, signs), corner);
        ring.push(corner);
      }
      laid.quad(ring[0], ring[1], ring[2], ring[3], way);
    }
  }
  const square = laid.geometry();
  // (its twelve edges, each between two faces' corners)
  for (let along = 0; along < 3; along++) {
    const [one, other] = [(along + 1) % 3, (along + 2) % 3];
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) {
        const at = (axis: number, end: number): number => {
          const signs = [0, 0, 0];
          signs[along] = end;
          signs[one] = a;
          signs[other] = b;
          return corners.get(keyOf(axis, signs))!;
        };
        const out = [0, 0, 0];
        out[one] = a;
        out[other] = b;
        laid.quad(at(one, -1), at(one, 1), at(other, 1), at(other, -1), pointOf(out));
      }
    }
  }
  // (and its eight corners)
  for (const x of [-1, 1]) {
    for (const y of [-1, 1]) {
      for (const z of [-1, 1]) {
        const signs = [x, y, z];
        const [one, other, last] = [0, 1, 2].map((axis) => corners.get(keyOf(axis, signs))!);
        laid.triangle(one, other, last, pointOf(signs));
      }
    }
  }
  return { square, eased: laid.geometry() };
}

const BOARDS = boardLayout();

/** A board `w` by `h` by `d` about its middle, its edges eased, its grain along each face's longer side. */
export function easedBox(w: number, h: number, d: number, { texel = 0.7, ease, front, both, plain }: Board = {}): Geometry {
  const half = [w / 2, h / 2, d / 2];
  const least = Math.min(w, h, d);
  const r = least < THIN ? 0 : Math.min(ease ?? EASE.most, least * EASE.share);
  const from = front ? 0 : ((sawn = (sawn + 1) % 97) * 0.137) % 1;
  const template = r ? BOARDS.eased : BOARDS.square;
  // A board may be painted, transformed or transferred independently.
  const made = new Geometry();
  const points = floats(72, 3), picture = floats(48, 2);
  made.setAttribute('position', points);
  made.setAttribute('normal', template.attributes.normal.clone());
  made.setAttribute('uv', picture);
  made.setIndex(template.index!.clone());
  let p = 0, t = 0;
  for (const [axis, across, up] of FACES) {
    for (const side of [-1, 1]) {
      const wide = half[across] * 2, high = half[up] * 2;
      const patch = front && axis === 2 && (side > 0 || both) ? front : front && plain;
      for (const [a, b] of RING) {
        points.array[p + axis] = side * half[axis];
        points.array[p + across] = a * (half[across] - r);
        points.array[p + up] = b * (half[up] - r);
        p += 3;
        let u = (a * 0.5 + 0.5) * wide * texel + from, v = (b * 0.5 + 0.5) * high * texel + from;
        if (patch) {
          const along = axis === 2 && side < 0 ? 0.5 - a * 0.5 : a * 0.5 + 0.5;
          u = patch.u0 + (patch.u1 - patch.u0) * along;
          v = patch.v0 + (patch.v1 - patch.v0) * (b * 0.5 + 0.5);
        } else if (wide > high) [u, v] = [v, u];
        picture.array[t++] = u;
        picture.array[t++] = v;
      }
    }
  }
  return made;
}

/** A moulding's section: how far it stands out and how high, from its foot up. */
export type Section = readonly (readonly [number, number])[];
/** the sections the castle's joiner has planes for (m, for a moulding a metre out and high: `sized`) */
export const SECTIONS = {
  /** a cornice: a bead, a hollow, a step and a broad round */
  cornice: [[0, 0], [0.18, 0.04], [0.22, 0.14], [0.2, 0.22], [0.34, 0.3], [0.62, 0.56], [0.72, 0.6], [0.74, 0.7], [0.95, 0.78], [1, 0.9], [0.96, 1], [0, 1]],
  /** a foot: the cornice's plain cousin, broad at the floor */
  foot: [[0, 0], [1, 0], [1, 0.42], [0.86, 0.56], [0.62, 0.62], [0.5, 0.8], [0.22, 0.86], [0.16, 1], [0, 1]],
  /** a table's edge or a rail: a round between two steps */
  rail: [[0, 0], [0.45, 0.02], [0.5, 0.16], [0.9, 0.3], [1, 0.5], [0.9, 0.7], [0.5, 0.84], [0.45, 0.98], [0, 1]],
} as const satisfies Record<string, Section>;

/** A section `out` deep and `high` tall. */
const sized = (section: Section, out: number, high: number): [number, number][] =>
  section.map(([a, b]) => [a * out, b * high]);

/**
 * A moulding round a piece's front and both its sides, mitred at the corners, `w` by `d` inside it, its foot at y = 0;
 * its back at z = -d / 2 left open where `wall` (it stands against one), else run round too.
 */
export function moulding(w: number, d: number, section: Section, out: number, high: number, wall = true, texel = 0.7): Geometry {
  const profile = sized(section, out, high);
  const laid = new Laid();
  const plan = (o: number): [number, number][] => [
    [-w / 2 - o, -d / 2 - (wall ? 0 : o)], [-w / 2 - o, d / 2 + o], [w / 2 + o, d / 2 + o], [w / 2 + o, -d / 2 - (wall ? 0 : o)],
  ];
  const runs = wall ? [[0, 1], [1, 2], [2, 3]] : [[0, 1], [1, 2], [2, 3], [3, 0]];
  const ways = [[-1, 0], [0, 1], [1, 0], [0, -1]];
  runs.forEach(([a, b], run) => {
    const [wx, wz] = ways[run];
    let along = 0;
    for (let k = 0; k + 1 < profile.length; k++) {
      const [o0, y0] = profile[k], [o1, y1] = profile[k + 1];
      const long = Math.hypot(o1 - o0, y1 - y0) || 1e-6;
      const [outward, up] = [(y1 - y0) / long, -(o1 - o0) / long];
      const way = new Vec3(wx * outward, up, wz * outward);
      const [from, to] = [plan(o0), plan(o1)];
      const length = Math.hypot(from[b][0] - from[a][0], from[b][1] - from[a][1]) * texel;
      const [v0, v1] = [along * texel, (along + long) * texel];
      along += long;
      const ring = [
        laid.corner(new Vec3(from[a][0], y0, from[a][1]), way, v0, 0), laid.corner(new Vec3(from[b][0], y0, from[b][1]), way, v0, length),
        laid.corner(new Vec3(to[b][0], y1, to[b][1]), way, v1, length), laid.corner(new Vec3(to[a][0], y1, to[a][1]), way, v1, 0),
      ];
      laid.quad(ring[0], ring[1], ring[2], ring[3], way);
    }
  });
  return laid.geometry();
}

/** A moulding round a round top of radius `r`, its foot at y = 0. */
export function roundMoulding(r: number, section: Section, out: number, high: number, sides = 36): Geometry {
  return shapes.lathe(sized(section, out, high).map(([o, y]) => new Vec2(r + o, y)), sides);
}

/** An outline stood up `deep` about z = 0, its edges eased a little, its grain up it. */
export function sawnOut(outline: ReturnType<typeof newOutline>, deep: number, curve = 8, ease = 0.004): Geometry {
  const cut = shapes.extrude(outline, {
    depth: deep - ease * 2, bevelEnabled: ease > 0, bevelSize: ease, bevelThickness: ease, bevelOffset: -ease, bevelSegments: 1, curveSegments: curve,
  }).translate(0, 0, -deep / 2 + ease);
  const { uv } = cut.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 0.7, uv.getY(k) * 0.7);
  return cut;
}
export const newOutline = (): InstanceType<typeof shapes.Outline> => new shapes.Outline();

/** A pointed arch as a path from its lower left up and over to its lower right: `half` wide each side of `x`, sprung at
 *  `spring`, its point `rise` over that. */
export function pointed(path: InstanceType<typeof shapes.Outline> | InstanceType<typeof shapes.Path>, x: number, foot: number, half: number,
  spring: number, rise: number, begin = true): void {
  if (begin) path.moveTo(x - half, foot);
  else path.lineTo(x - half, foot);
  path.lineTo(x - half, spring);
  path.quadraticCurveTo(x - half * 0.92, spring + rise * 0.62, x, spring + rise);
  path.quadraticCurveTo(x + half * 0.92, spring + rise * 0.62, x + half, spring);
  path.lineTo(x + half, foot);
}

/** A four-lobed opening. */
export function quatrefoil(x: number, y: number, r: number): InstanceType<typeof shapes.Path> {
  const path = new shapes.Path();
  const steps = 20;
  for (let k = 0; k <= steps; k++) {
    const angle = (TAU * k) / steps + Math.PI / 4;
    const out = r * (0.78 + 0.22 * Math.cos(4 * (angle - Math.PI / 4)));
    if (k) path.lineTo(x + Math.cos(angle) * out, y + Math.sin(angle) * out);
    else path.moveTo(x + Math.cos(angle) * out, y + Math.sin(angle) * out);
  }
  return path;
}

/** A cushion `w` by `h` by `d` about its middle: full in its middle, drawn in at its corners and its edges. */
export function plump(w: number, h: number, d: number): Geometry {
  const made = shapes.box(w, h, d, 5, 2, 4);
  const { position } = made.attributes;
  for (let k = 0; k < position.count; k++) {
    const x = position.getX(k) / (w / 2), y = position.getY(k) / (h / 2), z = position.getZ(k) / (d / 2);
    const full = Math.sqrt(Math.max(0, (1 - x ** 4) * (1 - z ** 4)));
    const drawn = 1 - 0.07 * Math.abs(y) * (x * x + z * z) - 0.03 * (1 - Math.abs(y)) * -1;
    position.setXYZ(k, position.getX(k) * drawn, (h / 2) * y * (0.22 + 0.78 * full), position.getZ(k) * drawn);
  }
  made.computeVertexNormals();
  return made;
}
