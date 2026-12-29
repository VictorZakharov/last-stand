import { delivery } from './delivery.ts';
import { assembledMesh, expectMesh, meshInput, type Loaded, type MeshInput, type Source } from './meshLoad.ts';

export interface SkinPart {
  place: number[];
  joint: number;
  map: Int32Array | null;
  position: Float32Array;
  normal: Float32Array;
  uv?: Float32Array;
  color?: Float32Array;
  joints?: Uint16Array | Float32Array;
  weights?: Float32Array;
  triangles?: ArrayLike<number>;
  mirrored: boolean;
  vCount: number;
  baseVertex: number;
}
type Request = { count: number; channels: number; parts: SkinPart[] } | { meshes: MeshInput[] };
export type Batch = { id: number } & Request;
interface Answer { id: number; streams?: Streams; uploads?: Loaded[]; error?: string }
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
const jobs = new Map<number, (answer?: Answer) => void>();

function stop(reason: string) {
  console.warn('Using local mesh preparation', reason);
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
function run(request: Request, webgl: boolean) {
  return new Promise<Answer | undefined>(resolve => {
    if (!canAssemble()) return resolve(undefined);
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
        worker.onmessage = ({ data }: MessageEvent<Answer>) => {
          if (data.error) { stop(data.error); return; }
          if (data.streams) delivery.rigJobs++;
          jobs.get(data.id)?.(data);
          jobs.delete(data.id);
        };
      }
      worker.postMessage({ id, ...request } satisfies Batch);
    } catch (error) {
      stop(String(error));
    }
  });
}

/** Pack the merged geometry before its streams leave the worker. No second trip for the upload. */
export async function assemble(parts: SkinPart[], count: number, channels: number, webgl: boolean) {
  const answer = await run({ parts, count, channels }, webgl);
  if (answer?.streams && answer.uploads?.length) {
    const { colour, ...streams } = answer.streams;
    assembledMesh({ ...streams, colour: channels ? colour : undefined, channels }, answer.uploads[0]);
  }
  return answer?.streams;
}

interface RequestMesh {
  source: Source & { onDispose?: (fn: () => void) => () => void };
  steps?: readonly number[];
}

/** Bound structured-clone work per turn. A generator can be resumed in spare time, awaited under
 *  a loading screen or cancelled. Only the caller's turn may publish a new device resource. */
export function* stageMeshes<T extends RequestMesh>(work: readonly T[], webgl: boolean,
    install: (item: T) => void): Generator<void | Promise<void>, void, undefined> {
  for (let start = 0; start < work.length && canAssemble();) {
    const meshes: MeshInput[] = [], batch = [];
    let vertices = 0;
    do {
      const item = work[start++];
      const input = meshInput(item.source, item.steps);
      if (!input) continue;
      meshes.push(input);
      vertices += input.position.length / 3;
      batch.push({ item, accept: expectMesh(item.source, input) });
    } while (start < work.length && batch.length < 32 && vertices < 16384);
    if (!batch.length) break;
    const dropped = new Set<Source>();
    const release = batch.map(({ item: { source } }) => source.onDispose?.(() => dropped.add(source)));
    let done = false, uploads: Loaded[] | undefined;
    try {
      const loaded = run({ meshes }, webgl).then(answer => { uploads = answer?.uploads; done = true; });
      while (!done) yield loaded;
      if (uploads?.length !== batch.length) return;
      for (let i = 0; i < batch.length; i++) {
        const { item, accept } = batch[i];
        if (dropped.has(item.source)) continue;
        // Never publish data from a cancelled generator. Release unused packets even if the caller
        // has already loaded a mesh or can share a previous mesh's vertices instead.
        const discard = accept(uploads[i]);
        try { install(item); } finally { discard(); }
        yield;
      }
    } finally {
      for (const off of release) off?.();
    }
  }
}
