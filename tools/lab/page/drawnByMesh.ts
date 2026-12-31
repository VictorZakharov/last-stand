// What the scene holds to draw, mesh by mesh, as the game's side has it: read before and after the census
// (`censusLast` in villageSweep.ts), so a census that leaves the frame changed names the meshes that changed with it,
// or, where none did, says the change is the engine's own (#1316: the stands after a census read 100 to 107 thousand
// triangles more, and no run on a graphics card had yet said what drew them).
import type { Node } from './sceneApi.ts';

/** A mesh as it's drawn: its name, its triangles (all its instances') and whether it casts a shadow. */
export interface DrawnMesh { name: string; triangles: number; casts: boolean }

/** what a node is read by: a mesh's geometry, its instances, its layers and whether it casts */
interface Drawable {
  isMesh?: boolean;
  isInstancedMesh?: boolean;
  count?: number;
  castShadow?: boolean;
  layers?: { mask: number };
  geometry?: {
    index?: { count: number } | null;
    attributes?: { position?: { count: number } };
    drawRange?: { count: number };
    isInstancedGeometry?: boolean;
    instanceCount?: number;
  };
}

/** The triangles `mesh` draws: its corners (as far as its draw range reaches) a third, times its instances. */
function trianglesOf(mesh: Drawable): number {
  const geometry = mesh.geometry;
  const corners = geometry?.index?.count ?? geometry?.attributes?.position?.count ?? 0;
  const drawn = Math.min(corners, geometry?.drawRange?.count ?? Infinity);
  const instances = mesh.isInstancedMesh ? mesh.count ?? 0
    : geometry?.isInstancedGeometry && Number.isFinite(geometry.instanceCount) ? geometry.instanceCount! : 1;
  return Math.floor(drawn / 3) * instances;
}

/** A mesh's name: its own, or its parent's or grandparent's, `?` for none. */
const nameOf = (node: Node): string => node.name || node.parent?.name || node.parent?.parent?.name || '?';

/** Every mesh shown under `scene` (it and everything over it shown) on a layer of `mask`, with what it draws. */
export function drawnByMesh(scene: Node, mask: number): Map<Node, DrawnMesh> {
  const found = new Map<Node, DrawnMesh>();
  const visit = (node: Node): void => {
    if (!node.visible) return;
    const mesh = node as unknown as Drawable;
    if (mesh.isMesh && ((mesh.layers?.mask ?? 1) & mask) !== 0) {
      found.set(node, { name: nameOf(node), triangles: trianglesOf(mesh), casts: !!mesh.castShadow });
    }
    node.children.forEach(visit);
  };
  visit(scene);
  return found;
}

/** how many meshes' changes `drawnApart` names, the most triangles moved first */
const NAMED = 12;

/**
 * What changed between `before` and `after` (`drawnByMesh`), a line a mesh, the most triangles moved first: one shown
 * since, one hidden or gone since, one drawing more or fewer triangles,
 * one that casts a shadow since or no longer does.
 * Meshes of one name and one change are summed. None: the game's side holds the same meshes to draw.
 */
export function drawnApart(before: Map<Node, DrawnMesh>, after: Map<Node, DrawnMesh>, named = NAMED): string[] {
  const changes = new Map<string, { moved: number; meshes: number }>();
  const add = (what: string, moved: number): void => {
    const sum = changes.get(what) ?? { moved: 0, meshes: 0 };
    sum.moved += moved;
    sum.meshes++;
    changes.set(what, sum);
  };
  for (const [node, now] of after) {
    const was = before.get(node);
    if (!was) {
      add(`${now.name}: shown since`, now.triangles);
      continue;
    }
    if (now.triangles !== was.triangles)
      add(`${now.name}: triangles ${was.triangles} to ${now.triangles}`, now.triangles - was.triangles);
    if (now.casts !== was.casts)
      add(
        `${now.name}: ${now.casts ? 'casts a shadow since' : 'no longer casts a shadow'}`,
        now.casts ? now.triangles : -now.triangles
      );
  }
  for (const [node, was] of before) if (!after.has(node)) add(`${was.name}: hidden or gone since`, -was.triangles);
  const rows = [...changes].sort((a, b) => Math.abs(b[1].moved) - Math.abs(a[1].moved) || a[0].localeCompare(b[0]));
  const line = ([what, sum]: (typeof rows)[number]): string =>
    `    ${sum.moved > 0 ? '+' : ''}${sum.moved} triangles: ${what}${sum.meshes > 1 ? ` (${sum.meshes} meshes)` : ''}`;
  const said = rows.slice(0, named).map(line);
  if (rows.length > named) said.push(`    and ${rows.length - named} more`);
  return said;
}
