// Main-thread coordinator for `ruinsBuild.worker.ts`: starts the ruins build early in `boot()`, decodes its painted
// bitmaps asynchronously as soon as the worker replies, and lets `places/ruins.ts` yield its promise only when
// reached so `villageSteps` runs completely in parallel with the ruins worker.
import type { Material, Mesh } from '../engine/api/index.ts';
import { mapOfRecipe } from '../core/textures';
import { pictureKept } from '../core/keptPictures';
import type { PictureKey } from './roomPack/pack';
import { picturesOf, unpackSteps } from './roomPack/unpack';
import { keepShadowsOnly } from './culling';
import { stairHole } from '../data/sunkenTrials';
import { lieUnder } from './underGround';
import type { BuiltRuins, RuinMatKey, RuinMats } from './ruinsCore';
import type { RuinsAsk, RuinsReply } from './ruinsBuild.worker';

interface UnpackedRuins {
  built: BuiltRuins;
  deepStones: Mesh[];
  shadowsOnly: Mesh[];
}

let inFlight: Promise<void> | null = null;
let readyReply: RuinsReply | null = null;
let readyBitmaps: ImageBitmap[] | null = null;

const pageOwnPicture = (key: PictureKey): object => ('kept' in key ? pictureKept(key.kept) : mapOfRecipe(key));

/** Start building the village's old ruins in a background worker as early as `boot()` begins. */
export function preloadRuins(): void {
  if (inFlight || typeof Worker === 'undefined') return;
  const worker = new Worker(new URL('./ruinsBuild.worker.ts', import.meta.url), { type: 'module' });
  inFlight = new Promise<RuinsReply | null>((resolve) => {
    worker.onmessage = (event: MessageEvent<RuinsReply>) => resolve(event.data);
    worker.onerror = () => { worker.terminate(); resolve(null); };
    const ask: RuinsAsk = { dev: import.meta.env.DEV };
    worker.postMessage(ask);
  }).then(async (reply) => {
    if (!reply || reply.failed !== undefined) {
      if (reply?.failed) console.warn('ruins worker fell back to main thread:', reply.failed);
      return;
    }
    const bitmaps = await picturesOf(reply.crossed);
    readyReply = reply;
    readyBitmaps = bitmaps;
  }).finally(() => {
    inFlight = null;
  });
}

/** Promise resolving when the background ruins worker (and its bitmap decode) finishes, or `null` if already done or
 *  never started. Yielded from `places/ruins.ts:buildSteps` so `builtInSlices` awaits it only when needed. */
export function ruinsPending(): Promise<void> | null {
  return inFlight;
}

/** Await the prebuilt ruins worker and its bitmap decode (if still in flight). */
export async function awaitPrebuiltRuins(): Promise<void> {
  if (inFlight) await inFlight;
}

/** Consume and unpack the prebuilt ruins synchronously in slices, re-binding the 4 village materials. */
export function* consumePrebuiltRuinsSteps(mats: RuinMats): Generator<void, BuiltRuins | null, undefined> {
  if (!readyReply || readyReply.failed !== undefined || !readyBitmaps) return null;
  const reply = readyReply, bitmaps = readyBitmaps;
  readyReply = null;
  readyBitmaps = null;
  const unpacking = unpackSteps(reply.crossed, bitmaps, pageOwnPicture);
  let unpacked: UnpackedRuins;
  for (;;) {
    const step = unpacking.next();
    if (step.done) { unpacked = step.value as UnpackedRuins; break; }
    yield;
  }
  const { built, deepStones, shadowsOnly } = unpacked;
  // Swap placeholder materials (tagged with `ruinMatKey`) back to the village's live shared materials.
  const swap = (m: Material): Material => {
    const key = m.userData?.ruinMatKey as RuinMatKey | undefined;
    return key ? mats[key] : m;
  };
  built.ruins.traverse((object) => {
    const mesh = object as Mesh;
    if (!mesh.isMesh) return;
    if (Array.isArray(mesh.material)) mesh.material = mesh.material.map(swap);
    else if (mesh.material) mesh.material = swap(mesh.material);
  });
  for (const piece of built.laid) {
    if (!Array.isArray(piece.mesh.material)) piece.mesh.material = swap(piece.mesh.material);
  }
  if (shadowsOnly.length) keepShadowsOnly(shadowsOnly);
  if (deepStones.length) {
    const register = lieUnder(stairHole());
    for (const stone of deepStones) register(stone);
  }
  return built;
}
