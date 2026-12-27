// Off-thread prebuilder for pure village assets, streamed in TWO messages so `villageSteps` starts immediately:
//   1. `kind: 'ground'` (~450 ms cold, ~15 ms cached): tree spots, meadow mask + grassCells, sward, paving tint,
//      noise table, curb runs, material/banner canvases, and fountain stonework — needed at the start of `villageSteps`.
//   2. `kind: 'props'` (~650 ms cold, ~20 ms cached): ez-tree geometries + thinned/simple crowns, training yard
//      dressing, campfire ring, and stash hoard template — runs concurrently with `villageSteps`'s first half.
// Both payloads are cached across production visits via `core/kept.ts` (keyed by the worker's hashed bundle URL).
import { LitMaterial, type CanvasTexture, type Geometry } from '../engine/api/index.ts';
import {
  bakePavingTintPixels, bakeSwardPixels, noiseTableBytes, PAVING_SCALE, PAVING_SIDE, PAVING_SPAN,
} from '../core/groundBakes';
import { readVillageCache, writeVillageCache } from './villageCache';
import { bannerCloth, mapRecipeOf, mapsAsRecipes } from '../core/textures';
import { keptOnPage } from '../core/keptPictures';
import { CAMPFIRE } from '../data/village';
import { mulberry } from '../util';
import { pack, type PackedValue } from './roomPack/pack';
import { standStill } from './propKit';
import { shadowsOnlyKept } from './culling';
import { rasterizeSubtree } from './meadowSolids';
import { bakeStaticShadows } from './shadowBake';
import { mergeStill } from './stillMerge';
import { curbLines, type CurbRun } from './villageCurbs';
import {
  buildVillageMeadowMask, LEAVES_FAR, LEAVES_NEAR, VILLAGE_KINDS, VILLAGE_MEADOW_HALF, villageTreeSpots,
  type TreeSpot,
} from './villageMaskData';
import type { PrebuiltMask } from './meadowMask';
import { CRYPT_TREES, growTree, thinnedLeaves, TREE_KINDS, type TreeKind } from './ezTrees';
import { simpleBark, simpleCrown } from './simpleTrees';
import { buildYardCoreSteps, type BuiltYard, type YardLooks, type YardMatKey } from './yardCore';
import { setBetas, type BetaFeature } from '../core/betaFeatures';
import { yardPicture } from './yardPicture';
import { carvedBasin, carvedTiers } from './fountainStone';
import { buildFireRingGeometry } from './fireRing';
import { hoardTemplateOf, STASH_HOARD_BOX, type HoardTemplate } from './hoardTemplate';
import { buildVillageMaterialMaps, type VillageMaterialMaps } from './villageTextures';

const KEPT_GROUND = 'village-ground';
const KEPT_PROPS = 'village-props';

export interface BannerSpec {
  width: number;
  height: number;
  base: readonly [number, number, number];
}

export interface VillagePrebuildAsk {
  banners: readonly BannerSpec[];
  /** the beta features on in the page: the arch up to the castle changes the ground and where the trees stand */
  betas: readonly BetaFeature[];
}

export interface VillageGroundPayload {
  trees: TreeSpot[];
  rngAfterTrees: number;
  fountainBasin: Geometry;
  fountainTiers: Geometry;
  materialMaps: VillageMaterialMaps;
  banners: { spec: BannerSpec; texture: CanvasTexture }[];
}

export interface VillagePropsPayload {
  cryptTrees: TreeKind[];
  treeKinds: {
    index: number;
    kind: TreeKind;
    thinNear: Geometry;
    thinFar: Geometry;
    simpleBark: Geometry;
    simpleCrown: Geometry;
  }[];
  yard: BuiltYard;
  yardMap: ReturnType<typeof yardPicture>;
  shadowsOnly: ReturnType<typeof shadowsOnlyKept>;
  fireRingGeo: Geometry;
  hoard: HoardTemplate;
}

export interface VillageGroundMsg {
  kind: 'ground';
  mask: PrebuiltMask;
  swardBytes: Uint8Array;
  pavingBytes: Uint8Array;
  noiseBytes: Uint8Array;
  curbs: CurbRun[];
  crossed: PackedValue;
}

export interface VillagePropsMsg {
  kind: 'props';
  crossed: PackedValue;
}

export type VillagePrebuildMsg =
  | VillageGroundMsg
  | VillagePropsMsg
  | { kind: 'failed'; failed: string };

/** Force CPU-backed 2D OffscreenCanvas contexts so reading painted textures back never stalls on GPU. */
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

function yardPlaceholder(key: YardMatKey): LitMaterial {
  const m = new LitMaterial();
  m.name = key;
  m.userData.yardMatKey = key;
  return m;
}

function keptOnPageKey(canvas: object): { kept: string } | null {
  const k = keptOnPage(canvas);
  return k ? { kept: k } : null;
}

