// What a frame's triangles were spent on (`lab perf --triangles`): the engine's last frame, mesh by mesh, in the
// scene's pass and in the sun's shadow (Bulwark's `drawn_by_mesh`), each mesh named by what it belongs to (a hero, or
// the place it hangs under in the scene) and summed by owner. From the owner, of 63 partners round the hero: "7.6m
// triangles is insane for a full hd screen": the frame's one count said nothing of where to cut.
import type { Geometry, Mesh, Node } from '../../../src/engine/api/index.ts';
import { RUST } from '../../../src/engine/index';
import { G } from '../../../src/state';
import { wholeGeometryOf } from '../../../src/entities/models/wholeGeometry';
import { casterKnown } from '../../../src/entities/models/farDetail';

/** how many owners and meshes each list says */
const ROWS = 12;

/** A mesh's or an owner's triangles in each pass. */
interface Spent {
  name: string;
  scene: number;
  sun: number;
}

/** What the frame drew, summed. */
export interface TrianglesSpent {
  /** the scene's pass as the engine counts it, and the sun's shadow's */
  scene: number;
  sun: number;
  /** the pool of clusters' (the levels it chose, before its cut), counted in the scene's too */
  pool: number;
  /** the pool's clusters its levels held, and those the GPU kept in view (each drawn as 128 triangles' corners) */
  poolClusters: number;
  poolKept: number;
  /** the planned draws' sum: the scene's is it, less what the placed fields (the grass) dropped, and the pool's */
  planned: number;
  owners: Spent[];
  meshes: Spent[];
}

/** What a mesh is drawn as: where it hangs and its name. */
interface Owned {
  owner: string;
  name: string;
}

/** The engine's ids of `mesh`'s geometries as it may draw them: now, whole, and its shadow's fewer triangles. */
function geometriesOf(mesh: Mesh): Geometry[] {
  const geometries = [mesh.geometry, wholeGeometryOf(mesh)];
  const caster = casterKnown(mesh);
  if (caster) geometries.push(caster);
  return geometries;
}

/** The node under the scene `node` hangs from (the scene's own child), or null where it isn't in the scene. */
function topOf(node: Node): Node | null {
  let at: Node | null = node;
  while (at && at.parent && at.parent !== G.scene) at = at.parent;
  return at && at.parent === G.scene ? at : null;
}

/** What `mesh` is called: its name, its geometry's, or its material's type on the node it hangs from (a hero's
 *  unnamed pieces told apart by their joints). */
function meshName(mesh: Mesh): string {
  const own = mesh.name || mesh.geometry.name;
  if (own) return own;
  const material = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const kind = material?.name || material?.type || 'mesh';
  const named = namedAbove(mesh);
  return named ? `${kind} on ${named}` : kind;
}

/** The name of the nearest node over `node` that has one, or '' for none. */
function namedAbove(node: Node): string {
  for (let at = node.parent; at; at = at.parent) if (at.name) return at.name;
  return '';
}

/** Every mesh's owner by the engine's id of each geometry it draws: the heroes' first, then the scene's. */
function ownersById(): Map<number, Owned> {
  const bridge = RUST.bridge!;
  const owned = new Map<number, Owned>();
  const note = (mesh: Mesh, owner: string): void => {
    for (const geometry of geometriesOf(mesh)) {
      const id = bridge.geometryIdOf(geometry);
      if (id && !owned.has(id)) owned.set(id, { owner, name: meshName(mesh) });
    }
  };
  for (const hero of G.players) {
    const merged = hero.heroAsOne as unknown as { slots?: { mesh: Mesh }[] };
    for (const slot of merged.slots ?? []) note(slot.mesh, 'heroes (merged)');
    hero.obj.traverse((node) => {
      if ((node as Mesh).isMesh) note(node as Mesh, 'heroes (pieces)');
    });
  }
  G.scene.traverse((node) => {
    if (!(node as Mesh).isMesh) return;
    const top = topOf(node);
    note(node as Mesh, top?.name || top?.type || 'the scene');
  });
  return owned;
}

/** `spent`'s rows summed by `key`, the most first. */
function summed(rows: (Spent & { key: string })[]): Spent[] {
  const sums = new Map<string, Spent>();
  for (const row of rows) {
    const sum = sums.get(row.key) ?? { name: row.key, scene: 0, sun: 0 };
    sum.scene += row.scene;
    sum.sun += row.sun;
    sums.set(row.key, sum);
  }
  return [...sums.values()].sort((a, b) => b.scene + b.sun - (a.scene + a.sun));
}

/** What the engine's last frame drew, named and summed (null where the engine can't say: an A/B's older side). */
export function trianglesSpent(): TrianglesSpent | null {
  const bridge = RUST.bridge as (typeof RUST.bridge & { drawnByMesh?: () => unknown }) | null;
  if (!bridge?.drawnByMesh) return null;
  const owned = ownersById();
  const rows = bridge.drawnByMesh().map((drawn) => {
    const named = owned.get(drawn.mesh) ?? { owner: 'not found in the scene', name: `mesh ${drawn.mesh}` };
    return { key: named.owner, name: `${named.owner}: ${named.name}`, scene: drawn.scene, sun: drawn.sun };
  });
  const planned = rows.reduce((sum, row) => sum + row.scene, 0);
  const meshes = summed(rows.map((row) => ({ ...row, key: row.name })));
  const { triangles: pool, clusters: poolClusters, kept: poolKept } = bridge.poolDrawn();
  return {
    scene: bridge.stats.triangles,
    sun: bridge.stats.shadowTriangles,
    pool,
    poolClusters,
    poolKept,
    planned,
    owners: summed(rows),
    meshes,
  };
}

/** the corners the engine draws a cluster of the pool by, whatever it holds (`CORNERS` in its gpu/pool.rs) */
const CLUSTER_CORNERS = 384;

/** Millions, to two places. */
function millions(value: number): string {
  return `${(value / 1e6).toFixed(2)}M`;
}

/** One row: its name, the scene's and the sun's. */
function rowLine(row: Spent): string {
  return `      ${row.name}: ${millions(row.scene)} in the scene, ${millions(row.sun)} in the sun's shadow`;
}

/** The report's lines. */
export function trianglesLines(spent: TrianglesSpent | null): string[] {
  if (!spent) return ['  the triangles by owner: the engine has no census'];
  const dropped = Math.max(0, spent.planned + spent.pool - spent.scene);
  return [
    `  the triangles: the scene ${millions(spent.scene)} (planned draws ${millions(spent.planned)}, less `
      + `${millions(dropped)} the placed fields dropped, and the pool's ${millions(spent.pool)}), `
      + `the sun's shadow ${millions(spent.sun)}`,
    `    the pool's clusters: ${spent.poolKept} of ${spent.poolClusters} kept in view by the GPU, `
      + `${millions(spent.poolKept * CLUSTER_CORNERS / 3)} triangles' corners drawn`,
    '    by owner:',
    ...spent.owners.slice(0, ROWS).map(rowLine),
    '    the heaviest meshes:',
    ...spent.meshes.slice(0, ROWS).map(rowLine),
  ];
}
