// The heroes' geometries' fewer triangles made off the page (`shadowDetail.ts`): a piece's simplification is one call
// of 1 to 15 ms (a hero's hair, 32k triangles, the longest), which no slice of a frame could cut, and on the page the
// lobby's first seconds held frames 12 to 16 ms for it (`npm run lab -- lobbystart`).
import { MeshoptSimplifier } from 'meshoptimizer/simplifier';
import { simplifiedIndex, type Detail } from './simplifyIndex';
import { looksFrom, type LookParts } from './lookParts';

/** A geometry to simplify: its id on the page, its index and positions (copies, handed over), and what to keep. */
export interface SimplifyAsked {
  id: number;
  index: Uint32Array;
  positions: Float32Array;
  detail: Detail;
  /** its normals, colours and map coordinates, for a rung, each a copy of its own (laid side by side here) */
  looks: LookParts | null;
}

/** A geometry's fewer triangles, or null where it gives up too few. */
export interface SimplifyMade {
  id: number;
  fewer: Uint32Array | null;
  /** how long it took here (ms) */
  ms: number;
}

const ready = MeshoptSimplifier.ready;

self.onmessage = async (event: MessageEvent<SimplifyAsked>) => {
  await ready;
  const began = performance.now();
  const { id, index, positions, detail, looks } = event.data;
  const fewer = simplifiedIndex(MeshoptSimplifier, index, positions, detail, looks && looksFrom(looks));
  const made: SimplifyMade = { id, fewer, ms: performance.now() - began };
  (self as unknown as Worker).postMessage(made, fewer ? [fewer.buffer] : []);
};
