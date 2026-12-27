// Changes tried on the page before its own scripts run (tools/stalls `--variants`), to A/B a cause of the stalls
// without a build of its own. Each script is serialized into the page, so it can use nothing from here but its
// argument.

/** A returning Mage on a new build. A normal reload already has the first visit's programs in Chrome's cache. */
function returningMage() {
  document.cookie = 'last-stand-class=mage; path=/';
}

/** The first answer from each worker, timed from construction. Allows a boot to tell the wait for
 * a hero's geometry from the wait for the driver's pipelines. Read with --read window.__workers. */
function workerTimes() {
  const workers = window.__workers = [];
  window.Worker = class extends Worker {
    constructor(url, options) {
      const start = performance.now();
      super(url, options);
      const job = { script: String(url).split('/').pop(), start };
      workers.push(job);
      this.addEventListener('message', () => { job.end = performance.now(); }, { once: true });
    }
  };
}

/** WebGL2 program waits, from link to the driver's answer. The reads here are the game's own, never an
 * extra status query that could itself stall the page. Read with --read "window.__links". */
function linksTold() {
  const proto = WebGL2RenderingContext.prototype;
  const link = proto.linkProgram;
  const check = proto.getProgramParameter;
  const pending = new WeakMap();
  const source = proto.shaderSource;
  const attach = proto.attachShader;
  const sources = new Map();
  const shaders = new WeakMap();
  const programs = new WeakMap();
  proto.shaderSource = function (shader, code) {
    if (!sources.has(code)) sources.set(code, sources.size);
    shaders.set(shader, { id: sources.get(code), chars: code.length });
    return source.call(this, shader, code);
  };
  proto.attachShader = function (program, shader) {
    const pair = programs.get(program) ?? [];
    pair.push(shaders.get(shader));
    programs.set(program, pair);
    return attach.call(this, program, shader);
  };
  const links = window.__links = [];
  proto.linkProgram = function (program) {
    pending.set(program, { start: performance.now(), polls: 0, shaders: programs.get(program) });
    return link.call(this, program);
  };
  proto.getProgramParameter = function (program, name) {
    const start = performance.now();
    const value = check.call(this, program, name);
    const entry = pending.get(program);
    if (entry && name === this.LINK_STATUS) {
      const end = performance.now();
      links.push({ ...entry, ms: end - entry.start, blocked: end - start, ok: value });
      pending.delete(program);
    } else if (entry && name === 0x91b1) { // COMPLETION_STATUS_KHR
      entry.polls++;
    }
    return value;
  };
}

/** The engine called from inside one of its own calls, once, some way into the boot: what a boot's check for page
 *  errors must catch (a WebGL2 link that let the page run on had the engine borrowed the same way). The engine's own
 *  refusal is thrown apart from the frame it came in, which goes on. */
function engineReentered(calls) {
  const reenterIn = (proto, name) => {
    const own = proto?.[name];
    if (!own) return;
    let left = calls;
    proto[name] = function (...rest) {
      const engine = window.__rust?.bridge?.handle;
      if (engine && left > 0 && --left === 0) {
        try {
          engine.backend();
        } catch (error) {
          setTimeout(() => { throw error; });
        }
      }
      return own.apply(this, rest);
    };
  };
  reenterIn(globalThis.WebGL2RenderingContext?.prototype, 'bindFramebuffer');
  reenterIn(globalThis.GPUQueue?.prototype, 'submit');
}

/** None: the page as it is. */
function base() {}

/** The stylesheet `css` added after the page's own, as soon as it has a head. */
function styled(css) {
  const add = () => {
    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
  };
  addEventListener('DOMContentLoaded', add);
}

/**
 * Every 2D canvas drawn on the CPU (`willReadFrequently`), never by the GPU process's Skia: a canvas drawn on the GPU
 * builds a Skia program for each new kind of drawing (a shadow's blur, a gradient), and building one holds up the
 * GPU process, the game's WebGL with it.
 */
function cpuCanvas() {
  const getContext = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function (kind, options) {
    if (kind !== '2d') return getContext.call(this, kind, options);
    return getContext.call(this, kind, { ...options, willReadFrequently: true });
  };
}

/**
 * `Math.random` drawn from one seed (mulberry32), so every page rolls alike: a fresh profile's gear is rolled, and
 * two URLs' heroes in one A/B wore different gear, a different count of draws (WebGPU's draws
 *  merged, `drawAsOne`, since taken out).
 */
