// The little of a page the game's modules under test read as they load and build, for Node: an address, a window of
// the screen's size, storage in memory, no cookies, and canvases that really paint (`@napi-rs/canvas`), so the maps
// a builder paints are the same pixels as in the browser. Nothing here draws the world: the engine does
// (`engine.mjs`). Put in place before any of the game's modules is loaded (`host.mjs`).
import { createCanvas, Image, ImageData, Path2D, DOMMatrix, DOMPoint, DOMRect } from '@napi-rs/canvas';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { UnseenElement, unseenElement } from './unseen.mjs';
import { seededRandom } from '../node/seededRandom.mjs';

const scope = globalThis;
const noop = () => undefined;

/** Storage as the page's, kept in memory for the process's life. */
class MemoryStorage {
  constructor() {
    this.items = new Map();
  }

  get length() {
    return this.items.size;
  }

  key(index) {
    return [...this.items.keys()][index] ?? null;
  }

  getItem(key) {
    return this.items.get(key) ?? null;
  }

  setItem(key, value) {
    this.items.set(key, String(value));
  }

  removeItem(key) {
    this.items.delete(key);
  }

  clear() {
    this.items.clear();
  }
}

/** A canvas that paints, as `document.createElement('canvas')` gives one, with what an element has besides. */
export function paintingCanvas(width = 300, height = 150) {
  const canvas = createCanvas(width, height);
  const element = new UnseenElement('canvas');
  for (const key of ['style', 'dataset', 'classList', 'setAttribute', 'getAttribute', 'addEventListener',
    'removeEventListener', 'getBoundingClientRect', 'remove']) {
    canvas[key] ??= typeof element[key] === 'function' ? element[key].bind(element) : element[key];
  }
  // (a WebGPU context where the engine has stood one in: `WEBGPU.context`, set by engine.mjs)
  const paint = canvas.getContext.bind(canvas);
  let gpu = null;
  canvas.getContext = (kind, options) => {
    if (kind !== 'webgpu') return paint(kind, options);
    gpu ??= WEBGPU.context?.(canvas) ?? null;
    return gpu;
  };
  return canvas;
}

/** What makes a canvas's WebGPU context, once the engine's host has set one up (`engine.mjs`): none before. */
export const WEBGPU = { context: null };

/** `fetch` as the page's, reading a file the module asks for by its own address (`file:`: the engine's wasm,
 *  fetched by its glue beside itself) off the disk; anything else as Node fetches it. */
function fileFetch() {
  const fetched = globalThis.fetch;
  return (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    if (!url.startsWith('file:')) return fetched(input, init);
    const bytes = readFileSync(fileURLToPath(url));
    const type = url.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream';
    return Promise.resolve(new Response(bytes, { headers: { 'content-type': type } }));
  };
}

/** An element of the tag asked: a canvas that paints, or an unseen one. */
const element = (tag) => (String(tag).toLowerCase() === 'canvas' ? paintingCanvas() : unseenElement(tag));

/** The element classes the game's modules name (`instanceof`, a prototype read as they load): the unseen one's. */
const ELEMENT_CLASSES = ['Element', 'HTMLElement', 'HTMLDivElement', 'HTMLInputElement', 'HTMLButtonElement',
  'HTMLSpanElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement',
  'SVGElement', 'SVGSVGElement', 'Text', 'DocumentFragment'];

/** The page's document: unseen, its elements unseen but for canvases. */
function unseenDocument() {
  const page = unseenElement('html');
  return Object.assign(page, {
    createElement: element,
    createElementNS: (_space, tag) => element(tag),
    createTextNode: () => unseenElement('#text'),
    createDocumentFragment: () => unseenElement('#fragment'),
    documentElement: unseenElement('html'),
    body: unseenElement('body'),
    head: unseenElement('head'),
    fonts: { load: () => Promise.resolve([]), ready: Promise.resolve(), check: () => true, addEventListener: noop },
    cookie: '',
    hidden: false,
    visibilityState: 'visible',
    activeElement: null,
    pointerLockElement: null,
    fullscreenElement: null,
    getElementById: () => unseenElement(),
  });
}

/** A picture the page makes: one of a `data:` address (the kit's SVG icons, `ui/kit/svgArt.ts`) decoded by
 *  @napi-rs/canvas and drawn as the page's is; one the page would fetch (the UI's art, a portrait) never loads, its
 *  `error` said, as nothing under test needs one. A map recipe's photo is fetched apart (`core/pbr.ts`'
 *  `photosFor`). */
class PageImage extends Image {
  constructor() {
    super();
    this.listeners = { load: new Set(), error: new Set() };
    this.decoding = 'auto';
    this.onload = () => this.told('load', { type: 'load', target: this });
    this.onerror = (error) => this.told('error', { type: 'error', target: this, error });
  }

  get src() {
    return super.src ?? '';
  }

