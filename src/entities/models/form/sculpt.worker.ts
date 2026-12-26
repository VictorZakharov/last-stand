// Makes one foe's sculpted pieces off the main thread as the game loads (form/sculpts.ts): the worker's name is the
// foe's, whose list of pieces is models/sculpts/<foe>/pieces.ts, or a boss's sculpts/bosses/<boss>/pieces.ts. Kept
// across visits (core/kept.ts). A boss is made by several of these at once, each asking the page which piece is next.
import { keepAll, kept, useStore } from '../../../core/kept';
import { readyForms } from './bodyForm';
import { packed, type PackedPiece, type PackedPieces } from './packed';
import type { Pieces } from './pieces';

useStore('sculpts');

const LISTS = import.meta.glob<{ sculpt: () => Pieces }>(['../sculpts/*/pieces.ts', '../sculpts/bosses/*/pieces.ts']);
const isBoss = !(`../sculpts/${self.name}/pieces.ts` in LISTS);
const listed = LISTS[`../sculpts/${isBoss ? 'bosses/' : ''}${self.name}/pieces.ts`];
const KEY = `sculpt:${self.name}`;

async function makePieces(): Promise<void> {
  const had = await kept<PackedPieces>(KEY);
  if (had) {
    self.postMessage(had);
    self.close();
    return;
  }
  const [{ sculpt }] = await Promise.all([listed(), readyForms()]);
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

/** The place in the list of the next piece none of the boss's workers has begun, as the page counts them. */
const nextPiece = (): Promise<number> => new Promise((come) => {
  self.onmessage = ({ data }: MessageEvent<number>) => come(data);
  self.postMessage('next');
});

/** A boss's pieces made with its other workers', each piece kept as an entry of its own. */
async function makeShare(): Promise<void> {
  const list = Object.entries((await listed()).sculpt());
  const pieces: PackedPieces = {};
  const buffers = new Set<ArrayBuffer>();
  const made: [string, PackedPiece][] = [];
  for (let next = await nextPiece(); next < list.length; next = await nextPiece()) {
    const [name, piece] = list[next];
    const key = `${KEY}/${name}`;
    const had = await kept<PackedPiece>(key);
    if (had) {
      pieces[name] = had;
      continue;
    }
    await readyForms();
    pieces[name] = packed(piece.make(), buffers);
    made.push([key, pieces[name]]);
  }
  const keeping = keepAll(made);
  self.postMessage(pieces, { transfer: [...buffers] });
  await keeping;
  self.close();
}

// (the page makes what a worker couldn't)
void (isBoss ? makeShare() : makePieces()).catch(() => { self.postMessage(null); self.close(); });
