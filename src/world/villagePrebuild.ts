// Main-thread coordinator for `villagePrebuild.worker.ts` (2 streamed messages) and `ruinsBuild.worker.ts`:
//   - Message 1 (`ground`): awaited before `villageSteps` (~450 ms cold / ~15 ms cached, already done during
//     `Forging the arena`), seeding ground maps, noise table, curb runs, material/banner textures, and fountain stone.
//   - Message 2 (`props`): runs concurrently with `villageSteps`'s first half and is yielded right before `buildChest`.
//   - `ruinsBuild.worker.ts`: runs concurrently with all of `villageSteps` and is yielded right before `places/ruins.ts`.
import type { Texture } from '../engine/api/index.ts';
import { mapOfRecipe, seedBannerCloth } from '../core/textures';
import { betasOn } from '../core/betaFeatures';
import { pictureKept } from '../core/keptPictures';
import { CAMPFIRE } from '../data/village';
import { CLASSES, CLASS_IDS } from '../data/classes/index';
import { seedNoiseTable } from '../engine/looks/noiseTable';
import { seedPavingTintMap } from '../engine/looks/paving';
import { seedMaskPixels, seedSwardMap } from '../engine/looks/meadow';
import type { PictureKey } from './roomPack/pack';
import { picturesOf, unpackSteps } from './roomPack/unpack';
import { builtInSlices } from '../entities/models/steps';
import { keepShadowsOnly } from './culling';
import { CRYPT_TREES, seedGrownTree, seedThinnedLeaves, TREE_KINDS } from './ezTrees';
import { seedSimpleTree } from './simpleTrees';
import { seedFountainStone } from './fountainStone';
import { seedFireRingGeometry } from './fireRing';
import { seedHoardTemplate } from './hoardTemplate';
import { MeadowMask } from './meadowMask';
import { seedCurbLines } from './villageCurbs';
import { LEAVES_FAR, LEAVES_NEAR, type TreeSpot } from './villageMaskData';
import type { BuiltYard } from './yardCore';
import type { VillageMaterialMaps } from './villageTextures';
import type {
  BannerSpec, VillageGroundMsg, VillageGroundPayload, VillagePrebuildAsk, VillagePrebuildMsg, VillagePropsMsg,
  VillagePropsPayload,
} from './villagePrebuild.worker';
import { preloadRuins } from './ruinsWorker';

export interface PrebuiltVillageGround {
  trees: TreeSpot[];
  rngAfterTrees: number;
  mask: MeadowMask;
  maskTexture: Texture;
}

interface DecodedGround { msg: VillageGroundMsg; bitmaps: ImageBitmap[] }
interface DecodedProps { msg: VillagePropsMsg; bitmaps: ImageBitmap[] }

let groundInFlight: Promise<DecodedGround | null> | null = null;
let propsInFlight: Promise<void> | null = null;
let readyProps: DecodedProps | null = null;
let readyGround: PrebuiltVillageGround | null = null;
let readyYard: { built: BuiltYard; yardMap: Texture } | null = null;
let readyMaps: VillageMaterialMaps | null = null;

const pageOwnPicture = (key: PictureKey): object => ('kept' in key ? pictureKept(key.kept) : mapOfRecipe(key));

function bootBannerSpecs(): BannerSpec[] {
  return [
    { width: 192, height: 448, base: [148, 24, 38] },
    ...CLASS_IDS.map((id) => ({ width: 256, height: 512, base: CLASSES[id].hall.banner as readonly [number, number, number] })),
  ];
}

/** Start both village prebuild workers (`ruinsBuild.worker.ts` + `villagePrebuild.worker.ts`) at `boot()` start. */
export function preloadVillageAssets(): void {
  preloadRuins();
  if (groundInFlight || typeof Worker === 'undefined') return;
  const worker = new Worker(new URL('./villagePrebuild.worker.ts', import.meta.url), { type: 'module' });
  let resolveGround!: (m: VillageGroundMsg | null) => void;
  let resolveProps!: (m: VillagePropsMsg | null) => void;
  let groundDone = false, propsDone = false;
  const finishGround = (m: VillageGroundMsg | null) => { if (!groundDone) { groundDone = true; resolveGround(m); } };
  const finishProps = (m: VillagePropsMsg | null) => { if (!propsDone) { propsDone = true; resolveProps(m); } };

  const rawGround = new Promise<VillageGroundMsg | null>((r) => { resolveGround = r; });
  const rawProps = new Promise<VillagePropsMsg | null>((r) => { resolveProps = r; });

  worker.onmessage = (event: MessageEvent<VillagePrebuildMsg>) => {
    const msg = event.data;
    if (msg.kind === 'ground') {
      finishGround(msg);
    } else if (msg.kind === 'props') {
      finishProps(msg);
    } else {
      console.warn('village prebuild worker fell back to main thread:', msg.failed);
      finishGround(null);
      finishProps(null);
      worker.terminate();
    }
  };
  worker.onerror = () => {
    finishGround(null);
    finishProps(null);
    worker.terminate();
  };
  const ask: VillagePrebuildAsk = { banners: bootBannerSpecs(), betas: betasOn() };
  worker.postMessage(ask);

  groundInFlight = rawGround.then(async (msg) => {
    if (!msg) return null;
    const bitmaps = await picturesOf(msg.crossed);
    return { msg, bitmaps };
  });

  propsInFlight = rawProps.then(async (msg) => {
    if (!msg) return;
    const bitmaps = await picturesOf(msg.crossed);
    readyProps = { msg, bitmaps };
  }).finally(() => {
    propsInFlight = null;
  });
}

