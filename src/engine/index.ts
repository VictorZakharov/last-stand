// The Rust engine: Bulwark, our own renderer in Rust and WebAssembly (`pkg/` on WebGPU, `pkg-webgl/` on WebGL2, built
// from the private repository VictorZakharov/bulwark), draws the game's frame on the page's one canvas, the world's
// labels and the outline with it (three's renderer is gone from the game: VictorZakharov/last-stand#973). Where the
// browser has no WebGPU, the WebGL2 build draws it (core/rendererChoice.ts); where neither starts, the loading screen
// says so.
import type { PerspectiveCamera, World } from './api/index.ts';
import { Bridge, TUNE, type Grade } from './bridge';
import { chairFieldBootIfWanted, chairFieldHeight } from './chairFieldGate';
import { perfClock } from '../core/perfClock';
import { setTextureReadback } from '../core/textures';
import { cullForEngine } from '../world/doorways';
import { sceneHeld } from './heldScene';
import { clusteredHeight } from './clustered';
import { farHandOver } from '../entities/models/farDetail';
import { rustCallsReady } from './rustCalls';
import { AHEAD, allCompilingNow, countAside, DEVICE_ASKED, PIPELINES, pipelinesAside } from './pipelinesAside';
import { SHADING_WAITS } from './shadingWaits';
import { readWebglRenderer, withAdapterFallback } from './adapterProbe';
import { looksBySwitch } from './looksPicked';
import { hasWebGpu, keptRendererChoice } from '../core/rendererChoice';
import { deviceSaid, fault, keepWhatsSaid, noteDevice, watchFrame } from './said';
import { delivery, linksAsideOn, threaded, webglBindings, workerFactory } from './pkg/bulwark.js';
import { uiDidRender } from './ui';

// Vite resolves the entry in the application. Bulwark supplies both worker protocols.
workerFactory((webgl, kind) => new Worker(new URL('./renderer.worker.ts', import.meta.url), {
  type: 'module', name: (webgl ? 'gl-' : 'gpu-') + kind,
}));

/** the frames drawn since the loading screen left */
let loadedFrames = 0;

/** How the trial went, for the lab and the console (`window.__rust`). */
export const RUST = {
  bridge: null as Bridge | null,
  /** which graphics backend Bulwark booted on ('webgpu' or 'webgl2') */
  backend: 'webgpu' as 'webgpu' | 'webgl2',
  /** true when WebGPU was absent or returned no compatible adapter on this device */
  webgpuUnavailable: false,
  tune: TUNE,
  /** the boot's parts, ms: the module fetched and compiled, the device and pipelines made, the first frame (every
   *  geometry, map and material handed over) */
  boot: { wasmMs: 0, deviceMs: 0, firstFrameMs: 0 },
  frames: 0,
  /** a harness's: a frame is passed over in place of drawn (`Bridge.passOver`), one nothing reads */
  passing: false,
  /** whether the loading screen has left (set by ui/perfHud.ts, which knows: this module can't import the page's
   *  UI, a cycle through the renderer): under it a frame may take long, handing the places over ahead */
  loaded: false,
  /** the last frame's render, whoever drew it (core/renderer.ts `render`), ms */
  renderMs: 0,
  failed: '',
  /** the scene's pipelines: asked for, and still compiling aside (`pipelinesAside.ts`) */
  pipelines: PIPELINES,
  /** the engine's device as it was made, for a report */
  device: deviceSaid,
  /** the next frame is written down as a tape, its maps no larger than this a side (0: none asked); and the tape */
  captureNext: 0,
  tape: null as Blob | null,
};

let canvas: HTMLCanvasElement | null = null;
/** the game's screen as `drawRust` is handed it (`core/screen.ts`): nothing reads it since three's hooks went (a
 *  look's `onBeforeRender` is handed its mesh alone), kept till its callers are */
export interface LookHost { getRenderTarget(): { height: number } | null }
/** The engine's canvas, none before it has started (engine/overlay.ts sizes the labels by it). */
/** The scene's size the engine draws at, its pixels (the canvas is the screen's). */
export const rustSceneSize = (): { width: number; height: number } => ({ ...sceneAt });
export const engineCanvas = (): HTMLCanvasElement | null => canvas;

type Size = { width: number; height: number };
/** the engine told the canvas's size and the scene's, together */
let resizeBoth: ((screen: Size, scene: Size) => void) | null = null;
/** the scene's size the engine was last told */
const sceneAt = { width: 0, height: 0 };

