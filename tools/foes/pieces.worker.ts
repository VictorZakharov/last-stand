// Makes a foe's sculpted pieces for the sculpting studio, one asked for at a time, so a foe is made by several workers
// at once and takes as long as its slowest piece (studio.ts). The game's own worker makes a whole foe
// (src/entities/models/form/sculpt.worker.ts).
import { readyForms } from '../../src/entities/models/form/bodyForm';
import { packed, type PackedPiece } from '../../src/entities/models/form/packed';
import type { Pieces } from '../../src/entities/models/form/pieces';
import { holesIn, type Hole } from './holes';

const LISTS = import.meta.glob<{ sculpt: () => Pieces }>('../../src/entities/models/sculpts/*/pieces.ts');

/** a piece asked for */
export interface PieceAsked { kind: string; name: string }
/** a piece made, the holes in it and how long it took (ms) */
export interface PieceMade { piece?: PackedPiece; holes?: Hole[]; ms: number; error?: string }

self.onmessage = async ({ data }: MessageEvent<PieceAsked>): Promise<void> => {
  const began = performance.now();
  try {
    const [{ sculpt }] = await Promise.all([
      LISTS[`../../src/entities/models/sculpts/${data.kind}/pieces.ts`](),
      readyForms(),
    ]);
    const buffers = new Set<ArrayBuffer>();
    const { net, make } = sculpt()[data.name];
    const piece = packed(make(), buffers);
    const ms = performance.now() - began;
    const { index, attributes } = piece;
    const holes = net && index ? holesIn(index, attributes.position.array, net.box, net.cell) : [];
    const made: PieceMade = { piece, holes, ms };
    self.postMessage(made, { transfer: [...buffers] });
  } catch (error) {
    self.postMessage({ ms: 0, error: `${data.kind} ${data.name}: ${(error as Error).stack}` } satisfies PieceMade);
  }
};
