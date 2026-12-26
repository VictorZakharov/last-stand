// Off-thread builder for the village's old ruins (`ruinsCore.ts`): started at boot in parallel with
// renderer/audio init and cached across production visits via `core/kept.ts` (keyed by the worker's hashed bundle
// URL) so return visits restore the packed ruins in ~15 ms and first visits build off-thread in parallel with boot.
import { LitMaterial, type Mesh } from '../engine/api/index.ts';
import { readVillageCache, writeVillageCache } from './villageCache';
import { mapRecipeOf, mapsAsRecipes } from '../core/textures';
import { keptOnPage } from '../core/keptPictures';
import { pack, type PackedValue } from './roomPack/pack';
import { standStill } from './propKit';
import { shadowsOnlyKept } from './culling';
import { rasterizeSubtree } from './meadowSolids';
import { bakeStaticShadows } from './shadowBake';
import { mergeStill, type MergeDeep } from './stillMerge';
import { STAIR_DEPTHS } from './underGround';
import { buildRuinsCoreSteps, type BuiltRuins, type RuinMatKey, type RuinMats } from './ruinsCore';

/** Village meadow half-extent (m) matching `new MeadowMask(56, 600)` in `world/village.ts`. */
const VILLAGE_MEADOW_HALF = 56;
const KEPT_KEY = 'ruins-build';

export interface RuinsAsk { dev: boolean }
export type RuinsReply = { crossed: PackedValue; buildMs: number; packMs: number; failed?: undefined }
  | { failed: string; crossed?: undefined };

/** Force CPU-backed 2D OffscreenCanvas contexts so reading painted glow textures back in `pack` never stalls on GPU. */
function paintOnTheCpu(): void {
  type Open = (kind: string, options?: object) => unknown;
  const proto = OffscreenCanvas.prototype as unknown as { getContext: Open };
  const open = proto.getContext;
  proto.getContext = function cpuContext(this: OffscreenCanvas, kind: string, options?: object): unknown {
    const asked = kind === '2d' ? { ...options, willReadFrequently: true } : options;
    return open.call(this, kind, asked);
  };
}
paintOnTheCpu();

function placeholderMat(key: RuinMatKey): LitMaterial {
  const m = new LitMaterial();
  m.name = key;
  m.userData.ruinMatKey = key;
  return m;
}

function keptOnPageKey(canvas: object): { kept: string } | null {
  const keptName = keptOnPage(canvas);
  return keptName ? { kept: keptName } : null;
}

/** Collect every unique transferable ArrayBuffer inside a cached `PackedValue`. */
function collectPackedTransfers(crossed: PackedValue): Transferable[] {
  const out = new Set<ArrayBuffer>();
  const stack: unknown[] = [crossed.packed];
  while (stack.length) {
    const cur = stack.pop();
    if (!cur || typeof cur !== 'object') continue;
    if (ArrayBuffer.isView(cur)) { out.add(cur.buffer as ArrayBuffer); continue; }
    if (cur instanceof ArrayBuffer) { out.add(cur); continue; }
    if (Array.isArray(cur)) { for (let i = 0; i < cur.length; i++) stack.push(cur[i]); continue; }
    if (cur instanceof Map) { for (const v of cur.values()) stack.push(v); continue; }
    if (cur instanceof Set) { for (const v of cur) stack.push(v); continue; }
    for (const v of Object.values(cur as Record<string, unknown>)) stack.push(v);
  }
  for (const p of crossed.painted) out.add(p.pixels);
  return [...out];
}

self.onmessage = async ({ data }: MessageEvent<RuinsAsk>) => {
  try {
    // Production return visits: read the packed buffers straight from IndexedDB in a few ms.
    const cached = !data.dev ? await readVillageCache<PackedValue>('ruins', KEPT_KEY) : undefined;
    if (cached) {
      const reply: RuinsReply = { crossed: cached, buildMs: 0, packMs: 0 };
      self.postMessage(reply, { transfer: collectPackedTransfers(cached) });
      self.close();
      return;
    }

    mapsAsRecipes();
    const t0 = performance.now();
    const mats: RuinMats = {
      ruinStone: placeholderMat('ruinStone'),
      fireStones: placeholderMat('fireStones'),
      ruinHorn: placeholderMat('ruinHorn'),
      ruinIron: placeholderMat('ruinIron'),
    };
    const gen = buildRuinsCoreSteps(mats, null, data.dev);
    let built: BuiltRuins;
    for (;;) {
      const step = gen.next();
      if (step.done) { built = step.value; break; }
    }
    const { ruins } = built;
    standStill(ruins);
    // Rasterize ruins' solid height patch BEFORE static shadow bake + merge (matches villageSteps order).
    ruins.userData.solidsPatch = rasterizeSubtree(ruins, VILLAGE_MEADOW_HALF);
    bakeStaticShadows(ruins, false);
    const deepStones: Mesh[] = [];
    ruins.userData.mergeDeep = {
      under: STAIR_DEPTHS,
      made: (stone: Mesh) => { deepStones.push(stone); },
    } satisfies MergeDeep;
    mergeStill(ruins);
    // Functions cannot cross structured clone; the main thread registers `deepStones` via `lieUnder(stairHole())`.
    delete ruins.userData.mergeDeep;
    ruins.userData.stillDone = true;

    const t1 = performance.now();
    const crossing = { built, deepStones, shadowsOnly: shadowsOnlyKept() };
    const { value, transfer } = await pack(crossing, (canvas) => mapRecipeOf(canvas) ?? keptOnPageKey(canvas));
    const reply: RuinsReply = { crossed: value, buildMs: t1 - t0, packMs: performance.now() - t1 };
    // Queue IndexedDB write BEFORE transferring buffers (store.put clones synchronously), then post immediately.
    const saving = !data.dev ? writeVillageCache('ruins', [[KEPT_KEY, value]]) : Promise.resolve();
    self.postMessage(reply, { transfer });
    await saving;
  } catch (error) {
    const reply: RuinsReply = { failed: (error as Error).stack ?? String(error) };
    self.postMessage(reply);
  }
  self.close();
};