/** The screen's own pixels, which the canvas has whatever share of them the scene is drawn at. */
function screenPixels(): { width: number; height: number } {
  const ratio = window.devicePixelRatio || 1;
  return {
    width: Math.max(1, Math.floor(window.innerWidth * ratio)),
    height: Math.max(1, Math.floor(window.innerHeight * ratio)),
  };
}

/** The canvas's width as this frame will draw it (`fitRustTargets`, in the frame's draw), for what's laid out
 *  before the draw resizes it: the UI's panels (`pixelsWide` in ui/kit/panel.ts, #1236). */
export function canvasWidthNext(): number {
  if (!canvas) return 0;
  return TUNE.screenCanvas ? screenPixels().width : canvas.width;
}

/**
 * The scene's MSAA samples told to the engine as the game sets them (core/renderer.ts `fitSamples`), ahead of its
 * first frame: told by that frame, the engine had made every pipeline the loading bars asked for at its own 4
 * samples, and made them all again at the level's as the lobby showed, each compiled aside with nothing waiting
 * for it and its draws left out meanwhile: on a phone the village's ground was missing as it loaded, the pale
 * sky's colour in its place (from play: "when village loads, the ground is white").
 */
export function rustSamples(samples: number): void {
  samplesWanted = samples;
  RUST.bridge?.levels.samplesAhead(samples);
}
/** the samples the game last asked for, for an engine not made yet */
let samplesWanted: number | null = null;

/** Whether the level is a plain one (`plainLit`), told to the engine as the game sets it, ahead of its first frame as
 *  the samples are: a boot at Very low made the whole lit shaders' pipelines at the warm-ups and every one again for
 *  the plain levels' as the lobby showed (`plainSet.ts`). */
export function rustPlain(lite: boolean, bare = false): void {
  liteWanted = { lite, bare };
  RUST.bridge?.levels.plainAhead(lite, bare);
}
/** whether the level the game last asked for is a plain one, and the barest, for an engine not made yet */
let liteWanted: { lite: boolean; bare: boolean } | null = null;

/** the engine once made, for what draws on a canvas of its own with its device (the logo's wind) */
let engineMade: import('./pkg/bulwark').Engine | null = null;
/** whether the wind's pipelines were asked for before the engine was made */
let windWanted = false;

/** The logo's wind's pipelines made (Bulwark's wind.rs), now or as the engine is made: early in a boot, so they've
 *  compiled by the time a logo blows (ui/logoWind.ts). */
export function prepareWindOnEngine(): void {
  if (RUST.backend === 'webgl2') return;
  if (engineMade) engineMade.prepare_wind();
  else windWanted = true;
}

/** A logo's wind drawn onto `canvas` by the engine's device, its points `places` (two floats each), `colors` and
 *  `randoms` (four bytes each); none before the engine is made, or where the canvas can't be drawn on. */
export function windFieldOn(canvas: HTMLCanvasElement, places: Float32Array, colors: Uint8Array,
  randoms: Uint8Array): import('./pkg/bulwark').WindField | null {
  if (!engineMade || RUST.backend === 'webgl2' || delivery.active) return null;
  try {
    return engineMade.wind_field(canvas, places, colors, randoms);
  } catch (error) {
    fault('the wind\'s canvas could not be drawn on', String(error));
    return null;
  }
}

/** whether the engine's lit shaders are being switched to the other making, the frames still drawn by the one before
 *  (Auto judges none of them: `main.ts`) */
export const rustSwitching = (): boolean => RUST.bridge?.levels.plainSwitching ?? false;

type BulwarkModule = typeof import('./pkg/bulwark');

/** Creates the full-screen canvas owned by Bulwark inside `container`. */
function createEngineCanvas(container: HTMLElement): HTMLCanvasElement {
  const made = document.createElement('canvas');
  made.id = 'rust-canvas';
  const screen = screenPixels();
  made.width = screen.width;
  made.height = screen.height;
  // (its pixels are the screen's: the scene is drawn at a level's share of them and graded up onto it, and the
  // labels, the outline and the panels drawn over it at the screen's own)
  made.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none';
  container.appendChild(made);
  return made;
}

const NO_ADAPTER_RE = /no suitable graphics adapter|webgpu found no adapters/i;

