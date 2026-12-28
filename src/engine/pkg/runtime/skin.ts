import { delivery } from './delivery';

export interface SkinPart {
  place: number[];
  joint: number;
  map: Int32Array | null;
  position: Float32Array;
  normal: Float32Array;
  uv?: Float32Array;
  color?: Float32Array;
  joints?: Uint16Array;
  weights?: Float32Array;
  triangles?: ArrayLike<number>;
  mirrored: boolean;
  vCount: number;
  baseVertex: number;
}
export interface Batch { id: number; count: number; channels: number; parts: SkinPart[]; webgl: boolean }
export interface Streams {
  position: Float32Array;
  normal: Float32Array;
  uv: Float32Array;
  colour: Float32Array;
  skinIndex: Uint16Array;
  skinWeight: Float32Array;
  triangles: Uint16Array | Uint32Array;
  bounds: Float64Array;
}

let worker: Worker | undefined;
let disabled = false, serial = 0;
const jobs = new Map<number, (s?: Streams) => void>();

function stop(reason: string) {
  console.warn('Using local skin assembly', reason);
  worker?.terminate();
  worker = undefined;
  disabled = true;
  for (const done of jobs.values()) done();
  jobs.clear();
}

export function canAssemble(): boolean {
  return !disabled && typeof Worker !== 'undefined';
}

// Never transfer a source buffer. It may still belong to a visible mesh or a second shadow batch.
export function assemble(parts: SkinPart[], count: number, channels: number, webgl: boolean) {
  return new Promise<Streams | undefined>(resolve => {
    const id = ++serial;
    const timeout = setTimeout(() => stop('skin worker timed out'), 15000);
    jobs.set(id, result => { clearTimeout(timeout); resolve(result); });
    try {
      if (!worker) {
        worker = webgl
          ? new Worker(new URL('./skinGl.worker.ts', import.meta.url), { type: 'module' })
          : new Worker(new URL('./skin.worker.ts', import.meta.url), { type: 'module' });
        worker.onerror = event => { event.preventDefault(); stop(event.message); };
        worker.onmessageerror = () => stop('invalid skin worker reply');
        worker.onmessage = ({ data }: MessageEvent<{ id: number; streams?: Streams; error?: string }>) => {
          if (data.error) { stop(data.error); return; }
          delivery.rigJobs++;
          jobs.get(data.id)?.(data.streams);
          jobs.delete(data.id);
        };
      }
      worker.postMessage({ id, parts, count, channels, webgl } satisfies Batch);
    } catch (error) {
      stop(String(error));
    }
  });
}
