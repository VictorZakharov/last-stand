// The frame server's side of `SyncFrames` (`syncFrames.mjs`), in a worker thread of its own: it hands each tape the
// game's thread posts to Bulwark's `serve` in order, drawn unseen, counts each frame drawn, and as the game's thread
// asks for one (waiting on it, `Atomics.wait`) has the last frame read back into the memory the two share.
import { parentPort, workerData } from 'node:worker_threads';
import { FrameServer } from './frameServer.mjs';
import { CONTROL } from './syncFrames.mjs';

const control = new Int32Array(workerData.control);
const pixels = new Uint8Array(workerData.pixels);
const server = new FrameServer();

/** A frame drawn unseen: its unknown records and its count, which wakes a wait for it. */
function drawn(frame) {
  Atomics.add(control, CONTROL.unknown, frame.unknown);
  Atomics.add(control, CONTROL.drawn, 1);
  Atomics.notify(control, CONTROL.drawn);
}

/** The last frame read back: its pixels and size written where the game's thread reads them, then which frame it
 *  is, which wakes the read. */
function read(frame, which) {
  const bytes = frame.width * frame.height * 4;
  if (bytes > pixels.length) {
    Atomics.store(control, CONTROL.failed, 1);
  } else {
    pixels.set(frame.pixels.subarray(0, bytes));
  }
  Atomics.store(control, CONTROL.width, frame.width);
  Atomics.store(control, CONTROL.height, frame.height);
  Atomics.store(control, CONTROL.pixelsOf, which);
  Atomics.notify(control, CONTROL.pixelsOf);
}

/** A tape the server refused: said, and counted as drawn so no wait hangs on it. */
function refused(error) {
  parentPort.postMessage({ refused: String(error?.message ?? error) });
  Atomics.store(control, CONTROL.failed, 1);
  Atomics.add(control, CONTROL.drawn, 1);
  Atomics.notify(control, CONTROL.drawn);
  Atomics.store(control, CONTROL.pixelsOf, -1);
  Atomics.notify(control, CONTROL.pixelsOf);
}

parentPort.on('message', async (message) => {
  if (message.tape) {
    server.draw(new Uint8Array(message.tape), { seen: false }).then(drawn, refused);
    return;
  }
  if (message.readLast) {
    server.readLast().then((frame) => read(frame, message.readLast), refused);
    return;
  }
  if (message.close) {
    await server.close();
    parentPort.postMessage({ closed: true, said: server.said });
  }
});
