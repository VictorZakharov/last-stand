// A hero's merged slots drawn by the engine's pool of clustered meshes (Bulwark's gpu/pool.rs, `engine/clusters.ts`),
// as #1537's chairs are drawn by its clustered sets: each slot's whole geometry and its ladder's rungs (`heroLadder.ts`)
// are its levels, cut into clusters in a worker (`clusterize.worker.ts`) once they're settled, and handed over. From
// then on the slot always draws its whole geometry, and the engine picks its level by his size on the screen, tests
// each cluster against the view where its bone has carried it, and draws every hero's slots of a material in one
// draw. Any opaque slot not drawn by its back faces alone: one-sided or two-sided, cut out by its picture or not
// (the hair's and the fur's cards too). `--tune heroClusters.on=0` leaves every slot to the ladder.
// A piece drawn on its own (a hand, sculpted and skinned by dual quaternions; the fist's webs; a fur that sways in its
// vertices) is pooled the same way, its own geometry and its rungs its levels (`clusterPiece`, through `farPool` in
// `farDetail.ts`): the pool's shader skins by dual quaternions and runs the kit's vertex hook as the scene's does.
// Not a piece whose points are written as it moves (a cloth's hem): the engine pools no mesh written again.
import {
  BackSide, StaticDrawUsage, type Attribute, type Geometry, type LitMaterial, type Mesh,
} from '../../engine/api/index.ts';
import { RUST } from '../../engine/index';
import { tunable } from '../../core/tuning';
import { HERO_LADDER, RUNG_ERRORS } from './heroLadder';
import { farPool, type PieceInPool } from './farDetail';
import type { Clusters } from './clusterize';
import type { ClusterizeAsked, ClusterizeMade } from './clusterize.worker.ts';

/** `on`: the merged slots drawn by the pool; `pieces`: the pieces drawn on their own too */
export const HERO_CLUSTERS = tunable('heroClusters', { on: 1, pieces: 1 });

/** What of a merged slot is read here (`heroAsOne.ts`'s `BuiltSlot`). */
export interface ClusteredSlot {
  mesh: { material: unknown };
  wholeGeo: Geometry;
  rungs: readonly (Geometry | null)[];
  alphaTest: number;
  shadowOnly: boolean;
  indexSettled: boolean;
}

/** a geometry's levels as last asked for, by their indices' versions */
const asked = new WeakMap<Geometry, string>();
/** what the worker is cutting, by id */
const sent = new Map<number, { geometry: Geometry; signature: string; taken: () => void }>();
let worker: Worker | null = null;

/** What became of the slots asked for, for the lab to say where a slot stopped: asked of the worker, answered,
 *  answered with none, answered stale, refused by the engine, and the worker's errors. */
export const CLUSTERS_SAID = {
  asked: 0, answered: 0, none: 0, stale: 0, refused: 0, errors: [] as string[],
  /** the pieces drawn on their own asked for, the geometries among them, and the vertices sent for them */
  pieces: 0, pieceGeometries: 0, pieceVertices: 0,
  /** the pieces asked for by their meshes' names */
  pieceNames: {} as Record<string, number>,
};

/** Whether the engine refused `geometry`'s clusters for want of room (past the device's largest buffer, #1595):
 *  drawn on the ladder from then on, as a slot the pool can't draw. Left waiting, a refused piece kept its hero
 *  laid again every frame, and the lab waited on it for good. */
function refused(geometry: Geometry): boolean {
  return RUST.bridge?.clustersRefused(geometry) ?? false;
}

/** the pieces' geometries asked for once at least */
const piecesAsked = new WeakSet<Geometry>();
let lastId = 0;

/** Whether the pool can draw `slot`'s material: opaque, depth written, its front faces drawn (one side or both:
 *  Bulwark's pool keys its pipelines by side), cut out by its picture or not. */
function drawable(slot: ClusteredSlot): boolean {
  return drawableMaterial(slot.mesh.material as LitMaterial);
}

/** Whether the pool can draw by `material` (`drawable`'s rule). */
function drawableMaterial(material: LitMaterial): boolean {
  return !material.transparent && material.side !== BackSide && material.depthWrite !== false;
}

/** the pool's error on the screen last told the engine (px), -1 none yet */
let poolPixels = -1;

/** The engine's pool picks its levels by the ladder's own error on the screen (`HERO_LADDER.px`): left at the
 *  engine's 1 px, the pooled heroes kept twice the triangles the ladder drew the rest of them from. */
function poolPixelsAsLadder(): void {
  if (!RUST.bridge || HERO_LADDER.px === poolPixels) return;
  poolPixels = HERO_LADDER.px;
  RUST.bridge.setPoolPixels(poolPixels);
}

