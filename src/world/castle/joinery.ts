// What the castle's furniture is joined from (furniture.ts, greatPieces.ts, panelling.ts): eased boards, turned posts,
// mouldings and their gilt, and carving shown off one sheet (core/carving.ts), so a carved panel costs two triangles.
// Small parts cast no shadow of their own (`fine`): nobody sees it, and a room's worth of them doubles what's drawn.
import { CARVED, CARVING, RUNNING, type Carved } from '../../core/carving';
import { Geometry, Mesh, Node, Vec2, Vec3 } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { TAU } from '../../util';
import { easedBox, Laid, moulding, newOutline, plump, sawnOut, SECTIONS, type Board, type Patch, type Section } from './eased';
import { add } from './kit';
import type { CastleMats } from './mats';

export type Paint = CastleMats[keyof CastleMats];

/** how far a carving's face stands off the board it's on (m): lying on it, the two flicker */
const PROUD = 0.004;
/** left round a carving's edge on the sheet (px), or its neighbour bleeds in */
const INSET = 1.5;

/** How far the `k`th of `count` stones in a ring is lifted (m): neighbours stand a little into each other, and all at one
 *  height their tops would flicker. */
export const lifted = (k: number, count: number): number => (count % 2 && k === count - 1 ? 0.0012 : (k % 2) * 0.0024);

/** A part too small for its shadow to show. */
export function fine(mesh: Mesh): Mesh {
  mesh.castShadow = false;
  return mesh;
}
/** A part's own frame at (x, y, z), turned `turn`. */
export function framed(node: Node, x: number, y: number, z: number, turn = 0): Node {
  const frame = new Node();
  frame.position.set(x, y, z);
  frame.rotation.y = turn;
  node.add(frame);
  return frame;
}

/** An eased board standing on y0. */
export const board = (node: Node, w: number, h: number, d: number, x: number, y0: number, z: number, material: Paint, laid?: Board): Mesh =>
  add(node, easedBox(w, h, d, laid), material, x, y0 + h / 2, z);

/** The part of the sheet a carving shows, from `from` to `to` along it. */
export function patchOf(name: Carved, from = 0, to = 1): Patch {
  const [left, top, wide, tall] = CARVED[name];
  return {
    u0: (left + wide * from + INSET) / CARVING.wide, u1: (left + wide * to - INSET) / CARVING.wide,
    v0: 1 - (top + tall - INSET) / CARVING.tall, v1: 1 - (top + INSET) / CARVING.tall,
  };
}
/** Bare walnut, the ground the carvings are cut from. */
export const PLAIN = patchOf('plain');

/** Faces looking at +z, each from its lower left corner to its upper right and showing a patch. */
function faces(quads: readonly (readonly [x0: number, y0: number, x1: number, y1: number, patch: Patch])[]): Geometry {
  const laid = new Laid();
  const out = new Vec3(0, 0, 1);
  for (const [x0, y0, x1, y1, { u0, v0, u1, v1 }] of quads) {
    const corner = (x: number, y: number, u: number, v: number): number => laid.corner(new Vec3(x, y, 0), out, u, v);
    laid.quad(corner(x0, y0, u0, v0), corner(x1, y0, u1, v0), corner(x1, y1, u1, v1), corner(x0, y1, u0, v1), out);
  }
  return laid.geometry();
}

/** Which way a carving looks (its turn about y), and what it's cut in, walnut if not said. */
export interface Cut { turn?: number; material?: Paint }

/** A carving `w` by `h` on a board's face at z, its middle at (x, y). */
export function relief(node: Node, mats: CastleMats, name: Carved, w: number, h: number, x: number, y: number, z: number,
  { turn = 0, material = mats.carved }: Cut = {}): Mesh {
  const mesh = add(node, faces([[-w / 2, -h / 2, w / 2, h / 2, patchOf(name)]]), material,
    x + Math.sin(turn) * PROUD, y, z + Math.cos(turn) * PROUD);
  mesh.rotation.y = turn;
  return fine(mesh);
}

