// What's drawn near a spot, its triangles gathered once, for sight lines met over and over there: a talk's camera
// looking for a side with nothing before the face (game/talkCam.ts), the lab's and the talk studio's checks. A ray put to
// the whole of a place (Highwarden: 2.4 million triangles, merged as wide as the ward) took some 30 ms, and a talk's shot
// asks up to forty. Instances (grass, flowers) are left out; a body near is met as it's posed.
import { BackSide, Box3, FrontSide, InstancedMesh, Mat4, Mesh, Raycaster, SkinnedMesh, Vec3, type Node } from '../engine/api/index.ts';

/** how far about a spot is gathered: to each side, under it and over it (m) */
export interface Reach { aside: number; under: number; over: number }

/** The triangles about one spot (nine numbers each), which mesh each is of, the side it's drawn from (its front 1, its back
 *  -1, both 0), and the bodies near. */
export interface Near { corners: number[]; owners: Mesh[]; sides: number[]; bodies: SkinnedMesh[] }

const CORNERS = 9;
const isShown = (node: Node | null): boolean => !node || (node.visible && isShown(node.parent));
/** how far a body's middle may be from what's gathered for it to be met (m) */
const BODY = 1.2;

const local = new Box3(), inverse = new Mat4(), corner = new Vec3(), middle = new Vec3();

/** the side `mesh`'s faces are drawn from: a wall's back isn't, and a talk's eye may stand behind one */
function drawnFrom({ material }: Mesh): number {
  if (Array.isArray(material)) return 0;
  return material.side === FrontSide ? 1 : material.side === BackSide ? -1 : 0;
}

/** `mesh`'s triangles inside `box` (the world's) put to `near`. */
function gather(mesh: Mesh, box: Box3, near: Near): void {
  const { geometry, matrixWorld } = mesh;
  local.copy(box).applyMatrix4(inverse.copy(matrixWorld).invert());
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  if (!geometry.boundingBox!.intersectsBox(local)) return;
  // (read as plain numbers: some hundred thousand triangles are looked at for a talk in the castle's stable)
  const { array, itemSize, count: points } = geometry.attributes.position;
  const order = geometry.index?.array;
  const { min, max } = local;
  const side = drawnFrom(mesh);
  const count = order ? order.length : points;
  for (let at = 0; at + 2 < count; at += 3) {
    const a = (order ? order[at] : at) * itemSize, b = (order ? order[at + 1] : at + 1) * itemSize, c = (order ? order[at + 2] : at + 2) * itemSize;
    if (array[a] < min.x && array[b] < min.x && array[c] < min.x) continue;
    if (array[a] > max.x && array[b] > max.x && array[c] > max.x) continue;
    if (array[a + 1] < min.y && array[b + 1] < min.y && array[c + 1] < min.y) continue;
    if (array[a + 1] > max.y && array[b + 1] > max.y && array[c + 1] > max.y) continue;
    if (array[a + 2] < min.z && array[b + 2] < min.z && array[c + 2] < min.z) continue;
    if (array[a + 2] > max.z && array[b + 2] > max.z && array[c + 2] > max.z) continue;
    for (const from of [a, b, c]) {
      corner.set(array[from], array[from + 1], array[from + 2]).applyMatrix4(matrixWorld);
      near.corners.push(corner.x, corner.y, corner.z);
    }
    near.owners.push(mesh);
    near.sides.push(side);
  }
}

/** Every triangle of what stands in `room` within `reach` of each of `spots` (the world's), but what `his` holds. */
export function gatherNear(room: Node, spots: readonly Vec3[], { aside, under, over }: Reach, his?: Node): Near[] {
  const boxes = spots.map(({ x, y, z }) => new Box3(new Vec3(x - aside, y - under, z - aside), new Vec3(x + aside, y + over, z + aside)));
  const gathered = spots.map((): Near => ({ corners: [], owners: [], sides: [], bodies: [] }));
  const visit = (node: Node): void => {
    if (node === his) return;
    if (node instanceof SkinnedMesh) {
      node.skeleton.bones[0]?.getWorldPosition(middle);
      boxes.forEach((box, k) => { if (box.distanceToPoint(middle) < BODY) gathered[k].bodies.push(node); });
    } else if (node instanceof Mesh && !(node instanceof InstancedMesh)) boxes.forEach((box, k) => gather(node, box, gathered[k]));
    for (const child of node.children) visit(child);
  };
  room.updateMatrixWorld(true);
  visit(room);
  return gathered;
}

/** How far along `way` from `from` the triangle at `start` is met, from the `side` it's drawn from, or Infinity (Möller and
 *  Trumbore's). */
function metAt(corners: readonly number[], start: number, side: number, from: Vec3, way: Vec3): number {
  const [ax, ay, az] = [corners[start], corners[start + 1], corners[start + 2]];
  const [bx, by, bz] = [corners[start + 3] - ax, corners[start + 4] - ay, corners[start + 5] - az];
  const [cx, cy, cz] = [corners[start + 6] - ax, corners[start + 7] - ay, corners[start + 8] - az];
  const [px, py, pz] = [way.y * cz - way.z * cy, way.z * cx - way.x * cz, way.x * cy - way.y * cx];
  const facing = bx * px + by * py + bz * pz;
  if (Math.abs(facing) < 1e-10 || facing * side < 0) return Infinity;
  const [tx, ty, tz] = [from.x - ax, from.y - ay, from.z - az];
  const across = (tx * px + ty * py + tz * pz) / facing;
  if (across < 0 || across > 1) return Infinity;
  const [qx, qy, qz] = [ty * bz - tz * by, tz * bx - tx * bz, tx * by - ty * bx];
  const along = (way.x * qx + way.y * qy + way.z * qz) / facing;
  if (along < 0 || across + along > 1) return Infinity;
  return (cx * qx + cy * qy + cz * qz) / facing;
}

const ray = new Raycaster();

/** What's shown that a line from `from` to `to` meets first, `short` of its end, or null; a mesh that `isSeenThrough` is passed. */
export function firstBetween({ corners, owners, sides, bodies }: Near, from: Vec3, to: Vec3, short: number,
  isSeenThrough: (mesh: Mesh) => boolean = () => false): Node | null {
  const way = to.clone().sub(from);
  const far = way.length() - short;
  way.normalize();
  let [nearest, met]: [number, Node | null] = [far, null];
  for (let k = 0; k < owners.length; k++) {
    const distance = metAt(corners, k * CORNERS, sides[k], from, way);
    if (distance < 0.02 || distance >= nearest || !isShown(owners[k]) || isSeenThrough(owners[k])) continue;
    nearest = distance;
    met = owners[k];
  }
  if (!bodies.length) return met;
  ray.set(from, way);
  ray.far = nearest;
  return ray.intersectObjects(bodies.filter(isShown), false)[0]?.object ?? met;
}
