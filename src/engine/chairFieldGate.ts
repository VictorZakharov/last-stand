// The chair field's hooks in the engine's frame (PR 1537's demonstration): all of it the page's main bundle holds. The
// field itself (engine/chairField.ts, its GLB reader and its look) is a chunk of its own, fetched only where the
// address asks for the field (`chairFieldWanted`) or a harness loads it, and handed the frames from then on.
import type { Engine } from './pkg/bulwark';
import type { Material } from './api/index.ts';

/** the one preview whose address may ask for the field */
const PREVIEW = 'pr-1537.ls.wellscoped.dev';

/** What the field's module does with a frame, once it's loaded. */
export interface ChairFieldHooks {
  frame(engine: Engine, globals: Float32Array, shown: boolean, materialId: (material: Material) => number): void;
  height(height: number): void;
}

let hooks: ChairFieldHooks | null = null;
let height = 0;
let wanted: boolean | null = null;

/** Whether this page's address asks for the chair field where it may: `?go=chairs` on the PR's preview or a dev
 *  build (game/chairFieldGo.ts takes him in). Read once. */
export function chairFieldWanted(): boolean {
  if (wanted !== null) return wanted;
  if (typeof location === 'undefined') return (wanted = false);
  if (location.hostname !== PREVIEW && !import.meta.env.DEV) return (wanted = false);
  return (wanted = new URLSearchParams(location.search).get('go') === 'chairs');
}

/** The field's module loaded (engine/chairField.ts, as it loads): handed the frames from now on. */
export function chairFieldLoaded(loaded: ChairFieldHooks): void {
  hooks = loaded;
  if (height) loaded.height(height);
}

/** The field fetched and loaded beside the boot where the address asks for it (engine/index.ts). */
export function chairFieldBootIfWanted(engine: Engine): void {
  if (!chairFieldWanted()) return;
  import('./chairField').then((field) => field.chairFieldBoot(engine), (error: unknown) => {
    console.error('chair field: its module never came:', error);
  });
}

/** The scene's height in pixels for this frame (engine/index.ts's `drawRust`). */
export function chairFieldHeight(at: number): void {
  height = at || height;
  hooks?.height(height);
}

/** The field's frame (engine/bridge.ts), once it's loaded: see `chairFieldFrame` in engine/chairField.ts. */
export function chairFieldFrame(engine: Engine, globals: Float32Array, shown: boolean,
  materialId: (material: Material) => number): void {
  hooks?.frame(engine, globals, shown, materialId);
}
