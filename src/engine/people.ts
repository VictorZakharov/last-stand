// Bulwark's people module on the page (engine/pkg-people), a wasm of its own the engine's doesn't need: what someone's
// face does as he speaks and feels, and what hangs on him. Loaded once, by whoever first asks (his head and body are
// grown by a copy of it in a worker: entities/models/person/grow.worker.ts).
export type People = typeof import('./pkg-people/people');

let loading: Promise<People> | null = null;
let loaded: People | null = null;

/** The module, once it's here. */
export function loadPeople(): Promise<People> {
  loading ??= import('./pkg-people/people').then(async (module) => {
    await module.default({ module_or_path: fetch(new URL('./pkg-people/people_bg.wasm', import.meta.url)) });
    loaded = module;
    return module;
  }).catch((error: unknown) => {
    // (asked for again by the next who needs it)
    loading = null;
    throw error;
  });
  return loading;
}

/** The module where it's here already, else null, and it's on its way. */
export function peopleNow(): People | null {
  if (!loaded) loadPeople().catch(() => {});
  return loaded;
}
