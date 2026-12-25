// A track streamed in chunks (`npm run music -- make` writes them, `src/audio/music/<id>/`): Opus in WebM, about 3 s
// each, fetched as they're about to play, two ahead of the one playing, so a visit of a few seconds downloads a few
// tens of KB and never the whole track, and only a few chunks are ever decoded at once (a whole track's decoded
// samples were 20 MB a minute). Each chunk is a buffer source started on the context's clock where the one before
// ends; both carry the music past their join (the chunk's pad), crossfaded over `fade` frames centred on it, so two
// chunks' coding noise never meets in a step. Past the loop's last chunk comes its first: the seam is one more join.
// A chunk is fetched as any file is (the service worker keeps it once fetched: offline, what was heard plays).
import type { ChunkLayout, ChunkManifest, FILM_CUES, TrackId } from '../data/music';
import { Track, type Piece } from './musicTrack';
import { musicBytes } from './musicBytes';

const MANIFESTS = import.meta.glob<ChunkManifest>('../audio/music/*/chunks.json', { eager: true, import: 'default' });
const CHUNK_URLS = import.meta.glob<string>('../audio/music/*/*.webm', {
  eager: true, query: '?url', import: 'default',
});

/** how often the chunks ahead are scheduled (ms: a timer, not the frames, which the lab holds as it listens) */
const KEEP_UP_MS = 200;
/** how far ahead of the clock the next chunk is started (s: past a timer's tick or two) */
const SCHEDULE_AHEAD = 1;
/** the chunks fetched past the one playing */
const FETCH_AHEAD = 2;
/** how long a chunk that couldn't be fetched (offline, never heard) waits to be asked for again (ms) */
const RETRY_MS = 5000;
/** how far after the clock a start from silence is set (s: never in the past) */
const START_LEAD = 0.02;

/** A track's chunks: their layout and each one's address. */
export interface Chunks<Layout extends ChunkLayout = ChunkManifest> {
  manifest: Layout;
  urls: string[];
}

/** `id`'s chunks, if it has them all. */
export function chunksOf(id: TrackId | (typeof FILM_CUES)[number]): Chunks | null {
  const manifest = MANIFESTS[`../audio/music/${id}/chunks.json`];
  if (!manifest) return null;
  const name = (index: number) => `../audio/music/${id}/${id}.${String(index).padStart(2, '0')}.webm`;
  const urls = manifest.chunks.map((_, index) => CHUNK_URLS[name(index)]);
  return urls.every(Boolean) ? { manifest, urls } : null;
}

/** A chunk playing or about to: its source, its own fader, and the context's times its span starts and ends. */
interface Scheduled {
  index: number;
  source: AudioBufferSourceNode;
  fader: GainNode;
  spanAt: number;
  endAt: number;
}

/** For a harness (`lab musicstream --canary`): leave a chunk's fader at its default gain (1) before its start. */
export const STREAM_FADER = { silenceBeforeStart: true };

/** A chunk's crossfade gain node: silent until `startWhen`, ramped in over `2 * half`, held, then ramped out over
 *  `endAt ± half`. Setting the gain to 0 at time 0 prevents a single-sample full-scale click when floating-point
 *  rounding puts `startWhen` a fraction of a sample past an integer frame on a 48 kHz context (`source.start` begins
 *  one sample before `setValueAtTime(0, startWhen)` takes effect while the default gain is still 1). */
export function chunkFader(ctx: BaseAudioContext, startWhen: number, endAt: number, half: number, level = 1): GainNode {
  const fader = ctx.createGain();
  if (STREAM_FADER.silenceBeforeStart) {
    fader.gain.value = 0;
    fader.gain.setValueAtTime(0, 0);
  }
  const fadeOutStart = Math.max(startWhen, endAt - half);
  const fadeInEnd = Math.min(startWhen + 2 * half, fadeOutStart);
  fader.gain.setValueAtTime(0, startWhen);
  fader.gain.linearRampToValueAtTime(level, fadeInEnd);
  fader.gain.setValueAtTime(level, fadeOutStart);
  fader.gain.linearRampToValueAtTime(0, endAt + half);
  return fader;
}

/** A track streamed in chunks. `undecodable` is told when a chunk can't be decoded (no Opus in this browser). */
export class StreamedTrack extends Track {
  private readonly stream: ChunkPlayer;

  constructor(id: TrackId, chunks: Chunks, undecodable: () => void) {
    super(id);
    this.stream = new ChunkPlayer(chunks, undecodable);
  }

  get playing(): boolean { return this.stream.playing; }
  get decoded(): boolean { return this.stream.ready(this.offset); }
  load(ctx: BaseAudioContext): void { this.stream.load(ctx, this.offset); }
  position(ctx: BaseAudioContext): number { return this.playing ? this.stream.position(ctx) : this.offset; }
  stop(ctx: BaseAudioContext): void {
    this.offset = this.position(ctx);
    this.stream.stop();
  }
  pieces(): ReadonlyMap<AudioBuffer, Piece> { return this.stream.pieces(); }
  protected play(ctx: BaseAudioContext, from: number, output: GainNode): void { this.stream.play(ctx, from, output); }
  protected letGo(): void { this.stream.release(); }
}

