// A save's rows (freeze.ts) as one string: a byte or two for most cells, a long number or a name written once and
// named by its place after that. As JSON a crowded wave took 315 KB, most of it the digits of its bodies' poses, and
// the platform writes room.memory out every second.
const NULL = 0, TRUE = 1, FALSE = 2, NUMBER = 3, NUMBER_AGAIN = 4, TEXT = 5, TEXT_AGAIN = 6, UP = 7, DOWN = 8, LIST = 9;
// Most links in freeze.ts are [row], in first-visit order. These tags encode the entire list,
// including its brackets. Arena links are [-1 - index]. The old list tags still read as before.
const NEXT_ROW = 10, ROW = 11, ARENA = 12, FIELDS = 13;
/** from here: a list of this many cells and fewer than `LISTS`; then the small whole numbers from `-LEAST` up */
const SHORT_LIST = 16, LISTS = 32, SMALL = SHORT_LIST + LISTS, LEAST = 8, MOST = 255 - SMALL - LEAST;
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

type Plain = null | boolean | number | string | readonly Plain[];
type Input = Plain | Fields | readonly Input[];

// Two common fields per byte. Only the exceptions use the checkpoint's number, text and link dictionaries.
// The packed part belongs to the live object. Reuse it even when other objects get different row numbers.
const UNSET = 14, OTHER = 15;
const SIMPLE = [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, false, true, null];

/** One record, updated in place. The small fields never need to become a row of JS values. */
export class Fields {
  shape = 0;
  readonly tags: Uint8Array;
  readonly extra: Plain[] = [];
  readonly length: number;
  private count = 0;

  constructor(length: number) {
    this.length = length;
    this.tags = new Uint8Array(Math.ceil(length / 2));
  }

  begin(shape: number): void {
    this.shape = shape;
    this.count = 0;
  }

  set(i: number, value: Plain): void {
    const tag = typeof value === 'number' && value >= -1 && value <= 9 && Number.isInteger(value) ? value + 1
      : value === false ? 11 : value === true ? 12 : value === null ? 13
      : Array.isArray(value) && !value.length ? UNSET : OTHER;
    const at = i >> 1, shift = (i & 1) * 4, was = this.tags[at];
    if ((was >> shift & 15) !== tag) this.tags[at] = (was & ~(15 << shift)) | tag << shift;
    if (tag === OTHER) {
      if (this.extra[this.count] !== value) this.extra[this.count] = value;
      this.count++;
    }
  }

  finish(): void {
    if (this.extra.length !== this.count) this.extra.length = this.count;
  }
}

const ascii = Uint8Array.from(DIGITS, c => c.charCodeAt(0));
const decoder = new TextDecoder();
const values = new Uint8Array(128).fill(255);
for (let i = 0; i < ascii.length; i++) values[ascii[i]] = i;

const double = new DataView(new ArrayBuffer(8));

class Writer {
  private bytes = new Uint8Array(1 << 16);
  private at = 0;
  private readonly numbers = new Map<number, number>();
  private readonly texts = new Map<string, number>();
  private nextRow = 0;

  private byte(value: number): void {
    if (this.at === this.bytes.length) {
      const more = new Uint8Array(this.at * 2);
      more.set(this.bytes);
      this.bytes = more;
    }
    this.bytes[this.at++] = value;
  }

  /** a whole number, seven bits a byte */
  private count(value: number): void {
    for (; value > 127; value = Math.floor(value / 128)) this.byte(value % 128 + 128);
    this.byte(value);
  }

  write(value: Input): void {
    if (typeof value === 'number') this.number(value);
    else if (value === null) this.byte(NULL);
    else if (value === true) this.byte(TRUE);
    else if (value === false) this.byte(FALSE);
    else if (typeof value === 'string') this.text(value);
    else if (value instanceof Fields) {
      this.byte(FIELDS);
      this.count(value.shape);
      this.count(value.length);
      const { tags, extra } = value;
      if (this.at + tags.length <= this.bytes.length) {
        this.bytes.set(tags, this.at);
        this.at += tags.length;
      } else for (const tag of tags) this.byte(tag);
      for (let i = 0; i < extra.length; i++) this.write(extra[i]);
    } else {
      const id = value[0];
      if (value.length === 1 && typeof id === 'number' && Number.isInteger(id) && Math.abs(id) < 2 ** 40) {
        if (id < 0) {
          this.byte(ARENA);
          this.count(-1 - id);
        } else if (id === this.nextRow) {
          this.byte(NEXT_ROW);
          this.nextRow++;
        } else {
          this.byte(ROW);
          this.count(id);
          this.nextRow = Math.max(this.nextRow, id + 1);
        }
        return;
      }
      if (value.length < LISTS) this.byte(SHORT_LIST + value.length);
      else {
        this.byte(LIST);
        this.count(value.length);
      }
      for (let i = 0; i < value.length; i++) this.write(value[i]);
    }
  }

  private number(value: number): void {
    if (Number.isInteger(value) && Math.abs(value) < 2 ** 40) {
      if (value >= -LEAST && value <= MOST) this.byte(SMALL + LEAST + value);
      else {
        this.byte(value < 0 ? DOWN : UP);
        this.count(Math.abs(value));
      }
      return;
    }
    const before = this.numbers.get(value);
    if (before !== undefined) {
      this.byte(NUMBER_AGAIN);
      this.count(before);
      return;
    }
    this.numbers.set(value, this.numbers.size);
    this.byte(NUMBER);
    double.setFloat64(0, value);
    for (let i = 0; i < 8; i++) this.byte(double.getUint8(i));
  }

