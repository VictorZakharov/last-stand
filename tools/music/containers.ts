// What a track's files say of themselves, read from their headers alone (no decoding, no ffmpeg): an MP3's first
// frame and its LAME tag, and a WebM's EBML header and track entry. The music's gate (`check.ts`) reads them for
// every file in a fraction of a second.

/** An MP3's first frame and the tag LAME writes in it. */
export interface Mp3Header {
  /** MPEG-1 Layer III */
  layer3: boolean;
  rate: number;
  channels: number;
  /** `Xing` for VBR, `Info` for CBR, null when it has neither */
  tag: 'Xing' | 'Info' | null;
  /** the encoder its LAME tag names (`LAME3.100`, or ffmpeg's `Lavc60.21`), null when there's none */
  encoder: string | null;
  /** the frames it holds and the encoder's delay and padding (samples), null without a tag */
  frames: number | null;
  delay: number | null;
  padding: number | null;
}

const MPEG1_RATES = [44100, 48000, 32000];

/** The header of the MP3 in `bytes`, or an error saying why it isn't one. */
export function readMp3Header(bytes: Uint8Array): Mp3Header {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const start = afterId3(bytes);
  if (start + 4 > bytes.length || bytes[start] !== 0xff || (bytes[start + 1] & 0xe0) !== 0xe0) {
    throw new Error('no MPEG frame at its start');
  }
  const header = view.getUint32(start);
  const version = (header >>> 19) & 3;
  const layer = (header >>> 17) & 3;
  const rateIndex = (header >>> 10) & 3;
  const mono = ((header >>> 6) & 3) === 3;
  const layer3 = version === 3 && layer === 1;
  const sideInfo = mono ? 17 : 32;
  const tagAt = start + 4 + sideInfo;
  const result: Mp3Header = {
    layer3,
    rate: version === 3 ? (MPEG1_RATES[rateIndex] ?? 0) : 0,
    channels: mono ? 1 : 2,
    tag: null,
    encoder: null,
    frames: null,
    delay: null,
    padding: null,
  };
  if (!layer3) return result;
  const tag = ascii(bytes, tagAt, 4);
  if (tag !== 'Xing' && tag !== 'Info') return result;
  result.tag = tag;
  return { ...result, ...readXing(bytes, view, tagAt) };
}

/** Where the audio starts past an ID3v2 tag, if there's one. */
function afterId3(bytes: Uint8Array): number {
  if (ascii(bytes, 0, 3) !== 'ID3') return 0;
  const size = (bytes[6] << 21) | (bytes[7] << 14) | (bytes[8] << 7) | bytes[9];
  return 10 + size;
}

/** The Xing/Info tag at `at` and the LAME tag after it. */
function readXing(bytes: Uint8Array, view: DataView, at: number): Partial<Mp3Header> {
  const flags = view.getUint32(at + 4);
  let offset = at + 8;
  let frames: number | null = null;
  if (flags & 1) {
    frames = view.getUint32(offset);
    offset += 4;
  }
  if (flags & 2) offset += 4;
  if (flags & 4) offset += 100;
  // (the Xing quality: ffmpeg's muxer writes 0 whatever LAME's VBR quality was, so it says nothing)
  if (flags & 8) offset += 4;
  const encoder = ascii(bytes, offset, 9);
  if (!encoder.startsWith('LAME') && !encoder.startsWith('Lavc')) return { frames };
  const delays = offset + 21;
  const delay = (bytes[delays] << 4) | (bytes[delays + 1] >>> 4);
  const padding = ((bytes[delays + 1] & 0x0f) << 8) | bytes[delays + 2];
  return { frames, encoder, delay, padding };
}

/** How many samples a channel an MP3 decodes to, its encoder's delay and padding trimmed (null without a tag). */
export function mp3Samples(header: Mp3Header): number | null {
  if (header.frames === null || header.delay === null || header.padding === null) return null;
  return header.frames * 1152 - header.delay - header.padding;
}

/** A WebM's header: its document type and its tracks. */
export interface WebmHeader {
  docType: string | null;
  tracks: WebmTrack[];
}

/** Track metadata read from a WebM container. */
export interface WebmTrack {
  codec: string | null;
  /** 2 for audio */
  type: number | null;
  rate: number | null;
  channels: number | null;
}

