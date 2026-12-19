// The chair field (PR 1537, a demonstration kept for later sessions): Skyline's 10,000 chairs in a room of their
// own (data/houses/chairs.ts), to see what Bulwark's virtual geometry does in the browser. 10,000 copies of one ornate
// chair (sdf-harness's "Gilded Hart", 108,424 triangles; 1.08 billion in all), a 100 by 100 grid 1.5 m apart, drawn
// as one clustered mesh: the engine keeps every chair's row (`set_pulled_rows`, once), and each frame its GPU plans
// which chairs are in view and at what level among the 17 that sdf-harness's `scripts/chair-field.mjs` made (0.4 px
// of error at most), culls their clusters by the view and by the depth drawn first, and draws what's left in one
// indirect draw (Bulwark's gpu/cut.rs): the page hands over the view alone. The GLB and its levels are served with
// the page (`public/chair-field/`), fetched only where the address asks for the field (`chairFieldWanted`).
import type { Engine } from './pkg/bulwark';
import { LitMaterial, RepeatWrapping, SRGBColorSpace, Texture, type Material } from './api/index.ts';
import { readChairGlb } from './chairFieldGlb';
import { rustLook } from './custom';
import { chairFieldLook } from './looks/chairField';
import { CHAIR_FIELD } from '../data/houses/chairs';
import { perfClock } from '../core/perfClock';

/** where the GLB and its levels are looked for by default: served with the page */
export const DEFAULT_FOLDER = `${import.meta.env.BASE_URL}chair-field/`;
/** the largest error drawn, in pixels, by default (`?chairpx=` another) */
// (1.5, Skyline's, lost the crest's carving, the quilting and the antlers zoomed out to 7 m: the levels' errors are the
// simplifier's target, under what it really prunes; 0.4 matched a 0.25 reference row for row in review)
const MOST_PIXELS = 0.4;

/** The largest error drawn this page, in pixels: the address's, else the default. */
function mostPixels(): number {
  if (typeof location === 'undefined') return MOST_PIXELS;
  const asked = Number(new URLSearchParams(location.search).get('chairpx'));
  return asked > 0 ? asked : MOST_PIXELS;
}
/** the cut's test of a cluster (Bulwark's `TEST_FLOATS`) and a thing's row (`ObjectRow`) */
const TEST_FLOATS = 16;
const ROW_FLOATS = 32;
/** a parent's error over this is none: the coarsest level's (Bulwark's `NO_PARENT`) */
const NO_PARENT = 1e30;

interface Level { error: number; runs: number[][] }
interface Ball { x: number; y: number; z: number; r: number }

/** What the page holds of the field once it's loaded. */
/** how long its load took on the page (ms): fetched (both files, over the network), its GLB read (the page's thread
 *  between awaits, its pictures decoded off it), and handed to the engine (one stretch of the page's thread) */
export interface LoadTook { fetched: number; read: number; handed: number; bytes: number }
interface Loaded { id: number; material: Material; clusters: number; triangles: number[]; took: LoadTook }

const state = {
  /** the field's folder as asked for, null: not asked */
  asked: null as string | null,
  loading: false,
  loaded: null as Loaded | null,
  drawn: false,
  failed: '',
  /** the scene's height in pixels as last drawn (for the error in pixels) */
  height: 1080,
  /** the last cut's view as handed over (a harness reads it) */
  view: new Float32Array(21),
  /** the last cut call's time on the page's thread (ms) */
  cutMs: 0,
};

/** What the page says of the field (a harness's). */
export const chairFieldState = (): Readonly<typeof state> => state;

/** the one preview whose address may ask for the field */
const PREVIEW = 'pr-1537.ls.wellscoped.dev';

/** Whether this page's address asks for the chair field where it may: `?go=chairs` on the PR's preview or a dev
 *  build (game/chairFieldGo.ts takes him in). */
export function chairFieldWanted(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname !== PREVIEW && !import.meta.env.DEV) return false;
  return new URLSearchParams(location.search).get('go') === 'chairs';
}

