// Where a piece can loop: two moments far apart after which it sounds the same for a while (its harmony and timbre,
// frame by frame), so the music can go back from the later to the earlier one unheard. What lies between them plays
// once a loop; what follows the later one (a section coming back, an ending) is cut. Each loop starts on a beat and is
// lined up by its onsets where they match, or else ends a whole number of bars on, then by its waveform where its two
// ends are the same samples.
import type { Audio } from './audio.ts';
import { type Beat, beatOf, onsetLag } from './beats.ts';
import { dotRows, type Frames, pooled } from './frames.ts';
import { roundHalfEven } from './dsp/stats.ts';
import { bestLag } from './match.ts';
import { ANALYSIS_RATE, features, HOP } from './period.ts';

/** frames pooled a moment, so the search runs on about a tenth of a second each */
const POOL = 4;
/** how long both moments must sound alike after them (s), the shortest loop looked for (s), and how near the piece's
 *  end the later one may be (s: a crossfade from it plays that long) */
export const WINDOW = 6.0;
/** Default minimum loop duration in seconds. */
export const SHORTEST = 30.0;
const END_ROOM = 5.0;
/** loops reported apart by at least this much in either moment (s) */
const APART = 3.0;
/** how much less alike than a lag's best its start may be, taken as early as that allows (a loop starting earlier
 *  keeps less of what comes back) */
const EARLY_SLACK = 0.03;
/** waveforms this alike are the same samples, and lined up by them to the sample */
const SAME_SAMPLES = 0.5;
/** onsets this well lined up place the loop's end (below it, the ends' rhythms differ, and the end is the tracked beat
 *  a whole number of bars from the start), and a bar's beats */
const ONSETS_TRUSTED = 0.6;
const BAR = 4;

/** A loop: from (s) where it starts, to (s) where the music comes back to sound as it did there, how alike the two
 *  sound after them (frames, cosine), how well their onsets and their waveforms line up (correlation, 1 exact), and
 *  its length in beats. */
export interface Loop {
  start: number;
  end: number;
  alike: number;
  onsets: number;
  waveform: number;
  beats: number;
}

/** How long a loop plays (s). */
export function loopSeconds(loop: Loop): number {
  return loop.end - loop.start;
}

/** A start (moment), a lag (moments) and how alike the window after them sounds. */
type Candidate = [start: number, lag: number, likeness: number];

/** The piece's frames pooled into moments, each scaled to length 1, and a moment's length (s). */
function pooledFrames(audio: Audio): [Frames, number] {
  return [pooled(features(audio), POOL), (POOL * HOP) / ANALYSIS_RATE];
}

/** For each moment, how alike the `window` moments from it are to those `lag` moments on (mean cosine). */
export function windowedLikeness(moments: Frames, lag: number, window: number): Float64Array {
  const length = moments.count - lag;
  const sums = new Float64Array(length + 1);
  for (let row = 0; row < length; row++) sums[row + 1] = sums[row] + dotRows(moments, row, row + lag);
  const likeness = new Float64Array(Math.max(0, length + 1 - window));
  for (let row = 0; row < likeness.length; row++) likeness[row] = (sums[row + window] - sums[row]) / window;
  return likeness;
}

/** The earliest moment before `last` (or the likeness's end) as alike as the best one, or nearly (`EARLY_SLACK`). */
function earliestStart(likeness: Float64Array, before: number): number {
  const last = Math.min(before, likeness.length);
  let best = -Infinity;
  for (let row = 0; row < last; row++) best = Math.max(best, likeness[row]);
  for (let row = 0; row < last; row++) if (likeness[row] >= best - EARLY_SLACK) return row;
  return 0;
}

/** The best (start, lag, likeness) in moments (`step` s each), one a lag of at least `shortestSeconds`, the best
 *  first, `most` of them far enough apart. */