const EBML = 0x1a45dfa3;
const DOC_TYPE = 0x4282;
const SEGMENT = 0x18538067;
const TRACKS = 0x1654ae6b;
const TRACK_ENTRY = 0xae;
const CODEC_ID = 0x86;
const TRACK_TYPE = 0x83;
const AUDIO = 0xe1;
const SAMPLING_FREQUENCY = 0xb5;
const CHANNELS = 0x9f;
const CLUSTER = 0x1f43b675;

/** An element's id, where its body starts and how long it is (null: of unknown size). */
interface Element {
  id: number;
  body: number;
  size: number | null;
}

/** The header of the WebM in `bytes`, or an error saying why it isn't one. */
export function readWebmHeader(bytes: Uint8Array): WebmHeader {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const first = element(bytes, 0);
  if (first.id !== EBML || first.size === null) throw new Error('no EBML header at its start');
  let docType: string | null = null;
  for (const child of children(bytes, first.body, first.body + first.size)) {
    if (child.id === DOC_TYPE) docType = ascii(bytes, child.body, child.size ?? 0).replace(/\0+$/, '');
  }
  const segment = element(bytes, first.body + first.size);
  if (segment.id !== SEGMENT) return { docType, tracks: [] };
  const segmentEnd = segment.size === null ? bytes.length : segment.body + segment.size;
  const tracks: WebmTrack[] = [];
  for (const child of children(bytes, segment.body, segmentEnd)) {
    if (child.id === CLUSTER) break;
    if (child.id !== TRACKS || child.size === null) continue;
    for (const entry of children(bytes, child.body, child.body + child.size)) {
      if (entry.id === TRACK_ENTRY && entry.size !== null) tracks.push(readTrack(bytes, view, entry));
    }
  }
  return { docType, tracks };
}

function readTrack(bytes: Uint8Array, view: DataView, entry: Element): WebmTrack {
  const track: WebmTrack = { codec: null, type: null, rate: null, channels: null };
  for (const field of children(bytes, entry.body, entry.body + (entry.size ?? 0))) {
    const size = field.size ?? 0;
    if (field.id === CODEC_ID) track.codec = ascii(bytes, field.body, size);
    if (field.id === TRACK_TYPE) track.type = unsigned(bytes, field.body, size);
    if (field.id !== AUDIO) continue;
    for (const audio of children(bytes, field.body, field.body + size)) {
      const audioSize = audio.size ?? 0;
      if (audio.id === SAMPLING_FREQUENCY) track.rate = float(view, audio.body, audioSize);
      if (audio.id === CHANNELS) track.channels = unsigned(bytes, audio.body, audioSize);
    }
  }
  return track;
}

/** The elements from `from` to `to`, one after another; it stops at one of unknown size (a live stream's cluster). */
function* children(bytes: Uint8Array, from: number, to: number): Generator<Element> {
  let at = from;
  while (at < Math.min(to, bytes.length)) {
    const child = element(bytes, at);
    yield child;
    if (child.size === null) return;
    at = child.body + child.size;
  }
}

/** The element at `at`: its id (its marker kept, as the spec writes ids) and its size (its marker cleared). */
function element(bytes: Uint8Array, at: number): Element {
  const id = vint(bytes, at, true);
  const size = vint(bytes, at + id.length, false);
  const unknown = size.value === 2 ** (7 * size.length) - 1;
  return { id: id.value, body: at + id.length + size.length, size: unknown ? null : size.value };
}

/** A variable-length integer at `at`: its value and its length in bytes. */
function vint(bytes: Uint8Array, at: number, keepMarker: boolean): { value: number; length: number } {
  const lead = bytes[at];
  if (lead === undefined || lead === 0) throw new Error(`a broken element at byte ${at}`);
  const length = Math.clz32(lead) - 23;
  let value = keepMarker ? lead : lead & (0xff >> length);
  for (let index = 1; index < length; index++) value = value * 256 + bytes[at + index];
  return { value, length };
}

function unsigned(bytes: Uint8Array, at: number, size: number): number {
  let value = 0;
  for (let index = 0; index < size; index++) value = value * 256 + bytes[at + index];
  return value;
}

function float(view: DataView, at: number, size: number): number | null {
  if (size === 4) return view.getFloat32(at);
  if (size === 8) return view.getFloat64(at);
  return null;
}

function ascii(bytes: Uint8Array, at: number, length: number): string {
  return String.fromCharCode(...bytes.subarray(at, at + length));
}
