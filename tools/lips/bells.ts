// What a part of a sound is like: a few bells (a middle and a spread for each of the numbers a moment is known by), how
// likely a moment is to be of them, and how they're made from the moments that fell to them.
import { DIMS, type Heard } from './sound.ts';

/** the least spread of a bell (of all sounds' 1) */
const NARROWEST = 0.08;
/** how much likelier one is (log) for the other to add nothing */
const FAR = 12;

/** One bell of a state: how much of it, its middle and its spread (squared). */
export interface Bell { share: number; mean: Float64Array; spread: Float64Array }
/** Each state's bells. */
export type Voice = Bell[][];

/** How likely each moment of `heard` is to be of `bells` (log). */
export function oddsOf(bells: Bell[], { frames, features }: Heard): Float32Array {
  const odds = new Float32Array(frames);
  bells.forEach((bell, at) => {
    const { least, tight } = shapeOf(bell);
    for (let frame = 0; frame < frames; frame++) {
      const height = least - halfDistance(bell.mean, tight, features, frame * DIMS);
      odds[frame] = at ? addLogs(odds[frame], height) : height;
    }
  });
  return odds;
}

/** A bell's log height at its middle, and one over twice each of its spreads. */
export function shapeOf({ share, spread }: Bell): { least: number; tight: Float64Array } {
  let least = Math.log(share);
  for (const width of spread) least -= 0.5 * Math.log(2 * Math.PI * width);
  return { least, tight: spread.map((width) => 0.5 / width) };
}

/** Half the weighted squared distance from the mean at a feature frame. */
export function halfDistance(mean: Float64Array, tight: Float64Array, features: Float32Array, at: number): number {
  let sum = 0;
  for (let k = 0; k < DIMS; k++) {
    const off = features[at + k] - mean[k];
    sum += off * off * tight[k];
  }
  return sum;
}

/** Add two probabilities expressed as logarithms. */
export function addLogs(first: number, second: number): number {
  const most = Math.max(first, second);
  const least = Math.min(first, second);
  return most - least > FAR ? most : most + Math.log1p(Math.exp(least - most));
}

/** What's gathered for a bell: how many moments, their sum and their squares'. */
export class Gathered {
  count = 0;
  readonly sum = new Float64Array(DIMS);
  readonly squares = new Float64Array(DIMS);

  take(features: Float32Array, at: number, share: number): void {
    this.count += share;
    for (let k = 0; k < DIMS; k++) {
      const value = features[at + k];
      this.sum[k] += share * value;
      this.squares[k] += share * value * value;
    }
  }

  join(other: Gathered): void {
    this.count += other.count;
    for (let k = 0; k < DIMS; k++) {
      this.sum[k] += other.sum[k];
      this.squares[k] += other.squares[k];
    }
  }

  /** The bell of it, leant towards `prior` by `weight` moments of that. */
  bell(prior: Pick<Bell, 'mean' | 'spread'>, weight: number, share: number): Bell {
    const all = this.count + weight;
    const mean = this.sum.map((sum, k) => (sum + weight * prior.mean[k]) / all);
    const spread = this.squares.map((squares, k) => Math.max(NARROWEST,
      (squares + weight * (prior.spread[k] + prior.mean[k] ** 2)) / all - mean[k] ** 2));
    return { share, mean, spread };
  }
}

/** What any sound is like: all of them at once. */
export const EVERY: Pick<Bell, 'mean' | 'spread'> = { mean: new Float64Array(DIMS),
  spread: new Float64Array(DIMS).fill(1) };
