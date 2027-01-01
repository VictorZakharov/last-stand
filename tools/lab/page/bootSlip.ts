// How far a boot on the ground slipped, read at the points of the boot itself that bear on it: its sole flat, its toes
// with the heel up, its outer edge with the boot tipped over. (Read along the sole's middle line alone, a boot standing
// on its edge slid 5 to 8 mm a frame as it tipped further, its edge where it was: `lab stride`'s two-hander stopping.)
import { Mat4, Vec3 } from './sceneApi.ts';
import type { Bone, Geometry, Mesh, Node, SkinnedMesh } from './sceneApi.ts';

/** a boot's points within this much of its lowest over the ground are on it (m) */
export const CONTACT = 0.01;
/** the ways a boot is tipped to find the points that bear on the ground (deg from flat, and how many ways round) */
const TIPS = [2, 15, 30, 45, 60];
const ROUND = 24;
/** the points along the middle of the sole, this far apart (m) */
const ALONG = 0.005;
/** a skinned piece's vertex is the boot's own from this share of it the ankle's */
const OWNED = 0.999;

/** The points of `boot` (its ankle's frame, y up) that are its lowest tipped some way or other, and its sole's middle
 *  line, which a flat boot turns on its ball about. (With its outline alone, one turning slid 1 to 4 mm a frame.) */
export function bearingPoints(boot: readonly Vec3[]): Vec3[] {
  const bearing = new Set<Vec3>();
  for (const tip of TIPS) {
    const [down, aside] = [Math.cos(tip * Math.PI / 180), Math.sin(tip * Math.PI / 180)];
    for (let way = 0; way < ROUND; way++) {
      const round = way / ROUND * Math.PI * 2;
      const [x, z] = [Math.cos(round) * aside, Math.sin(round) * aside];
      let lowest = boot[0];
      for (const point of boot) {
        if (x * (point.x - lowest.x) + z * (point.z - lowest.z) > down * (point.y - lowest.y)) lowest = point;
      }
      bearing.add(lowest);
    }
  }
  const sole = Math.min(...boot.map(({ y }) => y));
  const [heel, toe] = [Math.min(...boot.map(({ z }) => z)), Math.max(...boot.map(({ z }) => z))];
  const middle = Array.from({ length: Math.ceil((toe - heel) / ALONG) }, (_, i) => new Vec3(0, sole, heel + i * ALONG));
  return [...bearing, ...middle];
}

/** Every vertex of the boot on `ankle` (`root` the hero's): of the meshes under it, and of a skinned piece the ankle
 *  alone moves; in the ankle's frame. */
function vertexesOf(ankle: Node, root: Node): Vec3[] {
  const vertexes: Vec3[] = [];
  root.updateMatrixWorld(true);
  const toAnkle = new Mat4().copy(ankle.matrixWorld).invert();
  const take = (geometry: Geometry, at: number, matrix: Mat4): void => {
    vertexes.push(new Vec3().fromBufferAttribute(geometry.attributes.position, at).applyMatrix4(matrix));
  };
  ankle.traverse((node) => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !mesh.visible || (node as SkinnedMesh).isSkinnedMesh) return;
    const matrix = toAnkle.clone().multiply(mesh.matrixWorld);
    for (let i = 0; i < mesh.geometry.attributes.position.count; i++) take(mesh.geometry, i, matrix);
  });
  // Dressing the Ranger removes the original boot meshes. Each new
  // foot follows its ankle with a fixed scale and a sole-height offset.
  const side = ankle.parent!.parent!.position.x > 0 ? 'L' : 'R';
  root.traverse((node) => {
    const mesh = node as SkinnedMesh;
    if (!mesh.isSkinnedMesh || !mesh.visible) return;
    const bones = mesh.skeleton.bones;
    const own = bones.indexOf(ankle as Bone);
    const bone = own < 0 ? bones.findIndex(b => b.name === 'dressed foot.' + side) : own;
    const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
    if (bone < 0 || !skinIndex || !skinWeight) return;
    const matrix = mesh.skeleton.boneInverses[bone].clone().multiply(mesh.bindMatrix);
    if (own < 0) matrix.premultiply(bones[bone].matrixWorld).premultiply(toAnkle);
    for (let i = 0; i < position.count; i++) {
      let share = 0;
      for (let k = 0; k < 4; k++) if (skinIndex.getComponent(i, k) === bone) share += skinWeight.getComponent(i, k);
      if (share >= OWNED) take(mesh.geometry, i, matrix);
    }
  });
  return vertexes;
}

/** The points of the boot on `ankle` that may bear on the ground, in its frame. */
export function bootOf(ankle: Node, root: Node): Vec3[] {
  const vertexes = vertexesOf(ankle, root);
  if (!vertexes.length) throw new Error('lab: a foot with nothing on its ankle to stand on');
  return bearingPoints(vertexes);
}

/** `boot`'s points in the world as `ankle` has them. */
export const placed = (boot: readonly Vec3[], ankle: Node): Vec3[] =>
  boot.map((point) => point.clone().applyMatrix4(ankle.matrixWorld));

/** The least any of a boot's `points` on the ground moved over it since `last` (m), `over` a point's height over the
 *  ground: rolling over its heel, its toes or its edge, or turning on its ball, one stays; sliding, none does. */
export function leastMoved(points: Vec3[], last: Vec3[], over: (point: Vec3) => number): number {
  if (last.length !== points.length) return 0;
  const heights = points.map(over);
  const lowest = Math.min(...heights);
  let least = Infinity;
  points.forEach((point, index) => {
    if (heights[index] > lowest + CONTACT) return;
    least = Math.min(least, Math.hypot(point.x - last[index].x, point.z - last[index].z));
  });
  return least;
}
