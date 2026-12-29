// The page's own markup in Node, for a host that boots the game whole (`main.ts`): `play.html` as the dev server
// serves it (its parts and screens put in by `vite.config.ts`'s plugins), parsed by linkedom into a document whose
// elements the UI's modules read and wire as in the browser, and its kit (`ui/kit/`) walks to draw. Nothing here
// is laid out or painted: the engine draws the UI from the markup, and a canvas asked of the document still paints
// (`page.mjs`).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { WEBGPU } from './page.mjs';
import { parseHTML } from 'linkedom';

/** The element classes the game's modules name, taken from linkedom's window. */
const CLASSES = ['Node', 'Element', 'HTMLElement', 'HTMLDivElement', 'HTMLInputElement', 'HTMLButtonElement',
  'HTMLSpanElement', 'HTMLSelectElement', 'HTMLTextAreaElement', 'HTMLDetailsElement', 'HTMLDialogElement',
  'HTMLImageElement', 'HTMLCanvasElement', 'HTMLAnchorElement', 'HTMLLabelElement', 'HTMLOptionElement',
  'SVGElement', 'Text',
  'DocumentFragment', 'Event', 'CustomEvent', 'NodeFilter'];

/** No element has a box: nothing is laid out. */
const NO_BOX = Object.freeze({ x: 0, y: 0, left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 });

/** What an element of the browser has and linkedom's lack, given to every element. */
function layoutStandIns(Element) {
  const prototype = Element.prototype;
  prototype.getBoundingClientRect ??= () => NO_BOX;
  prototype.getClientRects ??= () => [];
  prototype.scrollIntoView ??= () => undefined;
  prototype.focus ??= () => undefined;
  prototype.blur ??= () => undefined;
  prototype.animate ??= () => ({ cancel: () => undefined, finished: Promise.resolve(), onfinish: null });
  // (no stylesheet, so no transition or animation runs)
  prototype.getAnimations ??= () => [];
  prototype.setPointerCapture ??= () => undefined;
  prototype.releasePointerCapture ??= () => undefined;
  prototype.hasPointerCapture ??= () => false;
  // (no stylesheet is read, so nothing is known to show: the kit draws no panel, and a check reads the scene alone)
  prototype.checkVisibility ??= () => false;
  for (const key of ['clientWidth', 'clientHeight', 'offsetWidth', 'offsetHeight', 'scrollWidth', 'scrollHeight']) {
    if (!(key in prototype)) Object.defineProperty(prototype, key, { get: () => 0, configurable: true });
  }
}

/** An SVG element's `viewBox` as the browser reads it, from its attribute. */
function viewBoxes(Element) {
  Object.defineProperty(Element.prototype, 'viewBox', {
    configurable: true,
    get() {
      const numbers = String(this.getAttribute('viewBox') ?? '0 0 0 0').trim().split(/[\s,]+/).map(Number);
      const [x = 0, y = 0, width = 0, height = 0] = numbers;
      return { baseVal: { x, y, width, height }, animVal: { x, y, width, height } };
    },
  });
}

/** A select's value written as the browser's is: the option of that value chosen (linkedom's can only be read). */
function selectsWritten(HTMLSelectElement) {
  const prototype = HTMLSelectElement.prototype;
  const read = Object.getOwnPropertyDescriptor(prototype, 'value')?.get;
  const deselected = new WeakSet();
  Object.defineProperty(prototype, 'value', {
    configurable: true,
    get() {
      const selected = read?.call(this);
      if (selected !== undefined) return selected;
      if (deselected.has(this) || this.hasAttribute('multiple') || Number(this.getAttribute('size')) > 1) return '';
      return this.querySelector('option:not([disabled])')?.value ?? '';
    },
    set(value) {
      let found = false;
      for (const option of this.querySelectorAll('option')) {
        const select = !found && option.value === String(value);
        option.toggleAttribute('selected', select);
        found ||= select;
      }
      if (found) deselected.delete(this);
      else deselected.add(this);
    },
  });
}

/** The input events the lab sends and the game makes, which linkedom hasn't: its own `Event` with what each was
 *  made with (a key, a button, a place) kept on it. */
const INPUT_EVENTS = ['UIEvent', 'KeyboardEvent', 'MouseEvent', 'PointerEvent', 'WheelEvent', 'TouchEvent',
  'FocusEvent', 'InputEvent', 'DragEvent'];

/** An input event of linkedom's `Event`: what `init` gives that an event doesn't own already set on it. */
function inputEventOf(Event) {
  const owned = new Set(['bubbles', 'cancelable', 'composed']);
  return class InputEvent extends Event {
    constructor(type, init = {}) {
      super(type, init);
      for (const [key, value] of Object.entries(init)) {
        if (!owned.has(key)) this[key] = value;
      }
      this.detail ??= 0;
    }

    getModifierState(key) {
      return Boolean(this[`${key.toLowerCase()}Key`]);
    }
  };
}

/** The canvas behind any canvas of the markup, made as it's first asked for; none for anything else. */
const MARKUP_BACK = { of: (source) => undefined };

/** What a canvas of the markup has behind it, which a painting context draws from in its place. */
const BACKS = new WeakMap();