/** A geometry's levels: its whole index first, then each rung it has, with their errors. */
function levelsOf(slot: Pick<ClusteredSlot, 'wholeGeo' | 'rungs'>): { levels: Geometry[]; errors: number[] } {
  const levels = [slot.wholeGeo];
  const errors = [0];
  slot.rungs.forEach((rung, at) => {
    if (at === 0 || !rung) return;
    levels.push(rung);
    errors.push(RUNG_ERRORS[at]);
  });
  return { levels, errors };
}

/** What a slot's levels are now, to ask again when it changes. */
function signatureOf(levels: Geometry[]): string {
  return levels.map((level) => `${level.index?.version ?? -1}:${level.index?.count ?? 0}`).join(',');
}

/** An attribute's numbers copied out, to hand to the worker. */
function copied(geometry: Geometry, name: string): Float32Array {
  const attribute = geometry.attributes[name];
  return attribute ? Float32Array.from(attribute.array as ArrayLike<number>) : new Float32Array(0);
}

/** The worker, started once: its replies handed to the engine where they're still what was last asked. */
function theWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./clusterize.worker.ts', import.meta.url), { type: 'module', name: 'clusterize' });
  worker.onmessage = (event: MessageEvent<ClusterizeMade>) => {
    const asking = sent.get(event.data.id);
    if (!asking) return;
    sent.delete(event.data.id);
    CLUSTERS_SAID.answered++;
    if (!event.data.clusters) CLUSTERS_SAID.none++;
    if (event.data.error) CLUSTERS_SAID.errors.push(event.data.error);
    if (asked.get(asking.geometry) !== asking.signature) {
      CLUSTERS_SAID.stale++;
      return;
    }
    handOver(asking.geometry, event.data.clusters);
    if (event.data.clusters && !RUST.bridge?.clustersSaid(asking.geometry)) {
      CLUSTERS_SAID.refused++;
    }
    asking.taken();
  };
  worker.onerror = (event) => {
    CLUSTERS_SAID.errors.push(event.message);
  };
  return worker;
}

/** `geometry`'s clusters said to the engine (null: none). */
function handOver(geometry: Geometry, clusters: Clusters | null): void {
  RUST.bridge?.setClusters(geometry, clusters);
}

/** Why `slot` is or isn't drawn by the pool, in a word or two, for the lab's census. */
export function poolSaid(slot: ClusteredSlot): string {
  if (slot.shadowOnly) return 'a shadow\'s';
  if (slotClustered(slot)) return 'pooled';
  const material = slot.mesh.material as LitMaterial;
  if (material.transparent) return 'see-through';
  if (material.side === BackSide) return 'its back faces';
  if (material.depthWrite === false) return 'no depth';
  if (!slot.indexSettled) return 'not settled';
  if (refused(slot.wholeGeo)) return 'refused';
  return clusterWanted(slot) ? 'asked' : 'pool off';
}

/** Whether `slot` is one to draw by its clusters: the pool on, a slot drawn (not a shadow's) that it can draw. */
export function clusterWanted(slot: ClusteredSlot): boolean {
  const engineTakes = RUST.backend === 'webgpu' && typeof Worker !== 'undefined';
  const takes = !!HERO_CLUSTERS.on && engineTakes && !slot.shadowOnly && slot.indexSettled && drawable(slot);
  return takes && !refused(slot.wholeGeo);
}

/** `slot` drawn by its clusters once its levels are settled, asked for again as they change; `taken` told once the
 *  engine has them (the slot then draws its whole geometry). A slot the pool can't draw is let go of it. */
export function clusterSlot(slot: ClusteredSlot, taken: () => void): void {
  poolPixelsAsLadder();
  if (!clusterWanted(slot)) {
    unclusterSlot(slot);
    return;
  }
  askClusters(slot, taken);
}

/** `level`'s index, or one of its points in order where it has none (a fur's tufts). */
function indexOf(level: Geometry): Uint32Array {
  if (level.index) return Uint32Array.from(level.index.array as ArrayLike<number>);
  const count = level.attributes.position.count;
  const index = new Uint32Array(count);
  for (let at = 0; at < count; at++) index[at] = at;
  return index;
}

/** The worker asked to cut a geometry's levels into clusters, unless they're what was last asked for: whether it
 *  was. */
