// A mesh's levels of clusters made off the page (`clusterLevels.ts`): the castle's rocks are nine meshes of 100 to 300 ms
// each, made while its ward opens.
import { clusterLevels, type Clustered } from './clusterLevels';

/** A mesh to cut: its id on the page, three floats a vertex, three indices a triangle. */
export interface LevelsAsked { id: number; positions: Float32Array; index: Uint32Array }

/** Its levels, or what making them threw. */
export interface LevelsMade { id: number; made?: Clustered; error?: string }

const say = (told: LevelsMade, buffers: ArrayBufferLike[] = []): void =>
  (self as unknown as Worker).postMessage(told, buffers as ArrayBuffer[]);

self.onmessage = async ({ data: { id, positions, index } }: MessageEvent<LevelsAsked>) => {
  try {
    const made = await clusterLevels(positions, index);
    say({ id, made }, [made.indices.buffer, made.runs.buffer, made.tests.buffer]);
  } catch (error) {
    say({ id, error: String(error) });
  }
};
