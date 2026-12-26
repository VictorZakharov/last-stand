// Simulates the fire once off the main thread (world/fireBake.ts), and keeps it across visits (core/kept.ts): a return
// reads in a few ms what took a first visit's worker seconds.
import { keepAll, keepAs, kept, useStore } from '../core/kept';
import { bakeFlames, type BakedFlames as Baked } from './fireBake';

useStore('fire');

const KEY = 'fire-loop-runs';

self.onmessage = async (e: MessageEvent<{ keepName?: string }>) => {
  if (e.data.keepName) keepAs(e.data.keepName);
  const had = await kept<Baked>(KEY);
  if (had) {
    self.postMessage(had, { transfer: [had.data.buffer, had.starts.buffer] });
    self.close();
    return;
  }
  const made = bakeFlames();
  // Keep asynchronously after queuing the write (structured clone runs synchronously inside `keepAll`),
  // then send the buffers immediately so the page doesn't wait for disk flush.
  const keeping = keepAll([[KEY, made]]);
  self.postMessage(made, { transfer: [made.data.buffer, made.starts.buffer] });
  await keeping;
  self.close();
};