function collectPackedTransfers(crossed: PackedValue, extras: Transferable[] = []): Transferable[] {
  const out = new Set<ArrayBuffer>();
  for (const x of extras) if (x instanceof ArrayBuffer) out.add(x);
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

function groundExtras(msg: VillageGroundMsg): Transferable[] {
  const cellTransfers: Transferable[] = msg.mask.cells
    ? Object.values(msg.mask.cells).map((c) => c.has.buffer as ArrayBuffer)
    : [];
  return [
    msg.mask.rawAlpha.buffer as ArrayBuffer,
    msg.mask.blurredRGBA.buffer as ArrayBuffer,
    ...cellTransfers,
    msg.swardBytes.buffer as ArrayBuffer,
    msg.pavingBytes.buffer as ArrayBuffer,
    msg.noiseBytes.buffer as ArrayBuffer,
  ];
}

self.onmessage = async ({ data }: MessageEvent<VillagePrebuildAsk>) => {
  try {
    setBetas(data.betas);
    // (a ground of its own each way: kept under one name, the one made first was handed back whichever was asked for)
    const groundKey = [KEPT_GROUND, ...data.betas].join('-');
    // Fast path for production return visits: read both cached payloads straight from IndexedDB.
    const [cachedGround, cachedProps] = await Promise.all([
      readVillageCache<VillageGroundMsg>('village', groundKey),
      readVillageCache<VillagePropsMsg>('village', KEPT_PROPS),
    ]);
    if (cachedGround) {
      self.postMessage(cachedGround, { transfer: collectPackedTransfers(cachedGround.crossed, groundExtras(cachedGround)) });
    }
    if (cachedProps) {
      self.postMessage(cachedProps, { transfer: collectPackedTransfers(cachedProps.crossed) });
      if (cachedGround) { self.close(); return; }
    }

    mapsAsRecipes();
    const pendingSaves: Promise<void>[] = [];
    const namer = (canvas: object) => mapRecipeOf(canvas) ?? keptOnPageKey(canvas);

    // --- Message 1: Ground maps, material/banner canvases, curbs, noise table & fountain stonework ---
    if (!cachedGround) {
      let rngCalls = 0;
      const baseRng = mulberry(9001);
      const countedRng = (): number => { rngCalls++; return baseRng(); };
      const trees = villageTreeSpots(countedRng);
      const rngAfterTrees = (9001 + Math.imul(rngCalls, 0x6d2b79f5)) >>> 0;

      const maskObj = buildVillageMeadowMask(trees);
      const mask = maskObj.exportPrebuilt(0.25, [[0.5, 1], [0.5, 1.6]]);
      const swardBytes = bakeSwardPixels(mask.blurredRGBA, mask.size, mask.half);
      const curbs = curbLines();
      const pavingBytes = bakePavingTintPixels(curbs.map((c) => c.line), PAVING_SIDE, PAVING_SPAN, PAVING_SCALE);
      const noiseBytes = noiseTableBytes();

      const materialMaps = buildVillageMaterialMaps();
      const banners = (data?.banners ?? []).map((spec) => ({
        spec,
        texture: bannerCloth(spec.width, spec.height, spec.base),
      }));
      const fountainBasin = carvedBasin();
      const fountainTiers = carvedTiers();

      const groundPayload: VillageGroundPayload = {
        trees, rngAfterTrees, fountainBasin, fountainTiers, materialMaps, banners,
      };
      const { value, transfer } = await pack(groundPayload, namer);
      const groundMsg: VillageGroundMsg = {
        kind: 'ground', mask, swardBytes, pavingBytes, noiseBytes, curbs, crossed: value,
      };
      // Clone into IndexedDB transaction BEFORE transfer detaches buffers; post Message 1 immediately so villageSteps begins.
      pendingSaves.push(writeVillageCache('village', [[groundKey, groundMsg]]));
      self.postMessage(groundMsg, { transfer: [...groundExtras(groundMsg), ...transfer] });
    }

    // --- Message 2: Heavy geometry (ez-trees, training yard, campfire ring, stash hoard) ---
    if (!cachedProps) {
      const treeKinds = VILLAGE_KINDS.map((index, k) => {
        const kind = growTree(TREE_KINDS[index]);
        const thinNear = thinnedLeaves(kind.leaves, LEAVES_NEAR.keep, LEAVES_NEAR.grow, k + 1);
        const thinFar = thinnedLeaves(kind.leaves, LEAVES_FAR.keep, LEAVES_FAR.grow, k + 1);
        const sBark = simpleBark(kind);
        const sCrown = simpleCrown(kind, 11);
        return { index, kind, thinNear, thinFar, simpleBark: sBark, simpleCrown: sCrown };
      });

      const yardMap = yardPicture();
      const yardLooks: YardLooks = {
        wood: yardPlaceholder('wood'),
        painted: yardPlaceholder('painted'),
        flag: yardPlaceholder('flag'),
      };
      const yardGen = buildYardCoreSteps(yardLooks);
      let yard: BuiltYard;
      for (;;) {
        const step = yardGen.next();
        if (step.done) { yard = step.value; break; }
      }
      standStill(yard.root);
      yard.root.userData.solidsPatch = rasterizeSubtree(yard.root, VILLAGE_MEADOW_HALF);
      bakeStaticShadows(yard.root, false);
      mergeStill(yard.root);
      yard.root.userData.stillDone = true;

      const fireRingGeo = buildFireRingGeometry(CAMPFIRE[0], CAMPFIRE[1]);
      const hoard = hoardTemplateOf(STASH_HOARD_BOX[0], STASH_HOARD_BOX[1], STASH_HOARD_BOX[2]);

      const propsPayload: VillagePropsPayload = {
        treeKinds, cryptTrees: CRYPT_TREES.map(growTree), yard, yardMap, shadowsOnly: shadowsOnlyKept(), fireRingGeo, hoard,
      };
      const { value, transfer } = await pack(propsPayload, namer);
      const propsMsg: VillagePropsMsg = { kind: 'props', crossed: value };
      pendingSaves.push(writeVillageCache('village', [[KEPT_PROPS, propsMsg]]));
      self.postMessage(propsMsg, { transfer });
    }
    await Promise.all(pendingSaves);
  } catch (error) {
    self.postMessage({ kind: 'failed', failed: (error as Error).stack ?? String(error) } satisfies VillagePrebuildMsg);
  }
  self.close();
};
