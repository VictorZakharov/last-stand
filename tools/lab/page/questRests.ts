// tools/lab `quest`: whether each lost page rests on what it lies on (issue #929, from Victor's review of the
// village's dressing: scrolls hanging in mid-air, a shield stuck in a wall). Each vertex of the page's paper, wax and
// ribbon is dropped onto what's under it, by a ray straight down at the place as drawn (its floors, paving, shelves
// and tables; never the page itself, its glow, the grass or anything instanced). A page rests when its lowest point
// is on that surface (`TOUCH_MOST` over it at most) and no point of it is under it (`SUNK_MOST`).
import { Material, Mesh, Node, Raycaster, Vec3 } from './sceneApi.ts';
import { rayChunks } from './rayChunks';

/** how far over its surface a page's lowest point may be and still rest on it (m) */
export const TOUCH_MOST = 0.008;
/** how far under its surface any point of a page may be (m): a hair, the surface's own bumps */
export const SUNK_MOST = 0.004;
/** how much the surface under a page may rise and fall across it (m): more, and it lies across a step or an edge */
export const SPAN_MOST = 0.01;
/** a ray starts this far over the page's top (m) */
const RAY_FROM = 0.5;

/** How a page lies on its surface: its lowest point's height over it, and its deepest point under it (m). */
export interface Rest {
  /** the least height of a point of the page over the surface under it (its lowest point's gap) */
  lowest: number;
  /** the most any point of the page is under the surface under it (0 when none is) */
  sunk: number;
  /** how much the surface under it rises and falls across it (m) */
  span: number;
  /** what its deepest point is sunk into (the mesh's name, or its nearest named parent's) */
  sunkInto: string;
  /** points with no surface under them at all */
  overNothing: number;
}

/** Whether what's drawn in `material` is solid: opaque, or a room's wood or plaster, blended only so it can thin round
 *  the hero (`seeThrough` in src/core/seeThrough.ts; a ghost of it writes no depth). Passed over as blended, the
 *  trophy cabinet held nothing, and the cushion on its shelf read as floating 835 mm over the floor. */
function isSolid(material: Material): boolean {
  if ('seeThrough' in material) return true;
  return !material.transparent && material.depthWrite;
}

/** Whether `object` is a surface a page can lie on: a plain mesh shown, drawn solid, not the grass. */
function isSurface(object: Node): object is Mesh {
  const mesh = object as Mesh & { isInstancedMesh?: boolean; isSkinnedMesh?: boolean };
  if (!mesh.isMesh || mesh.isInstancedMesh || mesh.isSkinnedMesh) return false;
  if (mesh.userData.grass || mesh.userData.tree) return false;
  if (Array.isArray(mesh.material)) return false;
  return isSolid(mesh.material as Material);
}

/** Whether `object` and all it hangs from are shown. */
function shownAll(object: Node): boolean {
  for (let o: Node | null = object; o; o = o.parent) if (!o.visible) return false;
  return true;
}

/** The surfaces under a page in `place`: its shown solid meshes, the page's own left out, and what's `apart` (the one
 *  holding it). */
export function surfacesOf(place: Node, page: Node, apart: Node[] = []): Mesh[] {
  const own = new Set<Node>();
  for (const left of [page, ...apart]) left.traverse((o) => own.add(o));
  const meshes: Mesh[] = [];
  place.traverse((o) => {
    if (!own.has(o) && isSurface(o) && shownAll(o)) meshes.push(o);
  });
  return rayChunks(meshes);
}

/** Which of a thing's meshes touch things: a page's paper, wax and ribbon (not its glow) */
export type Touches = (mesh: Mesh) => boolean;
const pageTouches: Touches = (mesh) => mesh.name !== 'parchment-glow';

/** The points of a thing that touch things (`touches`), in the world. */
function pagePoints(page: Node, touches: Touches): Vec3[] {
  const points: Vec3[] = [];
  page.updateWorldMatrix(true, true);
  page.traverse((o) => {
    const mesh = o as Mesh;
    if (!mesh.isMesh || !touches(mesh)) return;
    const at = mesh.geometry.attributes.position;
    for (let i = 0; i < at.count; i++)
      points.push(new Vec3().fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld));
  });
  return points;
}

/** a mesh's name, or its nearest named parent's (a ray chunk's is its mesh's) */
function nameOf(object: Node): string {
  const mesh = (object.userData.chunkOf as Node | undefined) ?? object;
  for (let o: Node | null = mesh; o; o = o.parent) if (o.name) return o.name;
  return object.type;
}

/** How `page` lies on `surfaces`: each of its points (those of its meshes that touch things) dropped straight down
 *  onto them. */
export function restOf(page: Node, surfaces: Mesh[], touches: Touches = pageTouches): Rest {
  const points = pagePoints(page, touches);
  const top = Math.max(...points.map((p) => p.y));
  const ray = new Raycaster();
  const down = new Vec3(0, -1, 0);
  const rest: Rest = { lowest: Infinity, sunk: 0, span: 0, sunkInto: '', overNothing: 0 };
  let under = { least: Infinity, most: -Infinity };
  for (const point of points) {
    ray.set(new Vec3(point.x, top + RAY_FROM, point.z), down);
    const hit = ray.intersectObjects(surfaces, false)[0];
    if (!hit) {
      rest.overNothing++;
      continue;
    }
    under = { least: Math.min(under.least, hit.point.y), most: Math.max(under.most, hit.point.y) };
    const gap = point.y - hit.point.y;
    rest.lowest = Math.min(rest.lowest, gap);
    if (-gap > rest.sunk) {
      rest.sunk = -gap;
      rest.sunkInto = nameOf(hit.object);
    }
  }
  rest.span = under.most - under.least;
  return rest;
}

/** How near a thing must lie: how far it may sink into what it lies on (m: a hair for a hard floor, more for a
 *  cushion's plush), and whether the surface must be level under all of it (not for a cushion over its stand's edge) */
export interface RestLimits { sunk: number; level: boolean }
const ON_A_FLOOR: RestLimits = { sunk: SUNK_MOST, level: true };

/** What's wrong with how a thing lies, in words (none when it rests). */
export function restProblems(id: string, rest: Rest, limits: RestLimits = ON_A_FLOOR): string[] {
  const problems: string[] = [];
  const mm = (m: number): string => `${(m * 1000).toFixed(1)} mm`;
  if (rest.overNothing > 0) problems.push(`quest: the ${id} has ${rest.overNothing} points over nothing`);
  if (rest.lowest > TOUCH_MOST) problems.push(`quest: the ${id} floats, its lowest point ${mm(rest.lowest)} up`);
  if (limits.level && rest.span > SPAN_MOST)
    problems.push(`quest: the ${id} lies across an edge, its surface rising ${mm(rest.span)}`);
  if (rest.sunk > limits.sunk) problems.push(`quest: the ${id} is sunk ${mm(rest.sunk)} into ${rest.sunkInto}`);
  return problems;
}

/** A page's rest in a line: its lowest point over its surface and its deepest under it. */
export function restLine(rest: Rest): string {
  return `lowest ${(rest.lowest * 1000).toFixed(1)} mm over, deepest ${(rest.sunk * 1000).toFixed(1)} mm under, `
    + `its surface rising ${(rest.span * 1000).toFixed(1)} mm across it`;
}
