// The little of a page the game's modules under test read as they load and build, for Node: an address, a window of
// the screen's size, storage in memory, no cookies, and canvases that really paint (`@napi-rs/canvas`), so the maps
// a builder paints are the same pixels as in the browser. Nothing here draws the world: the engine does
// (`engine.mjs`). Put in place before any of the game's modules is loaded (`host.mjs`).
import { createCanvas, ImageData, Path2D, DOMMatrix } from '@napi-rs/canvas';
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
function paintingCanvas(width = 300, height = 150) {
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

/** A picture the page fetches (the UI's art, a portrait): it never loads, as nothing under test shows the UI. A map
 *  recipe's photo is fetched apart (`core/pbr.ts`' `photosFor`), and a check that needs one says so as it fails. */
class UnloadedImage {
  constructor() {
    this.src = '';
    this.width = 0;
    this.height = 0;
    this.naturalWidth = 0;
    this.naturalHeight = 0;
    this.complete = false;
    this.decoding = 'auto';
  }

  addEventListener() {}

  removeEventListener() {}

  decode() {
    return Promise.reject(new Error('lab: no pictures load in the headless host'));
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
  scope.OffscreenCanvas = PaintingOffscreenCanvas;
  Object.assign(scope, { Image: UnloadedImage, ImageData, Path2D, DOMMatrix });
  scope.HTMLImageElement = UnloadedImage;
  scope.getComputedStyle = () => ({ getPropertyValue: () => '' });
  Object.assign(scope, { MutationObserver: QuietObserver, ResizeObserver: QuietObserver });
  scope.IntersectionObserver = QuietObserver;
  scope.createImageBitmap = () => Promise.reject(new Error('lab: no pictures decode in the headless host'));
  scope.fetch = fileFetch();
  // (a canvas is the class the engine's glue checks a canvas against)
  scope.HTMLCanvasElement = createCanvas(1, 1).constructor;
  scope.screen = { width, height, availWidth: width, availHeight: height };
  for (const name of ELEMENT_CLASSES) scope[name] ??= UnseenElement;
  scope.document = unseenDocument();
  // (the page's own: a hero's gear rolled from the lab's seed, as in its browser's pages)
  seededRandom();
}
