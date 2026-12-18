// Each mesh of a hero's that draws fewer triangles (`farDetail.ts`), with its own geometry, whichever it draws now: a
// module of its own, with nothing of the page's, so the hands' and the pose's workers can read it (`hands.ts`'s shut
// fist shades its own geometry, never a rung's; `npm run check:worker-imports`).
import type { Geometry, Mesh } from '../../engine/api/index.ts';

const wholeOf = new WeakMap<Mesh, Geometry>();

/** `mesh`'s own geometry where `farDetail` has it on fewer triangles, or `mesh.geometry` otherwise. */
export const wholeGeometryOf = (mesh: Mesh): Geometry => wholeOf.get(mesh) ?? mesh.geometry;

/** `mesh`'s own geometry, whichever it draws (`farDetail.ts`, and a merged caster swapping its index, `bodyAsOne.ts`). */
export function setWholeGeometry(mesh: Mesh, geometry: Geometry): void {
  wholeOf.set(mesh, geometry);
}

/** `mesh`'s own geometry as registered, or none. */
export const registeredWhole = (mesh: Mesh): Geometry | undefined => wholeOf.get(mesh);
