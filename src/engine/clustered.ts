// The game's own still meshes drawn as Bulwark's virtual geometry: a mesh named for it (`drawAsClusters`, an
// instanced mesh whose instances stand still) is made into levels of clusters as the engine first draws it
// (`clusterLevels.ts`, meshoptimizer), handed over once with every instance's row, and each frame the GPU cuts it
// for the view in one indirect draw (Bulwark's gpu/cut.rs, as the chair field of PR 1537). While it's drawn so its
// own records stay in the frame for the shadows alone (`castsUnseen` on the layer no camera draws), so it casts
// into the sun's and the lamps' maps as it did; where the mesh's geometry is swapped (a level's simple trees) or
// `clusters.on` is 0, it's drawn as it was.
import type { Engine } from './pkg/bulwark';
import { Mat4, type Geometry, type InstancedMesh, type Material, type Node } from './api/index.ts';
import { HIDDEN_LAYER } from '../core/layers';
import { tunable } from '../core/tuning';
import { perfClock } from '../core/perfClock';
import { clusterLevels } from './clusterLevels';
import { clusterLevelsAside } from './clusterLevelsAside';
import { PIPELINES } from './pipelinesAside';
import { TUNE } from './globals';

/** `on`: the named meshes drawn as clusters (0: as they were, to compare); `px`: the largest error drawn, in
 *  pixels of the scene's height; `cut`: 0 leaves the cut unasked while they're hidden (a lab canary's: they vanish) */
export const CLUSTERS = tunable('clusters', { on: 1, px: 0.25, cut: 1 });

/** a thing's row as the engine keeps it (`ObjectRow`: its model, tint, extra and own numbers) */
const ROW_FLOATS = 32;

/** What's kept of a mesh drawn as clusters. */
interface Entry {
  mesh: InstancedMesh;
  /** the geometry the mesh had as it was named: drawn as clusters only while the mesh still draws it */
  geometry: Geometry;
  /** the geometry its clusters are made of: the same, or a finer one of the same shape */
  finest: Geometry;
  /** its layers as the game set them */
  layers: number;
  /** the engine's id of its clusters, 0 till made (or where the engine has none) */
  id: number;
  making: boolean;
  failed: string;
  /** drawn as clusters this frame (its own records then for its shadows alone) */
  on: boolean;
  drawn: boolean;
  /** Has a frame asked the engine for this mesh's clustered draw yet? */
  warmed: boolean;
  /** past the boot, the pipelines of that draw: asked for by a cut that shows none of it, and come. Till then it's
   *  drawn as it was: a place opened with rocks of its own look had none of them for 2 s, their shader compiling */
  pipelines: 'unasked' | 'asked' | 'come';
  clusters: number;
  levels: { triangles: number; error: number }[];
  /** how long its levels took to make, and its hand-over on the page's thread (ms) */
  madeMs: number;
  /** of which the work itself, on the thread it ran on, once meshoptimizer was ready (ms) */
  workMs: number;
  handedMs: number;
}

const entries: Entry[] = [];
const state = { height: 1080, cutMs: 0 };

/** Draw `mesh` (its instances standing still from now on) as clusters where the engine can. `finest`: a finer geometry of
 *  the same shape to make them of, its own then what's drawn where there are no clusters, and what casts. */
export function drawAsClusters(mesh: InstancedMesh, finest: Geometry = mesh.geometry): void {
  entries.push({
    mesh, geometry: mesh.geometry, finest, layers: mesh.layers.mask, id: 0, making: false, failed: '', on: false,
    drawn: false, warmed: false, pipelines: 'unasked', clusters: 0, levels: [], madeMs: 0, workMs: 0, handedMs: 0,
  });
}

/** What the page says of its clustered meshes (a harness's). */
export function clusteredState(): { name: string; on: boolean; drawn: boolean; failed: string; clusters: number;
  instances: number; levels: { triangles: number; error: number }[]; madeMs: number; workMs: number;
  handedMs: number }[] {
  return entries.map((entry) => ({
    name: entry.mesh.name, on: entry.on, drawn: entry.drawn, failed: entry.failed, clusters: entry.clusters,
    instances: entry.mesh.count, levels: entry.levels, madeMs: entry.madeMs,
    workMs: entry.workMs, handedMs: entry.handedMs,
  }));
}

