// Bulwark's native frame server (its `serve`, `src/bin/serve.rs`) as the lab drives it: a process of its own, handed a
// frame's tape on its stdin and answering with the frame's pixels on its stdout, drawn offscreen as soon as each tape
// is in. Each tape hands over only what's new since the one before; the server keeps the rest.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

/** Bulwark's checkout the server is built from (`BULWARK` overrides it): a worktree of its own on Bulwark's main,
 *  as Bulwark's own checkout is some session's branch, and the target folder its serve is built into. */
const BULWARK = process.env.BULWARK ?? 'G:/Git/bulwark-serve';
const TARGET = process.env.BULWARK_TARGET ?? path.join(BULWARK, 'target-serve');

/** The word each answer starts with. */
const ANSWER = 'BWKP';
/** An answer's head before its pixels: the word, the status, width, height, records, records unknown, two times. */
const HEAD_BYTES = 4 + 4 * 5 + 4 * 2;
/** A tape's length with this bit set is drawn unseen: its answer has no pixels. */
const UNSEEN = 2 ** 31;
/** A length that asks for the last frame's pixels, no tape after it. */
const READ_LAST = 2 ** 32 - 1;
/** An answer's status: a frame with its pixels, a problem, a frame drawn unseen. */
const STATUS = { seen: 0, problem: 1, unseen: 2 };

/** The serve binary's path, built by `cargo build --profile harness --bin serve` into `TARGET`. */
export function serveBinary() {
  const binary = path.join(TARGET, 'harness', process.platform === 'win32' ? 'serve.exe' : 'serve');
  if (!existsSync(binary)) throw new Error(`lab: no frame server at ${binary}: build it (${howToBuild()})`);
  return binary;
}

/** The commands that make the server's worktree on Bulwark's main and build the server in it. */
function howToBuild() {
  const worktree = existsSync(BULWARK) ? '' : `git -C G:/Git/bulwark worktree add --detach ${BULWARK} origin/main && `;
  return `${worktree}cd ${BULWARK} && CARGO_TARGET_DIR=${TARGET} cargo build --profile harness --bin serve`;
}

/**
 * A frame as the server drew it: its size, its records and those naming nothing it was handed, the engine's CPU
 * time and the GPU's (ms), and its pixels, RGBA a row after another from the top (null for a frame drawn unseen).
 * @typedef {{ width: number, height: number, records: number, unknown: number, cpuMs: number, gpuMs: number,
 *   pixels: Uint8Array | null }} ServedFrame
 */

/** Bytes come in on a stream and are read off it by count, as answers need them. */
class ByteQueue {
  constructor() {
    /** @type {Buffer[]} */
    this.chunks = [];
    this.length = 0;
    /** @type {{ count: number, resolve: (bytes: Buffer) => void } | null} */
    this.waiting = null;
  }

  /** @param {Buffer} chunk */
  push(chunk) {
    this.chunks.push(chunk);
    this.length += chunk.length;
    this.serve();
  }

  /** The next `count` bytes, once they're in. @param {number} count @returns {Promise<Buffer>} */
  take(count) {
    return new Promise((resolve) => {
      this.waiting = { count, resolve };
      this.serve();
    });
  }

  serve() {
    if (!this.waiting || this.length < this.waiting.count) return;
    const joined = this.chunks.length === 1 ? this.chunks[0] : Buffer.concat(this.chunks);
    const { count, resolve } = this.waiting;
    this.waiting = null;
    this.chunks = joined.length > count ? [joined.subarray(count)] : [];
    this.length = joined.length - count;
    resolve(joined.subarray(0, count));
  }
}

/** The native frame server, started once and handed one tape after another. */
export class FrameServer {
  constructor() {
    this.process = spawn(serveBinary(), [], { stdio: ['pipe', 'pipe', 'pipe'] });
    this.bytes = new ByteQueue();
    /** what it said on stderr: the adapter it draws on, and any trouble */
    this.said = [];
    this.process.stdout.on('data', (chunk) => this.bytes.push(chunk));
    this.process.stderr.on('data', (chunk) => this.said.push(String(chunk).trim()));
    /** @type {Promise<unknown>} answers in order: each tape's waits for the one before */
    this.queue = Promise.resolve();
  }

  /** The process's id, to weigh it. */
  get pid() {
    return this.process.pid;
  }

  /**
   * `tape` drawn: its frame, its pixels with it unless it's drawn unseen (`seen: false`), which a harness that reads
   * few of its frames asks for: each 1920x1080 frame's pixels are 8 MB through the pipe.
   * @param {Uint8Array} tape @param {{ seen?: boolean }} [options] @returns {Promise<ServedFrame>}
   */
  draw(tape, { seen = true } = {}) {
    const length = Buffer.alloc(4);
    length.writeUInt32LE(seen ? tape.byteLength : tape.byteLength + UNSEEN);
    this.process.stdin.write(length);
    this.process.stdin.write(tape);
    return this.answered();
  }

  /** The last frame drawn, read again with its pixels. @returns {Promise<ServedFrame>} */
  readLast() {
    const length = Buffer.alloc(4);
    length.writeUInt32LE(READ_LAST);
    this.process.stdin.write(length);
    return this.answered();
  }

  /** The answer to what was just asked, after every answer before it. @returns {Promise<ServedFrame>} */
  answered() {
    const answer = this.queue.then(() => this.answer());
    this.queue = answer.catch(() => {});
    return answer;
  }

  /** The next answer read off stdout. @returns {Promise<ServedFrame>} */
  async answer() {
    const word = (await this.bytes.take(4)).toString('latin1');
    if (word !== ANSWER) {
      throw new Error(`lab: the frame server answered ${JSON.stringify(word)}: ${this.said.join(' ')}`);
    }
    const status = (await this.bytes.take(4)).readUInt32LE(0);
    if (status === STATUS.problem) {
      const length = (await this.bytes.take(4)).readUInt32LE(0);
      const problem = (await this.bytes.take(length)).toString('utf8');
      throw new Error(`lab: the frame server refused a tape: ${problem}`);
    }
    const head = await this.bytes.take(HEAD_BYTES - 8);
    const [width, height, records, unknown] = [0, 4, 8, 12].map((at) => head.readUInt32LE(at));
    const [cpuMs, gpuMs] = [16, 20].map((at) => head.readFloatLE(at));
    const pixels = status === STATUS.seen ? new Uint8Array(await this.bytes.take(width * height * 4)) : null;
    return { width, height, records, unknown, cpuMs, gpuMs, pixels };
  }

  /** The server told the run is over, and its end waited for. */
  async close() {
    this.process.stdin.end(Buffer.alloc(4));
    await new Promise((resolve) => {
      if (this.process.exitCode !== null) resolve(undefined);
      else this.process.once('exit', resolve);
    });
  }
}
