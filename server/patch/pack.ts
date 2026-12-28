// A save's rows (freeze.ts) as one string: a byte or two for most cells, a long number or a name written once and
// named by its place after that. As JSON a crowded wave took 315 KB, most of it the digits of its bodies' poses, and
// the platform writes room.memory out every second.
const NULL = 0, TRUE = 1, FALSE = 2, NUMBER = 3, NUMBER_AGAIN = 4, TEXT = 5, TEXT_AGAIN = 6, UP = 7, DOWN = 8, LIST = 9;
// Most links in freeze.ts are [row], in first-visit order. These tags encode the entire list,
// including its brackets. Arena links are [-1 - index]. The old list tags still read as before.
const NEXT_ROW = 10, ROW = 11, ARENA = 12;
/** from here: a list of this many cells and fewer than `LISTS`; then the small whole numbers from `-LEAST` up */
const SHORT_LIST = 16, LISTS = 32, SMALL = SHORT_LIST + LISTS, LEAST = 8, MOST = 255 - SMALL - LEAST;
const DIGITS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

type Plain = null | boolean | number | string | readonly Plain[];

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

  write(value: Plain): void {
    if (typeof value === 'number') this.number(value);
    else if (value === null) this.byte(NULL);
    else if (value === true) this.byte(TRUE);
    else if (value === false) this.byte(FALSE);
    else if (typeof value === 'string') this.text(value);
    else {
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
    const { bytes, at } = this, parts: string[] = [];
    let part = '';
    for (let i = 0; i < at; i += 3) {
      const three = bytes[i] << 16 | (i + 1 < at ? bytes[i + 1] << 8 : 0) | (i + 2 < at ? bytes[i + 2] : 0);
      part += DIGITS[three >> 18] + DIGITS[three >> 12 & 63] + DIGITS[three >> 6 & 63] + DIGITS[three & 63];
      if (part.length < 4096) continue;
      parts.push(part);
      part = '';
    }
    return `${at}.${parts.join('')}${part}`;
  }
}

class Reader {
  private readonly bytes: Uint8Array;
  private at = 0;
  private readonly numbers: number[] = [];
  private readonly texts: string[] = [];
  private nextRow = 0;

  constructor(text: string) {
    const dot = text.indexOf('.'), length = Number(text.slice(0, dot));
    if (!Number.isInteger(length) || text.length - dot - 1 !== Math.ceil(length / 3) * 4) throw new Error('A save cut short');
    const values = new Uint8Array(128);
    for (let i = 0; i < 64; i++) values[DIGITS.charCodeAt(i)] = i;
    this.bytes = new Uint8Array(length + 2);
    for (let i = dot + 1, to = 0; i < text.length; i += 4, to += 3) {
      const three = values[text.charCodeAt(i)] << 18 | values[text.charCodeAt(i + 1)] << 12
        | values[text.charCodeAt(i + 2)] << 6 | values[text.charCodeAt(i + 3)];
      this.bytes[to] = three >> 16;
      this.bytes[to + 1] = three >> 8;
      this.bytes[to + 2] = three;
    }
  }

  private byte(): number {
    if (this.at >= this.bytes.length) throw new Error('A save cut short');
    return this.bytes[this.at++];
  }

  private count(): number {
    let value = 0, scale = 1, byte = this.byte();
    for (; byte > 127; byte = this.byte(), scale *= 128) value += (byte - 128) * scale;
    return value + byte * scale;
  }

  read(): Plain {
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
    for (let i = 0; i < length; i++) out.push(this.read());
    return out;
  }
}

/** `value` as one string. */
export function pack(value: Plain): string {
  const writer = new Writer();
  writer.write(value);
  return writer.toString();
}

/** What `pack` was given, or an error where the string isn't whole. */
export const unpack = (text: string): Plain => new Reader(text).read();
