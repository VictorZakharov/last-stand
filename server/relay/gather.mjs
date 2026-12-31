// Frame each message once. In a crowd, send everything received in one poll together,
// without making inputs wait for a timer. The peers still see individual frames in order.
import { Sender } from 'ws';

/** `text` as the one WebSocket frame every peer is sent (a server's frames carry no mask, so they can share it). */
export function framed(text) {
  const binary = Buffer.isBuffer(text);
  return Buffer.concat(Sender.frame(binary ? text : Buffer.from(text), {
    fin: true, rsv1: false, opcode: binary ? 2 : 1, mask: false, readOnly: true,
  }));
}

export class Gather {
  waiting = new Map();
  pending = null;

  /** `frame` to the peer behind the TCP socket `wire`, at once unless his room is `crowded` or frames wait for him. */
  send(wire, frame, crowded = true) {
    const frames = this.waiting.get(wire);
    if (frames) {
      frames.push(frame);
      return;
    }
    if (!crowded) {
      wire.write(frame);
      return;
    }
    this.waiting.set(wire, [frame]);
    this.pending ??= setImmediate(() => this.flush());
  }

  /** Everything waiting written now. */
  flush() {
    clearImmediate(this.pending);
    this.pending = null;
    // Broadcast recipients usually entered the queue together. Share a write
    // buffer only for exactly the same sequence, including private frames.
    let previous, joined;
    for (const [wire, frames] of this.waiting) {
      if (!wire.writable) continue;
      if (frames.length === 1) wire.write(frames[0]);
      else {
        if (!previous || !sameFrames(previous, frames)) {
          previous = frames;
          joined = Buffer.concat(frames);
        }
        wire.write(joined);
      }
    }
    this.waiting.clear();
  }
}

function sameFrames(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