/** A running carving along a rail `w` long and `h` high, its middle at (x, y): as many whole repeats of it as fit. */
export function frieze(node: Node, mats: CastleMats, name: Carved, w: number, h: number, x: number, y: number, z: number,
  { turn = 0, material = mats.carved }: Cut = {}): Mesh {
  const [, , wide, tall] = CARVED[name];
  const most = RUNNING[name] ?? 1;
  const repeats = Math.max(1, Math.round((w / h) * (tall / wide) * most));
  const pieces = Math.ceil(repeats / most);
  const quads = Array.from({ length: pieces }, (_, k) => {
    const shown = Math.min(most, repeats - k * most);
    const from = ((k * most) / repeats - 0.5) * w;
    return [from, -h / 2, from + (shown / repeats) * w, h / 2, patchOf(name, 0, shown / most)] as const;
  });
  const mesh = add(node, faces(quads), material, x + Math.sin(turn) * PROUD, y, z + Math.cos(turn) * PROUD);
  mesh.rotation.y = turn;
  return fine(mesh);
}

/** A running carving round a drum of radius `r`, `h` high, its foot at y0. */
export function roundFrieze(node: Node, mats: CastleMats, name: Carved, r: number, h: number, y0: number, sides = 32, material: Paint = mats.carved): Mesh {
  const [, , wide, tall] = CARVED[name];
  const most = RUNNING[name] ?? 1;
  const repeats = Math.max(1, Math.round(((TAU * r) / h) * (tall / wide) * most));
  const each = Math.max(1, Math.round(sides / repeats));
  const laid = new Laid();
  for (let k = 0; k < repeats; k++) {
    const { u0, u1, v0, v1 } = patchOf(name, (k % most) / most, (k % most + 1) / most);
    let before: [number, number] | null = null;
    for (let step = 0; step <= each; step++) {
      const angle = (TAU * (k + step / each)) / repeats;
      const out = new Vec3(Math.sin(angle), 0, Math.cos(angle));
      const u = u0 + (u1 - u0) * (step / each);
      const foot = laid.corner(new Vec3(out.x * r, y0, out.z * r), out, u, v0);
      const head = laid.corner(new Vec3(out.x * r, y0 + h, out.z * r), out, u, v1);
      if (before) laid.quad(before[0], foot, head, before[1], out);
      before = [foot, head];
    }
  }
  return fine(add(node, laid.geometry(), material));
}

/** A round of a carving let into a board: a rosette, a star. */
export function boss(node: Node, mats: CastleMats, name: 'rosette' | 'star', r: number, x: number, y: number, z: number,
  { turn = 0, material = mats.carved }: Cut = {}): Mesh {
  const round = shapes.circle(r, 18);
  const { u0, u1, v0, v1 } = patchOf(name);
  const { uv } = round.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + (u1 - u0) * uv.getX(k), v0 + (v1 - v0) * uv.getY(k));
  const mesh = add(node, round, material, x + Math.sin(turn) * PROUD, y, z + Math.cos(turn) * PROUD);
  mesh.rotation.y = turn;
  return fine(mesh);
}

/** A panel in its frame, `w` by `h` on y0, its back at z: stiles and rails of eased walnut round a carving set `deep` in. */
export function panel(node: Node, mats: CastleMats, name: Carved, w: number, h: number, x: number, y0: number, z: number,
  { wide = 0.06, deep = 0.022, frame = mats.timber }: { wide?: number; deep?: number; frame?: Paint } = {}): void {
  for (const side of [-1, 1]) {
    fine(board(node, wide, h, deep, x + side * (w - wide) / 2, y0, z + deep / 2, frame));
    fine(board(node, w - wide * 2, wide, deep, x, side < 0 ? y0 : y0 + h - wide, z + deep / 2, frame));
  }
  relief(node, mats, name, w - wide * 2, h - wide * 2, x, y0 + h / 2, z);
}

