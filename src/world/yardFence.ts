// What the training yard's fence draws for an arrow to stand in: its posts, its rails, the shields hung on it and the
// flags' poles (from Kenneth's play: "arrows don't stay on ... shields in training yard ... fence for example, arrow
// should stay"). The fence holds every flight 8 cm before its line (`FENCE_IN`, game/yardBounds.ts), short of its own
// wood, so an arrow vanished there whatever it was about to strike. One that goes between the rails or over them still
// fades at the fence, as the yard's bound has it.
import { Mesh, Raycaster, Vec3, type Hit, type Node } from '../engine/api/index.ts';
import { groundHeight } from './ground';

/** how near the fence's line a flight is tried against its wood (m): the shields stand 20 cm in from it */
export const WOOD_NEAR = 0.4;
/** how far on past where the fence cut a flight its wood is looked for (m): a post's far face, met at a slant */
const THROUGH = 0.35;
/** how thick an arrow is against the wood (m): its line alone passed a hair over a rail it was seen to strike */
const THICK = 0.03;

const parts: Mesh[] = [];
const ray = new Raycaster();
const hits: Hit[] = [];
const from = new Vec3();

/** The fence is being built again: nothing of the old one stands. */
export function clearFenceWood(): void {
  parts.length = 0;
}

/** Keeps every mesh `of` draws, where it stands, for a ray alone (call it before `of` is merged into its group). */
export function keepFenceWood(of: Node): void {
  of.updateWorldMatrix(true, true);
  of.traverse((node) => {
    const drawn = node as Mesh;
    if (!drawn.isMesh || !drawn.visible) return;
    const mesh = new Mesh(drawn.geometry, drawn.material);
    mesh.matrixAutoUpdate = false;
    mesh.matrixWorld.copy(drawn.matrixWorld);
    parts.push(mesh);
  });
}

/** Keeps `meshes`, each already placed where it stands (the yard's dressing, built in the boot worker: `yardCore.ts`). */
export function keepFenceMeshes(meshes: readonly Mesh[]): void {
  parts.push(...meshes);
}

/** Where an arrow's point going the unit way `dir` from `a` to `b` meets the fence's wood, into `out`; false if it
 *  meets none. `cut`: the fence stopped it at `b`, and what it was about to strike lies just past there. */
export function meetsFenceWood(a: Vec3, b: Vec3, dir: Vec3, cut: boolean, out: Vec3): boolean {
  const far = a.distanceTo(b) + (cut ? THROUGH : 0);
  for (const up of [0, THICK, -THICK]) {
    ray.set(from.copy(a).setY(a.y + up), dir);
    ray.far = far;
    hits.length = 0;
    ray.intersectObjects(parts, false, hits);
    if (!hits.length) continue;
    const first = hits.reduce((near, hit) => (hit.distance < near.distance ? hit : near));
    out.copy(first.point);
    if (out.y > groundHeight(out.x, out.z)) return true;
  }
  return false;
}