/** The field's folder where the address asks for it (`?chairs=<folder url>` another than the page's own), or null. */
export function chairFieldAsked(): string | null {
  if (!chairFieldWanted()) return null;
  const asked = new URLSearchParams(location.search).get('chairs');
  return !asked ? DEFAULT_FOLDER : asked.endsWith('/') ? asked : `${asked}/`;
}

/** The finest level asked for by the address (`?finest=k`: the field's first k levels left out), 0 by default. */
function finestAsked(): number {
  if (typeof location === 'undefined') return 0;
  return Math.max(0, Math.round(Number(new URLSearchParams(location.search).get('finest')) || 0));
}

/** The scene's height in pixels for this frame (engine/index.ts's `drawRust`). */
export function chairFieldHeight(height: number): void { state.height = height || state.height; }

/** The ball round `points`' corners `indices` name: its middle at their box's, as Skyline's. */
function ballOf(positions: Float32Array, indices: Iterable<number>): Ball {
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  const list = Array.from(indices);
  for (const i of list) {
    for (let a = 0; a < 3; a++) {
      low[a] = Math.min(low[a], positions[i * 3 + a]);
      high[a] = Math.max(high[a], positions[i * 3 + a]);
    }
  }
  const x = (low[0] + high[0]) / 2, y = (low[1] + high[1]) / 2, z = (low[2] + high[2]) / 2;
  let r = 0;
  for (const i of list) {
    r = Math.max(r, Math.hypot(positions[i * 3] - x, positions[i * 3 + 1] - y, positions[i * 3 + 2] - z));
  }
  return { x, y, z, r };
}

/** The grid's rows: a chair every `SPACING` m, `SIDE` a side, round the field's middle. */
function fieldRows(): Float32Array {
  const { side, spacing } = CHAIR_FIELD;
  const half = (side - 1) * spacing / 2;
  const rows = new Float32Array(side * side * ROW_FLOATS);
  for (let i = 0; i < side * side; i++) {
    const row = rows.subarray(i * ROW_FLOATS, (i + 1) * ROW_FLOATS);
    // (turned a half turn, its front to where he arrives, as Skyline's eye meets its field)
    row.set([-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0]);
    row.set([(i % side) * spacing - half, 0, Math.floor(i / side) * spacing - half, 1], 12);
    row.set([1, 1, 1, 1], 16);
    row.set([-1, 0, 1, 0], 20);
    row.fill(-1, 24, 32);
  }
  return rows;
}

