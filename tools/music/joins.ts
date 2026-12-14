// A track's chunks checked at every join as the game plays them (core/musicStream.ts): each join's crossfade made as
// the game makes it, the two chunks' overlap lined up, against the track's own samples. Pure, so the music tool runs
// it on ffmpeg's decoding and the lab on the browser's own (`lab musicstream`).
import type { ChunkLayout } from '../../src/data/music.ts';

/** Samples, a Float32Array a channel, at `rate` a second (the tool's `Audio`, or a browser's decoded buffer). */
export interface Samples {
  readonly channels: Float32Array[];
  readonly rate: number;
}

/** A join checked: where it is (s), how its two chunks line up, and its error and largest step against the track. */
export interface Join {
  at: number;
  /** how far the coming chunk's overlap is from the leaving one's, at its best match (frames: 0 is in line) */
  lag: number;
  /** the joined music's difference from the track over the crossfade, and the larger of either chunk's alone (dB) */
  errorDb: number;
  sidesDb: number;
  /** the largest sample step at the join over the track's own there */
  stepRatio: number;
  seam: boolean;
}

/** the most a join's chunks may be out of line (frames: a resampler's rounding) */
const MOST_LAG = 1;
/** how far either way a join's chunks are searched for their best match (frames) */
const LAG_SEARCH = 64;
/** a join's step may be this much over the track's own */
const MOST_STEP = 1.5;
/** a join's error may be this much over the worse of its two chunks' alone (dB) */
const MOST_ERROR_OVER = 1;

/** Whether a join is unheard: its chunks in line, no step, and no error the chunks alone don't have. */
export function cleanJoin(joined: Join): boolean {
  const inLine = Math.abs(joined.lag) <= MOST_LAG;
  return inLine && joined.stepRatio <= MOST_STEP && joined.errorDb <= joined.sidesDb + MOST_ERROR_OVER;
}

/** How many frames late chunk `index` is read. */
export type Lateness = (index: number) => number;

/** The chunks as the game plays them, from `decoded` (each chunk's file decoded, its pad included): every join's
 *  crossfade made as the game makes it, against the track's own samples. `late` says how many frames late each
 *  chunk is read (a canary's misplaced chunks, which must be heard). */
export function checkJoins(audio: Samples, manifest: ChunkLayout, decoded: Samples[],
  late: Lateness = () => 0): Join[] {
  const { chunks, loop } = manifest;
  const joins: Join[] = [];
  for (let index = 1; index <= chunks.length; index++) {
    const seam = index === chunks.length;
    if (seam && loop[0] === loop[1]) break;
    // (past the loop's last chunk comes its first: the seam)
    if (seam && !loop) break;
    const coming = seam && loop ? chunks.findIndex((span) => span[0] === loop[0]) : index;
    const played = new Played(manifest, decoded, late);
    joins.push(checkJoin(audio, played, index - 1, coming, seam));
  }
  return joins;
}

/** The decoded chunks read at the track's frames, each as late as `late` says. */
class Played {
  readonly manifest: ChunkLayout;
  private readonly decoded: Samples[];
  private readonly late: Lateness;

  constructor(manifest: ChunkLayout, decoded: Samples[], late: Lateness) {
    this.manifest = manifest;
    this.decoded = decoded;
    this.late = late;
  }

  /** What chunk `index` plays at `frame` of the track (its pad included; nothing past what it holds). */
  sample(index: number, channel: number, frame: number): number {
    const heldFrom = Math.max(0, this.manifest.chunks[index][0] - this.manifest.pad);
    return this.decoded[index].channels[channel][frame - heldFrom - this.late(index)] ?? 0;
  }

  /** Chunk `index`'s frames `from` to `to` of the track, mixed to one channel. */
  mono(index: number, from: number, to: number): Float32Array {
    const count = this.decoded[index].channels.length;
    const out = new Float32Array(to - from);
    for (let frame = from; frame < to; frame++) {
      let sum = 0;
      for (let channel = 0; channel < count; channel++) sum += this.sample(index, channel, frame);
      out[frame - from] = sum / count;
    }
    return out;
  }
}

/** One join: chunk `leaving` crossfaded into `coming` as the game does, against the track where `coming` starts. */
function checkJoin(audio: Samples, played: Played, leaving: number, coming: number, seam: boolean): Join {
  const { chunks, fade, pad } = played.manifest;
  const at = chunks[coming][0];
  // (the leaving chunk's own frame for the join: at the seam, the loop's end, the same music as its start)
  const shift = chunks[leaving][1] - at;
  const half = Math.round(fade / 2);
  const window: Window = { joined: [], out: [], into: [], own: [] };
  audio.channels.forEach((channel, number) => {
    for (const list of Object.values(window)) list.push([]);
    for (let frame = at - half; frame < at + half; frame++) {
      const weight = (frame - at + half) / (2 * half);
      const out = played.sample(leaving, number, frame + shift);
      const into = played.sample(coming, number, frame);
      window.joined[number].push(out * (1 - weight) + into * weight);
      window.out[number].push(out);
      window.into[number].push(into);
      window.own[number].push(channel[frame]);
    }
  });
  const leavingOverlap = played.mono(leaving, at + shift - pad, at + shift + pad);
  const comingOverlap = played.mono(coming, at - pad, at + pad);
  return {
    at: at / audio.rate,
    lag: bestLag(leavingOverlap, comingOverlap),
    errorDb: errorDb(window.joined, window.own),
    sidesDb: Math.max(errorDb(window.out, window.own), errorDb(window.into, window.own)),
    stepRatio: stepRatio(window.joined, window.own),
    seam,
  };
}

/** A join's crossfade window: the joined music, each chunk alone and the track's own, by channel. */
interface Window {
  joined: number[][];
  out: number[][];
  into: number[][];
  own: number[][];
}

/** How far `coming` is behind `leaving`, at the lag that matches them best (least squared difference, frames). */
function bestLag(leaving: Float32Array, coming: Float32Array): number {
  let best = 0;
  let least = Infinity;
  for (let lag = -LAG_SEARCH; lag <= LAG_SEARCH; lag++) {
    let sum = 0;
    for (let frame = LAG_SEARCH; frame < leaving.length - LAG_SEARCH; frame++) {
      sum += (leaving[frame] - coming[frame + lag]) ** 2;
    }
    // Silence on both sides is an exact match at every lag. Prefer the unshifted alignment.
    if (sum < least || (sum === least && lag === 0)) {
      least = sum;
      best = lag;
    }
  }
  return best;
}

/** How far `played` is from `own`, as a level under `own`'s (dB). */
function errorDb(played: number[][], own: number[][]): number {
  let error = 0;
  let level = 0;
  played.forEach((channel, number) => channel.forEach((sample, frame) => {
    error += (sample - own[number][frame]) ** 2;
    level += own[number][frame] ** 2;
  }));
  return 10 * Math.log10((error + 1e-12) / (level + 1e-12));
}

/** The largest step between neighbouring samples of any channel. */
function largestStep(channels: number[][]): number {
  let most = 0;
  for (const channel of channels) {
    for (let frame = 1; frame < channel.length; frame++) {
      most = Math.max(most, Math.abs(channel[frame] - channel[frame - 1]));
    }
  }
  return most;
}

/** The largest step of `played` over `own`'s. */
function stepRatio(played: number[][], own: number[][]): number {
  return largestStep(played) / Math.max(1e-9, largestStep(own));
}
