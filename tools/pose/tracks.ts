// A motion's tracks: values at moments, and what each is between them. Nothing here knows a hero (tests: test/).

/** a value at a moment (s) */
export type Key<T> = readonly [at: number, value: T];

/** The place `t` is between `keys`' moments: the key before it, the one after, and how far from one to the other. */
export function between(times: readonly number[], t: number): { from: number; to: number; share: number } {
  const last = times.length - 1;
  if (t <= times[0]) return { from: 0, to: 0, share: 0 };
  if (t >= times[last]) return { from: last, to: last, share: 0 };
  const to = times.findIndex((time) => time > t);
  const from = to - 1;
  return { from, to, share: (t - times[from]) / (times[to] - times[from]) };
}

/** How fast a track goes through key `k` (a second): the way its neighbours go, and still where it turns back or is
 *  held, so it passes through a key on its way without stopping and never swings past one. */
function slopeAt(times: readonly number[], values: readonly number[], k: number): number {
  if (k === 0 || k === times.length - 1) return 0;
  const before = times[k] - times[k - 1];
  const after = times[k + 1] - times[k];
  const into = (values[k] - values[k - 1]) / before;
  const out = (values[k + 1] - values[k]) / after;
  if (into * out <= 0) return 0;
  const weightIn = 2 * after + before;
  const weightOut = after + 2 * before;
  return (weightIn + weightOut) / (weightIn / into + weightOut / out);
}

type Slope = (times: readonly number[], values: readonly number[], k: number) => number;

/** A number's track at `t`: through every key, smooth, at rest at both ends (Fritsch and Carlson's monotone cubic). */
export function numberAt(times: readonly number[], values: readonly number[],
  t: number, slope: Slope = slopeAt): number {
  const { from, to, share } = between(times, t);
  if (from === to) return values[from];
  const span = times[to] - times[from];
  const s2 = share * share;
  const s3 = s2 * share;
  return values[from] * (2 * s3 - 3 * s2 + 1) + values[to] * (3 * s2 - 2 * s3)
    + span * ((s3 - 2 * s2 + share) * slope(times, values, from) + (s3 - s2) * slope(times, values, to));
}

/** A list of numbers' track at `t`, each number a track of its own. */
export function listAt(times: readonly number[], values: readonly (readonly number[])[], t: number): number[] {
  return values[0].map((_, k) => numberAt(times, values.map((value) => value[k]), t));
}

/** How fast a thing swung through key `k` goes there: on past it, though some of its numbers turn back at it (Catmull
 *  and Rom's). By `slopeAt` those stood still there, and a blade all but stopped as it went through upright. */
const swungSlope: Slope = (times, values, k) => {
  if (k === 0 || k === times.length - 1) return 0;
  const before = times[k] - times[k - 1];
  const after = times[k + 1] - times[k];
  const into = (values[k] - values[k - 1]) / before;
  const out = (values[k + 1] - values[k]) / after;
  return (into * after + out * before) / (before + after);
};

/** A list of numbers at `t` as one swing through its keys, at rest at its ends alone. */
export function swingAt(times: readonly number[], values: readonly (readonly number[])[], t: number): number[] {
  return values[0].map((_, k) => numberAt(times, values.map((value) => value[k]), t, swungSlope));
}

/** The four numbers at `from` of each of `values` (a turn's), their signs changed so each is nearest the one before:
 *  a turn and its negative are the same turn, and between them a track would go right round. In place. */
export function alignTurns(values: number[][], from: number): void {
  for (let k = 1; k < values.length; k++) {
    let dot = 0;
    for (let i = from; i < from + 4; i++) dot += values[k][i] * values[k - 1][i];
    if (dot < 0) for (let i = from; i < from + 4; i++) values[k][i] *= -1;
  }
}

/** Throws unless `keys` go forward in time. */
export function checkTimes(name: string, keys: readonly Key<unknown>[]): void {
  if (!keys.length) throw new Error(`${name}: no keys`);
  keys.forEach(([at], k) => {
    if (!k || at > keys[k - 1][0]) return;
    throw new Error(`${name}: the key at ${at} s comes after one at ${keys[k - 1][0]} s`);
  });
}

/** Stances with their step, the last of their numbers, counted on from one to the next: let fall from its end to none
 *  between two frames, the game read half a step there and his foot was 10 cm up for one frame. */
export function stepsCounted(stances: readonly (readonly number[])[]): number[][] {
  let steps = 0, before = 0;
  return stances.map((stance) => {
    const step = stance[stance.length - 1];
    if (step < before - 0.5) steps++;
    before = step;
    return [...stance.slice(0, -1), steps + step];
  });
}
