// Makes the bottom bar's sculpted pieces off the main thread (`barSculptArt.ts` asks, `barPieces.ts` makes): the
// page sends a piece's name and the screen's pixels a px of the HUD, and gets its pixels back. Kept across visits
// in IndexedDB (`core/kept.ts`, store `'bar'`) so return visits read the set in a few ms instead of re-sculpting ~1 s.
import { keepAll, kept, keptKeys, useStore } from '../core/kept';
import { sculptPiece, type Piece, type PieceName } from './barPieces.ts';

useStore('bar');

/** What the page asks for. */
interface Asked { name: PieceName; ratio: number }

const available = keptKeys().catch(() => undefined);
const toKeep: [string, Piece][] = [];
let flushTimer: ReturnType<typeof setTimeout> | null = null;
let chain: Promise<void> = Promise.resolve();

function scheduleFlush(): void {
  if (flushTimer !== null) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushTimer = null;
    if (!toKeep.length) return;
    const batch = toKeep.splice(0);
    void keepAll(batch);
  }, 150);
}

async function handle({ name, ratio }: Asked): Promise<void> {
  const key = `bar:${name}@${ratio.toFixed(4)}`;
  const keys = await available;
  const cached = !keys || keys.has(key) ? await kept<Piece>(key) : undefined;
  if (cached) {
    self.postMessage({ name, ratio, ...cached }, { transfer: [cached.pixels.buffer] });
    return;
  }
  const piece = sculptPiece(name, ratio);
  // Copy pixels before transferring ownership so the batched IndexedDB write stays intact.
  toKeep.push([key, { w: piece.w, h: piece.h, pixels: piece.pixels.slice() }]);
  scheduleFlush();
  self.postMessage({ name, ratio, ...piece }, { transfer: [piece.pixels.buffer] });
}

self.onmessage = (e: MessageEvent<Asked>) => {
  const asked = e.data;
  chain = chain.then(() => handle(asked));
};