/**
 * Where a WebGPU canvas's frames are read from: the frame server's last frame (`SyncFrames.latest`), set by the host
 * that streams them; none, and such a canvas reads blank.
 * @type {{ latest: (() => import('./syncFrames.mjs').SyncFrame | null) | null }}
 */
export const ENGINE_FRAMES = { latest: null };

/** A canvas of Node's painted with the server's last frame, made again only as a new frame is drawn. */
function frameCanvas() {
  let canvas = null;
  let drawnAt = -1;
  return () => {
    const frame = ENGINE_FRAMES.latest?.();
    if (!frame) return canvas ?? createCanvas(1, 1);
    if (frame.drawn === drawnAt && canvas) return canvas;
    if (!canvas || canvas.width !== frame.width || canvas.height !== frame.height) {
      canvas = createCanvas(frame.width, frame.height);
    }
    const image = canvas.getContext('2d').createImageData(frame.width, frame.height);
    image.data.set(frame.pixels);
    canvas.getContext('2d').putImageData(image, 0, 0);
    drawnAt = frame.drawn;
    return canvas;
  };
}

/** A painting context's draws from a canvas of the markup take the canvas behind it, one never painted on too: handed
 *  a canvas it doesn't know, @napi-rs/canvas's `drawImage` sets its prototype to its own canvas's, and the element is
 *  no element after. */
function drawsFromMarkupCanvases() {
  const prototype = Object.getPrototypeOf(createCanvas(1, 1).getContext('2d'));
  for (const name of ['drawImage', 'createPattern']) {
    const own = prototype[name];
    prototype[name] = function fromBack(source, ...rest) {
      const back = BACKS.get(source) ?? MARKUP_BACK.of;
      return own.call(this, back?.(source) ?? source, ...rest);
    };
  }
}

/** The markup's own canvases painting: each a canvas of its size behind it, made as it's first drawn on; asked for
 *  WebGPU, the context the engine's host stands in (`WEBGPU.context`, set by engine.mjs). */
function paintingMarkupCanvases(HTMLCanvasElement) {
  const backs = new WeakMap();
  const gpus = new WeakMap();
  const sizeOf = (element, side) => Number(element.getAttribute(side) ?? (side === 'width' ? 300 : 150));
  // (one back an element, sized again in place as a browser's canvas is: its 2D context, which the game keeps,
  // stays the one it draws with)
  const backOf = (element) => {
    let back = backs.get(element);
    if (!back) {
      back = createCanvas(sizeOf(element, 'width'), sizeOf(element, 'height'));
      backs.set(element, back);
    }
    return back;
  };
  const prototype = HTMLCanvasElement.prototype;
  MARKUP_BACK.of = (source) => (source instanceof HTMLCanvasElement && !gpus.has(source) ? backOf(source) : undefined);
  prototype.getContext = function getContext(kind, options) {
    if (kind !== 'webgpu') return backOf(this).getContext(kind, options);
    if (!gpus.has(this)) {
      gpus.set(this, WEBGPU.context?.(this) ?? null);
      // (drawn from, it is the engine's frame as the server drew it)
      BACKS.set(this, frameCanvas());
    }
    return gpus.get(this);
  };
  prototype.toDataURL = function toDataURL(...args) {
    return backOf(this).toDataURL(...args);
  };
  for (const side of ['width', 'height']) {
    Object.defineProperty(prototype, side, {
      configurable: true,
      get() {
        return sizeOf(this, side);
      },
      set(value) {
        this.setAttribute(side, String(Math.round(value)));
        const back = backs.get(this);
        if (back) back[side] = Math.round(value);
      },
    });
  }
}

/**
 * `play.html` as the dev server serves it.
 * @param {import('vite').ViteDevServer} server
 * @param {string} root the game's root
 */
export async function servedPage(server, root) {
  const raw = readFileSync(path.join(root, 'play.html'), 'utf8');
  return server.transformIndexHtml('/play.html', raw);
}

/**
 * The page's document made from `html`, put in the page's place, its canvases painting.
 * @param {string} html
 */
export function standInMarkup(html) {
  const parsed = parseHTML(html);
  const document = parsed.document;
  const scope = globalThis;
  for (const name of CLASSES) {
    if (parsed[name]) scope[name] = parsed[name];
  }
  layoutStandIns(parsed.Element);
  for (const name of INPUT_EVENTS) scope[name] = parsed[name] ?? inputEventOf(parsed.Event);
  // (what a running animation is: none runs, so nothing is one)
  for (const name of ['Animation', 'CSSTransition', 'CSSAnimation']) scope[name] ??= class {};
  viewBoxes(parsed.Element);
  selectsWritten(parsed.HTMLSelectElement);
  paintingMarkupCanvases(parsed.HTMLCanvasElement);
  drawsFromMarkupCanvases();
  Object.assign(document, { hidden: false, visibilityState: 'visible', pointerLockElement: null });
  document.getAnimations = () => [];
  document.fonts = { load: () => Promise.resolve([]), ready: Promise.resolve(), check: () => true,
    addEventListener: () => undefined };
  document.elementFromPoint ??= () => null;
  document.elementsFromPoint ??= () => [];
  scope.document = document;
  return document;
}
