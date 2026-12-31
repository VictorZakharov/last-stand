// What a room's players are sent: a message is framed once for them all, and in a crowded room gathered. There it goes
// at once to a peer sent nothing for `every` ms, and the ones after it wait up to that long and go in one write. Framed
// and written for each peer apart, a full room's relay spent nearly all its time there. The bytes are the same frames
// in the same order, so no game sees a difference.
import { Sender } from 'ws';

/** `text` as the one WebSocket frame every peer is sent (a server's frames carry no mask, so they can share it). */
export function framed(text) {
  return Buffer.concat(Sender.frame(Buffer.from(text), { fin: true, rsv1: false, opcode: 1, mask: false, readOnly: true }));
}

export class Gather {
  /** each socket's frames waiting, and when it was last written to */
  waiting = new Map();
  wrote = new WeakMap();
  timer = null;

  constructor(every) { this.every = every; }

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
    const now = performance.now();
    if (now - (this.wrote.get(wire) ?? -Infinity) >= this.every) {
      this.wrote.set(wire, now);
      wire.write(frame);
      return;
    }
    this.waiting.set(wire, [frame]);
    this.timer ??= setTimeout(() => this.flush(), this.every);
  }

  /** Everything waiting written now. */
  flush() {
    clearTimeout(this.timer);
    this.timer = null;
    const now = performance.now();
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
      this.wrote.set(wire, now);
    }
    this.waiting.clear();
  }
}

function sameFrames(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
}
