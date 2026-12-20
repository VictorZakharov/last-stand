// Bulwark's wasm build started in Node for its CPU side alone (the scene's nodes, its crowd, what it drew), on Dawn's
// null backend (npm `webgpu`): every GPU call is taken and does nothing, so no GPU work is done here. What each frame
// hands the engine is written down as a tape (`Bridge.streamTapes`) and drawn by the native frame server
// (`frameServer.mjs`). The engine is booted as the game boots it (`initRenderer` in `src/core/renderer.ts`, its
// `bootRust`): wgpu finds the GPU on a window's navigator (it tells a window by its `Window` global) and draws on the
// canvas's WebGPU context, both stood in for.
import { create, globals } from 'webgpu';
import { WEBGPU } from './page.mjs';

/** A canvas's WebGPU context with no screen: its frame a texture of its own, which no one reads (the native server's
 *  frame is the one read). */
class NullContext {
  constructor(canvas) {
    this.canvas = canvas;
    this.config = null;
    this.texture = null;
  }

  configure(config) {
    this.config = config;
    this.texture?.destroy();
    this.texture = null;
  }

  unconfigure() {
    this.config = null;
  }

  getConfiguration() {
    return this.config;
  }

  getCurrentTexture() {
    const size = [this.canvas.width, this.canvas.height];
    if (this.texture && (this.texture.width !== size[0] || this.texture.height !== size[1])) {
      this.texture.destroy();
      this.texture = null;
    }
    if (!this.texture) {
      const { device, format, usage } = this.config;
      this.texture = device.createTexture({ size, format, usage });
    }
    return this.texture;
  }
}

/** A picture copied onto the null device is never seen (the frame server draws from the tapes): a canvas of Node's,
 *  which Dawn takes for no picture, is passed by. The labels' and the panels' atlas is painted so (`overlay_paint`). */
function copiesPassByCanvases(queue) {
  const prototype = Object.getPrototypeOf(queue);
  const own = prototype.copyExternalImageToTexture;
  if (own.passesByCanvases) return;
  const copy = function copyExternalImageToTexture(from, to, size) {
    if (typeof from?.source?.getContext === 'function') return undefined;
    return own.call(this, from, to, size);
  };
  copy.passesByCanvases = true;
  prototype.copyExternalImageToTexture = copy;
}

/** The buffers whose counts the engine reads back from its clusters' cut (Bulwark's `gpu/cut_room.rs`). */
const COUNTS_BACK = 'cut counts back';

/** The cut's counts read back as none: the null device runs no compute, so they were whatever its memory held, and the
 *  engine grew the cut's room to terabytes, refused every frame after. Nothing on the null device is drawn: the server
 *  cuts on the real GPU, its own counts its own. */
function countsBackAsNone(device) {
  const create = device.createBuffer.bind(device);
  device.createBuffer = (descriptor) => {
    const buffer = create(descriptor);
    if (descriptor.label !== COUNTS_BACK) return buffer;
    const range = buffer.getMappedRange.bind(buffer);
    buffer.getMappedRange = (...args) => {
      const bytes = range(...args);
      new Uint8Array(bytes).fill(0);
      return bytes;
    };
    return buffer;
  };
}

/** A pass on the null device: whatever it's told, nothing. */
const NOTHING_PASS = new Proxy({}, {
  get: (pass, name) => (name === 'label' ? '' : () => undefined),
  set: () => true,
});

/** The engine's passes record nothing on the null device: it draws nothing anyway (the server draws each frame from
 *  its tape), and the engine's every `setBindGroup`, `setVertexBuffer`, `drawIndexed`... called through to Dawn
 *  was some 10 s of a 75 s village check's thread. What else an encoder does (its copies, the counts read back) is
 *  Dawn's as before. */
function passesRecordNothing(device) {
  const create = device.createCommandEncoder.bind(device);
  device.createCommandEncoder = (descriptor) => {
    const encoder = create(descriptor);
    encoder.beginRenderPass = () => NOTHING_PASS;
    encoder.beginComputePass = () => NOTHING_PASS;
    return encoder;
  };
}

/** Dawn's WebGPU on its null backend, put where wgpu looks for it, and the canvases' WebGPU context with it. */
export function nullGpu() {
  Object.assign(globalThis, globals);
  globalThis.Window ??= class Window {};
  globalThis.GPUCanvasContext = NullContext;
  globalThis.ImageBitmap ??= class ImageBitmap {};
  const gpu = create(['backend=null']);
  const requestDevice = gpu.requestAdapter.bind(gpu);
  gpu.requestAdapter = async (options) => {
    const adapter = await requestDevice(options);
    const ownDevice = adapter?.requestDevice.bind(adapter);
    if (adapter) {
      adapter.requestDevice = async (descriptor) => {
        const device = await ownDevice(descriptor);
        copiesPassByCanvases(device.queue);
        countsBackAsNone(device);
        passesRecordNothing(device);
        return device;
      };
    }
    return adapter;
  };
  if (!gpu.getPreferredCanvasFormat) gpu.getPreferredCanvasFormat = () => 'rgba8unorm';
  Object.defineProperty(globalThis.navigator, 'gpu', { value: gpu, configurable: true });
  WEBGPU.context = (canvas) => new NullContext(canvas);
}

/**
 * The engine started through the game's own boot of its renderer (`load`: the module runner's import, so every module
 * is the one the game's code imports): the scene, the camera and the screen made as the page makes them (`G.scene`,
 * `G.camera`, `G.renderer`), and the bridge put where the game reads it (`RUST.bridge`).
 * @param {(id: string) => Promise<any>} load
 */
export async function startEngine(load) {
  nullGpu();
  const { initRenderer } = await load('/src/core/renderer.ts');
  const { World } = await load('/src/engine/api/index.ts');
  const { G } = await load('/src/state.ts');
  // (made before the renderer and handed to it, as `boot` in `main.ts` does)
  const scene = new World();
  G.scene = scene;
  const container = document.createElement('div');
  await initRenderer(container, false, scene);
  const { RUST } = await load('/src/engine/index.ts');
  if (!RUST.bridge) throw new Error(`lab: the engine did not start in Node: ${RUST.failed}`);
  // (made there and then, as a harness may ask: on the null backend nothing compiles, and a pipeline asked for aside
  // is ready only once Node's loop has turned, so each frame drawn in a row was drawn without it, its draws left
  // out of the tape. The native server compiles what the tape asks for itself.)
  const { PIPELINES } = await load('/src/engine/pipelinesAside.ts');
  PIPELINES.atOnce = true;
  PIPELINES.booting = false;
  return { bridge: RUST.bridge, backend: RUST.backend };
}
