// The head of the watch's stair on the keep's roof (data/castleRoof.ts `HATCH`): a real opening in the flags, a boarded shaft
// under it with the steep flight going down out of sight, a curb and rails round it, its leaf laid back. Three boards over a
// black sheet stood here first (from the owner: "not realistic stairs").
import { HATCH } from '../../data/castleRoof';
import { floats, Geometry, indexOf, Vec3, type Mesh, type Node } from '../../engine/api/index.ts';
import * as shapes from '../../engine/api/shapes/index.ts';
import { board, fine, framed, turned, type Paint } from './joinery';
import { add, pole } from './kit';
import type { CastleMats } from './mats';
import { put } from './wallwork';

const V = (x: number, y: number, z: number): Vec3 => new Vec3(x, y, z);
/** how far down the shaft goes, to the watch room's boards as they're seen from up here, and the flight's rise a step (m) */
const SHAFT = { down: 2.5, rise: 0.208 };
/** how high the curb is, and the sill he steps over at the flight's head (m) */
const CURB = { high: 0.4, sill: 0.13 };

/** `mesh`'s level top taken off it and laid again under `onto`, opened at the hatch if it's over it. (`mesh` lies in the keep's
 *  own frame, unturned, `onto`'s frame `lift` over it.) */
export function topMoved(mesh: Mesh, onto: Node, lift: number): void {
  const { geometry } = mesh;
  const { position, normal, uv } = geometry.attributes;
  const [left, right] = [-HATCH.half, HATCH.half].map((off) => HATCH.x + off - mesh.position.x);
  const [back, front] = [-HATCH.deep, HATCH.deep].map((off) => HATCH.z + off - mesh.position.z);
  const index = geometry.index ? [...geometry.index.array] : Array.from({ length: position.count }, (_, k) => k);
  const kept: number[] = [];
  const top: number[] = [];
  for (let k = 0; k < index.length; k += 3) {
    const face = index.slice(k, k + 3);
    (face.every((corner) => normal.getY(corner) > 0.99) ? top : kept).push(...face);
  }
  if (!top.length) throw new Error('castle: nothing level to take off');
  const xs = top.map((corner) => position.getX(corner)), zs = top.map((corner) => position.getZ(corner));
  const [west, east, north, south] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const holed = right > west && left < east && front > north && back < south;
  if (holed && (left < west || right > east || back < north || front > south)) throw new Error('castle: the hatch is over the edge of the top it opens');
  // (its picture runs evenly over it: read off three of its corners)
  const [a, b, c] = top;
  const [bx, bz, cx, cz] = [b, c].flatMap((corner) => [position.getX(corner) - position.getX(a), position.getZ(corner) - position.getZ(a)]);
  const area = bx * cz - cx * bz;
  const pictured = (x: number, z: number): [number, number] => {
    const [dx, dz] = [x - position.getX(a), z - position.getZ(a)];
    const [s, t] = [(dx * cz - cx * dz) / area, (bx * dz - dx * bz) / area];
    return [uv.getX(a) + s * (uv.getX(b) - uv.getX(a)) + t * (uv.getX(c) - uv.getX(a)),
      uv.getY(a) + s * (uv.getY(b) - uv.getY(a)) + t * (uv.getY(c) - uv.getY(a))];
  };
  const level = position.getY(a);
  const at: number[] = [], ways: number[] = [], uvs: number[] = [], laid: number[] = [];
  const pieces = holed ? [[west, east, north, back], [west, east, front, south], [west, left, back, front], [right, east, back, front]] : [[west, east, north, south]];
  for (const [x0, x1, z0, z1] of pieces) {
    const first = at.length / 3;
    for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]) {
      at.push(x, level, z);
      ways.push(0, 1, 0);
      uvs.push(...pictured(x, z));
    }
    laid.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  geometry.setIndex(indexOf(kept));
  const lid = new Geometry();
  lid.setAttribute('position', floats(at, 3));
  lid.setAttribute('normal', floats(ways, 3));
  lid.setAttribute('uv', floats(uvs, 2));
  lid.setIndex(indexOf(laid));
  put(onto, lid, mesh.material as Paint, mesh.position.x, mesh.position.y - lift, mesh.position.z);
}

