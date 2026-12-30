// A recording heard a hundredth of a second at a time: its cepstrum (what vowel or consonant it sounds like, as speech
// recognisers hear it), how that moves, and how loud and how hissing it is.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { dctBasis } from '../music/dsp/mfcc.ts';
import { melFilters } from '../music/dsp/mel.ts';
import { stft } from '../music/dsp/stft.ts';
import { hannPeriodic } from '../music/dsp/window.ts';

/** the recordings' own rate (Hz), and how many times a second one is heard */
const RATE = 24000;
/** Analysis frames per second. */
export const HEARD = 100;
const HOP = RATE / HEARD;
/** how much of it is heard at a time (samples: 25 ms) and the transform's size */
const WINDOW = 600;
const FFT = 1024;
const BANDS = 40;
const CEPSTRA = 13;
/** the numbers a moment is known by: its cepstrum, how it moves and how that changes */
export const DIMS = 3 * CEPSTRA;
/** from where up a sound is a hiss (Hz) */
const HISS_FROM = 3500;
/** how far either side a cepstrum's move is read from (frames) */
const MOVES_OVER = 2;
const FLOOR = 1e-10;

/** A recording's moments: `frames` rows of `DIMS` numbers, and each one's loudness and hiss (dB). */
export interface Heard {
  frames: number;
  features: Float32Array;
  /** under its loudest */
  loud: Float32Array;
  /** what's over `HISS_FROM` against the whole */
  hiss: Float32Array;
}

const filters = melFilters(RATE, FFT, BANDS);
const basis = dctBasis(BANDS, CEPSTRA);
const decibels = (power: number): number => 10 * Math.log10(Math.max(FLOOR, power));

const run = promisify(execFile);
/** how many recordings are decoded side by side, and the largest one's samples (bytes: over two minutes) */
const AT_ONCE = 6;
const MOST = 2 ** 24;

/** The powers of a recording's pitches, `BANDS` of them a moment, low to high (dB): what a picture
 *  of it is drawn from. */
export async function pitchesOf(path: string): Promise<{ bands: number; frames: Float32Array[] }> {
  const frames: Float32Array[] = [];
  const shape = { nFft: FFT, hop: HOP, window: hannPeriodic(WINDOW) };
  stft(await samplesOf(path), shape, (_, { re, im }) => {
    frames.push(Float32Array.from(filters, ({ start, weights }) => {
      let sum = 0;
      weights.forEach((weight, at) => { sum += weight * (re[start + at] ** 2 + im[start + at] ** 2); });
      return decibels(sum);
    }));
  });
  return { bands: BANDS, frames };
}

/** `path`'s samples at 24 kHz, as a browser decodes it (its decoder is ffmpeg's: the coder's delay is trimmed). */
export async function samplesOf(path: string): Promise<Float32Array> {
  const asked = ['-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'];
  const { stdout } = await run('ffmpeg', asked, { encoding: 'buffer', maxBuffer: MOST });
  return new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.byteLength));
}

/** Each of `paths`, heard. */
export async function hearAll(paths: readonly string[]): Promise<Heard[]> {
  const heard: Heard[] = [];
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < paths.length) {
      const at = next++;
      heard[at] = hearSamples(await samplesOf(paths[at]));
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return heard;
}

/** Samples at 24 kHz, heard. */
export function hearSamples(samples: Float32Array): Heard {
  const frames = 1 + Math.floor(samples.length / HOP);
  const features = new Float32Array(frames * DIMS);
  const loud = new Float32Array(frames);
  const hiss = new Float32Array(frames);
  const hissBin = Math.round((HISS_FROM * FFT) / RATE);
  const logs = new Float64Array(BANDS);
  stft(samples, { nFft: FFT, hop: HOP, window: hannPeriodic(WINDOW) }, (frame, { re, im }) => {
    const power = re.map((real, bin) => real * real + im[bin] * im[bin]);
    let whole = 0;
    let high = 0;
    power.forEach((share, bin) => {
      whole += share;
      if (bin >= hissBin) high += share;
    });
    loud[frame] = decibels(whole);
    hiss[frame] = decibels(high) - loud[frame];
    filters.forEach(({ start, weights }, band) => {
      let sum = 0;
      weights.forEach((weight, at) => { sum += weight * power[start + at]; });
      logs[band] = Math.log(sum + FLOOR);
    });
    basis.forEach((row, at) => {
      let sum = 0;
      for (let band = 0; band < BANDS; band++) sum += row[band] * logs[band];
      features[frame * DIMS + at] = sum;
    });
  });
  const loudest = loud.reduce((most, level) => Math.max(most, level), -Infinity);
  for (let frame = 0; frame < frames; frame++) loud[frame] -= loudest;
  addMoves(features, frames, 0, CEPSTRA);
  addMoves(features, frames, CEPSTRA, 2 * CEPSTRA);
  return { frames, features, loud, hiss };
}

/** How the numbers at `from` of each row move, written at `to`. */
function addMoves(features: Float32Array, frames: number, from: number, to: number): void {
  let scale = 0;
  for (let step = 1; step <= MOVES_OVER; step++) scale += 2 * step * step;
  const row = (frame: number): number => Math.min(frames - 1, Math.max(0, frame)) * DIMS;
  for (let frame = 0; frame < frames; frame++) {
    for (let at = 0; at < CEPSTRA; at++) {
      let move = 0;
      for (let step = 1; step <= MOVES_OVER; step++) {
        move += step * (features[row(frame + step) + from + at] - features[row(frame - step) + from + at]);
      }
      features[frame * DIMS + to + at] = move / scale;
    }
  }
}

/** One speaker's recordings brought to one scale: each number less his mean, over his spread. */
export function level(heard: readonly Heard[]): void {
  for (let at = 0; at < DIMS; at++) {
    let sum = 0;
    let squares = 0;
    let count = 0;
    for (const { features } of heard) {
      for (let k = at; k < features.length; k += DIMS) {
        sum += features[k];
        squares += features[k] ** 2;
        count++;
      }
    }
    const mean = sum / count;
    const spread = Math.sqrt(squares / count - mean * mean) || 1;
    for (const { features } of heard) {
      for (let k = at; k < features.length; k += DIMS) features[k] = (features[k] - mean) / spread;
    }
  }
}
