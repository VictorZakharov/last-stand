// The still parts of a dressed place drawn coarser from far off (the houses' yards, the kitchen garden, the props about
// the greens): a petal is a pixel across the village, and a stand that looked over it drew all of them whole, some 250
// thousand triangles. A mesh swaps its own geometry, so what hides it (world/doorways.ts), its draw and its place are
// one mesh's still. The copies are made behind the lobby once the village is merged (game/behind.ts).
import { type Geometry, type InstancedMesh, type Material, type Mesh, type Node, Vec3 } from '../engine/api/index.ts';
import { coarsened } from '../entities/models/coarse';

/** how far off (m, from the nearest of it) the coarse copy comes on, and how near the whole one comes back: apart, so
 *  none flips on a line */
const FAR = { out: 28, back: 26 };
/** how fine a copy is (m: some 3 pixels at `FAR.out` on a 1080p screen), and the least triangles worth one */
const CELL = 0.07, LEAST = 1200;

/** `node`'s still merges drawn coarser from far off. */
export function coarseFromAfar(node: Node): void {
  node.userData.coarseFromAfar = true;
}

interface Swapped { mesh: Mesh; whole: Geometry; far: Geometry; at: Vec3; r: number; shown: 'whole' | 'far' }
const flocks: { node: Node; at: Vec3 }[] = [];
let swapped: Swapped[] = [];

/** A coarse copy of each still merge under what's marked in `scene`, one a step. */
export function* farCopySteps(scene: Node): Generator<void, void, undefined> {
  flocks.length = 0;
  const meshes: Mesh[] = [];
  scene.traverse((node) => {
    if (node.userData.fleece) {
      node.traverse((part) => {
        const mesh = part as Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.computeBoundingSphere();
        flocks.push({ node: mesh, at: mesh.geometry.boundingSphere!.center.clone().applyMatrix4(mesh.matrixWorld) });
      });
    }
    if (!node.userData.coarseFromAfar) return;
    node.traverseVisible((part) => {
      if ((part as Mesh).isMesh && !part.matrixAutoUpdate && !(part as InstancedMesh).isInstancedMesh) meshes.push(part as Mesh);
    });
  });
  const made: Swapped[] = [], copies = new Map<Geometry, Geometry | null>();
  for (const mesh of meshes) {
    const whole = mesh.geometry, count = (whole.index ?? whole.attributes.position).count / 3;
    if (count < LEAST) continue;
    let far = copies.get(whole);
    if (far === undefined) {
      copies.set(whole, far = coarsened(whole, CELL));
      yield;
    }
    if (!far || (far.index!.count / 3) > count * 0.7) continue;
    if (!whole.boundingSphere) whole.computeBoundingSphere();
    const { center, radius } = whole.boundingSphere!;
    made.push({ mesh, whole, far, at: center.clone().applyMatrix4(mesh.matrixWorld), r: radius * mesh.matrixWorld.getMaxScaleOnAxis(), shown: 'whole' });
  }
  swapped = made;
}

/** Each drawn as it's seen from `eye`. */
export function seeFarCopies(eye: Vec3): void {
  for (const { node, at } of flocks) node.visible = eye.distanceTo(at) < (node.visible ? 49 : 45);
  for (const one of swapped) {
    const off = eye.distanceTo(one.at) - one.r, shows = off > (one.shown === 'far' ? FAR.back : FAR.out) ? 'far' : 'whole';
    if (shows === one.shown) continue;
    one.shown = shows;
    one.mesh.geometry = one[shows];
  }
}

/** Each mesh with a copy: its triangles whole and from afar (a harness's). */
export const farCopies = (): { name: string; whole: number; far: number; shown: string }[] => swapped.map(({ mesh, whole, far, shown }) => ({
  name: `${mesh.parent?.name}: ${mesh.name || (mesh.material as Material).name}`, whole: (whole.index ?? whole.attributes.position).count / 3, far: far.index!.count / 3, shown,
}));