/** The audio-clock scheduler shared by looping music and the tour's one-shot narration. */
export class ChunkPlayer {
  private readonly decodedChunks = new Map<number, AudioBuffer>();
  private readonly asking = new Set<number>();
  private scheduled: Scheduled[] = [];
  private started = false;
  /** where it waits for a chunk that came too late (s), the clock going on without it */
  private stalledAt: number | null = null;
  /** the context's time and the track's (s) of the last start from silence */
  private anchor = { time: 0, at: 0 };
  private ctx: BaseAudioContext | null = null;
  private heardThrough: GainNode | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private retryAt = 0;
  /** bumped as its chunks are let go, so a decode asked for before is dropped */
  private generation = 0;

  constructor(private readonly chunks: Chunks<ChunkLayout>, private readonly undecodable: () => void) {}

  get stalled(): boolean { return this.stalledAt !== null; }

  get playing(): boolean { return this.started; }
  /** whether the chunk it plays now, or would start from, is decoded */
  ready(from: number): boolean {
    const at = this.started && this.ctx ? this.position(this.ctx) : from;
    return this.decodedChunks.has(this.indexAt(at));
  }

  load(ctx: BaseAudioContext, from: number): void {
    this.ctx = ctx;
    const index = this.indexAt(this.started ? this.position(ctx) : from);
    this.askFrom(index);
  }

  position(ctx: BaseAudioContext): number {
    if (this.stalledAt !== null) return this.stalledAt;
    return this.wrapped(this.anchor.at + Math.max(0, ctx.currentTime - this.anchor.time));
  }