/** The stair's head, about the middle of its opening: he comes up out of it to -z. */
export function hatch(node: Node, mats: CastleMats): void {
  const { half, deep } = HATCH;
  // --- the shaft, boarded, the room's floor at its foot ---
  for (const side of [-1, 1]) {
    for (let k = 0; k < 8; k++) {
      const wide = (deep * 2 + 0.1) / 8;
      board(node, 0.045, SHAFT.down + 0.05, wide - 0.006, side * (half + 0.0225), -SHAFT.down, -deep - 0.05 + (k + 0.5) * wide, mats.timber, { ease: 0.006 });
    }
    for (let k = 0; k < 5; k++) {
      const wide = (half * 2) / 5;
      board(node, wide - 0.006, SHAFT.down + 0.05, 0.045, -half + (k + 0.5) * wide, -SHAFT.down, side * (deep + 0.0225), mats.timber, { ease: 0.006 });
    }
  }
  // (a second skin outside the boards: the sky pricked through their seams)
  for (const side of [-1, 1]) {
    board(node, 0.02, SHAFT.down + 0.04, deep * 2 + 0.12, side * (half + 0.056), -SHAFT.down, 0, mats.timber);
    board(node, half * 2 + 0.08, SHAFT.down + 0.04, 0.02, 0, -SHAFT.down, side * (deep + 0.056), mats.timber);
  }
  for (let k = 0; k < 5; k++) board(node, 0.196, 0.04, deep * 2, (k - 2) * 0.2, -SHAFT.down - 0.04, 0, mats.boards, { ease: 0.004 });
  // --- the curb on a course of dressed stone, a sill at the head of the flight (dressed with lead, a blank pale strip) ---
  for (const side of [-1, 1]) {
    board(node, 0.19, 0.07, deep * 2 + 0.42, side * (half + 0.115), 0.003, 0, mats.trim, { ease: 0.016 });
    board(node, half * 2 + 0.04, 0.068, 0.19, 0, 0.003, side * (deep + 0.115), mats.trim, { ease: 0.016 });
  }
  for (const side of [-1, 1]) board(node, 0.11, CURB.high, deep * 2 + 0.22, side * (half + 0.055), 0.006, 0, mats.timber, { ease: 0.014 });
  board(node, half * 2, CURB.high - 0.004, 0.11, 0, 0.006, deep + 0.055, mats.timber, { ease: 0.014 });
  board(node, half * 2, CURB.sill, 0.11, 0, 0.006, -deep - 0.055, mats.timber, { ease: 0.014 });
  fine(board(node, half * 2 - 0.03, 0.012, 0.09, 0, CURB.sill + 0.006, -deep - 0.055, mats.boards, { ease: 0.003 }));
  // --- the flight: two strings and a tread every step, from the sill down to the room ---
  const [head, foot] = [V(0, 0, -deep + 0.1), V(0, -SHAFT.down, deep - 0.12)];
  const slope = foot.clone().sub(head);
  const steps = Math.round(SHAFT.down / SHAFT.rise);
  for (let k = 0; k < steps; k++) {
    const at = head.clone().addScaledVector(slope, k / steps);
    board(node, half * 2 - 0.13, 0.036, 0.23, 0, at.y - 0.036, at.z + 0.01, mats.planks, { ease: 0.008 });
  }
  for (const side of [-1, 1]) {
    const string = board(node, 0.05, slope.length(), 0.2, 0, 0, 0, mats.timber);
    string.position.copy(head).lerp(foot, 0.5).setX(side * (half - 0.04));
    string.quaternion.setFromUnitVectors(V(0, 1, 0), slope.clone().normalize());
    // (a post at its head, and a hold on the boards beside the flight: rails down it on irons were a tangle over the steps)
    const post = V(side * (half + 0.055), 0, -deep - 0.055);
    board(node, 0.1, 1.04, 0.1, post.x, 0.006, post.z, mats.timber, { ease: 0.012 });
    turned(node, 'finial', 0.05, 0.12, post.x, 1.046, post.z, mats.timber, 9);
    const hold = [0.24, 0.72].map((share) => head.clone().addScaledVector(slope, share).add(V(side * (half - 0.045), 0.62, 0)));
    fine(pole(node, hold[0], hold[1], 0.02, mats.timber, 8));
  }
  // --- iron rails round it, but where he comes up: in braced oak it was a cart's bed, its steps hidden ---
  const [west, east, south, north] = [-half - 0.42, half + 0.2, deep + 0.2, -deep - 0.05];
  const corners = [V(east, 0, north), V(east, 0, south), V(west, 0, south), V(west, 0, north)];
  corners.forEach((from, nth) => {
    pole(node, from, from.clone().setY(1.06), 0.02, mats.cast, 8);
    fine(add(node, shapes.cylinder(0.055, 0.065, 0.02, 12), mats.cast, from.x, 0.014, from.z));
    turned(node, 'finial', 0.032, 0.09, from.x, 1.05, from.z, mats.cast, 9);
    const to = corners[nth + 1];
    if (!to) return;
    for (const [high, thick] of [[1.0, 0.02], [0.68, 0.011], [0.36, 0.011]]) pole(node, from.clone().setY(high), to.clone().setY(high), thick, mats.cast, 8);
  });
  // --- its leaf, thrown back on its hinges against the west rail ---
  const leaf = framed(node, -half - 0.11, CURB.high + 0.03, 0);
  leaf.rotation.z = 1.82;
  const [wide, long] = [half * 2 + 0.14, deep * 2 + 0.16];
  for (let k = 0; k < 5; k++) board(leaf, wide / 5 - 0.006, 0.042, long, ((k + 0.5) * wide) / 5, 0, 0, mats.planks, { ease: 0.008 });
  for (const z of [-0.9, 0, 0.9]) {
    board(leaf, half * 2, 0.045, 0.1, half + 0.07, -0.045, z, mats.timber, { ease: 0.01 });
    fine(board(leaf, half * 2 - 0.1, 0.012, 0.055, half + 0.05, 0.043, z, mats.iron, { ease: 0.003 }));
  }
}
