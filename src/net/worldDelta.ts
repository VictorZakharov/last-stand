// Native dedicated fights only. The relay replaces the four-byte address with the authenticated sender's
// length and name. Frame 0 stands alone. Every other frame depends on the previous one on this socket.
// JSON keeps the small, irregular event and run fields. Only the repeated enemy table is binary.
import type { WorldMessage } from './sync';

type Row = (string | number)[];
const SIZE = 64 * 1024;
const FULL = 255;
const encoder = new TextEncoder();
const decoder = new TextDecoder('utf-8', { fatal: true });
// x, z, facing, life, action, time, duration, flags. snap() already rounds to hundredths.
const SCALE = [1, 100, 100, 100, 1, 0, 100, 100, 1];

export class WorldWriter {
  private bytes = new Uint8Array(SIZE);
  private view = new DataView(this.bytes.buffer);
  private cursor = 0;
  private frame = 0;
  private last = new Map<number, Row>();
  private next = new Map<number, Row>();

  reset(): void {
    this.frame = 0;
    this.last.clear();
    this.next.clear();
  }

  private integer(n: number): void {
    if (!Number.isSafeInteger(n) || Math.abs(n) > 0x3fffffff) throw new RangeError();
    let bits = (n << 1) ^ (n >> 31);
    while (bits >= 128) {
      this.bytes[this.cursor++] = bits | 128;
      bits >>>= 7;
    }
    this.bytes[this.cursor++] = bits;
  }

  /** Consume the returned view with WebSocket.send before writing the next frame. */
  pack(address: number, message: WorldMessage): Uint8Array | null {
    const s = message.s;
    if (!s) return null;
    this.view.setUint32(0, address, true);
    this.bytes[4] = this.frame;
    const header = JSON.stringify({ ...message, s: { ...s, e: [] } });
    const { read, written } = encoder.encodeInto(header, this.bytes.subarray(7));
    if (read !== header.length) { this.reset(); return null; }
    this.view.setUint16(5, written, true);
    this.cursor = 7 + written;
    this.next.clear();
    try {
      for (const row of s.e) {
        const id = row[0] as number;
        if (row.length !== 9 || this.next.has(id)) throw new RangeError();
        this.integer(id);
        const old = this.frame ? this.last.get(id) : undefined;
        let mask = FULL;
        if (old) {
          mask = 0;
          for (let i = 1; i <= 8; i++) if (old[i] !== row[i]) mask |= 1 << (i - 1);
        }
        this.bytes[this.cursor++] = mask;
        for (let i = 1; i <= 8; i++) {
          if (!(mask & (1 << (i - 1)))) continue;
          if (i === 5) {
            if (typeof row[i] !== 'string') throw new RangeError();
            const action = encoder.encode(row[i] as string);
            this.integer(action.length);
            this.bytes.set(action, this.cursor);
            this.cursor += action.length;
          } else {
            const value = row[i] as number;
            const units = Math.round(value * SCALE[i]);
            if (units / SCALE[i] !== value) throw new RangeError();
            const base = mask === FULL ? 0 : Math.round((old![i] as number) * SCALE[i]);
            this.integer(units - base);
          }
        }
        if (this.cursor > SIZE) throw new RangeError();
        this.next.set(id, row);
      }
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      // An unfamiliar row or a packet over the limit stays on the ordinary JSON path.
      this.reset();
      return null;
    }
    const previous = this.last;
    this.last = this.next;
    this.next = previous;
    this.frame = (this.frame + 1) % 60;
    return this.bytes.subarray(0, this.cursor);
  }
}

/** Each sender has one stream. Keep exactly the previous frame, never any removed foes. */
export class WorldReader {
  private last = new Map<number, Row>();
  private next = new Map<number, Row>();
  private expected = 0;

  unpack(bytes: Uint8Array): WorldMessage | null {
    try {
      const frame = bytes[0], start = 3 + bytes[1] + 256 * bytes[2];
      const message: WorldMessage = JSON.parse(decoder.decode(bytes.subarray(3, start)));
      if (!(start <= bytes.length && message.s && Array.isArray(message.s.e) && !message.s.e.length)) throw new Error();
      if (frame !== 0 && frame !== this.expected) {
        // Missed a delta. Continue delivering independent events until the next full table.
        this.expected = 0;
        delete message.s;
        return message;
      }
      let cursor = start;
      const integer = () => {
        let bits = 0;
        for (let shift = 0; shift <= 28 && cursor < bytes.length; shift += 7) {
          const n = bytes[cursor++];
          if (shift === 28 && n > 7) throw new RangeError();
          bits |= (n & 127) << shift;
          if (n < 128) return (bits >>> 1) ^ -(bits & 1);
        }
        throw new RangeError();
      };
      this.next.clear();
      while (cursor < bytes.length) {
        const id = integer();
        if (this.next.has(id) || cursor >= bytes.length) throw new RangeError();
        const mask = bytes[cursor++];
        const old = frame ? this.last.get(id) : undefined;
        if (mask !== FULL && !old) throw new RangeError();
        const row: Row = mask === FULL ? [id] : old!.slice();
        for (let i = 1; i <= 8; i++) {
          if (!(mask & (1 << (i - 1)))) continue;
          if (i === 5) {
            const length = integer();
            if (length < 0 || cursor + length > bytes.length) throw new RangeError();
            row[i] = decoder.decode(bytes.subarray(cursor, cursor + length));
            cursor += length;
          } else {
            const base = mask === FULL ? 0 : Math.round((old![i] as number) * SCALE[i]);
            row[i] = (base + integer()) / SCALE[i];
          }
        }
        this.next.set(id, row);
        message.s.e.push(row);
      }
      const previous = this.last;
      this.last = this.next;
      this.next = previous;
      this.expected = frame + 1;
      return message;
    } catch {
      this.expected = 0;
      return null;
    }
  }
}

/** One reader per authenticated fight server, scoped to this relay connection. */
export class WorldStreams {
  private readers = new Map<string, WorldReader>();

  read(bytes: Uint8Array) {
    const n = bytes[0];
    if (!n || n > 48 || bytes.length < n + 4) return null;
    const from = String.fromCharCode(...bytes.subarray(1, 1 + n));
    let reader = this.readers.get(from);
    if (!reader) this.readers.set(from, reader = new WorldReader());
    const d = reader.unpack(bytes.subarray(n + 1));
    return d && { ch: 'w' as const, from, d };
  }

  left(id: string): void { this.readers.delete(id); }
}