  set src(address) {
    if (String(address).startsWith('data:')) {
      super.src = String(address);
      return;
    }
    setTimeout(() => this.onerror(new Error('lab: the headless host fetches no pictures')));
  }

  told(type, event) {
    for (const listener of [...this.listeners[type]]) listener(event);
  }

  addEventListener(type, listener, options) {
    const once = typeof options === 'object' && options?.once;
    const heard = once ? (event) => {
      this.listeners[type]?.delete(heard);
      listener(event);
    } : listener;
    this.listeners[type]?.add(heard);
  }

  removeEventListener(type, listener) {
    this.listeners[type]?.delete(listener);
  }

  decode() {
    if (this.complete && this.naturalWidth > 0) return Promise.resolve();
    return new Promise((resolve, reject) => {
      this.addEventListener('load', () => resolve(), { once: true });
      this.addEventListener('error', (event) => reject(event.error), { once: true });
    });
  }
}

/** An observer of the page (its elements' changes, sizes, sight) that never calls back: the page doesn't change. */
class QuietObserver {
  observe() {}

  unobserve() {}

  disconnect() {}

  takeRecords() {
    return [];
  }
}

/** `canvas` with a bitmap's `close`, which a clone leaves behind (posted to a worker, a function can't be cloned). */
function closable(canvas) {
  Object.defineProperty(canvas, 'close', { value: noop, enumerable: false });
  return canvas;
}

/** A bitmap as `createImageBitmap` makes one, of what the page paints itself: pixels (`ImageData`: a room's
 *  pictures as they cross from its worker, `picturesOf` in `world/roomPack/unpack.ts`) or a canvas, cut to
 *  `crop` (x, y, width, height) where given; a canvas that paints, which the engine's copy of a picture passes by.
 *  A picture fetched by address (a `Blob`) doesn't decode here, as `PageImage`'s doesn't. */
function imageBitmap(source, ...crop) {
  const [x, y, width, height] = crop.length >= 4 ? crop : [0, 0, source?.width, source?.height];
  if (source instanceof ImageData) {
    const bitmap = createCanvas(source.width, source.height);
    bitmap.getContext('2d').putImageData(source, 0, 0);
    return Promise.resolve(closable(bitmap));
  }
  if (typeof source?.getContext === 'function') {
    const bitmap = createCanvas(width, height);
    bitmap.getContext('2d').drawImage(source, x, y, width, height, 0, 0, width, height);
    return Promise.resolve(closable(bitmap));
  }
  return Promise.reject(new Error('lab: no pictures decode in the headless host'));
}

/** `OffscreenCanvas` as the browser's: a canvas that paints, of the size asked. */
class PaintingOffscreenCanvas {
  constructor(width, height) {
    return paintingCanvas(width, height);
  }
}

/** The page's globals for a screen of `width` by `height` css pixels at `ratio`, put in place once. */
export function standInPage({ width = 1920, height = 1080, ratio = 1 } = {}) {
  if (scope.document) return;
  scope.window = globalThis;
  scope.self = globalThis;
  scope.location = new URL('http://lab.localhost/play');
  scope.Storage = MemoryStorage;
  scope.localStorage = new MemoryStorage();
  scope.sessionStorage = new MemoryStorage();
  Object.assign(scope, { innerWidth: width, innerHeight: height, devicePixelRatio: ratio });
  scope.addEventListener = noop;
  scope.removeEventListener = noop;
  scope.dispatchEvent = noop;
  scope.matchMedia = () => ({ matches: false, addEventListener: noop, removeEventListener: noop });
  scope.requestAnimationFrame = () => 0;
  scope.cancelAnimationFrame = noop;
  scope.requestIdleCallback = (callback) => setTimeout(() => callback({ timeRemaining: () => 0, didTimeout: true }), 0);
  scope.cancelIdleCallback = (handle) => clearTimeout(handle);
  scope.OffscreenCanvas = PaintingOffscreenCanvas;
  Object.assign(scope, { Image: PageImage, ImageData, Path2D, DOMMatrix, DOMPoint, DOMRect });
  scope.HTMLImageElement = PageImage;
  scope.getComputedStyle = () => ({ getPropertyValue: () => '' });
  Object.assign(scope, { MutationObserver: QuietObserver, ResizeObserver: QuietObserver });
  scope.IntersectionObserver = QuietObserver;
  scope.createImageBitmap = imageBitmap;
  scope.fetch = fileFetch();
  // (a canvas is the class the engine's glue checks a canvas against)
  scope.HTMLCanvasElement = createCanvas(1, 1).constructor;
  scope.screen = { width, height, availWidth: width, availHeight: height };
  for (const name of ELEMENT_CLASSES) scope[name] ??= UnseenElement;
  scope.document = unseenDocument();
  // (the page's own: a hero's gear rolled from the lab's seed, as in its browser's pages)
  seededRandom();
}
