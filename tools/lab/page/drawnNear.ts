// What's drawn near a few spots, its triangles gathered once, for a sight line met over and over there. A ray put to the
// whole of Highwarden (2.4 million triangles in merged meshes as wide as the ward) took seconds, and `castlecamera` asks
// several of each of its 124 views. Instances (grass, flowers) and bodies are left out: they hide nobody for long.
import { InstancedMesh, Mesh, SkinnedMesh, Vec3, type Node } from './sceneApi.ts';

/** how far about a spot is gathered: to each side, under it and over it (m) */
const ASIDE = 5;
const UNDER = 0.5;
const OVER = 7;
/** the numbers a triangle takes: its three corners */
const CORNERS = 9;

/** The triangles about one spot, and which mesh each is of. */
export interface Near { corners: number[]; owners: Mesh[] }

const isShown = (node: Node | null): boolean => !node || (node.visible && isShown(node.parent));

/** Whether the triangle in `held` comes within the box about `spot`. */
function isNear(held: Float64Array, spot: Vec3): boolean {
  const middle = [spot.x, spot.y, spot.z];
  for (let axis = 0; axis < 3; axis++) {
    const [first, second, third] = [held[axis], held[3 + axis], held[6 + axis]];
    const [below, above] = axis === 1 ? [UNDER, OVER] : [ASIDE, ASIDE];
    if (Math.max(first, second, third) < middle[axis] - below) return false;
    if (Math.min(first, second, third) > middle[axis] + above) return false;
  }
  return true;
}

/** Every triangle of what stands in `room` near each of `spots`. */
export function gatherNear(room: Node, spots: readonly Vec3[]): Near[] {
  const gathered = spots.map((): Near => ({ corners: [], owners: [] }));
  const held = new Float64Array(CORNERS);
  const corner = new Vec3();
  room.updateMatrixWorld(true);
  room.traverse((node) => {
    if (!(node instanceof Mesh) || node instanceof InstancedMesh || node instanceof SkinnedMesh) return;
    const { position } = node.geometry.attributes;
    const { index } = node.geometry;
    const count = index ? index.count : position.count;
    for (let at = 0; at + 2 < count; at += 3) {
      for (let k = 0; k < 3; k++) {
        corner.fromBufferAttribute(position, index ? index.getX(at + k) : at + k).applyMatrix4(node.matrixWorld);
        held[k * 3] = corner.x;
        held[k * 3 + 1] = corner.y;
        held[k * 3 + 2] = corner.z;
      }
      for (let k = 0; k < spots.length; k++) {
        if (!isNear(held, spots[k])) continue;
        gathered[k].corners.push(...held);
        gathered[k].owners.push(node);
      }
    }
  });
  return gathered;
}

/** How far along `way` from `from` the triangle at `start` is met, from either side, or Infinity (Möller and Trumbore's). */
function metAt(corners: readonly number[], start: number, from: Vec3, way: Vec3): number {
  const [ax, ay, az] = [corners[start], corners[start + 1], corners[start + 2]];
  const [bx, by, bz] = [corners[start + 3] - ax, corners[start + 4] - ay, corners[start + 5] - az];
  const [cx, cy, cz] = [corners[start + 6] - ax, corners[start + 7] - ay, corners[start + 8] - az];
  const [px, py, pz] = [way.y * cz - way.z * cy, way.z * cx - way.x * cz, way.x * cy - way.y * cx];
  const facing = bx * px + by * py + bz * pz;
  if (Math.abs(facing) < 1e-10) return Infinity;
  const [tx, ty, tz] = [from.x - ax, from.y - ay, from.z - az];
  const across = (tx * px + ty * py + tz * pz) / facing;
  if (across < 0 || across > 1) return Infinity;
  const [qx, qy, qz] = [ty * bz - tz * by, tz * bx - tx * bz, tx * by - ty * bx];
  const along = (way.x * qx + way.y * qy + way.z * qz) / facing;
  if (along < 0 || across + along > 1) return Infinity;
  return (cx * qx + cy * qy + cz * qz) / facing;
}

/** The mesh shown that a line from `from` to `to` meets first, `short` of its end, or null. */
export function firstBetween({ corners, owners }: Near, from: Vec3, to: Vec3, short: number): Mesh | null {
  const way = to.clone().sub(from);
  const far = way.length() - short;
  way.normalize();
  let [nearest, met]: [number, Mesh | null] = [far, null];
  for (let k = 0; k < owners.length; k++) {
    const distance = metAt(corners, k * CORNERS, from, way);
    if (distance < 0.02 || distance >= nearest || !isShown(owners[k])) continue;
    nearest = distance;
    met = owners[k];
  }
  return met;
}
