// What of a body a ray may meet, and how far it reaches: its meshes as they're drawn (`hullHit.ts` meets one, for the
// aim, a shot and a headshot: fx/stuckArrows.ts `castSolid`, core/input.ts `aimAlong`).
import { Box3, NormalBlending, Vec3 } from '../../engine/api/index.ts';
import type { Geometry, Material, Mesh, Node, SkinnedMesh } from '../../engine/api/index.ts';
import { metAsOne } from './bodyAsOne';
import { readyTree } from './hullHit.ts';

export { hullHit, keepPoses, type HullHit } from './hullHit.ts';

/** A mesh a ray may meet on a body, and its kind's whole geometry where it's one of those the body is drawn as (which
 *  from afar draws fewer triangles, and is shown only on the camera's view); null: as the mesh has it and shows. */
export interface Hull { mesh: Mesh; whole: Geometry | null }

/** each body's hulls while nothing comes or goes under it (`Node.family`) and it's drawn as it was: walked for each
 *  ray, a body's joints and pieces cost the crosshair 0.1 ms a body */
const HULLS = new WeakMap<Node, { family: number; asOne: object | null; hulls: Hull[] }>();

/**
 * Every mesh under `root` a ray may meet, its joints put where they are now: the few it's drawn as where it's drawn as
 * one (`bodyAsOne.ts`: a Brute's two, not its 22 pieces), and the rest one by one.
 */
export function hullsOf(root: Node): readonly Hull[] {
  const asOne = metAsOne(root), had = HULLS.get(root);
  if (had && had.family === root.family && had.asOne === asOne) return had.hulls;
  const hulls: Hull[] = asOne ? asOne.meshes.map(({ mesh, geometry }) => ({ mesh, whole: geometry })) : [];
  root.traverse((o) => {
    if ((o as Mesh).isMesh && !asOne?.pieces.has(o)) hulls.push({ mesh: o as Mesh, whole: null });
  });
  HULLS.set(root, { family: root.family, asOne, hulls });
  return hulls;
}

/** The trees of a body's skinned meshes made, once a geometry, after it joined its crowd: as the foes are warmed up at
 *  load, not as the aim first meets them (the dedicated server, which aims nothing, makes none: src/headless). */
export function readyHulls(root: Node): void {
  for (const { mesh, whole } of hullsOf(root)) if ((mesh as SkinnedMesh).isSkinnedMesh) readyTree(whole ?? mesh.geometry);
}

/** How far a body reaches (m): over its feet, and out from its middle; and how high it stands as built, its opaque
 *  meshes' top over its feet (its crown: what's shown over its head goes over it). */
export interface Reach { top: number; out: number; crown: number }
/** room for the limbs to swing past where they were built */
const SWING = 1.15;

/**
 * How far `root`'s meshes reach as built (the skinned ones as they were bound), `SWING` past it: the room a ray's
 * first test looks for the body in. (A boss's crown stood 1.8 times its height, which counts its hits.)
 */
export function reachOf(root: Node): Reach {
  root.updateWorldMatrix(true, true);
  const box = new Box3(), part = new Box3();
  let crown = -Infinity;
  root.traverse((o) => {
    const g = (o as Mesh).isMesh ? (o as Mesh).geometry : null;
    if (!g) return;
    if (!g.boundingBox) g.computeBoundingBox();
    box.union(part.copy(g.boundingBox!).applyMatrix4(o.matrixWorld));
    if (opaque(o as Mesh)) crown = Math.max(crown, part.max.y);
  });
  if (box.isEmpty()) return { top: 0, out: 0, crown: 0 };
  const at = root.parent?.getWorldPosition(new Vec3()) ?? new Vec3();
  const x = Math.max(Math.abs(box.min.x - at.x), Math.abs(box.max.x - at.x)), z = Math.max(Math.abs(box.min.z - at.z), Math.abs(box.max.z - at.z));
  return { top: (box.max.y - at.y) * SWING, out: Math.hypot(x, z) * SWING, crown: Math.max(0, crown - at.y) };
}

/** Whether `mesh` is drawn opaque: not a glow, an aura or a see-through effect. */
function opaque(mesh: Mesh): boolean {
  const m = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as Material;
  return m.blending === NormalBlending && !(m.transparent && m.opacity < 0.9);
}
