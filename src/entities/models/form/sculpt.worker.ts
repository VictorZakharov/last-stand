// Makes one foe's sculpted pieces off the main thread as the game loads (form/sculpts.ts): the worker's name is the
// foe's, whose list of pieces is models/sculpts/<foe>/pieces.ts. Kept across visits (core/kept.ts).
import { keepAll, kept } from '../../../core/kept';
import { readyForms } from './bodyForm';
import { packed, type PackedPieces } from './packed';
import type { Pieces } from './pieces';

const LISTS = import.meta.glob<{ sculpt: () => Pieces }>('../sculpts/*/pieces.ts');
const KEY = `sculpt:${self.name}`;

async function makePieces(): Promise<void> {
  const had = await kept<PackedPieces>(KEY);
  if (had) {
    self.postMessage(had);
    self.close();
    return;
  }
  const [{ sculpt }] = await Promise.all([LISTS[`../sculpts/${self.name}/pieces.ts`](), readyForms()]);
  const pieces: PackedPieces = {};
  const buffers = new Set<ArrayBuffer>();
  for (const [name, piece] of Object.entries(sculpt())) {
    pieces[name] = packed(piece.make(), buffers);
  }
  // (copied as they're kept, so the buffers may be sent on)
  const keeping = keepAll([[KEY, pieces]]);
  self.postMessage(pieces, { transfer: [...buffers] });
  await keeping;
  self.close();
}

// (the page makes what a worker couldn't)
void makePieces().catch(() => { self.postMessage(null); self.close(); });
