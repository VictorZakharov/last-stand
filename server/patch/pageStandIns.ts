// What a page has and Node doesn't, as much as making a hero's model asks for: paths and pixels nobody looks at, and
// a frame loop that never turns (waiting for a frame, its channel kept the process from ending).
import '../../src/headless/page';

class Path {
  constructor() {
    return new Proxy(this, { get: () => () => undefined });
  }
}

class Pixels {
  readonly data: Uint8ClampedArray;
  readonly width: number;
  readonly height: number;

  constructor(from: number | Uint8ClampedArray, by: number, rows = 0) {
    const made = typeof from === 'number';
    this.width = made ? from : by;
    this.height = made ? by : rows;
    this.data = made ? new Uint8ClampedArray(this.width * this.height * 4) : from;
  }
}

class Channel {
  readonly port1 = { onmessage: null };
  readonly port2 = { postMessage: () => undefined };
}

Object.assign(globalThis, { Path2D: Path, ImageData: Pixels, MessageChannel: Channel });