/** Lazily loads the separate WebGL2 Bulwark bundle and boots on a fresh canvas (HDR is off on WebGL2). */
async function bootWebgl2(container: HTMLElement): Promise<{
  module: BulwarkModule;
  wasm: import('./pkg/bulwark').InitOutput;
  engine: import('./pkg/bulwark').Engine;
  canvas: HTMLCanvasElement;
  loadedAt: number;
}> {
  canvas?.remove();
  // (a canvas that called getContext('webgpu') is locked to webgpu; create a fresh one for WebGL2)
  canvas = createEngineCanvas(container);
  let made = canvas;
  const module = (await import('./pkg-webgl/bulwark-webgl')) as unknown as BulwarkModule;
  const wasm = await module.default();
  rustCallsReady(module, wasm.memory);
  const loadedAt = performance.now();
  noteDevice(`the device: webgl2 (${readWebglRenderer()})`);
  if (new URLSearchParams(location.search).get('renderWorker') === '1') {
    const front = new module.Front(made);
    try {
      const engine = await threaded(made, front, wasm.memory, () => perfClock.now());
      return { module, wasm, engine, canvas: made, loadedAt };
    } catch (error) {
      front.free();
      console.warn('WebGL worker unavailable, using page renderer', error);
      made.remove();
      made = canvas = createEngineCanvas(container);
    }
  }
  const linksAside = linksAsideOn(made, countAside);
  const engine = await module.Engine.create(made, false);
  const gl = made.getContext('webgl2');
  if (gl) webglBindings(gl, true);
  // (what the engine makes as it starts draws what it keeps; from here on a draw may be left out of a frame)
  const aside = linksAside();
  if (aside) aside.keeps = false;
  return { module, wasm, engine, canvas: made, loadedAt };
}

/** The engine made on the page's canvas, added to `container`: the canvas the game's input takes (core/screen.ts),
 *  and whether it was made in extended range (HDR), as `hdr` asks where the browser can. Tries WebGPU first unless
 *  `?renderer=webgl2` is set; if WebGPU is absent or has no compatible adapter, lazily loads the WebGL2 fallback
 *  bundle. A failure throws: nothing else draws the game. */