/** The last frame's cut calls' time on the page's thread (ms). */
export const clusteredCutMs = (): number => state.cutMs;

/** The scene's height in pixels for this frame (engine/index.ts's `drawRust`). */
export function clusteredHeight(height: number): void { state.height = height || state.height; }

/** Each mesh drawn as clusters this frame or as it was, its layers set so: called before the frame's records. */
export function clusteredBefore(): void {
  for (const entry of entries) {
    // Desktop Low shares High's shaders but swaps in simple trees. Exercise the full bark once
    // behind the loading screen, then restore the selected geometry for the reveal. Otherwise
    // Auto's first climb compiles vs_pulled in play and drops the bark for a second (RKE8-TN65).
    const warm = PIPELINES.booting && !entry.warmed && TUNE.plainShader === 0;
    const on = CLUSTERS.on > 0 && entry.id > 0 && (entry.mesh.geometry === entry.geometry || warm)
      && (PIPELINES.booting || entry.pipelines === 'come');
    if (on === entry.on) continue;
    entry.on = on;
    // (its records kept for its shadows: the engine's clusters cast the sun's alone, not the lamps')
    entry.mesh.userData.castsUnseen = on;
    if (on) entry.mesh.layers.set(HIDDEN_LAYER);
    else entry.mesh.layers.mask = entry.layers;
  }
}

/** Whether `node` is shown under `world`: it and every node over it shown, and `world` reached. */
function shownUnder(node: Node, world: Node): boolean {
  for (let at: Node | null = node; at; at = at.parent) {
    if (!at.visible) return false;
    if (at === world) return true;
  }
  return false;
}

/** Start the village trees once the stage has placed their instances. The first covered draw
 *  can then issue the cut instead of waiting for the following draw to start compiling it. */
export function prepareClusters(engine: Engine): void {
  if (CLUSTERS.on <= 0) return;
  for (const entry of entries) if (!entry.id && !entry.making && !entry.failed) make(engine, entry);
}

/** Each mesh's cut asked for this frame's view (`globals`: the engine's, its view and projection first, then the
 *  eye), its clusters made first where they aren't; a mesh not shown under `world` drawn no more. */
export function clusteredCut(engine: Engine, globals: Float32Array, world: Node | null,
  materialId: (material: Material) => number): void {
  const began = perfClock.now();
  let view: Float32Array | null = null;
  for (const entry of entries) {
    if (!entry.id) {
      if (!entry.making && !entry.failed && CLUSTERS.on > 0) make(engine, entry);
      continue;
    }
    if (entry.pipelines !== 'come' && !PIPELINES.booting) {
      view ??= viewOf(globals);
      if (askAhead(engine, entry, view, materialId)) continue;
    }
    if (!entry.on || !world || !shownUnder(entry.mesh, world) || CLUSTERS.cut <= 0) {
      if (entry.drawn) engine.hide_pulled(entry.id, 0);
      entry.drawn = false;
      continue;
    }
    const material = materialId(entry.mesh.material as Material);
    if (!material) continue;
    view ??= viewOf(globals);
    engine.cut_pulled(entry.id, material, view);
    entry.warmed = true;
    entry.pipelines = 'come';
    entry.drawn = true;
  }
  state.cutMs = perfClock.now() - began;
}

/** What a cut is told of the frame's view. */
function viewOf(globals: Float32Array): Float32Array {
  const view = new Float32Array(21);
  view.set(globals.subarray(0, 19));
  // (how many pixels a metre takes a metre off: half the height over the tangent of half the angle, the
  // projection's [1][1] being 1 over that tangent; read off the view and projection's second column's length)
  view[19] = state.height / 2 * Math.hypot(globals[1], globals[5], globals[9]);
  view[20] = CLUSTERS.px;
  return view;
}

/** One instance where no camera and no sun sees it: a hundred kilometres under the world. */
const OUT_OF_SIGHT = rowAt(new Mat4().makeTranslation(0, -1e5, 0));

