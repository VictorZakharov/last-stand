// A mesh's levels of clusters asked of a worker of their own (`clusterLevels.worker.ts`), one at a time. A worker that fails
// leaves what it had to the page.
import { clusterLevels, type Clustered } from './clusterLevels';
import type { LevelsAsked, LevelsMade } from './clusterLevels.worker';

interface Waiting extends Omit<LevelsAsked, 'id'> {
  made(levels: Clustered | Promise<Clustered>): void;
  failed(error: Error): void;
}

const waiting = new Map<number, Waiting>();
let worker: Worker | null = null;
let last = 0, broken = false;

/** The worker given up on, and what it still owed made here. */
function giveUp(): void {
  broken = true;
  worker?.terminate();
  worker = null;
  for (const { positions, index, made } of waiting.values()) made(clusterLevels(positions, index));
  waiting.clear();
}

function theWorker(): Worker {
  if (worker) return worker;
  worker = new Worker(new URL('./clusterLevels.worker.ts', import.meta.url), { type: 'module', name: 'clusterLevels' });
  worker.onmessage = ({ data }: MessageEvent<LevelsMade>) => {
    const asked = waiting.get(data.id);
    waiting.delete(data.id);
    if (data.made) asked?.made(data.made);
    else asked?.failed(new Error(data.error));
    // (nothing left to cut: a worker kept holds its meshes' memory for as long as the page is open)
    if (!waiting.size) {
      worker?.terminate();
      worker = null;
    }
  };
  worker.onerror = (event) => {
    console.warn('clusters: the worker failed, made on the page', event.message);
    giveUp();
  };
  return worker;
}

/** `clusterLevels`, off the page where a worker will. */
export function clusterLevelsAside(positions: Float32Array, index: Uint32Array): Promise<Clustered> {
  if (broken || typeof Worker === 'undefined') return clusterLevels(positions, index);
  return new Promise((made, failed) => {
    const id = ++last;
    waiting.set(id, { positions, index, made, failed });
    theWorker().postMessage({ id, positions, index } satisfies LevelsAsked);
  });
}
