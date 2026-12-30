// The engine's calls that aren't an engine's own (Bulwark's free functions: cloth draped over a body's limbs, cloth.rs; a
// body's leg IK, motion/legs; pictures kept as their shapes, shapes.rs), for the game's own code to reach once the engine's
// module has loaded (`bootRust` in `index.ts`).
// VictorZakharov/last-stand#973: what does vector work moves into Rust whole, and the game's script asks for it.
import type * as Bulwark from './pkg/bulwark';

/** The engine's module's free functions, none till it has loaded. */
export type RustCalls = Pick<typeof Bulwark, 'drape_cloth' | 'Legs' | 'legs_ground' | 'ArmMemory' | 'arm_solve'
  | 'SightLines' | 'SwarmSimulation' | 'SwarmKept' | 'SkinPose' | 'SkinBatch' | 'FrameBudget' | 'ShapesMaking' | 'shapes_outlines'
  | 'Engine' | 'shapes_bytes' | 'shapes_free' | 'shapes_keep' | 'shapes_kept' | 'shapes_paced' | 'shapes_put' | 'shapes_ready'
  | 'shapes_texture'>;

let calls: RustCalls | null = null;
let memory: WebAssembly.Memory | null = null;

/** The engine's free functions, once its module has loaded (null before: the boot hasn't reached the engine). */
export const rustCalls = (): RustCalls | null => calls;

/** The engine's module loaded: its free functions from now on. */
export function rustCallsReady(module: RustCalls, wasmMemory?: WebAssembly.Memory): void {
  calls = module;
  if (wasmMemory) memory = wasmMemory;
}

type ShapesCalls = Pick<RustCalls, 'shapes_bytes' | 'shapes_free' | 'shapes_keep' | 'shapes_kept' | 'shapes_paced' | 'shapes_put'
  | 'shapes_ready' | 'shapes_texture'>;

/** those of the engine on a worker (`?renderWorker=1`), its own: the page has only its host, which the worker carries them out for */
const onWorker = (engine: Bulwark.Engine) => engine as Bulwark.Engine & Bulwark.WorkerShapes;
const ON_WORKER: ShapesCalls = {
  shapes_bytes: (engine) => onWorker(engine).shapes_bytes(),
  shapes_free: (engine, free) => onWorker(engine).shapes_free(free as Uint32Array),
  shapes_keep: (engine, on) => onWorker(engine).shapes_keep(on),
  shapes_kept: (engine) => onWorker(engine).shapes_kept(),
  shapes_paced: (engine, share) => onWorker(engine).shapes_paced(share),
  shapes_put: (engine, id, words) => onWorker(engine).shapes_put(id, words as Uint32Array),
  shapes_ready: (engine) => onWorker(engine).shapes_ready(),
  shapes_texture: (engine, shapes, x, y, w, h, across, down, flip) => onWorker(engine).shapes_texture(shapes, x, y, w, h, across, down, flip),
};

/** The calls that draw pictures of shapes with `engine` (each is handed it), the page's or a worker's; null before there is one. */
export function shapesOn(engine: Bulwark.Engine | null): ShapesCalls | null {
  if (!calls || !engine) return null;
  return engine instanceof calls.Engine ? calls : ON_WORKER;
}

/** The shared engine WASM memory, available after initialization. */
export const rustMemory = (): WebAssembly.Memory | null => memory;