/** The field handed to the engine: the chair's vertices, every level's clusters and their tests, and the rows. */
async function load(engine: Engine, folder: string, finest: number): Promise<Loaded> {
  const began = perfClock.now();
  let bytes = 0;
  const [glb, every] = await Promise.all([
    fetch(`${folder}model.glb`).then((answer) => {
      if (!answer.ok) throw new Error(`${folder}model.glb: ${answer.status}`);
      return answer.arrayBuffer().then((buffer) => { bytes += buffer.byteLength; return buffer; });
    }),
    fetch(`${folder}field.json`).then((answer) => {
      if (!answer.ok) throw new Error(`${folder}field.json: ${answer.status}`);
      return answer.text().then((text) => { bytes += text.length; return JSON.parse(text) as Level[]; });
    }),
  ]);
  // (the finer levels left out: the chair as made with fewer triangles, its first level kept its finest)
  const levels = every.slice(Math.min(finest, every.length - 1));
  levels[0] = { ...levels[0], error: 0 };
  const fetched = perfClock.now();
  const chair = await readChairGlb(glb);
  const read = perfClock.now();
  const vertices = chair.positions.length / 3;
  const lod = ballOf(chair.positions, Array.from({ length: vertices }, (_, i) => i));
  const indices: number[] = [], runs: number[] = [], tests: Float32Array[] = [], triangles: number[] = [];
  let number = 0;
  levels.forEach((level, at) => {
    const parentError = levels[at + 1]?.error ?? NO_PARENT;
    let count = 0;
    for (const run of level.runs) {
      runs.push(indices.length, run.length);
      for (const index of run) indices.push(index);
      const bounds = ballOf(chair.positions, run);
      const test = new Float32Array(TEST_FLOATS);
      // (the ball its error is measured over, its parents' (the same: a level switches as one), its triangles')
      test.set([lod.x, lod.y, lod.z, lod.r, lod.x, lod.y, lod.z, lod.r, bounds.x, bounds.y, bounds.z, bounds.r]);
      test.set([level.error, parentError, number++], 12);
      tests.push(test);
      count += run.length / 3;
    }
    triangles.push(count);
  });
  // (those whose parents' errors are largest first: the coarsest level's first)
  tests.sort((a, b) => b[13] - a[13]);
  const flat = new Float32Array(tests.length * TEST_FLOATS);
  tests.forEach((test, i) => flat.set(test, i * TEST_FLOATS));
  const id = engine.add_pulled(chair.positions, chair.normals, chair.uvs, Uint32Array.from(indices),
    Uint32Array.from(runs));
  if (!id) throw new Error('the engine draws no clustered meshes here (WebGL2?)');
  engine.add_pulled_tests(id, flat);
  engine.set_pulled_rows(id, fieldRows());
  // (the chair's pictures as they're read in the GLB: sRGB, repeated, not turned over)
  const maps = chair.pictures.map((picture) => {
    const map = new Texture(picture);
    map.colorSpace = SRGBColorSpace;
    map.wrapS = map.wrapT = RepeatWrapping;
    map.flipY = false;
    map.needsUpdate = true;
    return map;
  });
  const material = rustLook(new LitMaterial({ map: maps[0] ?? null }),
    chairFieldLook(chair.materials, [maps[1] ?? null, maps[2] ?? null]));
  const handed = perfClock.now();
  const took = { fetched: fetched - began, read: read - fetched, handed: handed - read, bytes };
  return { id, material, clusters: tests.length, triangles, took };
}

/** The field loaded once it's asked for, beside the engine's frames. */
export function chairFieldBoot(engine: Engine, folder = chairFieldAsked(), finest = finestAsked()): void {
  if (!folder || state.loading || state.loaded) return;
  state.asked = folder;
  state.loading = true;
  load(engine, folder, finest).then((loaded) => { state.loaded = loaded; }, (error: unknown) => {
    state.failed = error instanceof Error ? error.message : String(error);
    console.error('chair field:', state.failed);
  }).finally(() => { state.loading = false; });
}

/**
 * The field's cut asked for this frame, with the frame's view and eye (`globals`: the engine's, its view and
 * projection first, then the eye), or the field drawn no more where it isn't `shown`.
 */
export function chairFieldFrame(engine: Engine, globals: Float32Array, shown: boolean,
  materialId: (material: Material) => number): void {
  const loaded = state.loaded;
  if (!loaded) return;
  if (!shown || !CHAIR_FIELD.shown) {
    if (state.drawn) engine.hide_pulled(loaded.id, 0);
    state.drawn = false;
    return;
  }
  const view = new Float32Array(21);
  view.set(globals.subarray(0, 19));
  // (how many pixels a metre takes a metre off: half the height over the tangent of half the angle, the
  // projection's [1][1] being 1 over that tangent; read off the view and projection's second column's length)
  view[19] = state.height / 2 * projectionScaleY(globals);
  view[20] = CHAIR_FIELD.mostPixels || mostPixels();
  state.view.set(view);
  const material = materialId(loaded.material);
  if (!material) return;
  const began = perfClock.now();
  engine.cut_pulled(loaded.id, material, view);
  state.cutMs = perfClock.now() - began;
  state.drawn = true;
}

/** The projection's [1][1] from a view and projection whose view is a rotation and a move: the length of the
 *  matrix's y row's first three (the view's rotation keeps lengths). */
function projectionScaleY(viewProj: Float32Array): number {
  return Math.hypot(viewProj[1], viewProj[5], viewProj[9]);
}
