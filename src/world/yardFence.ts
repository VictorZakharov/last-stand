// What the training yard's fence draws for an arrow to stand in: its posts, its rails, the shields hung on it and the
// flags' poles (from Kenneth's play: "arrows don't stay on ... shields in training yard ... fence for example, arrow
// should stay"; Victor's: "no arrows disappear"). The fence held every flight 8 cm before its line, short of its own
// wood, so an arrow vanished there whatever it was about to strike. One that goes between the rails or over them flies
// on, dealing nothing, and stands in what it meets.
import { Mesh, type Ray, Raycaster, Vec3, type Hit, type Node } from '../engine/api/index.ts';
import { groundHeight } from './ground';

/** how near the fence's line a flight is tried against its wood (m): the shields stand 20 cm in from it */
export const WOOD_NEAR = 0.4;
/** how thick an arrow is against the wood (m): its line alone passed a hair over a rail it was seen to strike */
const THICK = 0.03;

const parts: Mesh[] = [];

/** Worker-built shields and flagpoles already have their world matrices, before merging. */
export function keepYardWood(wood: readonly Mesh[]): void {
  parts.push(...wood);
}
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

/** Where an arrow's point going the unit way `dir` from `a` to `b` meets the fence's wood, into `out`; false if it
 *  meets none. */
export function meetsFenceWood(a: Vec3, b: Vec3, dir: Vec3, out: Vec3): boolean {
  const far = a.distanceTo(b);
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

/** How far along the aim's ray the fence's wood is first met, past `near` and `far` at the most. */
export function fenceAlong(aim: Ray, near: number, far: number): number {
  ray.set(aim.origin, aim.direction);
  ray.near = near;
  ray.far = far;
  hits.length = 0;
  ray.intersectObjects(parts, false, hits);
  ray.near = 0;
  return hits.reduce((least, hit) => Math.min(least, hit.distance), far);
}
