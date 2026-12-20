// Each frame the game draws in Node, drawn by Bulwark's frame server and readable at once, as the page's canvas is
// read in the task that drew it (`webGpuPixels` in `page/pixels.ts`: a `drawImage` of the engine's canvas, then
// `getImageData`). The server runs in a worker thread (`frameWorker.mjs`); the game's thread posts it each tape as the
// bridge hands one on, drawn unseen, and a read waits (`Atomics.wait`) till every tape posted is drawn and the last
// one's pixels are read back into memory the two threads share. A measure on the page reads a frame synchronously,
// so a promise could never serve it. A village check reads one frame in thirty: sent back each, the pixels were
// 8 MB a frame through the server's pipe.
import { Worker } from 'node:worker_threads';

/** Where each count sits in the shared control words. */
export const CONTROL = { drawn: 0, width: 1, height: 2, unknown: 3, failed: 4, pixelsOf: 5, words: 6 };

/** How long a read waits for the server before it gives up (ms): a frame of a few ms, a first one of seconds. */
const WAIT_MOST_MS = 60_000;

/**
 * A frame as the server last drew it: its size and pixels, RGBA a row after another from the top.
 * @typedef {{ width: number, height: number, pixels: Uint8Array, drawn: number }} SyncFrame
 */

/** The frame server on a thread of its own, handed tapes and read synchronously. */
export class SyncFrames {
  /** @param {number} width @param {number} height the largest frame it will be handed, in pixels */
  constructor(width, height) {
    this.control = new SharedArrayBuffer(CONTROL.words * 4);
    this.pixelBytes = new SharedArrayBuffer(width * height * 4);
    this.words = new Int32Array(this.control);
    this.pixels = new Uint8Array(this.pixelBytes);
    this.handed = 0;
    /** the reads of a frame, and how long the game's thread waited for the server in them (ms) */
    this.reads = 0;
    this.waitedMs = 0;
    /** what the server refused, said by the worker */
    this.refusals = [];
    const workerData = { control: this.control, pixels: this.pixelBytes };
    this.worker = new Worker(new URL('./frameWorker.mjs', import.meta.url), { workerData });
    this.worker.on('message', (message) => {
      if (message.refused) this.refusals.push(message.refused);
    });
  }

  /** A tape handed on (its parts, as `Tape.blob` joins them), the next frame to draw. @param {Uint8Array[]} parts */
  hand(parts) {
    const length = parts.reduce((sum, part) => sum + part.byteLength, 0);
    const tape = new Uint8Array(length);
    let at = 0;
    for (const part of parts) {
      tape.set(part, at);
      at += part.byteLength;
    }
    this.handed += 1;
    this.worker.postMessage({ tape: tape.buffer }, [tape.buffer]);
  }

  /** The frames drawn so far. */
  get drawn() {
    return Atomics.load(this.words, CONTROL.drawn);
  }

  /** The records drawn that named nothing the server had been handed, over every frame. */
  get unknown() {
    return Atomics.load(this.words, CONTROL.unknown);
  }

  /** The last frame handed, once drawn and read back: waited for. @returns {SyncFrame | null} */
  latest() {
    const began = Date.now();
    this.reads += 1;
    for (let drawn = this.drawn; drawn < this.handed; drawn = this.drawn) {
      Atomics.wait(this.words, CONTROL.drawn, drawn, this.leftOf(began, `drew ${drawn} frames of ${this.handed}`));
    }
    if (this.handed > 0) this.readBack(began);
    this.waitedMs += Date.now() - began;
    if (Atomics.load(this.words, CONTROL.failed)) {
      throw new Error(`lab: the frame server failed a frame: ${this.refusals.join('; ') || 'larger than its memory'}`);
    }
    if (this.handed === 0) return null;
    const width = Atomics.load(this.words, CONTROL.width);
    const height = Atomics.load(this.words, CONTROL.height);
    return { width, height, pixels: this.pixels.subarray(0, width * height * 4), drawn: this.drawn };
  }

  /** The last frame's pixels, read back unless they're in memory already. @param {number} began */
  readBack(began) {
    const which = this.handed;
    if (Atomics.load(this.words, CONTROL.pixelsOf) === which) return;
    this.worker.postMessage({ readLast: which });
    for (let held = Atomics.load(this.words, CONTROL.pixelsOf); held !== which && held !== -1;) {
      Atomics.wait(this.words, CONTROL.pixelsOf, held, this.leftOf(began, `read no frame ${which} back`));
      held = Atomics.load(this.words, CONTROL.pixelsOf);
    }
  }

  /** How long a wait begun at `began` may go on (ms); past it, what it waited for said. */
  leftOf(began, what) {
    const left = WAIT_MOST_MS - (Date.now() - began);
    if (left <= 0) throw new Error(`lab: the frame server ${what} in a minute`);
    return left;
  }

  /** The server told the run is over, and the thread ended. */
  async close() {
    const closed = new Promise((resolve) => {
      this.worker.on('message', (message) => {
        if (message.closed) resolve(message.said);
      });
    });
    this.worker.postMessage({ close: true });
    const said = await closed;
    await this.worker.terminate();
    return said;
  }
}