/** a turned piece's half profile: how far out (of its radius) and how high (of its height), from its foot up */
type Profile = readonly (readonly [number, number])[];
/** the castle's turner's patterns */
const TURNED = {
  /** a table's leg: a bun foot, a tapering reed, a vase and its rings */
  leg: [[0.62, 0], [0.92, 0.03], [0.92, 0.07], [0.5, 0.1], [0.5, 0.13], [0.66, 0.15], [0.6, 0.5], [0.5, 0.6], [0.86, 0.63], [0.86, 0.66],
    [0.55, 0.69], [0.98, 0.78], [1, 0.84], [0.62, 0.93], [0.9, 0.95], [0.9, 1]],
  /** a chair's front leg */
  short: [[0.55, 0], [0.95, 0.06], [0.85, 0.12], [0.5, 0.17], [0.66, 0.24], [0.94, 0.52], [0.6, 0.72], [0.96, 0.78], [0.96, 0.84], [0.7, 0.88], [0.95, 1]],
  /** a slender post */
  post: [[1, 0], [1, 0.05], [0.7, 0.07], [0.8, 0.11], [0.62, 0.3], [0.62, 0.42], [0.95, 0.47], [0.95, 0.5], [0.6, 0.55], [0.7, 0.9], [1, 0.94], [1, 1]],
  /** a round pedestal */
  pillar: [[1, 0], [1, 0.05], [0.74, 0.1], [0.42, 0.18], [0.4, 0.22], [0.62, 0.3], [0.66, 0.42], [0.38, 0.6], [0.34, 0.72], [0.5, 0.76], [0.5, 0.8],
    [0.4, 0.84], [0.8, 0.96], [0.84, 1]],
  /** an acorn on a post's head */
  finial: [[0.5, 0], [0.9, 0.06], [0.55, 0.16], [0.6, 0.24], [1, 0.36], [0.98, 0.5], [0.72, 0.62], [0.78, 0.68], [0.5, 0.86], [0, 1]],
  /** a flattened foot under a case */
  bun: [[0.6, 0], [0.95, 0.22], [1, 0.5], [0.85, 0.8], [0.55, 0.92], [0.7, 1]],
  knob: [[0.4, 0], [0.45, 0.35], [1, 0.62], [0.85, 0.88], [0, 1]],
} as const satisfies Record<string, Profile>;

/** How many sides something `r` round is turned with, `asked` at most: enough that its outline is within some 3 mm of a
 *  true round's (more on what's large), as near as anyone comes to it. */
export const sidesOf = (r: number, asked: number): number => Math.min(asked, Math.max(6, Math.ceil(Math.PI / Math.acos(Math.max(0, 1 - (0.0025 + 0.001 * r) / r)))));

/** A piece turned on the lathe, `r` at its widest and `h` high, standing on y0. */
export function turned(node: Node, pattern: keyof typeof TURNED, r: number, h: number, x: number, y0: number, z: number, material: Paint, sides = 12): Mesh {
  const made = shapes.lathe(TURNED[pattern].map(([out, up]) => new Vec2(out * r, up * h)), sidesOf(r, sides));
  const { uv } = made.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * TAU * r * 0.7, uv.getY(k) * h * 0.7);
  return add(node, made, material, x, y0, z);
}

/** A piece turned on the lathe and raked: its foot at `from`, its head at `to`. */
export function raked(node: Node, pattern: keyof typeof TURNED, r: number, from: Vec3, to: Vec3, material: Paint, sides = 8): Mesh {
  const along = to.clone().sub(from);
  const mesh = turned(node, pattern, r, along.length(), from.x, from.y, from.z, material, sides);
  mesh.quaternion.setFromUnitVectors(new Vec3(0, 1, 0), along.normalize());
  return mesh;
}

/** A crest sawn from a board: `w` wide, `h` high at its shoulders' middle, standing on y0. */
export function crest(node: Node, w: number, h: number, deep: number, x: number, y0: number, z: number, material: Paint): Mesh {
  const outline = newOutline();
  outline.moveTo(-w / 2, 0);
  outline.lineTo(-w / 2, h * 0.36);
  outline.quadraticCurveTo(-w * 0.34, h * 0.3, -w * 0.27, h * 0.62);
  outline.quadraticCurveTo(-w * 0.2, h * 0.98, 0, h);
  outline.quadraticCurveTo(w * 0.2, h * 0.98, w * 0.27, h * 0.62);
  outline.quadraticCurveTo(w * 0.34, h * 0.3, w / 2, h * 0.36);
  outline.lineTo(w / 2, 0);
  return add(node, sawnOut(outline, deep, 4), material, x, y0, z);
}

/** A moulding round a case's front and sides, `w` by `d` inside it, on y0; the case's back is at z = `back`. */
export function trim(node: Node, section: Section, w: number, d: number, out: number, high: number, x: number, y0: number, back: number, material: Paint,
  wall = true): Mesh {
  return add(node, moulding(w, d, section, out, high, wall), material, x, y0, back + d / 2);
}
export { SECTIONS };