  private text(value: string): void {
    const before = this.texts.get(value);
    if (before !== undefined) {
      this.byte(TEXT_AGAIN);
      this.count(before);
      return;
    }
    this.texts.set(value, this.texts.size);
    this.byte(TEXT);
    this.count(value.length);
    for (let i = 0; i < value.length; i++) this.count(value.charCodeAt(i));
  }

  /** the bytes as text, six bits a character, all of which JSON writes as they are */
  toString(): string {
    const { bytes, at } = this;
    const out = new Uint8Array(Math.ceil(at / 3) * 4);
    for (let i = 0, k = 0; i < at; i += 3) {
      const three = bytes[i] << 16 | bytes[i + 1] << 8 | bytes[i + 2];
      out[k++] = ascii[three >> 18];
      out[k++] = ascii[three >> 12 & 63];
      out[k++] = ascii[three >> 6 & 63];
      out[k++] = ascii[three & 63];
    }
    return at + '.' + decoder.decode(out);
  }
}

// Base64, cells and dictionary data all have independent bounds. Charge work even for a huge single list.
// The room clock may be frozen during the handler.
const SLICE = 4096;

class Reader {
  private readonly bytes: Uint8Array;
  private readonly end: number;
  private at = 0;
  private readonly numbers: number[] = [];
  private readonly texts: string[] = [];
  private nextRow = 0;

  private readonly start: number;
  private readonly stack: { out: Plain[]; end: number; flags: number }[] = [];

  constructor(text: string) {
    const dot = text.indexOf('.'), length = Number(text.slice(0, dot));
    if (dot < 1 || !Number.isSafeInteger(length) || length <= 0 || text.length - dot - 1 !== Math.ceil(length / 3) * 4) {
      throw new Error('A save cut short');
    }
    this.end = length;
    this.start = dot + 1;
    this.bytes = new Uint8Array(length + 2);
  }

  *decode(text: string): Generator<void, Plain> {
    for (let i = this.start, to = 0; i < text.length; i += 4, to += 3) {
      if (to && to % (6 * SLICE) === 0) yield;
      const a = values[text.charCodeAt(i)], b = values[text.charCodeAt(i + 1)];
      const c = values[text.charCodeAt(i + 2)], d = values[text.charCodeAt(i + 3)];
      if (!(a < 64 && b < 64 && c < 64 && d < 64)) throw new Error('Invalid save alphabet');
      const three = a << 18 | b << 12 | c << 6 | d;
      this.bytes[to] = three >> 16;
      this.bytes[to + 1] = three >> 8;
      this.bytes[to + 2] = three;
    }
    yield;
    const root = this.read();
    let left = SLICE, from = this.at;
    while (this.stack.length) {
      const { out, end, flags } = this.stack[this.stack.length - 1];
      if (out.length === end) {
        this.stack.pop();
        continue;
      }
      if (!left-- || this.at - from >= SLICE * 2) {
        yield;
        left = SLICE - 1;
        from = this.at;
      }
      // Cell zero in a field row is its shape. The rest come from the two nibbles of each flag byte or the ordinary stream.
      const i = out.length - 1;
      const tag = flags < 0 ? OTHER : this.bytes[flags + (i >> 1)] >> ((i & 1) * 4) & 15;
      out.push(tag === OTHER ? this.read() : tag === UNSET ? [] : SIMPLE[tag]);
    }
    if (this.at !== this.end) throw new Error('Trailing save data');
    return root;
  }

  private byte(): number {
    if (this.at >= this.end) throw new Error('A save cut short');
    return this.bytes[this.at++];
  }

  private count(): number {
    let value = 0, scale = 1, byte = this.byte();
    for (; byte > 127; byte = this.byte(), scale *= 128) value += (byte - 128) * scale;
    return value + byte * scale;
  }

  private read(): Plain {
    const tag = this.byte();
    if (tag >= SMALL) return tag - SMALL - LEAST;
    if (tag >= SHORT_LIST) return this.list(tag - SHORT_LIST);
    switch (tag) {
      case NULL: return null;
      case TRUE: return true;
      case FALSE: return false;
      case UP: return this.count();
      case DOWN: return -this.count();
      case LIST: return this.list(this.count());
      case FIELDS: {
        const row: Plain[] = [this.count()], n = this.count(), from = this.at;
        this.at += Math.ceil(n / 2);
        if (this.at > this.end) throw new Error('A save cut short');
        this.stack.push({ out: row, end: n + 1, flags: from });
        return row;
      }
      case NEXT_ROW: return [this.nextRow++];
      case ROW: {
        const id = this.count();
        this.nextRow = Math.max(this.nextRow, id + 1);
        return [id];
      }
      case ARENA: return [-1 - this.count()];
      case NUMBER_AGAIN: return this.numbers[this.count()];
      case TEXT_AGAIN: return this.texts[this.count()];
      case NUMBER: {
        for (let i = 0; i < 8; i++) double.setUint8(i, this.byte());
        const value = double.getFloat64(0);
        this.numbers.push(value);
        return value;
      }
      case TEXT: {
        let value = '';
        for (let left = this.count(); left > 0; left--) value += String.fromCharCode(this.count());
        this.texts.push(value);
        return value;
      }
      default: throw new Error('A save has a cell of no kind');
    }
  }

  private list(length: number): Plain[] {
    const out: Plain[] = [];
    if (length) this.stack.push({ out, end: length, flags: -1 });
    return out;
  }
}

/** `value` as one string. */
export function pack(value: Input): string {
  const writer = new Writer();
  writer.write(value);
  return writer.toString();
}

/** What `pack` was given, or an error where the string isn't whole. */
export function unpack(text: string): Plain {
  const steps = unpackSteps(text);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/** Restore a checkpoint in bounded slices, without recursion even through a long nested list. */
export function unpackSteps(text: string): Generator<void, Plain> {
  return new Reader(text).decode(text);
}
