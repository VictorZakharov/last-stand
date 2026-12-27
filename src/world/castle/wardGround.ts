import { Attribute, Geometry } from '../../engine/api/index.ts';
import type { Obstacle } from '../../types';
import { markRoom } from '../roomMarks';
import { earthworks, type EarthPiece } from './earthworks';
import type { PackedGround } from './wardGround.worker';
import { wardTurf } from './wardTurf';

// The seed pass can acknowledge startup before the obstacle list is ready.
const sowing = new WeakSet<Worker>();
let sower: Worker | undefined;
function groundWorker(): Worker {
  return new Worker(new URL('./wardGround.worker.ts', import.meta.url), { type: 'module' });
}

export function startTurf(): void {
  if (sower || !(navigator.hardwareConcurrency >= 6)) return;
  try {
    const worker = sower = groundWorker();
    const release = (): void => {
      if (sower === worker) { worker.terminate(); sower = undefined; }
    };
    worker.onerror = release;
    worker.onmessage = ({ data }) => {
      if (data === 'started') {
        sowing.add(worker);
        markRoom('castle', 'turf worker started');
      }
    };
    setTimeout(release, 10000);
    worker.postMessage('sow');
  } catch { sower?.terminate(); sower = undefined; }
}

/** Start now, join at the point the builder needs the meshes. Keep the stepped local recipe for the studio,
 *  low core counts, and a worker that failed or took too long. */
function aside<T, Packed>(enabled: boolean, input: Obstacle[] | null, local: () => Generator<void, T>, unpack: (data: Packed[]) => T) {
  let result: T | undefined;
  let joining: (() => void) | undefined;
  const pending = enabled && navigator.hardwareConcurrency >= 6 ? new Promise<void>((resolve) => {
    const worker = input && sower ? sower : groundWorker();
    if (input) sower = undefined;
    let startup: ReturnType<typeof setTimeout> | undefined;
    const done = (): void => {
      joining = undefined;
      clearTimeout(startup);
      clearTimeout(timer);
      worker.terminate();
      resolve();
    };
    const timer = setTimeout(done, 12000);
    // If Chrome hasn't even started the worker by the time we need its result, give it one
    // short grace period, then build in slices. Never interrupt an active job for this deadline.
    const job = input ? 'turf' : 'earth';
    if (!sowing.has(worker)) joining = () => {
      markRoom('castle', job + ' waiting for worker startup');
      startup = setTimeout(() => {
        markRoom('castle', job + ' local fallback');
        done();
      }, 250);
    };
    worker.onerror = worker.onmessageerror = done;
    worker.onmessage = ({ data }) => {
      if (data === 'started') {
        if (joining) markRoom('castle', job + ' worker started');
        joining = undefined;
        clearTimeout(startup);
        return;
      }
      try { result = unpack(data); } finally { done(); }
    };
    worker.postMessage(input);
  }).catch(() => undefined) : null;
  return function* (): Generator<void | PromiseLike<unknown>, T> {
    if (pending && !result) {
      joining?.();
      yield pending;
    }
    return result ?? (yield* local());
  };
}

function mesh({ attributes, index }: PackedGround): Geometry {
  const geometry = new Geometry();
  for (const { name, array, itemSize } of attributes) geometry.setAttribute(name, new Attribute(array, itemSize));
  geometry.setIndex(new Attribute(index, 1));
  return geometry;
}

export const earthAhead = (enabled: boolean) => aside(enabled, null, earthworks,
  (pieces: { material: EarthPiece['material']; geometry: PackedGround }[]) => pieces
    .map(({ material, geometry }) => ({ material, geometry: mesh(geometry) })));

export function turfAhead(enabled: boolean, obstacles: readonly Obstacle[]) {
  // The herb beds and the garden add obstacles after the turf has been sown. Freeze only the earlier footprints.
  const footprints = obstacles.map(({ x, z, r, h }) => ({ x, z, r, h }));
  return aside(enabled, footprints, () => wardTurf(footprints), (pieces: PackedGround[]) => pieces.map(mesh));
}
