// What a frame's triangles were spent on (`lab perf --triangles`): the engine's last frame, mesh by mesh, in the
// scene's pass and in the sun's shadow (Bulwark's `drawn_by_mesh`), each mesh named by what it belongs to (a hero, or
// the place it hangs under in the scene) and summed by owner. From the owner, of 63 partners round the hero: "7.6m
// triangles is insane for a full hd screen": the frame's one count said nothing of where to cut.
import type { Geometry, Mesh, Node } from '../../../src/engine/api/index.ts';
import { RUST } from '../../../src/engine/index';
import { G } from '../../../src/state';
import { wholeGeometryOf } from '../../../src/entities/models/wholeGeometry';
import { casterKnown } from '../../../src/entities/models/farDetail';
import { pieceRung, rungSettled } from '../../../src/entities/models/heroLadder';
// (a namespace import: an A/B's older side hasn't `apartBecause`, and a named import stops the page loading there)
import * as HERO_AS_ONE_MODULE from '../../../src/entities/models/heroAsOne';

import * as HERO_CLUSTERS_MODULE from '../../../src/entities/models/heroClusters';
// (a namespace import: an A/B's older side hasn't `FAR_SAID`)
import * as FAR_DETAIL_MODULE from '../../../src/entities/models/farDetail';
const HERO_CLUSTERS = HERO_CLUSTERS_MODULE as { poolSaid?: (slot: never) => string };
const HERO_AS_ONE = HERO_AS_ONE_MODULE as { apartBecause?: (mesh: Mesh) => string | null };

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
  /** the heroes' pieces drawn apart from their merged slots, summed by why (`apartBecause`), with their draws */
  apart: (Spent & { draws: number })[];
}