export async function bootRust(container: HTMLElement, hdr: boolean): Promise<{ canvas: HTMLCanvasElement;
  hdr: boolean }> {
  try {
    const began = performance.now();
    keepWhatsSaid();
    // (exposed before Engine.create so a boot-failure fault report still reads RUST.device() and PIPELINES.notes)
    (window as unknown as { __rust: typeof RUST }).__rust = RUST;
    let engine: import('./pkg/bulwark').Engine;
    let wasm: import('./pkg/bulwark').InitOutput;
    let made: HTMLCanvasElement;
    let loaded: number;

    const wanted = keptRendererChoice();
    if (wanted === 'webgl2' || !hasWebGpu()) {
      if (!hasWebGpu()) {
        RUST.webgpuUnavailable = true;
        PIPELINES.notes.push([Math.round(performance.now()), '(navigator.gpu missing, using WebGL2 fallback)']);
      } else {
        PIPELINES.notes.push([Math.round(performance.now()), '(renderer set to WebGL2)']);
      }
      ({ engine, wasm, canvas: made, loadedAt: loaded } = await bootWebgl2(container));
    } else {
      // Request both before the model and texture workers start fetching. Waiting
      // for the JS wrapper first put the binary at the back of their queue.
      const [module, binary] = await Promise.all([
        import('./pkg/bulwark'),
        fetch(new URL('./pkg/bulwark_bg.wasm', import.meta.url)),
      ]);
      const { default: init, Engine } = module;
      wasm = await init({ module_or_path: binary });
      rustCallsReady(module, wasm.memory);
      loaded = performance.now();
      canvas = createEngineCanvas(container);
      made = canvas;
      let noAdapter = false;
      let threadedEngine: typeof engine | undefined;
      // A bitmap surface is SDR. Keep extended-range output and synchronous inspection on the page.
      if (!hdr && new URLSearchParams(location.search).get('renderWorker') === '1') {
        const front = new module.Front(made);
        try {
          threadedEngine = await threaded(made, front, wasm.memory, () => perfClock.now(), true);
          noteDevice('the device: WebGPU worker');
        } catch (error) {
          front.free();
          console.warn('WebGPU worker unavailable, using page renderer', error);
          made.remove();
          made = canvas = createEngineCanvas(container);
        }
      }
      try {
        engine = threadedEngine ?? await withAdapterFallback(
          () => pipelinesAside(() => Engine.create(made, hdr)),
          {
            onFallback: (choice) => PIPELINES.notes.push([Math.round(performance.now()), `(adapter: high-performance returned null, used ${choice})`]),
            onNoAdapter: (summary) => {
              noAdapter = true;
              noteDevice(summary);
            },
          },
        );
      } catch (webgpuError) {
        if (!noAdapter && !NO_ADAPTER_RE.test(String(webgpuError))) throw webgpuError;
        RUST.webgpuUnavailable = true;
        PIPELINES.notes.push([Math.round(performance.now()), '(WebGPU adapter unavailable, falling back to WebGL2)']);
        ({ engine, wasm, canvas: made, loadedAt: loaded } = await bootWebgl2(container));
      }
    }

    RUST.backend = engine.backend() === 'webgl2' ? 'webgl2' : 'webgpu';
    delivery.webgl = RUST.backend === 'webgl2';
    // Desktop WebGPU can draw Low with the full shaders' existing lite branch. Pick once before warm-up:
    // swapping shader sets on the first climb to High compiled 59 pipelines in play (#1373). Keep the
    // specialized shaders on touch devices, where they save 1.4–2.7 ms a frame on the S25.
    if (RUST.backend === 'webgpu' && matchMedia('(pointer: fine)').matches) TUNE.plainShader = 0;
    setTextureReadback(delivery.webgl || delivery.active);
    // (before the bridge, which joins the looks' shaders as it's made; the WebGL2 build has the `switch` alone)
    if (RUST.backend === 'webgpu') {
      engine.set_looks_by_switch(looksBySwitch(DEVICE_ASKED.gpu, navigator.userAgent, location.search));
    }
    // (no depth laid ahead of a shading still compiled aside: shadingWaits.ts)
    engine.set_pipelines_aside(() => {
      if (RUST.backend === 'webgl2') SHADING_WAITS.hand(allCompilingNow());
      return SHADING_WAITS.ask();
    });
    const bridge = new Bridge(engine, wasm);
    RUST.bridge = bridge;
    // (the chair field, PR 1537's demonstration: loaded beside the boot where the address asks for it,
    // game/chairFieldGo.ts)
    if (RUST.backend === 'webgpu') chairFieldBootIfWanted(engine);
    engineMade = engine;
    if (windWanted && RUST.backend !== 'webgl2') engine.prepare_wind();
    if (samplesWanted !== null) bridge.levels.samplesAhead(samplesWanted);
    if (liteWanted !== null) bridge.levels.plainAhead(liteWanted.lite, liteWanted.bare);
    AHEAD.prepare = (objects) => bridge.ahead.prepare(objects);
    AHEAD.loadMeshes = (root, steps) => bridge.ahead.loadMeshes(root, steps);
    AHEAD.turnsOf = (mesh) => bridge.ahead.turnsOf(mesh);
    farHandOver.prepare = AHEAD.prepare;
    AHEAD.handOver = (objects, slice, pause) => bridge.ahead.handOver(objects, slice, pause);
    AHEAD.readyQuarters = () => bridge.ahead.readyQuarters();
    AHEAD.useApart = () => bridge.ahead.useApart();
    AHEAD.bakeLamps = (casters, lamps, place) => bridge.bakeLamps(casters, lamps, place);
    AHEAD.baking = () => engine.baking();
    resizeBoth = (screen, scene) => engine.resize_both(screen.width, screen.height, scene.width, scene.height);
    RUST.boot.wasmMs = loaded - began;
    RUST.boot.deviceMs = performance.now() - loaded;
    return { canvas: made, hdr: engine.hdr() };
  } catch (error) {
    RUST.failed = String(error);
    fault('the engine did not start', String(error));
    canvas?.remove();
    canvas = null;
    // (nothing else draws the game: the boot fails here, and the loading screen says why)
    throw new Error(`the engine did not start: ${String(error)}`);
  }
}

/** A frame's picture: the engine's canvas in the task that drew it, or the worker's as it comes. */
export type FramePicture = HTMLCanvasElement | ImageBitmap;

/**
 * Has the renderer's worker (`?renderWorker=1`) hand the next frame drawn to `take`, some frames later, in place of
 * showing it: the page's canvas holds an earlier one till then, and read as the page's own is, the keep's floor on the map was
 * the player's own view. False where the page draws: its canvas holds the frame in the task that drew it.
 */
export function handedLater(take: (picture: ImageBitmap) => void): boolean {
  if (!delivery.active) return false;
  delivery.apart = (picture) => {
    try {
      take(picture);
    } finally {
      picture.close();
    }
  };
  return true;
}

/**
 * The engine's frame as a canvas of `width` by `height` (the screen's pixels, which a picture's taker measures by):
 * for a picture taken in the frame's own task, while the engine's canvas still holds it (a photo, a bug report's
 * shot), the world's labels in it, or of a `picture` handed over later. Null if the engine isn't drawing.
 */
