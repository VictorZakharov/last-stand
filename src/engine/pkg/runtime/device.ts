// One ordered device queue for both backends. Resource commands always survive frame coalescing.
import type { Engine } from '../bulwark';
import { operations, pictureMark, type Operations, type Message } from './operations';
import type { Work, Reply, Frame } from './wire';
import { Preparation } from './preparation';

const reply = (message: Reply, transfers: Transferable[] = []) => self.postMessage(message, { transfer: transfers });
let surface: OffscreenCanvas;
let engine: Engine;
let device: Operations;
let links: () => number;
let gpu = false;
let failed = false;
let uploads = 0, longest = 0, operation = '';
let profile = false;

export function fail(error: unknown) {
  if (failed) return;
  failed = true;
  reply({ error: String(error) });
}

type Boot = (canvas: OffscreenCanvas) => Promise<{ engine: Engine; pending?: () => number }>;

async function start([width, height]: [number, number], boot: Boot) {
  surface = new OffscreenCanvas(width, height);
  const result = await boot(surface);
  engine = result.engine;
  links = result.pending ?? (() => 0);
  gpu = engine.backend() === 'webgpu';
  device = operations(engine);
  reply({ ready: true, names: engine.breakdown_names() });
}

function change({ op, args, expected }: Message) {
  if (op === 'resize' || op === 'resize_both') {
    const [w, h] = args as number[];
    if (surface.width !== w) surface.width = w;
    if (surface.height !== h) surface.height = h;
  }
  if (op === 'set_breakdown') profile = Boolean(args[0]);
  const apply = device[op] as (...values: unknown[]) => unknown;
  if (typeof expected === 'number' && (op === 'add_mesh' || op === 'add_packed_mesh' || op === 'add_mesh_sharing' ||
      op === 'add_texture' || op === 'add_material' || op === 'add_custom_material' || op === 'add_volume')) {
    engine.reserve_upload(expected);
  }
  const result = apply(...args);
  if (expected !== undefined && result !== expected) {
    throw new Error(`Bulwark ${op} returned ${String(result)}, expected ${expected}`);
  }
}

function draw({ serial, data, clear }: Frame) {
  const at = performance.now();
  if (gpu && clear) engine.draw_changes(...clear);
  else if (data && clear) engine.present(data, ...clear);
  else engine.render_over();
  const picture = surface.transferToImageBitmap();
  const recycle = data?.buffer as ArrayBuffer | undefined;
  reply({ serial, picture, recycle, elapsed: performance.now() - at, uploads, stats: engine.stats(),
    clock: engine.take_clock_times(), temporal: engine.temporal_resolved(), samples: engine.scene_samples(),
    scene: gpu ? { nodes: engine.nodes_drawn(), drawn: engine.pool_drawn(), held: engine.pool_held() } : undefined,
    blocks: engine.direct_blocks(), longest, operation,
    profile: profile ? { parts: engine.breakdown(), shaders: engine.breakdown_by_shader() } : undefined,
    asked: engine.asked_in_draw(), alive: [engine.particles_alive(0), engine.particles_alive(1)],
    moved: [engine.particles_moved(0), engine.particles_moved(1)], fill: engine.particles_fill(),
    kept: engine.particles_kept(), whole: engine.particles_whole_fill(), low: engine.low_cells_marked() },
    recycle ? [picture, recycle] : [picture]);
  uploads = longest = 0;
  operation = '';
}

const inbox: Exclude<Work, { init: unknown }>[] = [];
let running = false;
const breathe = () => new Promise<void>(resolve => setTimeout(resolve, 0));

const prepare = new Preparation();
const absolute = () => performance.timeOrigin + performance.now();
let wake: ReturnType<typeof setTimeout> | undefined;

function measured(message: Message) {
  const start = performance.now();
  change(message);
  const duration = performance.now() - start;
  if (duration > longest) { longest = duration; operation = message.op; }
}

function warm(force = false) {
  const at = performance.now();
  prepare.run(measured, absolute, force);
  uploads += performance.now() - at;
}

async function drain() {
  if (running || failed) return;
  running = true;
  if (wake !== undefined) { clearTimeout(wake); wake = undefined; }
  let at = performance.now();
  while (inbox.length && !failed) {
    const batch = inbox.shift()!;
    const trace = batch.frame?.trace;
    if (trace) pictureMark('render', trace, 'start');
    if (batch.frame) prepare.frame(batch.frame.deadline);
    for (const message of batch.changes) {
      if (!prepare.accept(message, measured)) measured(message);
      // Yield after a slice of large uploads, never reorder dependencies or present a partial frame.
      if (!batch.frame && !batch.barrier && !inbox.length && prepare.yieldUploads(performance.now() - at, absolute())) {
        uploads += performance.now() - at;
        await breathe();
        at = performance.now();
      }
    }
    uploads += performance.now() - at;
    // WebglAside keeps each draw and settles its program on first use. A frame must never
    // wait for other scenes' shaders. Only an explicit readiness barrier needs every link.
    if (batch.frame && !failed) draw(batch.frame);
    if (trace) pictureMark('render', trace, 'end');
    if (batch.barrier) {
      if (batch.barrier > 0) {
        warm(true);
        while (links() && !failed) await new Promise<void>(resolve => setTimeout(resolve, 4));
      }
      reply({ barrier: batch.barrier });
    }
    at = performance.now();
  }
  if (!failed && prepare.size) {
    warm();
    if (prepare.size) wake = setTimeout(() => void drain().catch(fail), 8);
  }
  running = false;
}

export function serve(boot: Boot) {
  self.onmessage = ({ data }: MessageEvent<Work>) => {
    if ('init' in data) void start(data.init, boot).catch(fail);
    else {
      inbox.push(data);
      void drain().catch(fail);
    }
  };
}
