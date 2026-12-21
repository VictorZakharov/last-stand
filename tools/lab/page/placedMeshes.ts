// Meshes a read sends thousands of rays at in one frame, each one's bounding sphere placed in the world once. The
// API's raycast places a mesh's sphere by its matrix for every ray it's asked (a copy and a matrix each): sent at the
// Trials' chamber cut into chunks, a frame of `trialUnseen.ts`'s rays spent most of its time placing spheres the ray
// passed far from (`lab trialtunnel --fog --profile`: the copies and matrices 40% of 198 s), and `--fog` ran past
// the lab's 20 minutes on a loaded PC. Here a ray is tested against the placed spheres first, and only the meshes
// whose sphere it passes through are cast, by the API's own test: the same hits, nearest first.
import { type Hit, type Mesh, type Raycaster, Sphere } from './sceneApi.ts';

/** A mesh with the sphere round it as it stands now, or none where its own test must always run. */
export interface Placed {
  mesh: Mesh;
  sphere: Sphere | null;
}

/** Whether `mesh` has a ray test of its own that its geometry's sphere doesn't bound (skinned, instanced). */
function testedWhole(mesh: Mesh): boolean {
  const special = mesh as Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean; isBatchedMesh?: boolean };
  return Boolean(special.isInstancedMesh || special.isSkinnedMesh || special.isBatchedMesh);
}

/** `mesh`'s bounding sphere placed in the world as it stands now. */
function sphereOf(mesh: Mesh): Sphere {
  const geometry = mesh.geometry;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  return geometry.boundingSphere!.clone().applyMatrix4(mesh.matrixWorld);
}

/** `mesh` with its sphere placed as it stands now (none where its own test must always run). */
export function placedOf(mesh: Mesh): Placed {
  return { mesh, sphere: testedWhole(mesh) ? null : sphereOf(mesh) };
}

/** Meshes for many rays in one frame: build it after they're placed, and again once they move. */
export class PlacedMeshes {
  private readonly placed: Placed[];

  constructor(meshes: readonly Mesh[]) {
    this.placed = meshes.map(placedOf);
  }

  /** What `caster`'s ray meets among them, nearest first (`intersectObjects`, not recursive). */
  hits(caster: Raycaster): Hit[] {
    const ray = caster.ray;
    const met: Mesh[] = [];
    for (const { mesh, sphere } of this.placed) {
      if (sphere === null || ray.intersectsSphere(sphere)) met.push(mesh);
    }
    return caster.intersectObjects(met, false);
  }
}
