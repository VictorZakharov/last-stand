// A web worker's scope in a worker thread of Node's (`webWorkers.mjs`): `self` with the page's worker's own
// (`postMessage`, `onmessage`, its name, painting `OffscreenCanvas`es), and a Vite module runner that asks the host's
// server for each module over the port it was handed, then imports the worker's module as the page's worker does.
import { parentPort, workerData } from 'node:worker_threads';
import { createCanvas, ImageData, Path2D, DOMMatrix } from '@napi-rs/canvas';
import { ESModulesEvaluator, ModuleRunner } from 'vite/module-runner';
import { fileFetch } from './fileFetch.mjs';
import { paintedMessage, posted } from './webWorkers.mjs';

const scope = globalThis;
const listeners = new Set();

/** the class of @napi-rs/canvas's canvases, every canvas a worker makes */
const NAPI_CANVAS = createCanvas(1, 1).constructor;

/** `OffscreenCanvas` as the worker's: a canvas that paints, of the size asked, and what the game asks of one with
 *  `instanceof` answered for it (a room's build tells the canvases it carries to the page so: `isCanvas` in
 *  `world/roomPack/pack.ts`, which refused every one as "a CanvasElement, which has no codec"). */
class PaintingOffscreenCanvas {
  constructor(width, height) {
    return createCanvas(width, height);
  }

  static [Symbol.hasInstance](value) {
    return value instanceof NAPI_CANVAS;
  }
}

/** The worker's own globals, as a module worker's scope has them. */
function standInScope() {
  scope.self = scope;
  scope.name = workerData.name;
  scope.location = new URL(`http://lab.localhost${workerData.module}`);
  Object.assign(scope, { OffscreenCanvas: PaintingOffscreenCanvas, ImageData, Path2D, DOMMatrix });
  scope.postMessage = (data, transfer) => {
    const list = Array.isArray(transfer) ? transfer : transfer?.transfer;
    posted(parentPort, paintedMessage(data), list);
  };
  scope.addEventListener = (type, listener) => {
    if (type === 'message') listeners.add(listener);
  };
  scope.removeEventListener = (type, listener) => {
    if (type === 'message') listeners.delete(listener);
  };
  scope.fetch = fileFetch();
  scope.onmessage = null;
  scope.close = () => process.exit(0);
}

/** The module runner's transport: each ask sent to the host's server over the port, its answer matched by id. */
function portTransport(port) {
  const waiting = new Map();
  let next = 0;
  port.on('message', ({ id, answer }) => {
    waiting.get(id)?.(answer);
    waiting.delete(id);
  });
  return {
    invoke: (payload) => new Promise((resolve) => {
      next += 1;
      waiting.set(next, resolve);
      port.postMessage({ id: next, payload });
    }),
  };
}

/** A message from the page handed to the worker's listeners. */
function heard(data) {
  const event = { type: 'message', data, target: scope };
  scope.onmessage?.(event);
  for (const listener of listeners) listener(event);
}

standInScope();
// (held till the worker's module has run, as a browser holds what the page posts before its script is in)
let held = [];
parentPort.on('message', ({ data }) => {
  if (held) held.push(data);
  else heard(data);
});
const runner = new ModuleRunner(
  { transport: portTransport(workerData.port), hmr: false, sourcemapInterceptor: false },
  new ESModulesEvaluator(),
);
runner.import(workerData.module).then(
  () => {
    const waiting = held;
    held = null;
    for (const data of waiting) heard(data);
  },
  (error) => parentPort.postMessage({ error: String(error?.stack ?? error) }),
);