function candidates(moments: Frames, step: number, most: number, shortestSeconds: number): Candidate[] {
  const window = Math.trunc(WINDOW / step);
  const shortest = Math.trunc(shortestSeconds / step);
  const room = Math.trunc(END_ROOM / step);
  const found: Candidate[] = [];
  for (let lag = shortest; lag < moments.count - window - room; lag++) {
    const likeness = windowedLikeness(moments, lag, window);
    const last = moments.count - lag - room;
    if (last <= 0) continue;
    const start = earliestStart(likeness, last);
    found.push([start, lag, likeness[start]]);
  }
  found.sort((first, second) => second[2] - first[2]);
  const apart = APART / step;
  const kept: Candidate[] = [];
  for (const candidate of found) {
    if (kept.length === most) break;
    const [start, lag] = candidate;
    const farFromAll = kept.every(([other, otherLag]) => {
      return Math.abs(start - other) > apart || Math.abs(start + lag - other - otherLag) > apart;
    });
    if (farFromAll) kept.push(candidate);
  }
  return kept;
}

/** A loop from `start` with about `lag`: started on its nearest beat, its end lined up by the onsets, and by the
 *  waveform to the sample where its ends are the same samples. */
function linedUp(audio: Audio, beat: Beat, roughStart: number, roughLag: number, alike: number): Loop {
  const start = beat.nearest(roughStart);
  const [byOnsets, onsets] = onsetLag(beat, start, roughLag);
  let lag = onsets >= ONSETS_TRUSTED ? byOnsets : barsOn(beat, start, roughLag);
  const [precise, waveform] = bestLag(audio, start, lag);
  if (waveform >= SAME_SAMPLES) lag = precise;
  return { start, end: start + lag, alike, onsets, waveform, beats: lag / beat.seconds };
}

/** The lag from the beat at `start` to the tracked beat a whole number of bars on, nearest `lag`. */
function barsOn(beat: Beat, start: number, lag: number): number {
  const first = beat.nearestIndex(start);
  const bars = Math.max(1, roundHalfEven(lag / beat.seconds / BAR));
  const last = Math.min(first + bars * BAR, beat.beats.length - 1);
  return beat.beats[last] - beat.beats[first];
}

/** The piece's beat and its best loops at least `shortest` s long, the most alike first. */
export function findLoops(audio: Audio, most = 6, shortest = SHORTEST): { beat: Beat; loops: Loop[] } {
  const [moments, step] = pooledFrames(audio);
  const beat = beatOf(audio);
  const loops = candidates(moments, step, most, shortest).map(([start, lag, alike]) => {
    return linedUp(audio, beat, start * step, lag * step, alike);
  });
  return { beat, loops };
}

/** How alike the piece sounds `lag` s on from each moment along it, every `every` s: [second, likeness]. */
export function likenessAlong(audio: Audio, lag: number, every = 2.0): [number, number][] {
  const [moments, step] = pooledFrames(audio);
  const frames = roundHalfEven(lag / step);
  const likeness = windowedLikeness(moments, frames, Math.trunc(WINDOW / step));
  const stride = Math.max(1, roundHalfEven(every / step));
  const along: [number, number][] = [];
  for (let index = 0; index < likeness.length; index += stride) along.push([index * step, likeness[index]]);
  return along;
}

/** The loop from about `start` to about `end` (s), lined up as `findLoops` lines up its own (how alike its ends
 *  sound over as much of the window as the piece has after its end). */
export function loopFrom(audio: Audio, start: number, end: number): Loop {
  const [moments, step] = pooledFrames(audio);
  const lag = roundHalfEven((end - start) / step);
  const at = roundHalfEven(start / step);
  const window = Math.max(1, Math.min(Math.trunc(WINDOW / step), moments.count - lag - at));
  const likeness = windowedLikeness(moments, lag, window);
  return linedUp(audio, beatOf(audio), start, end - start, likeness[Math.min(at, likeness.length - 1)]);
}
