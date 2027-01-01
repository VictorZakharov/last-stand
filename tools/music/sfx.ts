// The owner's sound effects (`src/audio/sfx/`): a clip as generated runs on past its sound, so where its sound starts
// (its first loud onset) and ends (its tail under the noise floor) is read off its level, and it is cut there with
// short fades, mono and levelled; a clip that plays while something lasts is made into a loop, its end crossfaded
// into its start, played from a stretch inside the file so a decoder's delay never reaches the seam (as `track.ts`
// does for the music).
import { resolve } from 'node:path';
import { Audio } from './audio.ts';
import { levelDb } from './seam.ts';

/** the windows a clip's level is read in (s) */
export const WINDOW = 0.005;
/** how far under its loudest window a clip's sound has ended (dB), and the floor under which it's silence whatever
 *  its loudest (dBFS) */
const TAIL_UNDER = 45;
const SILENCE = -70;
/** how far under its loudest window an onset rises to (dB): the first window that loud is the onset's */
const ONSET_UNDER = 12;
/** a window this much over the one before it starts a rise (dB): the onset is walked back to it */
const RISE_DB = 6;
/** how far before its onset a cut clip starts (s): the attack's own start, a ramp of `FADE_IN` over it */
const FADE_IN = 0.002;
/** how far a loop's file runs either side of its loop (s): the seam's check reads 0.4 s, a decoder delays up to 0.05 */
export const LOOP_PAD = 0.5;

/** Both filenames for one cut. An older --out ending in .mp3 still produces the Opus file first. */
export function clipPaths(source: string, out: string): [string, string] {
  if (!/\.(webm|mp3)$/.test(out)) throw new Error('Expected a .webm or .mp3 output path');
  const stem = out.slice(0, out.lastIndexOf('.'));
  const paths: [string, string] = [stem + '.webm', stem + '.mp3'];
  if (paths.some(path => resolve(path).toLowerCase() === resolve(source).toLowerCase())) {
    throw new Error('Choose a different output stem to keep the original recording');
  }
  return paths;
}

/** What a clip's level says of it. */
export interface Reading {
  /** its loudest window (dBFS) and its peak sample (dBFS) */
  loudest: number;
  peak: number;
  /** where its first loud onset starts (s): the rise to it walked back to where it began */
  onset: number;
  /** where its sound has ended (s): the last window over the tail's floor */
  end: number;
  /** its level every `WINDOW` (dBFS) */
  levels: number[];
}

/** Each `WINDOW`'s level of `mono` (dBFS). */
export function levelsOf(mono: Float32Array, rate: number): number[] {
  const size = Math.round(WINDOW * rate);
  const levels: number[] = [];
  for (let at = 0; at + size <= mono.length; at += size) levels.push(levelDb(mono.subarray(at, at + size)));
  return levels;
}

/** The largest sample of `mono`, unsigned. */
function peakOf(mono: Float32Array): number {
  let peak = 0;
  for (let index = 0; index < mono.length; index++) peak = Math.max(peak, Math.abs(mono[index]));
  return peak;
}

/** Where `levels`' first loud onset starts (a window index): the first window within `ONSET_UNDER` of the loudest,
 *  walked back over the rise to it, while the window before is itself `RISE_DB` or more over the one before it. */
export function onsetWindow(levels: number[]): number {
  const loudest = Math.max(...levels);
  let at = levels.findIndex((level) => level >= loudest - ONSET_UNDER);
  while (at > 1 && levels[at - 1] - levels[at - 2] >= RISE_DB) at--;
  return at;
}

/** Where `levels`' sound has ended (a window index past its last loud enough window). */
export function endWindow(levels: number[]): number {
  const floor = Math.max(SILENCE, Math.max(...levels) - TAIL_UNDER);
  for (let at = levels.length - 1; at >= 0; at--) if (levels[at] > floor) return at + 1;
  return 0;
}

/** A clip's level read: its loudest, its onset and its end. */
export function readClip(audio: Audio): Reading {
  const mono = audio.mono();
  const levels = levelsOf(mono, audio.rate);
  // (a window is a whole number of samples: at 44.1 kHz, 221)
  const window = Math.round(WINDOW * audio.rate) / audio.rate;
  return {
    loudest: Math.max(...levels),
    peak: 20 * Math.log10(peakOf(mono) + 1e-12),
    onset: onsetWindow(levels) * window,
    end: endWindow(levels) * window,
    levels,
  };
}

/** A cut: from `from` to `to` (s), faded in over `FADE_IN` and out over `fadeOut` s (an equal-power fall), its level
 *  changed by `gainDb`. */
export interface Cut {
  from: number;
  to: number;
  fadeOut: number;
  gainDb: number;
}

/** `audio` cut as `cut` says, mono. */
export function cutClip(audio: Audio, cut: Cut): Audio {
  const mono = audio.mono();
  const first = Math.max(0, audio.at(cut.from));
  const last = Math.min(mono.length, audio.at(cut.to));
  const samples = mono.slice(first, last);
  const gain = 10 ** (cut.gainDb / 20);
  const fadeIn = Math.max(1, audio.at(FADE_IN));
  const fadeOut = Math.max(1, audio.at(cut.fadeOut));
  for (let index = 0; index < samples.length; index++) {
    const rise = Math.min(1, index / fadeIn);
    const fromEnd = (samples.length - 1 - index) / fadeOut;
    const fall = fromEnd >= 1 ? 1 : Math.sin((Math.max(0, fromEnd) * Math.PI) / 2);
    samples[index] *= gain * rise * fall;
  }
  return new Audio([samples], audio.rate);
}

/** A loop made of a clip: its file and where the game loops it (s). */
export interface LoopClip {
  audio: Audio;
  loopStart: number;
  loopEnd: number;
}

/**
 * The clip from `from` to `to` (s) made into a loop `to - from - crossfade` long: its last `crossfade` s faded out
 * over its first, faded in (equal power), so its end runs on into its start. The file is the loop with `LOOP_PAD` of
 * its own end before it and of its own start after it: played from `loopStart` to `loopEnd`, both sides of the seam
 * are the same samples, whatever a decoder's delay.
 */
export function loopClip(audio: Audio, from: number, to: number, crossfade: number, gainDb: number): LoopClip {
  const mono = audio.mono();
  const first = audio.at(from);
  const fade = audio.at(crossfade);
  const length = audio.at(to) - first - fade;
  if (length <= fade) throw new Error('the loop is shorter than its crossfade');
  const gain = 10 ** (gainDb / 20);
  const body = new Float32Array(length);
  for (let index = 0; index < length; index++) {
    const own = mono[first + index];
    if (index >= fade) {
      body[index] = own * gain;
      continue;
    }
    const share = index / fade;
    const tail = mono[first + length + index];
    body[index] = (own * Math.sin((share * Math.PI) / 2) + tail * Math.cos((share * Math.PI) / 2)) * gain;
  }
  const pad = audio.at(LOOP_PAD);
  const samples = new Float32Array(pad + length + pad);
  samples.set(body.subarray(length - pad), 0);
  samples.set(body, pad);
  samples.set(body.subarray(0, pad), pad + length);
  return { audio: new Audio([samples], audio.rate), loopStart: pad / audio.rate, loopEnd: (pad + length) / audio.rate };
}