/** `entry`'s pipelines asked for by a frame that cuts it out of sight, its rows put right after (the engine asks for them as
 *  it first draws a cut, and what's cut casts the sun's shadow: cut where it stands, the castle's rocks would have
 *  shaded the village). Whether this frame is that one: those after it wait for them. */
function askAhead(engine: Engine, entry: Entry, view: Float32Array, materialId: (material: Material) => number): boolean {
  if (entry.pipelines === 'asked') {
    if (entry.drawn) engine.set_pulled_rows(entry.id, rowsOf(entry.mesh));
    if (PIPELINES.compiling === 0) entry.pipelines = 'come';
    return false;
  }
  const material = CLUSTERS.on > 0 && CLUSTERS.cut > 0 ? materialId(entry.mesh.material as Material) : 0;
  if (!material) return false;
  engine.set_pulled_rows(entry.id, OUT_OF_SIGHT);
  engine.cut_pulled(entry.id, material, view);
  entry.pipelines = 'asked';
  entry.drawn = true;
  return true;
}

/** `entry`'s clusters made beside the frames, then handed over with its instances' rows. */
function make(engine: Engine, entry: Entry): void {
  entry.making = true;
  const geometry = entry.finest;
  const position = geometry.getAttribute('position'), normal = geometry.getAttribute('normal');
  const uv = geometry.getAttribute('uv');
  if (!position || !normal) {
    entry.failed = 'no positions or normals';
    return;
  }
  const count = position.count;
  const positions = new Float32Array(count * 3), normals = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  for (let i = 0; i < count; i++) {
    positions.set([position.getX(i), position.getY(i), position.getZ(i)], i * 3);
    normals.set([normal.getX(i), normal.getY(i), normal.getZ(i)], i * 3);
    if (uv) uvs.set([uv.getX(i), uv.getY(i)], i * 2);
  }
  const index = geometry.index ? Uint32Array.from(geometry.index.array)
    : Uint32Array.from({ length: count }, (_, i) => i);
  const began = perfClock.now();
  // (behind the loading screen on the page, which waits for them; in play aside, or each is a frame of 100 to 500 ms)
  (PIPELINES.booting ? clusterLevels : clusterLevelsAside)(positions, index).then((made) => {
    const handing = perfClock.now();
    entry.madeMs = handing - began;
    entry.workMs = made.workMs;
    const id = engine.add_pulled(positions, normals, uvs, made.indices, made.runs);
    if (!id) {
      entry.failed = 'the engine draws no clusters here (WebGL2)';
      return;
    }
    engine.add_pulled_tests(id, made.tests);
    engine.set_pulled_rows(id, rowsOf(entry.mesh));
    entry.handedMs = perfClock.now() - handing;
    entry.id = id;
    entry.clusters = made.tests.length / 16;
    entry.levels = made.levels;
  }, (error: unknown) => {
    entry.failed = error instanceof Error ? error.message : String(error);
    console.error('clusters:', entry.mesh.name, entry.failed);
  }).finally(() => { entry.making = false; });
}

const scratchInstance = new Mat4(), scratchModel = new Mat4();

/** Every instance of `mesh` as a row: its matrix in the world, its tint, no bones, its light as its material's. */
function rowsOf(mesh: InstancedMesh): Float32Array {
  const rows = new Float32Array(mesh.count * ROW_FLOATS);
  const instances = mesh.instanceMatrix.array, tints = mesh.instanceColor?.array;
  for (let i = 0; i < mesh.count; i++) {
    scratchInstance.fromArray(instances, i * 16);
    scratchModel.multiplyMatrices(mesh.matrixWorld, scratchInstance);
    rows.set(rowAt(scratchModel, tints?.slice(i * 3, i * 3 + 3)), i * ROW_FLOATS);
  }
  return rows;
}

/** One instance's row. */
function rowAt(model: Mat4, tint: ArrayLike<number> = [1, 1, 1]): Float32Array {
  const row = new Float32Array(ROW_FLOATS);
  row.set(model.elements);
  row.set([tint[0], tint[1], tint[2], 1], 16);
  row.set([-1, 0, 1, 0], 20);
  return row;
}
