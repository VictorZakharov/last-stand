// Where a piece repeats itself: the lag at which it sounds most like itself again (its harmony and its timbre, frame
// by frame), found to the sample by its waveform, and the stretch it repeats over.
import type { Audio } from './audio.ts';
import { chromaCqt } from './dsp/cqt.ts';
import { mfcc } from './dsp/mfcc.ts';
import { resample } from './dsp/resample.ts';
import { dotRows, type Frames, unitRows } from './frames.ts';
import { bestLag } from './match.ts';

/** the rate the piece is analysed at, and its frames' hop (samples) */
export const ANALYSIS_RATE = 22050;
/** Samples between adjacent feature frames. */
export const HOP = 512;
/** the shortest period looked for, and the least of the piece both repeats must cover (s) */
const SHORTEST = 15.0;
const LEAST_OVERLAP = 12.0;
/** a frame repeats when it's at least this like the one a period on (cosine, 0 to 1) */
const ALIKE = 0.85;
/** the chroma's pitch classes, and the MFCCs taken (the first, the level, left out) */
const CHROMA = 12;
const MFCCS = 20;

/** A period of the piece: its length (s), how alike its repeats are (frames, cosine), how alike its waveform is
 *  (correlation, 1 an exact repeat), and the stretch that repeats (from its start, s). */
export interface Period {
  seconds: number;
  alike: number;
  waveform: number;
  repeatsFrom: number;
  repeatsTo: number;
}

/** The piece at the analysis rate, mixed to one channel. */
export function analysed(audio: Audio): Float32Array {
  return resample(audio.mono(), audio.rate, ANALYSIS_RATE);
}

/** Each frame's harmony and timbre (chroma and MFCCs, each frame of each scaled to length 1), over root two. */
export function features(audio: Audio): Frames {
  const mono = analysed(audio);
  const chroma = chromaCqt(mono, ANALYSIS_RATE, HOP);
  const timbre = mfcc(mono, ANALYSIS_RATE, HOP, MFCCS);
  if (chroma.frames !== timbre.frames) throw new Error(`chroma ${chroma.frames} frames, MFCCs ${timbre.frames}`);
  const count = chroma.frames;
  const chromaPart = unitRows({ count, width: CHROMA, values: chroma.values.slice() });
  const timbrePart = unitRows(centredMfccs(timbre));
  const width = CHROMA + MFCCS - 1;
  const values = new Float64Array(count * width);
  for (let row = 0; row < count; row++) {
    for (let index = 0; index < CHROMA; index++) {
      values[row * width + index] = chromaPart.values[row * CHROMA + index] / Math.SQRT2;
    }
    for (let index = 0; index < MFCCS - 1; index++) {
      values[row * width + CHROMA + index] = timbrePart.values[row * (MFCCS - 1) + index] / Math.SQRT2;
    }
  }
  return { count, width, values };
}

/** The MFCCs but the first, each less its mean over the piece. */
function centredMfccs(timbre: { frames: number; bands: number; values: Float64Array }): Frames {
  const count = timbre.frames;
  const width = timbre.bands - 1;
  const values = new Float64Array(count * width);
  for (let index = 0; index < width; index++) {
    let sum = 0;
    for (let row = 0; row < count; row++) sum += timbre.values[row * timbre.bands + index + 1];
    const mean = sum / count;
    for (let row = 0; row < count; row++) {
      values[row * width + index] = timbre.values[row * timbre.bands + index + 1] - mean;
    }
  }
  return { count, width, values };
}

/** A frame count from seconds, as `int(seconds * rate / hop)`. */
function framesOf(seconds: number): number {
  return Math.trunc((seconds * ANALYSIS_RATE) / HOP);
}

/** For each lag (frames), how alike the piece is to itself that far on, on average over where both are. */
function likenessByLag(frames: Frames): Float64Array {
  const count = frames.count;
  const likeness = new Float64Array(count);
  for (let lag = framesOf(SHORTEST); lag < count - framesOf(LEAST_OVERLAP); lag++) {
    let sum = 0;
    for (let row = 0; row + lag < count; row++) sum += dotRows(frames, row, row + lag);
    likeness[lag] = sum / (count - lag);
  }
  return likeness;
}

/** The lags most alike, each a peak of its own (none within a second of a better one). */
function peaks(likeness: Float64Array, most: number): number[] {
  const apart = framesOf(1.0);
  const order = Array.from(likeness.keys()).sort((first, second) => likeness[second] - likeness[first]);
  const found: number[] = [];
  for (const lag of order) {
    if (likeness[lag] <= 0 || found.length === most) break;
    if (found.every((other) => Math.abs(lag - other) > apart)) found.push(lag);
  }
  return found;
}

/** The longest run of frames like the frames a period on (s from the start). */
function repeatedStretch(frames: Frames, lag: number): [number, number] {
  const length = frames.count - lag;
  const alike = new Float64Array(length);
  for (let row = 0; row < length; row++) alike[row] = dotRows(frames, row, row + lag);
  const smooth = movingMeanSame(alike, 43).map((value) => (value >= ALIKE ? 1 : 0));
  let best: [number, number] = [0, 0];
  let start = -1;
  for (let index = 0; index <= length; index++) {
    const inside = index < length && smooth[index] === 1;
    if (inside && start < 0) start = index;
    if (!inside && start >= 0) {
      if (index - start > best[1] - best[0]) best = [start, index];
      start = -1;
    }
  }
  const toSeconds = HOP / ANALYSIS_RATE;
  return [best[0] * toSeconds, best[1] * toSeconds];
}

/** `np.convolve(values, ones(size) / size, mode='same')`. */
function movingMeanSame(values: Float64Array, size: number): Float64Array {
  const out = new Float64Array(values.length);
  const before = Math.floor((size - 1) / 2);
  for (let index = 0; index < values.length; index++) {
    let sum = 0;
    for (let offset = -before; offset < size - before; offset++) {
      const at = index + offset;
      if (at >= 0 && at < values.length) sum += values[at];
    }
    out[index] = sum / size;
  }
  return out;
}

/** The piece's likeliest periods, the best first. */
export function findPeriods(audio: Audio, most = 3): Period[] {
  const frames = features(audio);
  const likeness = likenessByLag(frames);
  const toSeconds = HOP / ANALYSIS_RATE;
  return peaks(likeness, most).map((lag) => {
    const [repeatsFrom, repeatsTo] = repeatedStretch(frames, lag);
    const [seconds, waveform] = bestLag(audio, repeatsFrom + 1.0, lag * toSeconds);
    return { seconds, alike: likeness[lag], waveform, repeatsFrom, repeatsTo };
  });
}
