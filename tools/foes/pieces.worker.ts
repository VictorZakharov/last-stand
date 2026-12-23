// Makes a foe's sculpted pieces for the sculpting studio, one asked for at a time, so a foe is made by several workers
// at once and takes as long as its slowest piece (studio.ts). The game's own worker makes a whole foe
// (src/entities/models/form/sculpt.worker.ts).
import { readyForms } from '../../src/entities/models/form/bodyForm';
import { packed, type PackedPiece } from '../../src/entities/models/form/packed';
import { faultsOf } from './faults';
import { holesIn, type Hole } from './holes';
import { listOf } from './lists';

/** a piece asked for */
export interface PieceAsked { kind: string; name: string }
/** a piece made, the holes in it, what else is wrong with it and how long it took (ms) */
export interface PieceMade { piece?: PackedPiece; holes?: Hole[]; faults?: string[]; ms: number; error?: string }

self.onmessage = async ({ data }: MessageEvent<PieceAsked>): Promise<void> => {
  const began = performance.now();
  try {
    const [{ sculpt }] = await Promise.all([
      listOf(data.kind)!(),
      readyForms(),
    ]);
    const buffers = new Set<ArrayBuffer>();
    const { net, make } = sculpt()[data.name];
    const piece = packed(make(), buffers);
    const ms = performance.now() - began;
    const { index, attributes } = piece;
    const holes = net && index ? holesIn(index, attributes.position.array, net.box, net.cell) : [];
    const made: PieceMade = { piece, holes, faults: faultsOf(piece), ms };
    self.postMessage(made, { transfer: [...buffers] });
  } catch (error) {
    self.postMessage({ ms: 0, error: `${data.kind} ${data.name}: ${(error as Error).stack}` } satisfies PieceMade);
  }
};