function askClusters(slot: Pick<ClusteredSlot, 'wholeGeo' | 'rungs'>, taken: () => void): boolean {
  const { levels, errors } = levelsOf(slot);
  const signature = signatureOf(levels);
  if (asked.get(slot.wholeGeo) === signature) return false;
  asked.set(slot.wholeGeo, signature);
  const id = ++lastId;
  sent.set(id, { geometry: slot.wholeGeo, signature, taken });
  const indices = levels.map(indexOf);
  const positions = copied(slot.wholeGeo, 'position');
  const joints = copied(slot.wholeGeo, 'skinIndex');
  const weights = copied(slot.wholeGeo, 'skinWeight');
  const message: ClusterizeAsked = { id, levels: indices, errors, positions, joints, weights };
  const buffers = [...indices, positions, joints, weights].map((array) => array.buffer);
  CLUSTERS_SAID.asked++;
  theWorker().postMessage(message, buffers);
  return true;
}

/** Whether a hero's piece drawn on its own is one the pool can draw: the pool on for pieces, its material drawable,
 *  its points never written as it moves, not his arms through his eyes; nor one that crosses another piece of its own
 *  material (`userData.crossesItsLook`: a full beard's volume, sunk through the skin at its rim). The pool draws a
 *  material's clusters in the order the GPU's threads kept them, another every frame, and where two surfaces cross
 *  they lie at one depth and the last drawn shows: a dotted line round the beard's edge flickered by up to 30 levels
 *  with him standing still (`lab herolooks --brims`). Out of the pool it's drawn in its turn, always after the skin. */
function pieceWanted(mesh: Mesh): boolean {
  const engineTakes = RUST.backend === 'webgpu' && typeof Worker !== 'undefined';
  if (!HERO_CLUSTERS.on || !HERO_CLUSTERS.pieces || !engineTakes) return false;
  if (Array.isArray(mesh.material) || !drawableMaterial(mesh.material as LitMaterial)) return false;
  if (mesh.userData.crossesItsLook) return false;
  const position = mesh.geometry.attributes.position as Attribute | undefined;
  return !!position && position.usage === StaticDrawUsage;
}

/** What the pool says of a hero's piece drawn on its own (`farPool` in `farDetail.ts`): asked for its clusters once
 *  its rungs are settled, drawn whole by them once the engine has them; let go of the pool where it can't draw it. */
export function clusterPiece(mesh: Mesh, whole: Geometry, rungs: readonly (Geometry | null)[],
  settled: boolean): PieceInPool {
  if (!pieceWanted(mesh) || refused(whole)) {
    unclusterGeometry(whole);
    return 'no';
  }
  if (!settled) return 'waiting';
  poolPixelsAsLadder();
  if (askClusters({ wholeGeo: whole, rungs }, () => mesh.redraw())) {
    CLUSTERS_SAID.pieces++;
    CLUSTERS_SAID.pieceVertices += whole.attributes.position.count;
    const name = `${mesh.name || 'unnamed'} (${whole.name || 'unnamed'})`;
    CLUSTERS_SAID.pieceNames[name] = (CLUSTERS_SAID.pieceNames[name] ?? 0) + 1;
    if (!piecesAsked.has(whole)) CLUSTERS_SAID.pieceGeometries++;
    piecesAsked.add(whole);
  }
  return RUST.bridge?.clustersSaid(whole) ? 'pooled' : 'waiting';
}

farPool.piece = clusterPiece;
farPool.release = unclusterGeometry;
farPool.may = (mesh: Mesh): void => {
  if (pieceWanted(mesh)) RUST.bridge?.readyPooled(mesh.geometry, mesh.material as LitMaterial);
};
farPool.takes = (): boolean => !!HERO_CLUSTERS.on && !!HERO_CLUSTERS.pieces && RUST.backend === 'webgpu';

/** `slot`'s clusters let go: drawn by the ladder again. */
export function unclusterSlot(slot: ClusteredSlot): void {
  unclusterGeometry(slot.wholeGeo);
}

/** `geometry`'s clusters let go, where it was asked for. */
function unclusterGeometry(geometry: Geometry): void {
  if (!asked.has(geometry)) return;
  asked.delete(geometry);
  handOver(geometry, null);
}

/** Whether `slot` is to draw its whole geometry for the pool: its clusters said and not refused (its whole geometry
 *  has to be drawn for the engine to make its mesh and take them). */
export function slotPooled(slot: ClusteredSlot): boolean {
  return !!HERO_CLUSTERS.on && (RUST.bridge?.clustersSaid(slot.wholeGeo) ?? false);
}

/** Whether the engine draws `slot` by its clusters. */
export function slotClustered(slot: ClusteredSlot): boolean {
  return !!HERO_CLUSTERS.on && (RUST.bridge?.clustersDrawn(slot.wholeGeo) ?? false);
}
