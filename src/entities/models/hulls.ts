// What of a body a ray may meet, and how far it reaches: its meshes as they're drawn (`hullHit.ts` meets one, for the
// aim, a shot and a headshot: fx/stuckArrows.ts `castSolid`, core/input.ts `aimAlong`).
import { Box3, NormalBlending, Vec3 } from '../../engine/api/index.ts';
import type { Material, Mesh, Node, SkinnedMesh } from '../../engine/api/index.ts';
import { metAsOne } from './bodyAsOne';
import { readyBody, readyTree, type Body } from './hullHit.ts';

export { bodyHit, hullHit, keepPoses, type HullHit } from './hullHit.ts';

/** What of a body a ray may meet: the meshes it's drawn as where it's drawn as one (`bodyAsOne.ts`: a Brute's six, not
 *  its 22 pieces), met together, and the rest one by one. */
export interface Hulls { body: Body | null; rest: readonly Mesh[] }

/** each body's hulls while nothing comes or goes under it (`Node.family`) and it's drawn as it was: walked for each
 *  ray, a body's joints and pieces cost the crosshair 0.1 ms a body */
const HULLS = new WeakMap<Node, Hulls & { family: number; asOne: object | null }>();

/** What under `root` a ray may meet, its joints put where they are now. */
export function hullsOf(root: Node): Hulls {
  const asOne = metAsOne(root), had = HULLS.get(root);
  if (had && had.family === root.family && had.asOne === asOne) return had;
  const rest: Mesh[] = [];
  root.traverse((o) => {
    if ((o as Mesh).isMesh && !asOne?.pieces.has(o)) rest.push(o as Mesh);
  });
  const hulls = { family: root.family, asOne, body: asOne, rest };
  HULLS.set(root, hulls);
  return hulls;
}

/** The trees of a body and of its other skinned meshes made, once a kind, after it joined its crowd: as the foes are
 *  warmed up at load, not as the aim first meets them (the dedicated server, which aims nothing, makes none:
 *  src/headless). */
export function readyHulls(root: Node): void {
  const { body, rest } = hullsOf(root);
  if (body) readyBody(body);
  for (const mesh of rest) if ((mesh as SkinnedMesh).isSkinnedMesh) readyTree(mesh.geometry);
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