function seeded(seed) {
  let state = seed >>> 0;
  Math.random = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Every WebGPU shader new to the graphics driver's own cache, as on a player's first load of a new build: each
 * `0.5` in its source is written with `digits` after it (0.5000001234), so its code differs by nothing the eye
 * sees and the driver has compiled none of it. A fresh profile empties Chrome's caches alone: the driver keeps
 * its own for chrome.exe across profiles (NVIDIA's DXCache), so a build booted here once boots warm ever after,
 * where the player who loaded it first waited 48 s (report BM6R-CTRB; this tool's boot of the same build after
 * it: 13.8 s).
 */
function newShaders(digits) {
  const device = globalThis.GPUDevice?.prototype;
  if (!device) return;
  const make = device.createShaderModule;
  device.createShaderModule = function (descriptor) {
    const code = String(descriptor.code).replace(/(?<![\w.])0\.5(?![\d.eE])/g, `0.5000001${digits}`);
    // (read back with `--read "window.__newShaders"`: how many shaders were made, and how many of them differ)
    const count = (globalThis.__newShaders ??= { made: 0, changed: 0 });
    count.made++;
    if (code !== descriptor.code) count.changed++;
    return make.call(this, { ...descriptor, code });
  };
}

/**
 * WebGL without KHR_parallel_shader_compile, as some GPUs and browsers give it: three takes every program as linked at
 * once, and the first read of one links it there, the page waiting (from play, a low-end laptop's join froze its tab,
 * "Chrome offers to kill the tab").
 */
function noParallelCompile() {
  const NAME = 'KHR_parallel_shader_compile';
  for (const gl of [WebGLRenderingContext, WebGL2RenderingContext]) {
    const getExtension = gl.prototype.getExtension;
    gl.prototype.getExtension = function (name) {
      return name === NAME ? null : getExtension.call(this, name);
    };
    const supported = gl.prototype.getSupportedExtensions;
    gl.prototype.getSupportedExtensions = function () {
      return (supported.call(this) ?? []).filter((name) => name !== NAME);
    };
  }
}

/**
 * `count` render pipelines of the page's first WebGPU device made at once (`createRenderPipeline`) as the lobby shows
 * (its loading screen `done`, or gone), each of a shader no cache holds (its constant this visit's own, its body
 * long enough to take its compiler milliseconds), compiled whole in the GPU process's main thread as a draw's would
 * be: the canary of `--most-built`. The page's own requests made at once instead came back from Dawn's cache in under
 * a millisecond, and every one made so held the boot for over ten minutes.
 */
function plantBuilt(count) {
  const adapter = globalThis.GPUAdapter?.prototype;
  if (!adapter) return;
  const requestDevice = adapter.requestDevice;
  let first = null;
  adapter.requestDevice = async function (...rest) {
    const device = await requestDevice.apply(this, rest);
    first ??= device;
    return device;
  };
  const lines = Array.from({ length: 400 }, (_, i) => `  v = sin(v * 1.0001 + ${i}.5) * cos(v - ${i}.25);`);
  const plant = (device, seed) => {
    const code = [
      '@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {',
      '  return vec4f(f32(i), 0.0, 0.0, 1.0);',
      '}',
      '@fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f {',
      `  var v = p.x * ${seed};`,
      ...lines,
      '  return vec4f(v);',
      '}',
    ].join('\n');
    const module = device.createShaderModule({ code });
    device.createRenderPipeline({
      layout: 'auto',
      vertex: { module, entryPoint: 'vs' },
      fragment: { module, entryPoint: 'fs', targets: [{ format: 'bgra8unorm' }] },
    });
  };
  const watch = setInterval(() => {
    const loading = document.getElementById('loading');
    if (!first || (loading && !loading.classList.contains('done'))) return;
    clearInterval(watch);
    for (let i = 0; i < count; i++) plant(first, `${Math.random() + 1}`);
  }, 100);
}

/**
 * Each render pipeline the page makes at once (`createRenderPipeline`, compiled whole in the GPU process's main
 * thread) once the lobby shows, recorded with its label, its time and the calls that asked for it, read back with
 * `--read "window.__builtAtOnce"`: the trace's `--most-built` says when one was compiled, this who asked.
 */
function builtAtOnceTold() {
  const device = globalThis.GPUDevice?.prototype;
  if (!device) return;
  const told = [];
  globalThis.__builtAtOnce = told;
  const make = device.createRenderPipeline;
  device.createRenderPipeline = function (descriptor) {
    const loading = document.getElementById('loading');
    if (!loading || loading.classList.contains('done')) {
      const stack = String(new Error().stack).split('\n').slice(2, 14).map((line) => line.trim());
      told.push({ at: Math.round(performance.now()), label: descriptor?.label ?? null, stack });
    }
    return make.call(this, descriptor);
  };
}

/**
 * What the page makes at once while the loading screen is up (`createRenderPipeline`, `createComputePipeline`: each
 * compiled whole on the GPU process's main thread, the compositor drawing nothing meanwhile), with its label, its
 * time and the calls that asked for it: `--variants madeUnderLoadingTold --read "window.__madeUnderLoading"`. The
 * film's still frames say a pipeline was made there; this says which.
 */
function madeUnderLoadingTold() {
  const device = globalThis.GPUDevice?.prototype;
  if (!device) return;
  const told = [];
  globalThis.__madeUnderLoading = told;
  for (const way of ['createRenderPipeline', 'createComputePipeline']) {
    const make = device[way];
    device[way] = function (descriptor) {
      const loading = document.getElementById('loading');
      if (loading && !loading.classList.contains('done')) {
        const stack = String(new Error().stack).split('\n').slice(2, 10).map((line) => line.trim());
        told.push({ at: Math.round(performance.now()), way, label: descriptor?.label ?? null, stack });
      }
      return make.call(this, descriptor);
    };
  }
}

/**
 * What the page sends the GPU's process while the loading screen is up (`writeBuffer`, `writeTexture`,
 * `copyExternalImageToTexture`, buffers mapped at creation), summed by the tenth of a second it was sent in and the
 * page's function that sent it: `--variants writesTold --read "window.__writesUnderLoading"`. A still frame of the
 * film whose GPU process's main thread was busy with the page's commands (`DawnCommands`) is what was sent then.
 */
function writesTold() {
  const queue = globalThis.GPUQueue?.prototype;
  const device = globalThis.GPUDevice?.prototype;
  if (!queue || !device) return;
  const sums = new Map();
  globalThis.__writesUnderLoading = sums;
  const caller = () => {
    // (deep enough to get past the engine's frames: ten, the default, are all its glue's)
    const limit = Error.stackTraceLimit;
    Error.stackTraceLimit = 40;
    const lines = String(new Error().stack).split('\n').slice(1);
    Error.stackTraceLimit = limit;
    const game = lines.find((line) => !/bulwark|<anonymous>|wasm/.test(line)) ?? lines[0] ?? '';
    return game.trim().replace(/^at /, '').replace(/\(?https?:\/\/[^/]+\/(assets\/)?/, '').slice(0, 80);
  };
  const add = (way, bytes) => {
    const loading = document.getElementById('loading');
    if (!loading || loading.classList.contains('done')) return;
    const key = `${Math.floor(performance.now() / 100) / 10} ${way} ${caller()}`;
    const sum = sums.get(key) ?? { calls: 0, bytes: 0 };
    sum.calls++;
    sum.bytes += bytes;
    sums.set(key, sum);
  };
  const sizeOf = (data, size) => (typeof size === 'number' ? size : data?.byteLength ?? 0);
  const writeBuffer = queue.writeBuffer;
  queue.writeBuffer = function (buffer, offset, data, dataOffset, size) {
    add('writeBuffer', sizeOf(data, size));
    return writeBuffer.call(this, buffer, offset, data, dataOffset, size);
  };
  const writeTexture = queue.writeTexture;
  queue.writeTexture = function (destination, data, layout, size) {
    add('writeTexture', data?.byteLength ?? 0);
    return writeTexture.call(this, destination, data, layout, size);
  };
  const copyImage = queue.copyExternalImageToTexture;
  // (each picture copied, by its size, and how many of the copies were of a picture copied before)
  const pictures = new WeakSet();
  const sizes = new Map();
  let again = 0;
  let againBytes = 0;
  const largest = () => [...sizes].sort((a, b) => b[1] - a[1]).slice(0, 12);
  globalThis.__picturesRead = () => ({ again, againBytes, sizes: largest() });
  queue.copyExternalImageToTexture = function (source, destination, size) {
    const [width, height] = Array.isArray(size) ? size : [size.width, size.height];
    add('copyExternalImage', width * (height ?? 1) * 4);
    const picture = source?.source;
    const loading = document.getElementById('loading');
    if (!loading || loading.classList.contains('done')) return copyImage.call(this, source, destination, size);
    if (picture && typeof picture === 'object') {
      if (pictures.has(picture)) {
        again++;
        againBytes += width * (height ?? 1) * 4;
      }
      pictures.add(picture);
    }
    const kind = `${width}x${height} ${picture?.constructor?.name ?? 'unknown'}`;
    sizes.set(kind, (sizes.get(kind) ?? 0) + 1);
    return copyImage.call(this, source, destination, size);
  };
  const createBuffer = device.createBuffer;
  device.createBuffer = function (descriptor) {
    if (descriptor?.mappedAtCreation) add('mappedAtCreation', descriptor.size);
    return createBuffer.call(this, descriptor);
  };
  globalThis.__writesRead = () => [...sums].map(([key, sum]) => `${key}: ${sum.calls} calls, ${sum.bytes} bytes`);
}

/**
 * What the page drew on its 2D canvases under the loading screen, by tenth of a second, the canvas's size and the
 * game's function that drew: the calls, and their pixels where a call names them (a picture drawn or put, a rect
 * filled). A first visit's still frames held by `RendererMainThread` (Chrome rastering the page's canvas work on
 * its GPU's process, 184 to 444 ms) are named by the tenths they fall in: the maps' `putImageData` were not them.
 */
function canvasesTold() {
  const context = globalThis.CanvasRenderingContext2D?.prototype;
  if (!context) return;
  const sums = new Map();
  const caller = () => {
    const limit = Error.stackTraceLimit;
    Error.stackTraceLimit = 12;
    const lines = String(new Error().stack).split('\n').slice(2);
    Error.stackTraceLimit = limit;
    const game = lines.find((line) => !/canvasesTold|<anonymous>/.test(line)) ?? lines[0] ?? '';
    return game.trim().replace(/^at /, '').replace(/\(?https?:\/\/[^/]+\/(assets\/)?/, '').slice(0, 80);
  };
  const add = (canvas, way, pixels) => {
    const loading = document.getElementById('loading');
    if (!loading || loading.classList.contains('done')) return;
    const size = canvas ? `${canvas.width}x${canvas.height}` : '?';
    const key = `${Math.floor(performance.now() / 100) / 10} ${size} ${way} ${caller()}`;
    const sum = sums.get(key) ?? { calls: 0, pixels: 0 };
    sum.calls++;
    sum.pixels += pixels;
    sums.set(key, sum);
  };
  const DRAWS = ['fill', 'stroke', 'fillText', 'strokeText', 'clearRect', 'strokeRect', 'clip'];
  for (const name of DRAWS) {
    const own = context[name];
    if (typeof own !== 'function') continue;
    context[name] = function (...args) {
      add(this.canvas, name, 0);
      return own.apply(this, args);
    };
  }
  const fillRect = context.fillRect;
  context.fillRect = function (x, y, width, height) {
    add(this.canvas, 'fillRect', Math.abs(width * height) || 0);
    return fillRect.call(this, x, y, width, height);
  };
  const drawImage = context.drawImage;
  context.drawImage = function (image, ...args) {
    const drawn = args.length >= 4 ? args[args.length - 2] * args[args.length - 1]
      : (image?.width ?? 0) * (image?.height ?? 0);
    add(this.canvas, 'drawImage', Math.abs(drawn) || 0);
    return drawImage.call(this, image, ...args);
  };
  const putImageData = context.putImageData;
  context.putImageData = function (data, ...args) {
    add(this.canvas, 'putImageData', (data?.width ?? 0) * (data?.height ?? 0));
    return putImageData.call(this, data, ...args);
  };
  const getImageData = context.getImageData;
  context.getImageData = function (x, y, width, height, ...rest) {
    add(this.canvas, 'getImageData', Math.abs(width * height) || 0);
    return getImageData.call(this, x, y, width, height, ...rest);
  };
  const line = ([key, sum]) => `${key}: ${sum.calls} calls${sum.pixels ? `, ${sum.pixels} px` : ''}`;
  globalThis.__canvasesRead = () => [...sums].map(line);
}

/**
 * Each submit of the page's to a GPU queue timed on the GPU, from the loading screen to 5 s after it's gone, and the
 * passes in each that took the GPU longest, by their pipelines' labels with their draws and dispatches:
 * `--variants submitsTold --read "window.__submitsRead()"`, and every submit in that time, its passes and draws
 * counted, by `window.__submitsLog()`: a still frame of the GPU's process in `Queue::Submit`, which records the
 * submit's commands for the GPU there, is matched to the submits sent just before it. A still frame of the
 * compositor's whose `Queue::Submit` waited on a fence is the GPU itself busy, and the trace can't say with what;
 * this does.
 *
 * Each pass that has no timestamps of its own is given some (the device asked for with `timestamp-query`), read back
 * as its submit is done: the GPU's own clock. The time the page hears a submit is done is stretched by whatever holds
 * the page's thread or the GPU's process, and read so, three's map levels seemed to take 342 ms. A submit is listed
 * when its passes took `SLOW_GPU_MS` of the GPU's time, or it was heard back `SLOW_HEARD_MS` after the last.
 * The engine's frame clock times two of a frame's passes itself: those are left out of the sums (said as passes
 * untimed), as are an encoder's past its `QUERIES_MOST`.
 */
function submitsTold() {
  const SLOW_GPU_MS = 8;
  const SLOW_HEARD_MS = 30;
  /** the most of a command encoder's passes timed: two queries each */
  const QUERIES_MOST = 1024;
  const encoderProto = globalThis.GPUCommandEncoder?.prototype;
  const queueProto = globalThis.GPUQueue?.prototype;
  const deviceProto = globalThis.GPUDevice?.prototype;
  const adapterProto = globalThis.GPUAdapter?.prototype;
  if (!encoderProto || !queueProto || !deviceProto || !adapterProto) return;
  const slow = [];
  const log = [];
  let goneAt = Infinity;
  let lastHeard = 0;
  globalThis.__submitsRead = () => slow;
  globalThis.__submitsLog = () => log;
  const watching = () => {
    const loading = document.getElementById('loading');
    if (loading && loading.classList.contains('done') && goneAt === Infinity) goneAt = performance.now();
    return performance.now() < goneAt + 5000;
  };

  // (the clock asked for wherever the adapter has one)
  const requestDevice = adapterProto.requestDevice;
  adapterProto.requestDevice = function (descriptor = {}) {
    const wanted = [...(descriptor.requiredFeatures ?? [])];
    if (this.features.has('timestamp-query') && !wanted.includes('timestamp-query')) wanted.push('timestamp-query');
    return requestDevice.call(this, { ...descriptor, requiredFeatures: wanted });
  };
  const deviceOf = new WeakMap();
  const createEncoder = deviceProto.createCommandEncoder;
  deviceProto.createCommandEncoder = function (descriptor) {
    const encoder = createEncoder.call(this, descriptor);
    if (this.features.has('timestamp-query')) deviceOf.set(encoder, this);
    return encoder;
  };

  // (each encoder's timed passes: a query set of its own, and what each pass drew)
  const clocks = new WeakMap();
  const clockOf = (encoder) => {
    const device = deviceOf.get(encoder);
    if (!device) return null;
    let clock = clocks.get(encoder);
    if (!clock) {
      const set = device.createQuerySet({ type: 'timestamp', count: QUERIES_MOST });
      clock = { device, set, passes: [], untimed: 0 };
      clocks.set(encoder, clock);
    }
    return clock;
  };
  /** The pass's descriptor with timestamps of ours, unless it has its own or the encoder's are all used. */
  const timed = (encoder, descriptor, pass) => {
    if (!watching()) return descriptor;
    const clock = clockOf(encoder);
    if (!clock) return descriptor;
    if (descriptor?.timestampWrites || clock.passes.length * 2 >= QUERIES_MOST) {
      clock.untimed++;
      return descriptor;
    }
    const at = clock.passes.length * 2;
    clock.passes.push(pass);
    const timestampWrites = { querySet: clock.set, beginningOfPassWriteIndex: at, endOfPassWriteIndex: at + 1 };
    return { ...descriptor, timestampWrites };
  };

  // (a pipeline's label, or a stand-in's request's: the engine's pipelines compiled aside are stand-ins with none,
  // `StandIn` in src/engine/pipelinesAside.ts)
  const labelOf = (chosen) => chosen?.label || chosen?.descriptor?.label || chosen?.real?.label || '(unlabelled)';
  /** The pass's draws and dispatches counted by the pipeline they drew with, into `pass.calls`. */
  const watchPass = (real, pass) => {
    let pipeline = '(none)';
    const setPipeline = real.setPipeline;
    real.setPipeline = function (chosen) {
      pipeline = labelOf(chosen);
      return setPipeline.call(this, chosen);
    };
    for (const name of ['draw', 'drawIndexed', 'drawIndirect', 'drawIndexedIndirect', 'dispatchWorkgroups',
      'dispatchWorkgroupsIndirect']) {
      const call = real[name];
      if (typeof call !== 'function') continue;
      real[name] = function (...args) {
        pass.calls.set(pipeline, (pass.calls.get(pipeline) ?? 0) + 1);
        return call.apply(this, args);
      };
    }
    return real;
  };
  /** every pass of each encoder, timed or not */
  const encoderPasses = new WeakMap();
  const begin = (kind, original) => function (descriptor) {
    const pass = { name: `${kind} ${descriptor?.label || '(pass)'}`, calls: new Map() };
    const list = encoderPasses.get(this) ?? [];
    encoderPasses.set(this, list);
    list.push(pass);
    return watchPass(original.call(this, timed(this, descriptor, pass)), pass);
  };
  encoderProto.beginRenderPass = begin('render', encoderProto.beginRenderPass);
  encoderProto.beginComputePass = begin('compute', encoderProto.beginComputePass);

  // (the queries resolved and copied where they can be read, as the encoder is finished)
  const finished = new WeakMap();
  const finish = encoderProto.finish;
  encoderProto.finish = function (descriptor) {
    const clock = clocks.get(this);
    let read = null;
    if (clock && clock.passes.length) {
      const bytes = clock.passes.length * 2 * 8;
      const usage = globalThis.GPUBufferUsage;
      const resolved = clock.device.createBuffer({ size: bytes, usage: usage.QUERY_RESOLVE | usage.COPY_SRC });
      read = clock.device.createBuffer({ size: bytes, usage: usage.COPY_DST | usage.MAP_READ });
      this.resolveQuerySet(clock.set, 0, clock.passes.length * 2, resolved, 0);
      this.copyBufferToBuffer(resolved, 0, read, 0, bytes);
      clock.resolved = resolved;
    }
    const buffer = finish.call(this, descriptor);
    finished.set(buffer, { passes: encoderPasses.get(this) ?? [], clock, read });
    return buffer;
  };

  /** Each timed pass's time on the GPU (ms), read from its submit's queries, the buffers let go after. */
  const readClock = async (record) => {
    if (!record.read) return;
    await record.read.mapAsync(globalThis.GPUMapMode.READ);
    const stamps = new BigUint64Array(record.read.getMappedRange());
    record.clock.passes.forEach((pass, at) => {
      const span = stamps[at * 2 + 1] - stamps[at * 2];
      pass.ms = span > 0n ? Number(span) / 1e6 : 0;
    });
    record.read.unmap();
    record.read.destroy();
    record.clock.resolved.destroy();
    record.clock.set.destroy();
  };
  /** A submit's passes summed by what they drew with, the GPU's longest first. */
  const describe = (records) => {
    const sums = new Map();
    for (const record of records) {
      for (const pass of record.passes) {
        const pipelines = [...pass.calls.keys()].join('+') || '(no draws)';
        const key = `${pass.name}/${pipelines}`;
        const sum = sums.get(key) ?? { ms: 0, count: 0 };
        sum.ms += pass.ms ?? 0;
        sum.count++;
        sums.set(key, sum);
      }
    }
    const longest = [...sums].sort((a, b) => b[1].ms - a[1].ms).slice(0, 10);
    return longest.map(([key, sum]) => `${key} x${sum.count} ${sum.ms.toFixed(1)} ms`).join(', ');
  };

  /** A submit's passes and draws counted, and its passes' labels, the most first. */
  const countsOf = (records) => {
    const passes = records.flatMap((record) => record.passes);
    const drawsOf = (pass) => [...pass.calls.values()].reduce((sum, count) => sum + count, 0);
    const draws = passes.reduce((sum, pass) => sum + drawsOf(pass), 0);
    const byName = new Map();
    for (const pass of passes) byName.set(pass.name, (byName.get(pass.name) ?? 0) + 1);
    const most = [...byName].sort((a, b) => b[1] - a[1]).slice(0, 4);
    const names = most.map(([name, count]) => `${name} x${count}`).join(', ');
    return `${passes.length} passes, ${draws} draws: ${names}`;
  };
  /** A submit's command buffer's passes' time on the GPU, ms. */
  const gpuOf = (record) => record.passes.reduce((sum, pass) => sum + (pass.ms ?? 0), 0);

  const submit = queueProto.submit;
  queueProto.submit = function (commandBuffers) {
    const result = submit.call(this, commandBuffers);
    if (!watching()) return result;
    const sent = performance.now();
    const records = [...commandBuffers].map((buffer) => finished.get(buffer)).filter(Boolean);
    log.push(`${(sent / 1000).toFixed(3)} s: ${countsOf(records)}`);
    this.onSubmittedWorkDone().then(async () => {
      const heard = performance.now() - Math.max(sent, lastHeard);
      lastHeard = performance.now();
      await Promise.all(records.map(readClock));
      const gpu = records.reduce((all, record) => all + gpuOf(record), 0);
      if (gpu < SLOW_GPU_MS && heard < SLOW_HEARD_MS) return;
      const untimed = records.reduce((all, record) => all + (record.clock?.untimed ?? 0), 0);
      const left = untimed ? ` (${untimed} passes untimed)` : '';
      const when = `${(sent / 1000).toFixed(2)} s`;
      const times = `${gpu.toFixed(1)} ms on the GPU, heard ${heard.toFixed(0)} ms on${left}`;
      slow.push(`${when}: ${times}: ${describe(records)}`);
    });
    return result;
  };
}

/**
 * Every pipeline the page asks for after the loading screen, made at once or aside (`createRenderPipelineAsync`,
 * `createComputePipeline`...), with its label, whether aside, and when (`window.__builtAfter`): a frame held up
 * by Dawn's workers compiling, with no pipeline made at once in it (`builtAtOnceTold`), is one made aside that a
 * draw waited for. Read those with `--read window.__builtAfter`. While loading, time each async compile
 * instead (`--read window.__builtDuring`), so a wait for 26 pipelines says which one finished last.
 */
function builtAsideTold() {
  const device = globalThis.GPUDevice?.prototype;
  if (!device) return;
  const told = [];
  globalThis.__builtAfter = told;
  const during = globalThis.__builtDuring = [];
  const ways = ['createRenderPipeline', 'createRenderPipelineAsync', 'createComputePipeline',
    'createComputePipelineAsync', 'createShaderModule'];
  for (const way of ways) {
    const make = device[way];
    if (!make) continue;
    device[way] = function (descriptor) {
      const loading = document.getElementById('loading');
      if (!loading || loading.classList.contains('done')) {
        const stack = String(new Error().stack).split('\n').slice(2, 8).map((line) => line.trim());
        told.push({ at: Math.round(performance.now()), way, label: descriptor?.label ?? null, stack });
      } else if (way.endsWith('Async')) {
        const { label, vertex, fragment, multisample } = descriptor;
        const item = { at: Math.round(performance.now()), label, shader: vertex?.module.label,
          vertex: vertex?.entryPoint, entry: fragment?.entryPoint, constants: fragment?.constants,
          samples: multisample?.count, cull: descriptor.primitive?.cullMode,
          depth: descriptor.depthStencil?.depthCompare, end: null };
        during.push(item);
        const asked = make.call(this, descriptor);
        asked.then(() => { item.end = Math.round(performance.now()); }, () => { item.refused = true; });
        return asked;
      }
      return make.call(this, descriptor);
    };
  }
}

/** every part of the stash's glow that loops: main's the glow and its pseudo-elements, #269's spans within it */
const GLOW_PARTS = '.slot-glow, .slot-glow *, .slot-glow::before, .slot-glow::after';

/**
 * The page booted at a quality level the player chose (the `last-stand-quality` cookie, src/core/quality.ts), set
 * before the page's scripts read it: two variants boot one build at two levels, what a level costs the boot.
 */
function quality(level) {
  document.cookie = `last-stand-quality=${level}; path=/; max-age=31536000`;
}

/** What's new the pause menu's tab kept from a visit before (`--scenario news`): its first opening, by Esc, is on
 *  that tab, laid out while the menu was hidden. */
function newsKept() {
  document.cookie = 'last-stand-pause-tab=news; path=/; max-age=31536000';
}

/** The parts of a variant as the command line names it: `a+b` is `a` and `b` applied together, in turn. */
export const partsOf = (name) => name.split('+');

/**
 * The stylesheet a variant adds, its parts' together, or null if a part does more than add one. A variant that only
 * adds styles can be put on a page and taken off again as it runs (`--rounds`, `page.mjs` `useStyle`).
 */
export function liveCss(name) {
  const parts = partsOf(name).map((part) => VARIANTS[part]);
  if (parts.some((variant) => variant.script !== styled && variant.script !== base)) return null;
  return parts
    .filter((variant) => variant.script === styled)
    .map((variant) => variant.arg)
    .join('\n');
}

/** The variants by name: each a script run before the page's own, and its argument. Hovering an item: its tooltip
 *  on a layer of its own (moved every mouse move by its `left` and `top`), none at all, its cards without their
 *  blurred shadow, the slot hovered without its brightening filter, and the stash's items that fit its slot lit
 *  without their glow's looping animations (#267). */
export const VARIANTS = {
  base: { script: base },
  // (the loading screen's exit split in two, filmed apart with --film-logo: its particles alone where the lobby logo
  // is, the logo hidden; the logo alone as it's uncovered, the particles' canvas hidden)
  noLobbyLogo: { script: styled, arg: '#menu .logo-art svg { visibility: hidden !important; }' },
  noWind: { script: styled, arg: 'body > canvas[style*="z-index: 101"] { visibility: hidden !important; }' },
  // (the loading screen without its smoke: the layers that took most of a phone's memory for tiles, `--gpu-memory`)
  noSmoke: { script: styled, arg: '#loading .ld-smoke { display: none !important; }' },
  // (the lobby's panels at their own size, not zoomed with the UI's scale: the logo's SVG laid out as its snapshot is)
  noPanelZoom: { script: styled, arg: '#menu .panel { zoom: 1 !important; }' },
  // (the village's map folding away a stall's cause, told apart in `walks`: the minimap coming back beside it, turned
  // with the camera; the hero's mark on the map, turned the way he faces)
  noMinimap: { script: styled, arg: '#minimap-wrap { display: none !important; }' },
  // (the HUD's status row over the health bar taken out: what its first icons' raster costs a fight, --scenario status)
  noStatusRow: { script: styled, arg: '#buffs { display: none !important; }' },
  // (the wave's banner taken out: its fade as a run's first seconds end)
  noBanner: { script: styled, arg: '#banner { display: none !important; }' },
  // (the skill bar hidden: its slots' cooldowns and lit looks as a skill is first cast in a fight)
  noHotbar: { script: styled, arg: '#hotbar { visibility: hidden !important; }' },
  // (the run's objectives and unbanked spoils under the minimap taken out: their first change in a fight)
  noObjectives: { script: styled, arg: '#hud .objectives, #spoils { display: none !important; }' },
  // (three's canvas over the engine's composited from the start, never left out for want of an overlay to draw)
  overShown: { script: styled, arg: 'canvas[style*="opacity: 0"] { opacity: 1 !important; }' },
  noMapMark: { script: styled, arg: '.vm-you { display: none !important; }' },
  // (and the chest's first opening's raster: the stash's slots, the equipment's)
  noStashSlots: { script: styled, arg: '.store .sitem { display: none !important; }' },
  noEquipSlots: { script: styled, arg: '#menu .eslot { display: none !important; }' },
  noLoadout: { script: styled, arg: '#loadout { display: none !important; }' },
  noMenuRight: { script: styled, arg: '#menu .menu-right { display: none !important; }' },
  cpuCanvas: { script: cpuCanvas },
  // (the boot at a level the player chose, Auto's cookie left aside: what each level costs it)
  newsKept: { script: newsKept },
  qualityHigh: { script: quality, arg: 'high' },
  qualityMedium: { script: quality, arg: 'medium' },
  qualityLow: { script: quality, arg: 'low' },
  qualityVerylow: { script: quality, arg: 'verylow' },
  linksTold: { script: linksTold },
  noParallelCompile: { script: noParallelCompile },
  returningMage: { script: returningMage },
  workerTimes: { script: workerTimes },
  plantBuilt: { script: plantBuilt, arg: 2 },
  engineReentered: { script: engineReentered, arg: 40 },
  builtAtOnceTold: { script: builtAtOnceTold },
  builtAsideTold: { script: builtAsideTold },
  madeUnderLoadingTold: { script: madeUnderLoadingTold },
  writesTold: { script: writesTold },
  canvasesTold: { script: canvasesTold },
  submitsTold: { script: submitsTold },
  // (its digits this run's own: a second run finds none of the first's in the driver's cache)
  newShaders: { script: newShaders, arg: String(1000 + (Date.now() % 9000)) },
  tooltipLayer: { script: styled, arg: '#tooltip { will-change: transform; }' },
  noTooltip: { script: styled, arg: '#tooltip { display: none !important; }' },
  // (and the slot's focus with no look at all: its classes still change, but nothing they style shows)
  noFocusLook: {
    script: styled,
    arg: '.slot-glow { display: none !important; }'
      + ' #menu.slot-focus :is(.sitem, .eslot) { opacity: 1 !important; transform: none !important;'
      + ' filter: none !important; transition: none !important; }'
      + ' #menu.slot-focus .sitem { box-shadow: inset 0 0 0 1px var(--c, #555) !important; background:'
      + ' radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--c, #555) 22%, #151315), #080708 78%)'
      + ' !important; }'
      + ' #menu.slot-focus .sitem > .item-icon { filter: none !important; }',
  },
  // (and a change of focus split: every fade cut, the items' own colours kept (nothing to paint again), the glows
  // made layers at load (painted once))
  snapFocus: { script: styled, arg: '.sitem, .eslot, .slot-glow { transition: none !important; }' },
  // (and the fades on the way in alone: lit and dimmed by a fade, put out at once; and the item under the pointer's
  // glow alone fading in, over every other fade cut)
  snapOut: {
    script: styled,
    arg: '#menu:not(.slot-focus) :is(.sitem, .eslot), :not(.match, .focal) > .slot-glow'
      + ' { transition: none !important; }',
  },
  focalFade: {
    script: styled,
    arg: '.focal > .slot-glow { transition: opacity .3s ease-out, transform .3s cubic-bezier(.2,1.6,.4,1)'
      + ' !important; }',
  },
  keepColours: {
    script: styled,
    arg: '#menu.slot-focus .sitem > .item-icon { filter: none !important; }'
      + ' #menu.slot-focus .sitem { box-shadow: inset 0 0 0 1px var(--c, #555) !important; background:'
      + ' radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--c, #555) 22%, #151315), #080708 78%)'
      + ' !important; } #menu.slot-focus .sitem.up::before { color: #4cff6a !important; }',
  },
  glowLayers: { script: styled, arg: '.sitem > .slot-glow { will-change: opacity, transform; }' },
  // (and a change of focus that paints nothing: the others that fit lit by their glow (a layer painted once) and
  // their size alone, the rest dimmed by their opacity alone; the item under the pointer lit in full)
  compositorFocus: {
    script: styled,
    arg: '.sitem > .slot-glow { will-change: opacity, transform; }'
      + ' #menu.slot-focus .sitem:not(.focal) > .item-icon { filter: none !important; }'
      + ' #menu.slot-focus .sitem:not(.focal) { box-shadow: inset 0 0 0 1px var(--c, #555) !important; background:'
      + ' radial-gradient(circle at 50% 45%, color-mix(in srgb, var(--c, #555) 22%, #151315), #080708 78%)'
      + ' !important; } #menu.slot-focus .sitem:not(.focal).up::before { color: #4cff6a !important; }'
      + ' #menu.slot-focus .sitem:not(.focal).new::after { background: #f0c860 !important;'
      + ' box-shadow: 0 0 6px #f0c860 !important; }',
  },
  noCardShadow: { script: styled, arg: '.tt-card { box-shadow: inset 0 0 0 1px var(--c, var(--frame)) !important; }' },
  // (and the tooltip drawn again for each item without each of its costlier parts: the card compared with faded by an
  // opacity, drawn apart and laid over the rest; the icons' shadows and glows, SVG filters)
  noCardOpacity: { script: styled, arg: '.tt-cards .tt-card + .tt-card { opacity: 1 !important; }' },
  noIconFilters: { script: styled, arg: '#tooltip svg * { filter: none !important; }' },
  noHoverFilter: { script: styled, arg: '.sitem:hover, .eslot:hover { filter: none !important; }' },
  stillGlow: { script: styled, arg: `${GLOW_PARTS} { animation: none !important; }` },
  // (and each of the glow's three animations stopped alone: its pulsing shadow, the arc chasing round its border, the
  // sheen sweeping across; main's on the glow and its pseudo-elements, #269's on spans of their own)
  stillPulse: { script: styled, arg: '.slot-glow, .glow-bright { animation: none !important; }' },
  stillArc: { script: styled, arg: '.slot-glow::before, .glow-arc > span { animation: none !important; }' },
  stillSheen: { script: styled, arg: '.slot-glow::after, .glow-sheen > span { animation: none !important; }' },
  // (and the glow, animations and all, on layers of its own)
  glowLayer: { script: styled, arg: '.slot-glow, .slot-glow::before, .slot-glow::after { will-change: transform; }' },
  // (and moving between items: every item's fade into the slot's focus or out of it cut, the items dimmed and lit
  // without their filters, and the stash's view without its fading mask)
  noFocusFade: { script: styled, arg: '.sitem, .eslot { transition: none !important; }' },
  itemLayers: { script: styled, arg: '.sitem, .eslot { will-change: transform, opacity, filter; }' },
  itemMoveLayers: { script: styled, arg: '.sitem, .eslot { will-change: transform; }' },
  // (and the glow's own fade in and out cut, and the loops' layers made for good on every item that fits)
  noGlowFade: { script: styled, arg: '.slot-glow { transition: none !important; }' },
  glowOpacityFade: { script: styled, arg: '.slot-glow { transition-property: opacity !important; }' },
  // (and the items' filters switched at once while their opacity and size fade, and every fade half as long)
  filterSnap: { script: styled, arg: '.sitem, .eslot { transition-property: opacity, transform !important; }' },
  shortFades: { script: styled, arg: '.sitem, .eslot, .slot-glow { transition-duration: .15s !important; }' },
  // (and the items' filters on their icons, painted into the item's layer, where on the item each was a pass of the
  // compositor's own)
  iconFilter: {
    script: styled,
    arg: '#menu.slot-focus .sitem { filter: none !important; transition-property: opacity, transform !important; }'
      + ' #menu.slot-focus .sitem.match > .item-icon { filter: brightness(1.35); }'
      + ' #menu.slot-focus .sitem:not(.match) > .item-icon { filter: grayscale(.85); }',
  },
  glowSpanLayers: { script: styled, arg: '.match > .slot-glow span { will-change: transform; }' },
  noFocusFilter: { script: styled, arg: '#menu.slot-focus .sitem { filter: none !important; }' },
  noLitFilter: { script: styled, arg: '#menu.slot-focus .sitem.match { filter: none !important; }' },
  noDimFilter: { script: styled, arg: '#menu.slot-focus .sitem:not(.match) { filter: none !important; }' },
  noStashMask: { script: styled, arg: '.store { mask-image: none !important; }' },
  // (and the arc chasing round the item under the pointer without the mask that keeps it to its border: a mask is a
  // pass of the compositor's own, drawn again each frame the arc turns)
  noArcMask: { script: styled, arg: '.glow-arc { mask: none !important; }' },
  // (or without the arc at all: neither its pass nor its loop)
  noArc: { script: styled, arg: '.glow-arc { display: none !important; }' },
  // (or the arc's turning square, half as wide again as the item, clipped to the ring's box: turned, its corners
  // reached over the items beside it)
  arcClipped: { script: styled, arg: '.glow-arc { overflow: hidden; }' },
  // (and the slot's focus without each of its looks in turn: the items that don't fit dimmed by their opacity (each a
  // layer holding its glow's, which an opacity can draw in a pass of its own), the others lit by their glows, and
  // lifted by their scale)
  noDim: { script: styled, arg: '#menu.slot-focus .sitem:not(.match) { opacity: 1 !important; }' },
  noLitGlow: { script: styled, arg: '.sitem:not(.focal) > .slot-glow { display: none !important; }' },
  noLift: { script: styled, arg: '.sitem.focal, #menu.slot-focus .sitem.match { transform: none !important; }' },
  // (and the HUD's bar, shown in practice, hidden by opacity on a layer of its own rather than taken off the page,
  // so it's painted once)
  hudKept: {
    script: styled,
    arg: '#hud { will-change: opacity; } #hud.hidden { display: block !important; opacity: 0; }'
      + ' #hud.hidden, #hud.hidden * { pointer-events: none !important; }',
  },
  noLookHint: { script: styled, arg: '#look-hint { display: none !important; }' },
  noHudToggle: { script: styled, arg: '#hud.hidden { display: block !important; }' },
  // (and the overlays down the left, kept clear of the hero panel as it slides, moved by the compositor on a layer of
  // their own rather than laid out again at each move; or never moved)
  diagMoved: {
    script: styled,
    arg: '#diag { left: calc(10px * var(--ui, 1)) !important; translate: var(--clear-x, 0px) 0;'
      + ' will-change: translate; }',
  },
  diagStill: { script: styled, arg: '#diag { left: calc(10px * var(--ui, 1)) !important; }' },
  // (every page's dice from one seed: the same gear on each URL's fresh profile)
  seeded: { script: seeded, arg: 1 },
  // (and the glow's loops run on the item hovered and the slots alone, the other stash items that fit lit steady, or
  // pulsing)
  focusLoops: {
    script: styled,
    arg: '.sitem:not(:hover) > .slot-glow span, :not(.match) > .slot-glow span { animation: none !important; }',
  },
  focusLoopsPulse: {
    script: styled,
    arg: '.sitem:not(:hover) > .slot-glow :is(.glow-arc, .glow-sheen) > span, :not(.match) > .slot-glow span '
      + '{ animation: none !important; }',
  },
};