/** A drop ring on its rose, as a door or a drawer is pulled by. */
export function pull(node: Node, mats: CastleMats, x: number, y: number, z: number, r = 0.026): void {
  fine(add(node, shapes.cylinder(r * 0.8, r, 0.006, 10).rotateX(Math.PI / 2), mats.gold, x, y, z + 0.003));
  const ring = fine(add(node, shapes.torus(r, r * 0.16, 4, 10), mats.gold, x, y - r * 0.8, z + 0.012));
  ring.rotation.x = -0.12;
}

/** A strap hinge from (x, y) along `toward` (-1 or 1), its end drawn out to a leaf. */
export function strap(node: Node, long: number, x: number, y: number, z: number, toward: number, material: Paint): void {
  const outline = newOutline();
  const half = 0.02;
  outline.moveTo(0, -half * 1.3);
  outline.lineTo(0, half * 1.3);
  outline.lineTo(long * 0.66, half * 0.7);
  outline.quadraticCurveTo(long * 0.74, half * 2.6, long * 0.84, half * 1.5);
  outline.quadraticCurveTo(long * 0.8, half * 0.5, long, 0);
  outline.quadraticCurveTo(long * 0.8, -half * 0.5, long * 0.84, -half * 1.5);
  outline.quadraticCurveTo(long * 0.74, -half * 2.6, long * 0.66, -half * 0.7);
  const mesh = fine(add(node, sawnOut(outline, 0.008, 3, 0), material, x, y, z + 0.004));
  if (toward < 0) mesh.rotation.z = Math.PI;
  for (const share of [0.12, 0.44]) stud(node, x + toward * long * share, y, z + 0.008, 0.008, material);
}

/** A domed nail's head. */
export function stud(node: Node, x: number, y: number, z: number, r: number, material: Paint): Mesh {
  const head = shapes.sphere(r, 6, 2, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2);
  return fine(add(node, head, material, x, y, z));
}

/** A cushion on y0, piped round its edge. */
export function cushion(node: Node, mats: CastleMats, w: number, h: number, d: number, x: number, y0: number, z: number, material: Paint): Mesh {
  const made = plump(w, h, d);
  const { uv, position, normal } = made.attributes;
  // (laid down, its edges sink to what it lies on)
  for (let k = 0; k < position.count; k++) {
    const [px, pz] = [Math.min(1, Math.abs(position.getX(k)) / (w / 2)), Math.min(1, Math.abs(position.getZ(k)) / (d / 2))];
    position.setY(k, position.getY(k) - SUNK * (h / 2) * (1 - Math.sqrt((1 - px ** 4) * (1 - pz ** 4))));
  }
  made.computeVertexNormals();
  for (let k = 0; k < uv.count; k++) {
    const flat = Math.abs(normal.getY(k)) > 0.5;
    uv.setXY(k, (position.getX(k) + (flat ? 0 : position.getZ(k))) * WEAVE, (flat ? position.getZ(k) : position.getY(k)) * WEAVE);
  }
  const rim: [number, number][] = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  rim.forEach(([ax, az], k) => {
    const [bx, bz] = rim[(k + 1) % 4];
    const long = Math.hypot(bx - ax, bz - az) * 0.985;
    const cord = fine(add(node, shapes.cylinder(0.005, 0.005, long, 5), mats.straw, x + ((ax + bx) / 2) * 1.02, y0 + (h / 2) * (1 - SUNK), z + ((az + bz) / 2) * 1.02));
    if (ax === bx) cord.rotation.x = Math.PI / 2;
    else cord.rotation.z = Math.PI / 2;
  });
  return add(node, made, material, x, y0 + h / 2, z);
}
/** the velvet's figure repeats this often a metre; a cushion's edges lie this far down from its middle, of half its height */
const WEAVE = 1.7, SUNK = 0.72;

/** A flat of cloth or velvet `w` by `h` on a board's face at z, its figure in scale. */
export function padded(node: Node, w: number, h: number, x: number, y: number, z: number, material: Paint, turn = 0): Mesh {
  const made = plump(w, 0.05, h).rotateX(Math.PI / 2);
  const { uv, position } = made.attributes;
  for (let k = 0; k < uv.count; k++) uv.setXY(k, position.getX(k) * WEAVE, position.getY(k) * WEAVE);
  const mesh = add(node, made, material, x, y, z);
  mesh.rotation.y = turn;
  return fine(mesh);
}
