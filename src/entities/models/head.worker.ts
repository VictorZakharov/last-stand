// Makes a hero's head geometry off the main thread while the game loads (models/head.ts `preloadHeads`): the worker's
// name is the head (its face, hair and crop: `specOfKey`) and the detail it's built at, `mage~short~1@0.35`. Kept across visits (core/kept.ts): a return
// reads it back in a few ms, where its sculpt held the boot's hero 0.5 s behind the workers.
import { keepAll, kept, useStore } from '../../core/kept';
import { setHeroDetail } from './armor';
import { headShapes, packHeadShapes, paintHead, specOfKey, type HeadPaint, type PackedHeads } from './head';

useStore('heads');

const [head, detail] = self.name.split('@');
/** what it's kept under: the head and its detail (the build is the worker's script, `kept`) */
const KEY = `head:${self.name}`;

async function makeHead(ask: HeadPaint): Promise<void> {
  const loading = kept<PackedHeads>(KEY);
  const { who, ...style } = specOfKey(head);
  const pixels = paintHead(who, ask);
  const transfer: Transferable[] = [];
  if (pixels.eyes) transfer.push(pixels.eyes.data.buffer);
  if (pixels.throat) transfer.push(pixels.throat.buffer);
  const had = await loading;
  if (had) {
    self.postMessage({ packed: had, pixels }, { transfer });
    self.close();
    return;
  }
  setHeroDetail(Number(detail));
  headShapes(who, style);
  const { packed, buffers } = packHeadShapes();
  // (sent first, then kept: kept before it was sent, a first visit's head waited 2 s behind the maps' writes to the
  // store. Copied as it's kept, so its buffers go on; the worker ends itself once it's written)
  const keeping = keepAll([[KEY, packed]]);
  self.postMessage({ packed, pixels }, { transfer: [...buffers, ...transfer] });
  await keeping;
  self.close();
}

self.onmessage = (event: MessageEvent<HeadPaint>) => { void makeHead(event.data); };
