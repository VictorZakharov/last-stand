// The page retains input and synchronous pose queries. There is at most one picture in
// transit and one waiting. Newer frames can supersede a waiting picture, never its uploads.
import type { Engine, Front } from '../bulwark';
import type { Frame, Result, Reply, Work } from './wire';
import { writes, pictureMark, type Enqueue, type Message } from './operations.ts';
import { claimUpload } from './meshLoad.ts';
import { resources } from './resources.ts';
import { resident } from './resident.ts';
import { delivery } from './delivery.ts';
import { work } from './schedule.ts';

export async function threaded(canvas: HTMLCanvasElement, front: Front, memory: WebAssembly.Memory, now = () => performance.now(),
  webgpu = false): Promise<Engine> {
  const viewer = canvas.getContext('bitmaprenderer');
  if (!viewer) throw new Error('No bitmap renderer');
  const worker = webgpu ? new Worker(new URL('./gpu.worker.ts', import.meta.url), { type: 'module' })
    : new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' });
  const inputs = new AbortController();
  const pending = new Map<number, { done: () => void; reject: (e: Error) => void }>();
  let barrier = 0;
  const deferred: number[] = [];
  let changes: Message[] = [], transfer: ArrayBuffer[] = [], queued = false;
  let flying: Frame | undefined, next: Frame | undefined;
  let beforeFrame = 0, beforeBuffers = 0;
  let last: Result | undefined;
  let names = '';
  let unused: ArrayBuffer | undefined;
  let input: number | undefined;
  let hidden = false;
  let clock: number[] = [];
  let booted = false;
  const send = (work: Work, buffers: Transferable[] = []) => worker.postMessage(work, buffers);

  function fail(why: string) {
    const error = new Error(why);
    for (const waiter of pending.values()) waiter.reject(error);
    pending.clear();
    inputs.abort();
    worker.terminate();
    work.reset();
    delivery.failed = why;
    delivery.active = false;
    if (booted) console.error(error);
  }

  const ready = new Promise<void>((done, reject) => pending.set(0, { done, reject }));
  const timeout = window.setTimeout(() => fail('Render worker did not start'), 30000);
  worker.onerror = event => fail(event.message || 'render worker failed');
  worker.onmessageerror = () => fail('invalid render worker message');
  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    if ('error' in data) { fail(data.error); return; }
    if ('ready' in data || 'barrier' in data) {
      if ('ready' in data) names = data.names;
      const id = 'barrier' in data ? data.barrier : 0;
      pending.get(id)?.done();
      pending.delete(id);
      return;
    }
    if (!flying || data.serial !== flying.serial) {
      data.picture.close();
      fail('render worker replied out of order');
      return;
    }
    const frame = flying;
    if (frame.trace) pictureMark('present', frame.trace, 'start');
    flying = undefined;
    last = data;
    work.pending = false;
    if (data.recycle) unused = data.recycle;
    for (const n of data.clock) clock.push(n);
    if (clock.length > 3072) clock = clock.slice(-3072);
    if (canvas.width === frame.width && canvas.height === frame.height) {
      viewer!.transferFromImageBitmap(data.picture);
      const at = now();
      work.deliveryMs = at - (frame.began ?? frame.started);
      delivery.shown++;
      delivery.observe?.({ serial: frame.serial, ms: at - frame.started, worker: data.elapsed, uploads: data.uploads,
        input: frame.input === undefined ? undefined : at - frame.input, bytes: frame.changed ?? data.recycle?.byteLength ?? 0,
        temporal: data.temporal, operation: data.operation, longest: data.longest, stats: data.stats, clock: data.clock });
    } else {
      data.picture.close();
      delivery.replaced++;
    }
    if (frame.trace) pictureMark('present', frame.trace, 'end');
    if (next) flush();
    while (deferred.length && !next) flush(deferred.shift());
  };

  send({ init: [canvas.width, canvas.height] });
  try { await ready; } finally { clearTimeout(timeout); }
  booted = delivery.active = true;
  delivery.failed = '';
  delivery.input = () => { input ??= now(); };
  for (const event of ['keydown', 'pointerdown', 'wheel']) {
    window.addEventListener(event, delivery.input, { capture: true, passive: true, signal: inputs.signal });
  }

  function flush(id?: number) {
    queued = false;
    if (delivery.failed) return;
    // A transition or loading barrier orders all preceding work, including the last waiting picture.
    if (flying && next) {
      if (id) deferred.push(id);
      return;
    }
    const frame = next;
    if (!frame && !changes.length && !id) return;
    if (frame) {
      flying = frame;
      next = undefined;
      // Mutations after submit (especially dropping and reusing a mesh id) belong after this
      // picture, even when its predecessor took longer than a frame to arrive.
      const later = changes.length > beforeFrame ? changes.splice(beforeFrame) : [];
      const buffers = transfer.length > beforeBuffers ? transfer.splice(beforeBuffers) : [];
      if (frame.data) transfer.push(frame.data.buffer as ArrayBuffer);
      send({ changes, frame }, transfer);
      changes = later;
      transfer = buffers;
    }
    if (changes.length || id) {
      send({ changes, barrier: id }, transfer);
      changes = [];
      transfer = [];
    }
  }

  function copy(value: unknown): unknown {
    if (value instanceof Float32Array || value instanceof Uint32Array || value instanceof Uint16Array
      || value instanceof Uint8Array || value instanceof Float64Array || value instanceof Int32Array) {
      const clone = value.slice();
      transfer.push(clone.buffer);
      return clone;
    }
    return Array.isArray(value) ? value.slice() : value;
  }
  const enqueue: Enqueue = (op, args, expected) => {
    // Only completed, single-use uploads own their input outright. All ordinary calls snapshot the page's views.
    if (op === 'add_packed_mesh' && args[0] instanceof Uint8Array && claimUpload(args[0])) {
      transfer.push(args[0].buffer as ArrayBuffer);
      changes.push({ op, args, expected });
    } else changes.push({ op, args: args.map(copy), expected });
    if (!queued) { queued = true; queueMicrotask(() => flush()); }
  };

  delivery.drain = async (pictureOnly = false) => {
    if (delivery.failed) throw new Error(delivery.failed);
    const id = pictureOnly ? -(++barrier) : ++barrier;
    const promise = new Promise<void>((done, reject) => pending.set(id, { done, reject }));
    const timer = window.setTimeout(() => fail('Render worker did not complete queued work'), 45000);
    try { flush(id); await promise; } finally { clearTimeout(timer); pending.delete(id); }
  };

  function packet(count: number, floats: number, hide: boolean, recycle = false) {
    const pointer = front.prepare(count, floats, hide);
    const n = front.prepared_len();
    const data = recycle && unused && unused.byteLength >= n * 4 && unused.byteLength <= n * 8
      ? new Float32Array(unused, 0, n) : new Float32Array(n);
    if (recycle) unused = undefined;
    data.set(new Float32Array(memory.buffer, pointer, n));
    return data;
  }

  const kept = webgpu ? resident(front, () => memory.buffer, enqueue, () => last) : null;

  function submit(started: number, data?: Float32Array, clear?: Frame['clear'], changed?: number) {
    if (delivery.failed) throw new Error(delivery.failed);
    const rows = front.take_panels();
    // Keep each patch in order even if a newer picture replaces this one before delivery.
    if (rows) {
      transfer.push(rows.buffer as ArrayBuffer);
      changes.push({ op: 'present_panels', args: [rows] });
    }
    // A pause can replace a pending scene with an overlay. Keep the pending scene beneath it.
    beforeFrame = changes.length;
    beforeBuffers = transfer.length;
    if (next) delivery.replaced++;
    work.pending = !!flying;
    next = { changed, deadline: work.deadline, serial: ++delivery.sent, started, input: next?.input ?? input,
      trace: delivery.trace || undefined, began: work.takeStart(),
      width: canvas.width, height: canvas.height, data: data ?? next?.data, clear: clear ?? next?.clear };
    input = undefined;
    flush();
  }

  const unsupported = (): never => { throw new Error('Synchronous GPU inspection needs the page renderer'); };
  const free = front.free.bind(front);
  const empty = new Float32Array(15);
  return Object.assign(front, writes(enqueue), resources(enqueue), {
    backend: () => webgpu ? 'webgpu' : 'webgl2', hdr: () => false, screen_hdr: () => false,
    hide_nodes(value: boolean) { hidden = value; },
    bake_lamp_face(layer: number, count: number, floats: number) {
      const face = packet(count, floats, true);
      transfer.push(face.buffer as ArrayBuffer);
      changes.push({ op: 'present_face', args: [layer, face] });
      if (!queued) { queued = true; queueMicrotask(() => flush()); }
    },
    render(count: number, floats: number, r: number, g: number, b: number) {
      const start = now();
      if (kept) {
        const bytes = kept.changes(count, floats, hidden);
        transfer.push(bytes.buffer as ArrayBuffer);
        changes.push({ op: 'apply_changes', args: [bytes] });
        submit(start, undefined, [r, g, b], bytes.byteLength);
      } else submit(start, packet(count, floats, hidden, true), [r, g, b]);
    },
    render_over() { submit(now()); },
    apply_changes: unsupported, draw_changes: unsupported, present_lights: unsupported,
    reserve_upload: unsupported, present: unsupported, present_face: unsupported, present_panels: unsupported, paint_pixels: unsupported,
    // The threaded WebGL renderer never records WebGPU bundles. Synchronous
    // upload counters would require a device round trip on this path.
    set_moving_reuse() {}, set_instance_mode() {}, command_counts: unsupported,
    stats: () => last?.stats ?? empty,
    direct_blocks: () => last?.blocks ?? 1, draws_direct: () => false,
    temporal_resolved: () => last?.temporal ?? false, scene_samples: () => last?.samples ?? 1,
    asked_in_draw: () => last?.asked ?? new Uint32Array(),
    low_cells_marked: () => last?.low ?? new Uint32Array(),
    take_clock_times() { const times = Float64Array.from(clock); clock = []; return times; },
    particles_alive: (i: number) => last?.alive[i] ?? 0, particles_moved: (i: number) => last?.moved[i] ?? 0,
    particles_fill: () => last?.fill ?? 0, particles_kept: () => last?.kept ?? 0,
    particles_whole_fill: () => last?.whole ?? 0,
    // WebGL has no pooled compute meshes, volume baking, HDR or wind canvas.
    add_clusters: () => false, add_packed_clusters: () => false,
    add_pulled: () => 0, bake_diffuse: () => false, bake_lights: () => 0,
    baking: () => false, bake_step: () => false, wind_field: unsupported,
    // Pipeline readiness is a worker barrier. CPU hits and input remain on Front.
    set_pipelines_aside() {}, keep: unsupported, kept: () => 0,
    drawn_records: unsupported, drawn_bones: unsupported, drawn_bodies: unsupported,
    drawn_by_mesh: unsupported, replay_tape: unsupported, render_replayed: unsupported,
    pool_held: () => new Float64Array(), pool_drawn: () => new Uint32Array(),
    take_seen: unsupported, seen_rows: unsupported,
    breakdown: () => last?.profile?.parts ?? new Float32Array(3),
    breakdown_by_shader: () => last?.profile?.shaders ?? new Float32Array(),
    breakdown_names: () => names,
    ...kept?.methods,
    free() {
      work.reset();
      delivery.active = false;
      delivery.input = delivery.drain = null;
      for (const waiter of pending.values()) waiter.reject(new Error('renderer closed'));
      pending.clear();
      worker.terminate();
      inputs.abort();
      free();
    },
  });
}
