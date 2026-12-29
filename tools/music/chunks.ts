// A track cut into chunks the game streams (`core/music.ts`): Opus in WebM, a few seconds each, so a player downloads
// what he hears and a little ahead, never a whole track. Each chunk carries `PAD` of the music either side of its own
// span, and the game crossfades `FADE` of that overlap at each join, so two chunks' coding noise never meets in a
// step. The chunks are laid so the loop's two ends are joins: past the loop's last chunk comes its first again, and
// that seam is one more crossfaded join. Every join is checked as the game plays it (`checkJoins`).
import { mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import type { ChunkLayout, ChunkManifest } from '../../src/data/music.ts';
import { Audio, decode, encodeOpus } from './audio.ts';

export type { ChunkLayout, ChunkManifest };

/** the chunks' rate (Opus's own: it codes at 48 kHz whatever it's given) */
export const CHUNK_RATE = 48000;
/** a chunk's longest span (s): a visit of a few seconds downloads one or two */
export const CHUNK_SECONDS = 3;
/** the music either side of a chunk's span, and the crossfade at a join, centred on it (s) */
export const PAD = 0.1;
/** Crossfade duration at a chunk boundary in seconds. */
export const FADE = 0.02;
/** Opus's target bitrate (kbit/s; its VBR runs some 40% over it on this music) */
export const KBPS = 32;
/** how far the loop's end is moved to line its samples up with its start's (frames either way) */
const LINE_UP = 4;
/** the window the loop's ends are lined up over (frames) */
const LINE_UP_WINDOW = 2400;

/** A span of `from` to `to` cut into as few equal parts as keep each under `CHUNK_SECONDS`. */
export function spans(from: number, to: number, rate: number, seconds = CHUNK_SECONDS): [number, number][] {
  if (to <= from) return [];
  const count = Math.ceil((to - from) / (seconds * rate));
  const cut = (part: number) => from + Math.round(((to - from) * part) / count);
  return Array.from({ length: count }, (_, part): [number, number] => [cut(part), cut(part + 1)]);
}

/** The loop's end moved by up to `LINE_UP` frames to where its samples best match its start's. */
export function lineUpLoop(audio: Audio, start: number, end: number): number {
  const mono = audio.mono();
  let best = end;
  let least = Infinity;
  for (let shift = -LINE_UP; shift <= LINE_UP; shift++) {
    let sum = 0;
    for (let offset = -LINE_UP_WINDOW; offset < LINE_UP_WINDOW; offset++) {
      sum += (mono[start + offset] - mono[end + shift + offset]) ** 2;
    }
    if (sum < least) {
      least = sum;
      best = end + shift;
    }
  }
  return best;
}

/** The track's chunk layout: its loop at `loopStart` to `loopEnd` (s), lined up to the sample. */
export function layOut(audio: Audio, loopStart: number, loopEnd: number): ChunkManifest {
  const rate = audio.rate;
  const start = Math.round(loopStart * rate);
  const once = loopStart === loopEnd;
  const end = once ? start : lineUpLoop(audio, start, Math.round(loopEnd * rate));
  const pad = Math.round(PAD * rate);
  if (once && Math.abs(end - audio.length) > 1) throw new Error('cue length differs from the recording');
  if (!once && end + pad > audio.length)
    throw new Error('the track ends too soon after its loop for the last join\'s pad');
  const chunks = [...spans(0, start, rate), ...spans(start, end, rate)];
  return { rate, pad, fade: Math.round(FADE * rate), loop: [start, end], chunks };
}

/** A film cue ends with its picture. The empty loop marks the end of the last span. */
export function once(audio: Audio): ChunkManifest {
  const { rate, length } = audio;
  let chunks = spans(0, length, rate);
  // Over a breath or quiet room tone the decoder's residual noise can be stronger than the
  // signal used to check alignment. Find nearby audible material within the same span budget.
  const mono = audio.mono(), step = 2 * Math.round(rate * FADE / 2);
  function audible(at: number) {
    let power = 0;
    for (let j = at - step / 2; j < at + step / 2; j++) power += mono[j] ** 2;
    return power > step * 0.01 ** 2;
  }
  if (chunks.slice(1).some(([at]) => !audible(at))) {
    // Give either end room to move by 250 ms without making any chunk longer than three seconds.
    chunks = spans(0, length, rate, CHUNK_SECONDS - 0.5);
    for (let i = 1; i < chunks.length; i++) {
      const cut = chunks[i][0];
      if (audible(cut)) continue;
      for (let d = step; d <= rate * 0.25; d += step) {
        const at = [cut - d, cut + d].find(audible);
        if (at === undefined) continue;
        chunks[i - 1][1] = chunks[i][0] = at;
        break;
      }
    }
  }
  return { rate, pad: Math.round(PAD * rate), fade: step, loop: [length, length], chunks };
}

/** Straight through the entire recording once, with the same padding and joins as a music track. */
export function spokenLayout(audio: Audio): ChunkLayout {
  const { rate, length } = audio;
  return { rate, pad: Math.round(PAD * rate), fade: Math.round(FADE * rate), loop: null, chunks: spans(0, length,
    rate) };
}

/** The frames a chunk's file holds: its span and its pad either side, cut to the track. */
export function heldBy(manifest: ChunkLayout, span: [number, number], length: number): [number, number] {
  return [Math.max(0, span[0] - manifest.pad), Math.min(length, span[1] + manifest.pad)];
}

/** A chunk's file name: the track's id and its place, two digits. */
export function chunkName(id: string, index: number): string {
  return `${id}.${String(index).padStart(2, '0')}.webm`;
}

/** `audio` (at `CHUNK_RATE`) written as `id`'s chunks and manifest in `dir`, any old chunks of it cleared first. */
export function writeChunks(audio: Audio, dir: string, id: string, manifest: ChunkLayout,
  kbps = KBPS): number {
  if (audio.rate !== CHUNK_RATE) throw new Error(`chunks are cut at ${CHUNK_RATE} Hz, not ${audio.rate}`);
  mkdirSync(dir, { recursive: true });
  for (const old of readdirSync(dir)) {
    if (old.startsWith(`${id}.`) && old.endsWith('.webm')) rmSync(join(dir, old));
  }
  let bytes = 0;
  manifest.chunks.forEach((span, index) => {
    const [from, to] = heldBy(manifest, span, audio.length);
    const path = join(dir, chunkName(id, index));
    encodeOpus(slice(audio, from, to), path, kbps);
    bytes += statSync(path).size;
  });
  writeFileSync(join(dir, 'chunks.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return bytes;
}

/** The frames `from` to `to` of `audio`. */
function slice(audio: Audio, from: number, to: number): Audio {
  return new Audio(audio.channels.map((channel) => channel.slice(from, to)), audio.rate);
}

/** Each chunk of `id` in `dir` decoded as a browser decodes it (ffmpeg, its codec delay trimmed by the container). */
export function decodeChunks(dir: string, id: string, manifest: ChunkLayout): Audio[] {
  return manifest.chunks.map((_, index) => decode(join(dir, chunkName(id, index)), manifest.rate));
}