/** What a mesh is drawn as: where it hangs and its name. */
interface Owned {
  owner: string;
  name: string;
  /** why a hero's piece is drawn apart (its kind before it), where it is one */
  why?: string;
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

/** Why a hero's piece is drawn apart, its kind first (fur, a skirt...), or '' where the commit can't say. */
function apartWhy(mesh: Mesh): string {
  const why = HERO_AS_ONE.apartBecause?.(mesh);
  if (!why) return '';
  const geometry = wholeGeometryOf(mesh);
  const kind = mesh.userData.furLag ? 'fur' : geometry.userData.kind;
  return kind ? `${kind}: ${why}` : why;
}

/** Why a hero's piece is drawn apart, in brackets (`apartBecause`), where the commit can say. */
function apartSaid(mesh: Mesh): string {
  const why = HERO_AS_ONE.apartBecause?.(mesh);
  if (!why) return '';
  const geometry = wholeGeometryOf(mesh);
  const kind = mesh.userData.furLag ? 'fur; ' : (geometry.userData.kind ? `${geometry.userData.kind}; ` : '');
  const index = geometry.index ? '' : '; no index';
  // (one with a detail of its own has none, and saying so asked for them: 15 ms of each of the next phase's first
  // frames)
  const rungs = mesh.userData.ownDetail ? 'none, its own detail'
    : [2, 3, 4].map((rung) => rungSaid(geometry, rung)).join(' ');
  return ` [${kind}${why}${index}; rungs ${rungs}]`;
}

/** Whether a merged slot is drawn by the pool or why not, in brackets, where the commit can say. */
function poolWhy(slot: unknown): string {
  const said = HERO_CLUSTERS.poolSaid?.(slot as never);
  return said ? ` [${said}]` : '';
}

/** `geometry`'s triangles at `rung`, 'whole' where it has none fewer, '...' where they're still being made. */
function rungSaid(geometry: Geometry, rung: number): string {
  const index = pieceRung(geometry, rung, false);
  if (index) return `${rung}:${(index.length / 3000).toFixed(1)}k`;
  return rungSettled(geometry, rung) ? `${rung}:whole` : `${rung}:...`;
}

/** Every mesh's owner by the engine's id of each geometry it draws: the heroes' first, then the scene's. */
function ownersById(): Map<number, Owned> {
  const bridge = RUST.bridge!;
  const owned = new Map<number, Owned>();
  const note = (mesh: Mesh, owner: string, said = '', why?: string): void => {
    for (const geometry of geometriesOf(mesh)) {
      const id = bridge.geometryIdOf(geometry);
      if (id && !owned.has(id)) owned.set(id, { owner, name: meshName(mesh) + said, why });
    }
  };
  for (const hero of G.players) {
    const merged = hero.heroAsOne as unknown as { slots?: { mesh: Mesh }[] };
    for (const slot of merged.slots ?? []) note(slot.mesh, 'heroes (merged)', poolWhy(slot));
    hero.obj.traverse((node) => {
      if (!(node as Mesh).isMesh) return;
      const mesh = node as Mesh;
      note(mesh, 'heroes (pieces)', apartSaid(mesh), apartWhy(mesh) || 'not said');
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

/** The heroes' pieces drawn apart summed by why, with how many draws each why made (a mesh drawn in either pass). */
function apartByWhy(rows: (Spent & { why?: string })[]): (Spent & { draws: number })[] {
  const sums = new Map<string, Spent & { draws: number }>();
  for (const row of rows) {
    if (!row.why) continue;
    const sum = sums.get(row.why) ?? { name: row.why, scene: 0, sun: 0, draws: 0 };
    sum.scene += row.scene;
    sum.sun += row.sun;
    sum.draws += 1;
    sums.set(row.why, sum);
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
    const name = `${named.owner}: ${named.name}`;
    return { key: named.owner, name, scene: drawn.scene, sun: drawn.sun, why: named.why };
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
    apart: apartByWhy(rows),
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

/** One why of the heroes' pieces drawn apart: its triangles in each pass and its draws. */
function apartLine(row: Spent & { draws: number }): string {
  return `${rowLine(row)}, ${row.draws} meshes`;
}

/** What the pool was asked for, the pieces drawn on their own among it (`heroClusters.ts`). */
function poolAskedLine(): string {
  const said = HERO_CLUSTERS_MODULE.CLUSTERS_SAID as Record<string, unknown> | undefined;
  if (!said) return '    the pool asked for: not said';
  const pieces = `${said.pieces} times for ${said.pieceGeometries} pieces' geometries, `
    + `${millions(Number(said.pieceVertices))} vertices`;
  const names = Object.entries((said.pieceNames ?? {}) as Record<string, number>);
  const most = names.sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, count]) => `${name} ${count}`);
  return `    the pool asked for: ${said.asked} cuts (${said.refused} refused), the pieces drawn apart ${pieces}`
    + ` (most: ${most.join(', ')})`;
}

/** The busiest names of `names`, `most` of them, each with its count. */
function busiestNames(names: Record<string, number>, most: number): string {
  const sorted = Object.entries(names).sort((a, b) => b[1] - a[1]);
  return sorted.slice(0, most).map(([name, count]) => `${name} ${count}`).join(', ');
}

/** What the detail has handed the engine and the models swapped, since the page loaded: a count that grows phase
 *  after phase is work done every frame long after the heroes settled. */
function detailSaidLine(): string {
  const said = (FAR_DETAIL_MODULE as { FAR_SAID?: Record<string, unknown> }).FAR_SAID;
  if (!said) return '    the detail did: not said';
  const handed = busiestNames(said.handedNames as Record<string, number>, 5);
  const swapped = busiestNames(said.swapNames as Record<string, number>, 5);
  return (
    `    the detail did: ${said.shows} shows, ${said.finds} finds, ${said.rungsHanded} rungs and ` +
    `${said.castersHanded} casters ` +
    `handed over (most: ${handed}), ${said.swaps} geometries the models swapped in (most: ${swapped})`
  );
}

/** The report's lines. */
export function trianglesLines(spent: TrianglesSpent | null): string[] {
  if (!spent) return ['  the triangles by owner: the engine has no census'];
  const dropped = Math.max(0, spent.planned + spent.pool - spent.scene);
  // (the engine counts the pool's levels as chosen, before the GPU's cut left out what's out of view)
  const poolDrawn = spent.poolKept * CLUSTER_CORNERS / 3;
  const drawn = spent.scene - spent.pool + poolDrawn;
  return [
    `  the frame's triangles as drawn: ${millions(drawn + spent.sun)} (the scene ${millions(drawn)}, its pool's as `
      + `its cut kept them, and the sun's shadow ${millions(spent.sun)})`,
    `  the triangles: the scene ${millions(spent.scene)} (planned draws ${millions(spent.planned)}, less `
      + `${millions(dropped)} the placed fields dropped, and the pool's ${millions(spent.pool)}), `
      + `the sun's shadow ${millions(spent.sun)}`,
    `    the pool's clusters: ${spent.poolKept} of ${spent.poolClusters} kept in view by the GPU, `
      + `${millions(spent.poolKept * CLUSTER_CORNERS / 3)} triangles' corners drawn`,
    poolAskedLine(),
    detailSaidLine(),
    '    by owner:',
    ...spent.owners.slice(0, ROWS).map(rowLine),
    '    the heaviest meshes:',
    ...spent.meshes.slice(0, ROWS).map(rowLine),
    '    the heroes\' pieces drawn apart, by why:',
    ...spent.apart.slice(0, ROWS).map(apartLine),
  ];
}