export function rustFrame(width: number, height: number, picture: FramePicture | null = canvas): HTMLCanvasElement | null {
  if (!RUST.bridge || !picture) return null;
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const context = out.getContext('2d', RUST.backend === 'webgl2' ? { willReadFrequently: true } : undefined);
  if (!context) return null;
  context.drawImage(picture, 0, 0, out.width, out.height);
  return out;
}

/** The engine frame's middle square copied directly into a `px` by `px` CPU canvas (at most `maxPx`), with an optional
 *  2D canvas `filter`: avoids copying the full 1920x1080 frame to an intermediate canvas for `roomShot`. */
export function rustFrameSquare(maxPx: number, filter?: string, picture: FramePicture | null = canvas):
  HTMLCanvasElement | null {
  if (!RUST.bridge || !picture || !picture.width || !picture.height) return null;
  const side = Math.min(picture.width, picture.height);
  const px = Math.min(maxPx, side);
  const out = document.createElement('canvas');
  out.width = px;
  out.height = px;
  const context = out.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  if (filter) context.filter = filter;
  context.drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, px, px);
  return out;
}

/** The last frame's scene kept and only what's over it drawn again (the grade, the outline, the labels, the
 *  panels): a paused frame whose camera and grade are the last one's and whose UI changed (`core/stillFrame.ts`). */
export function drawRustOver(): void {
  const bridge = RUST.bridge;
  if (!bridge) throw new Error('drawRustOver: the engine has not started');
  bridge.handle.keep_over(TUNE.keptOver > 0);
  bridge.handle.render_over();
  uiDidRender();
  bridge.overDrawn();
}

/** Fit the canvas and scene targets before choosing which pipelines to warm or draw with. */
export function fitRustTargets(width: number, height: number): void {
  if (!canvas) return;
  const screen = TUNE.screenCanvas ? screenPixels() : { width, height };
  // (a size that would end drawing straight onto the screen held till the frame of light's making is made aside)
  ({ width, height } = RUST.bridge?.levels.sceneSize({ width, height }, screen, sceneAt) ?? { width, height });
  // (the scene's targets kept while the window's size moves, #1236)
  ({ width, height } = sceneHeld({ width, height }, screen, sceneAt, RUST.bridge?.levels.direct ?? false));
  const canvasFits = canvas.width === screen.width && canvas.height === screen.height;
  if (canvasFits && sceneAt.width === width && sceneAt.height === height) return;
  if (!canvasFits) {
    canvas.width = screen.width;
    canvas.height = screen.height;
  }
  sceneAt.width = width;
  sceneAt.height = height;
  // (both in one call: told one after the other, a canvas and a scene that change together stood apart between the
  // two, and the engine asked for the other way of drawing's pipelines for a size no frame was drawn at)
  resizeBoth?.(screen, sceneAt);
}

/** Draw the scene at `width` by `height` pixels and present it on the full-size canvas. */
export function drawRust(scene: World, camera: PerspectiveCamera, time: number, width: number, height: number,
  renderer: LookHost, grade?: Grade): void {
  const bridge = RUST.bridge;
  if (!bridge || !canvas) throw new Error('drawRust: the engine has not started');
  if (RUST.passing) return bridge.passOver(scene, camera);
  fitRustTargets(width, height);
  chairFieldHeight(sceneAt.height);
  const began = perfClock.now();
  // (the doorways' cull, which leaves nothing between its two halves: `world/doorways.ts`)
  const shown = TUNE.doorways ? cullForEngine(camera) : null;
  clusteredHeight(sceneAt.height);
  if (RUST.captureNext) {
    RUST.tape = bridge.capture(width, height, RUST.captureNext, scene, camera, time, renderer, grade);
    RUST.captureNext = 0;
  } else {
    bridge.draw(scene, camera, time, renderer, grade);
    const settled = RUST.loaded || !PIPELINES.booting;
    const budget = settled ? TUNE.ahead : TUNE.aheadLoading;
    // Leave headroom during `loadingDone` / logo blowaway and the first village frames: keeping `aheadLoading`
    // (12 ms every 4 frames) active until `loadingLeft` stalled Hero Select and the logo exit to 25–37 FPS.
    const entering = settled && loadedFrames < 360;
    if (budget > 0) bridge.ahead.walk(scene, entering ? Math.min(0.5, budget) : budget);
  }
  shown?.();
  if (RUST.frames++ === 0) RUST.boot.firstFrameMs = perfClock.now() - began;
  // (the frame itself checked for black a few times after the load: `said.ts`)
  if (RUST.loaded) watchFrame(canvas, ++loadedFrames);
}