  stop(): void {
    if (!this.started) return;
    for (const chunk of this.scheduled) this.end(chunk);
    this.scheduled = [];
    this.started = false;
    this.stalledAt = null;
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  pieces(): ReadonlyMap<AudioBuffer, Piece> {
    const pieces = new Map<AudioBuffer, Piece>();
    const add = (index: number, buffer: AudioBuffer | null) => {
      if (buffer) pieces.set(buffer, this.pieceOf(index));
    };
    for (const [index, buffer] of this.decodedChunks) add(index, buffer);
    for (const chunk of this.scheduled) add(chunk.index, chunk.source.buffer);
    return pieces;
  }

  play(ctx: BaseAudioContext, from: number, output: GainNode): void {
    this.ctx = ctx;
    this.heardThrough = output;
    this.started = true;
    this.startAt(this.indexAt(from), this.wrapped(from));
    this.timer = setInterval(() => this.keepUp(), KEEP_UP_MS);
    this.keepUp();
  }

  release(): void {
    this.stop();
    this.generation++;
    this.decodedChunks.clear();
    this.asking.clear();
  }

  private wrapped(at: number): number {
    const { loop, rate } = this.chunks.manifest;
    if (!loop) return at;
    const start = loop[0] / rate, end = loop[1] / rate;
    if (start === end) return Math.min(at, end);
    return at < end ? at : start + ((at - start) % (end - start));
  }

  /** The chunks ahead scheduled before they're due, fetched before that, and those played let go. */
  private keepUp(): void {
    const ctx = this.ctx;
    if (!this.started || !ctx) return;
    const now = ctx.currentTime;
    if (this.stalledAt !== null) {
      // (silent since a chunk came too late: on from it once it's here)
      const index = this.indexAt(this.stalledAt);
      if (this.decodedChunks.has(index)) this.startAt(index, this.stalledAt);
      else this.askFrom(index);
      return;
    }
    const last = this.scheduled[this.scheduled.length - 1];
    if (!last) return;
    const next = this.nextOf(last.index);
    if (next === null) return;
    this.askFrom(last.index);
    const half = this.chunks.manifest.fade / 2 / this.chunks.manifest.rate;
    if (last.endAt - now > SCHEDULE_AHEAD) return;
    if (this.decodedChunks.has(next) && last.endAt - half > now) {
      this.schedule(next, last.endAt, null);
    } else if (now > last.endAt - half) {
      // (too late for its join: silence until it's here, then on from its start)
      this.stalledAt = this.spanOf(next)[0];
    }
    this.keepOnly(last.index);
  }

  /** Started from silence at `at` (s) of chunk `index`, a crossfade's length in. */
  private startAt(index: number, at: number): void {
    const ctx = this.ctx!;
    const when = ctx.currentTime + START_LEAD;
    this.stalledAt = null;
    this.anchor = { time: when, at };
    this.schedule(index, when - (at - this.spanOf(index)[0]), at);
  }

  /** Chunk `index` played with its span starting at the context's `spanAt`: from `from` (s) if it starts from
   *  silence, else crossfaded in from half a fade before its join, and out over the next join. */
  private schedule(index: number, spanAt: number, from: number | null): void {
    const ctx = this.ctx!;
    const buffer = this.decodedChunks.get(index);
    if (!buffer || !this.heardThrough) return;
    const piece = this.pieceOf(index);
    const half = this.chunks.manifest.fade / 2 / this.chunks.manifest.rate;
    const playFrom = Math.max(piece.origin, from ?? piece.from - half);
    const next = this.nextOf(index);
    const playTo = next === null ? piece.to : piece.to + half;
    const startWhen = spanAt + (playFrom - piece.from);
    const endAt = spanAt + (piece.to - piece.from);
    const fader = chunkFader(ctx, startWhen, endAt, half);
    fader.connect(this.heardThrough);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(fader);
    const chunk: Scheduled = { index, source, fader, spanAt, endAt };
    source.onended = () => {
      this.scheduled = this.scheduled.filter((other) => other !== chunk);
      this.end(chunk);
      // (the last one run out with nothing after it, the page held past its end: on from the next once it's here)
      if (this.started && !this.scheduled.length && this.stalledAt === null) {
        if (next === null) {
          if (!this.chunks.manifest.loop) return this.release();
          // Leave the film clock at its last sample until the scene releases or re-cues it.
          if (this.timer !== null) clearInterval(this.timer);
          this.timer = null;
        } else this.stalledAt = this.spanOf(next)[0];
      }
    };
    source.start(startWhen, playFrom - piece.origin, playTo - playFrom);
    this.scheduled.push(chunk);
  }

  /** A chunk's source stopped and taken off. */
  private end(chunk: Scheduled): void {
    chunk.source.onended = null;
    try {
      chunk.source.stop();
    } catch {
      // (it had ended)
    }
    chunk.source.disconnect();
    chunk.fader.disconnect();
  }

  /** Chunk `index` and the `FETCH_AHEAD` after it fetched and decoded, unless they are or are on their way. */
  private askFrom(index: number): void {
    let at: number | null = index;
    for (let count = 0; at !== null && count <= FETCH_AHEAD; count++) {
      this.ask(at);
      at = this.nextOf(at);
    }
  }

  private ask(index: number): void {
    const ctx = this.ctx;
    if (!ctx || this.decodedChunks.has(index) || this.asking.has(index) || performance.now() < this.retryAt) return;
    this.asking.add(index);
    const generation = this.generation;
    void this.fetchChunk(ctx, index).then((buffer) => {
      if (generation !== this.generation) return;
      this.asking.delete(index);
      if (buffer) this.decodedChunks.set(index, buffer);
    });
  }

  /** A chunk fetched and decoded: none if it couldn't be fetched (asked again later) or decoded (no Opus here). */
  private async fetchChunk(ctx: BaseAudioContext, index: number): Promise<AudioBuffer | null> {
    let data: ArrayBuffer;
    try {
      // (fetched once a page: musicBytes.ts)
      data = await musicBytes(this.chunks.urls[index]);
    } catch {
      this.retryAt = performance.now() + RETRY_MS;
      return null;
    }
    try {
      return await ctx.decodeAudioData(data);
    } catch {
      this.undecodable();
      return null;
    }
  }

  /** The decoded chunks kept: those from `index` on (the one playing or about to, and the ones ahead). */
  private keepOnly(index: number): void {
    const kept = new Set<number>();
    let at: number | null = this.scheduled[0]?.index ?? index;
    for (let count = 0; at !== null && count <= FETCH_AHEAD + 1; count++) {
      kept.add(at);
      at = this.nextOf(at);
    }
    for (const held of [...this.decodedChunks.keys()]) {
      if (!kept.has(held)) this.decodedChunks.delete(held);
    }
  }

  /** The chunk whose span holds `at` (s), round the loop. */
  private indexAt(at: number): number {
    const frame = this.wrapped(at) * this.chunks.manifest.rate;
    const index = this.chunks.manifest.chunks.findIndex(([from, to]) => frame >= from && frame < to);
    if (index >= 0) return index;
    const { chunks, loop } = this.chunks.manifest;
    return !loop || loop[0] === loop[1] ? chunks.length - 1 : 0;
  }

  /** A loop wraps to its first chunk. A recording ends. */
  private nextOf(index: number): number | null {
    const { chunks, loop } = this.chunks.manifest;
    if (index + 1 < chunks.length) return index + 1;
    if (!loop || loop[0] === loop[1]) return null;
    return Math.max(0, chunks.findIndex(([from]) => from === loop[0]));
  }

  /** Chunk `index`'s span (s). */
  private spanOf(index: number): [number, number] {
    const [from, to] = this.chunks.manifest.chunks[index];
    return [from / this.chunks.manifest.rate, to / this.chunks.manifest.rate];
  }

  /** Where chunk `index`'s buffer stands in the track (s): its first sample, and its span. */
  private pieceOf(index: number): Piece {
    const { pad, rate, chunks } = this.chunks.manifest;
    const [from, to] = this.spanOf(index);
    return { origin: Math.max(0, chunks[index][0] - pad) / rate, from, to };
  }

}
