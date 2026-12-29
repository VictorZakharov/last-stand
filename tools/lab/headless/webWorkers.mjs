// The page's web workers in Node: `new Worker(url, { type: 'module' })` as the game makes one (its maps, heads, hands,
// rooms...), each a worker thread of Node's (`workerScope.mjs`) whose module runner asks the host's one Vite server
// for its modules over a port, as the page's worker asks the dev server. Its messages come and go as the page's do
// (`onmessage`, `addEventListener('message')`, `postMessage` with what it transfers).
import { ImageData } from '@napi-rs/canvas';
import { MessageChannel, Worker as ThreadWorker } from 'node:worker_threads';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Node clones only a native ImageData's data array, losing its dimensions and prototype.
 *  Carry the dimensions beside the worker's named paints. Leave the original buffers in
 *  the transfer list and avoid walking a worker's geometry and material graphs. */
export function paintedMessage(data) {
  const message = { data };
  const paints = data?.pixels;
  if (paints && !ArrayBuffer.isView(paints)) {
    for (const [key, paint] of Object.entries(paints)) {
      if (paint instanceof ImageData) (message.images ??= []).push([key, paint.width, paint.height]);
    }
  }
  return message;
}

/** Restore the worker's native paints before handing its message to the page's listeners. */
export function receivedData({ data, images }) {
  if (images) for (const [key, width, height] of images) {
    data.pixels[key] = new ImageData(data.pixels[key].data, width, height);
  }
  return data;
}

/** A message posted with what it transfers; a buffer Node can't hand over (a painted canvas's pixels, memory of
 *  @napi-rs/canvas's own) makes it a copy, as the page's worker would have it after a transfer. */
export function posted(target, message, transfer) {
  try {
    target.postMessage(message, transfer ?? []);
  } catch (error) {
    if (error?.name !== 'DataCloneError') throw error;
    target.postMessage(message);
  }
}

/** The worker threads alive (made, not yet ended), each a V8 heap and a module runner of its own: what the
 *  memory series counts (`memorySeries.mjs`). */
export const WORKER_THREADS = new Set();

/** The threads alive by their module, the most first, as `module ×count`. */
export function workerThreadsByModule() {
  const counts = new Map();
  for (const worker of WORKER_THREADS) counts.set(worker.module, (counts.get(worker.module) ?? 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1]).map(([module, count]) => `${module} ×${count}`);
}

/** A message event as the page's worker hands one on. */
const messageEvent = (data) => ({ type: 'message', data, target: null });

/**
 * The page's `Worker`, for a host whose Vite environment answers the module runner's asks (`invoke`).
 * @param {string} root the game's root
 * @param {(payload: unknown) => Promise<unknown>} invoke the server's side of a module runner's transport
 */
export function webWorkerClass(root, invoke) {
  /** A served path (`/src/...`) of a worker's module, from the address the game made it by. */
  const servedPath = (address) => {
    const url = new URL(String(address));
    if (url.protocol !== 'file:') return url.pathname;
    const relative = path.relative(root, fileURLToPath(url)).split(path.sep).join('/');
    return `/${relative}`;
  };

  return class NodeWebWorker {
    constructor(address, options = {}) {
      const runnerPort = new MessageChannel();
      runnerPort.port1.on('message', async ({ id, payload }) => {
        const answer = await invoke(payload);
        runnerPort.port1.postMessage({ id, answer });
      });
      this.listeners = new Map();
      this.onmessage = null;
      this.onerror = null;
      this.module = servedPath(address);
      const workerData = { module: this.module, name: options.name ?? '', port: runnerPort.port2 };
      const script = new URL('./workerScope.mjs', import.meta.url);
      this.thread = new ThreadWorker(script, { workerData, transferList: [runnerPort.port2] });
      this.runnerPort = runnerPort.port1;
      this.thread.on('message', (message) => this.heard(message));
      this.thread.on('error', (error) => this.failed(error));
      WORKER_THREADS.add(this);
      this.thread.on('exit', () => WORKER_THREADS.delete(this));
      this.thread.unref();
      this.runnerPort.unref();
    }

    /** A message of the worker's own, handed to its listeners; anything else is the scope's (an error it threw). */
    heard(message) {
      if ('error' in message) {
        this.failed(new Error(message.error));
        return;
      }
      const event = messageEvent(receivedData(message));
      this.onmessage?.(event);
      for (const listener of this.listeners.get('message') ?? []) listener(event);
    }

    failed(error) {
      const event = { type: 'error', error, message: String(error?.message ?? error) };
      this.onerror?.(event);
      for (const listener of this.listeners.get('error') ?? []) listener(event);
      // (said whether or not the game hears it, as the browser's console says a worker's error)
      console.error(`lab: the worker ${this.module} failed:`, error);
    }

    postMessage(data, transfer) {
      const list = Array.isArray(transfer) ? transfer : transfer?.transfer;
      posted(this.thread, { data }, list);
    }

    addEventListener(type, listener) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(listener);
    }

    removeEventListener(type, listener) {
      this.listeners.get(type)?.delete(listener);
    }

    terminate() {
      this.runnerPort.close();
      void this.thread.terminate();
    }
  };
}