/** Await Message 1 (`ground`: maps, canvases, fountain stone) so `villageSteps` starts immediately while Message 2
 *  (`props`) and `ruinsBuild.worker.ts` finish concurrently in the background. */
export async function awaitPrebuiltVillageAssets(pause?: () => Promise<void>): Promise<void> {
  if (!groundInFlight) return;
  const decoded = await groundInFlight;
  groundInFlight = null;
  if (!decoded) return;
  const { msg, bitmaps } = decoded;

  // 1. Seed raw pixel & curb caches immediately (zero copy).
  seedNoiseTable(msg.noiseBytes);
  seedCurbLines(msg.curbs);
  seedPavingTintMap(msg.pavingBytes);
  const mask = MeadowMask.fromPrebuilt(msg.mask);
  const maskTexture = mask.texture();
  seedMaskPixels(maskTexture, msg.mask.blurredRGBA);
  seedSwardMap(maskTexture, msg.swardBytes, msg.mask.size);

  // 2. Unpack ground payload (material maps, banners, fountain stone) within one slice budget (avoid per-3ms rAF waits).
  const unpacked = (pause
    ? await builtInSlices(unpackSteps(msg.crossed, bitmaps, pageOwnPicture), pause, 28)
    : (() => {
      const g = unpackSteps(msg.crossed, bitmaps, pageOwnPicture);
      for (;;) { const s = g.next(); if (s.done) return s.value; }
    })()) as VillageGroundPayload;

  for (const { spec, texture } of unpacked.banners) {
    seedBannerCloth(spec.width, spec.height, spec.base, texture);
  }
  seedFountainStone(unpacked.fountainBasin, unpacked.fountainTiers);

  readyGround = { trees: unpacked.trees, rngAfterTrees: unpacked.rngAfterTrees, mask, maskTexture };
  readyMaps = unpacked.materialMaps;
}

/** Promise resolving when Message 2 (`props`: ez-trees, yard, fireRing, hoard) is decoded, or `null` if ready/unused. */
export function villagePropsPending(): Promise<void> | null {
  return propsInFlight;
}

/** Unpack and seed Message 2 (`props`) in slices right before `buildChest` / `buildTreesSteps` / `places/yard`. */
export function* applyPrebuiltVillagePropsSteps(): Generator<void, void, undefined> {
  if (!readyProps) return;
  const { msg, bitmaps } = readyProps;
  readyProps = null;
  const unpacking = unpackSteps(msg.crossed, bitmaps, pageOwnPicture);
  let unpacked: VillagePropsPayload;
  for (;;) {
    const step = unpacking.next();
    if (step.done) { unpacked = step.value as VillagePropsPayload; break; }
    yield;
  }
  unpacked.cryptTrees.forEach((kind, i) => seedGrownTree(CRYPT_TREES[i], kind));
  unpacked.treeKinds.forEach((entry, k) => {
    seedGrownTree(TREE_KINDS[entry.index], entry.kind);
    seedThinnedLeaves(entry.kind.leaves, LEAVES_NEAR.keep, LEAVES_NEAR.grow, k + 1, entry.thinNear);
    seedThinnedLeaves(entry.kind.leaves, LEAVES_FAR.keep, LEAVES_FAR.grow, k + 1, entry.thinFar);
    seedSimpleTree(entry.kind, entry.simpleBark, entry.simpleCrown);
  });
  seedFireRingGeometry(CAMPFIRE[0], CAMPFIRE[1], unpacked.fireRingGeo);
  seedHoardTemplate(unpacked.hoard);
  if (unpacked.shadowsOnly.length) keepShadowsOnly(unpacked.shadowsOnly);
  readyYard = { built: unpacked.yard, yardMap: unpacked.yardMap };
}

/** Consume the prebuilt village tree spots + meadow mask (once per boot). */
export function takePrebuiltVillageGround(): PrebuiltVillageGround | null {
  const g = readyGround;
  readyGround = null;
  return g;
}

/** Consume the prebuilt training yard dressing (once per boot). */
export function takePrebuiltYard(): { built: BuiltYard; yardMap: Texture } | null {
  const y = readyYard;
  readyYard = null;
  return y;
}

/** Consume the pre-painted village material canvas textures (once per boot). */
export function takePrebuiltVillageMaps(): VillageMaterialMaps | null {
  const m = readyMaps;
  readyMaps = null;
  return m;
}
