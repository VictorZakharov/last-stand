// What a frame draws and nobody sees (`lab village --census`): each mesh the engine drew into the scene (Bulwark's
// `drawn_by_mesh`), its triangles beside the pixels it shows (`seen.ts`). A mesh of thousands of triangles showing none
// stands behind something, or under the ground, and a cull could leave it out; one showing a few hundred pixels is
// finer than anyone can see from there. Hidden in turn (`byPlace`), a place says what it costs, never whether it shows.
import { Box3, boundsOf, Frustum, Mat4, Mesh, Node } from './sceneApi.ts';
import { G } from '../../../src/state';
import type { Lab } from './lab';
import { RUST } from '../../../src/engine/index';
import { meshesById, seenNow, type Seen } from './seen';

/** how many meshes each list says */
const LISTED = 24;
/** the fewest triangles a mesh drawn unseen is listed for */
const WORTH_SAYING = 200;

/** One of the engine's meshes in a frame: what it is, its triangles in the scene's pass and the pixels it shows. */
export interface DrawnMesh {
  name: string;
  triangles: number;
  pixels: number;
  /** whether its box reaches into the camera's view: one drawn with its box out of it was culled too loosely */
  inView: boolean;
}

/** Whether a frame's list says a mesh is drawn for nothing: no pixel of it shows. */
export const unseen = (drawn: DrawnMesh): boolean => drawn.pixels === 0;

/** The names over `node`, the outermost first, its own last. */
function pathOf(node: Node): string {
  const names: string[] = [];
  for (let at: Node | null = node; at?.parent; at = at.parent) if (at.name) names.unshift(at.name);
  return names.join(' > ') || 'unnamed';
}

/** Where a mesh stands, by its box in the world: its middle over the ground's plan, and its foot and top (m). */
function placeOf(mesh: Mesh): string {
  const box = boundsOf(mesh, new Box3());
  if (box.isEmpty()) return 'no bounds';
  const middle = (axis: 'x' | 'z'): string => ((box.min[axis] + box.max[axis]) / 2).toFixed(1);
  return `at ${middle('x')}, ${middle('z')}, y ${box.min.y.toFixed(1)} to ${box.max.y.toFixed(1)}`;
}

/** The pixels each of the engine's meshes shows in `seen`, by its id. */
function pixelsById(seen: Seen): Map<number, number> {
  const pixels = new Map<number, number>();
  for (const [mesh, count] of seen.pixelsByMesh()) {
    const id = RUST.bridge!.geometryIdOf(mesh.geometry);
    pixels.set(id, (pixels.get(id) ?? 0) + count);
  }
  return pixels;
}

/** The game's camera's view as planes. */
function viewNow(): Frustum {
  const camera = G.camera;
  camera.updateMatrixWorld();
  return new Frustum().setFromProjectionMatrix(
    new Mat4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
}

/** Whether `mesh`'s box in the world reaches into `view` (none, as an instanced mesh's own shape says: taken as in). */
function reachesInto(view: Frustum, mesh: Mesh): boolean {
  const box = boundsOf(mesh, new Box3());
  return box.isEmpty() || view.intersectsBox(box);
}

/** Every mesh the frame now draws into the scene, the most triangles first. What shows is read three ways, the most
 *  taken: what's opaque alone (what stands behind a pane shows through it), what blends over it, and through ghosts. */
export async function drawnMeshes(lab: Lab): Promise<DrawnMesh[]> {
  const shown = new Map<number, number>();
  for (const what of ['opaque', 'all', 'through'] as const) {
    for (const [id, count] of pixelsById(await seenNow(lab, what))) shown.set(id, Math.max(shown.get(id) ?? 0, count));
  }
  const named = meshesById();
  const view = viewNow();
  return RUST.bridge!.drawnByMesh().filter((drawn) => drawn.scene > 0).map((drawn) => {
    const meshes = named.get(drawn.mesh) ?? [];
    const name = meshes.length ? `${pathOf(meshes[0])}, ${placeOf(meshes[0])}` : `mesh ${drawn.mesh}, not in the scene`;
    return {
      name: meshes.length > 1 ? `${name} (x${meshes.length})` : name,
      triangles: drawn.scene,
      pixels: shown.get(drawn.mesh) ?? 0,
      inView: !meshes.length || meshes.some((mesh) => reachesInto(view, mesh)),
    };
  }).sort((one, other) => other.triangles - one.triangles);
}

/** `drawn` as lines: what's drawn unseen, then the heaviest of what shows, each with its triangles a pixel. */
export function unseenLines(drawn: DrawnMesh[]): string[] {
  const sum = (some: DrawnMesh[]): number => Math.round(some.reduce((total, one) => total + one.triangles, 0));
  const hidden = drawn.filter(unseen);
  const showing = drawn.filter((one) => !unseen(one));
  const row = (one: DrawnMesh): string => {
    const where = one.inView ? '' : ', out of the view';
    return `    ${Math.round(one.triangles)} triangles, ${one.pixels} pixels${where}: ${one.name}`;
  };
  return [
    `  drawn and unseen: ${hidden.length} meshes of ${sum(hidden)} triangles show no pixel (glows and particles `
      + `count as none), of ${drawn.length} drawn of ${sum(drawn)}; ${sum(hidden.filter((one) => !one.inView))} of `
      + 'those triangles in meshes whose box is out of the view',
    ...hidden.filter((one) => one.triangles >= WORTH_SAYING).slice(0, LISTED).map(row),
    '  the heaviest that show:',
    ...showing.slice(0, LISTED).map(row),
  ];
}
