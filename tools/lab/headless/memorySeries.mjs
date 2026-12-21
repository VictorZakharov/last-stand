// What a long headless run holds, read frame after frame: Node's heap, its memory outside the heap and its array
// buffers, the engine's wasm memory and what the null device holds. Read just after the host runs V8's collector
// (`gamePage.mjs`), so what's left is what's still held: a part that grows from one read to the next over thousands
// of frames is what a run that dies past them leaks.
import { heldBytes } from './engine.mjs';
import { WORKER_THREADS, workerThreadsByModule } from './webWorkers.mjs';

/** bytes in a megabyte */
const MEGABYTE = 1048576;

/** The parts read, each by name: how it's read. */
const PARTS = {
  'resident': () => process.memoryUsage().rss,
  'heap used': () => process.memoryUsage().heapUsed,
  'outside the heap': () => process.memoryUsage().external,
  'array buffers': () => process.memoryUsage().arrayBuffers,
  'wasm': (engine) => engine()?.memoryBytes ?? 0,
  'null device buffers': () => heldBytes('buffer'),
  'null device textures': () => heldBytes('texture'),
};

/** One read: the frame it was read at, and each part's bytes. */
class MemoryRead {
  /**
   * @param {number} frame
   * @param {Record<string, number>} bytes
   */
  constructor(frame, bytes) {
    this.frame = frame;
    this.bytes = bytes;
  }
}

/** Megabytes, to a whole one. */
function megabytes(bytes) {
  return `${Math.round(bytes / MEGABYTE)}`;
}

/** The reads of a run, said as they're taken every `sayEvery` frames, and how each part grew over the run. */
export class MemorySeries {
  /**
   * @param {() => { memoryBytes: number } | null} engine the engine's bridge, for its wasm memory
   * @param {(line: string) => void} say where a read is said
   * @param {number} sayEvery frames between reads said (the reads themselves are taken at each collection)
   */
  constructor(engine, say, sayEvery) {
    this.engine = engine;
    this.say = say;
    this.sayEvery = sayEvery;
    /** @type {MemoryRead[]} */
    this.reads = [];
    this.saidAt = 0;
  }

  /** A read at `frame`, said if `sayEvery` frames have gone since the last said. */
  read(frame) {
    const bytes = {};
    for (const [name, readPart] of Object.entries(PARTS)) bytes[name] = readPart(this.engine);
    const read = new MemoryRead(frame, bytes);
    this.reads.push(read);
    if (frame - this.saidAt < this.sayEvery) return;
    this.saidAt = frame;
    this.say(this.lineOf(read));
  }

  /** A read as a line, each part in megabytes, and the worker threads alive then, by module. */
  lineOf(read) {
    const parts = Object.entries(read.bytes).map(([name, bytes]) => `${name} ${megabytes(bytes)}`);
    const threads = `worker threads ${WORKER_THREADS.size} (${workerThreadsByModule().join(', ')})`;
    return `memory at frame ${read.frame} (MB): ${parts.join(', ')}; ${threads}`;
  }

  /** How each part grew from the second read to the last (the first is the boot's still settling), by megabytes
   *  a thousand frames, the most grown first. */
  growthLines() {
    if (this.reads.length < 3) return ['memory: too few reads to say what grew'];
    const first = this.reads[1];
    const last = this.reads[this.reads.length - 1];
    const thousands = (last.frame - first.frame) / 1000;
    const grown = Object.keys(PARTS).map((name) => ({
      name,
      bytes: last.bytes[name] - first.bytes[name],
    }));
    grown.sort((a, b) => b.bytes - a.bytes);
    const rate = (bytes) => (bytes / MEGABYTE / thousands).toFixed(1);
    const parts = grown.map(({ name, bytes }) => `${name} ${megabytes(bytes)} (${rate(bytes)} a thousand frames)`);
    return [`memory grown from frame ${first.frame} to ${last.frame} (MB): ${parts.join(', ')}`];
  }
}
