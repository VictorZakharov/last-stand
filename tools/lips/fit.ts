// The speakers' voices learnt from their own recordings: what each sound is like (a few bells a part of a sound), found
// by going round and round, the recordings laid along their words with what's known so far and each sound then learnt
// again from where it fell. No model is downloaded: ten minutes of three voices are enough to tell where sounds lie.
import { once } from 'node:events';
import { Worker } from 'node:worker_threads';
import { EVERY, Gathered, type Bell, type Voice } from './bells.ts';
import { PARTS, stateOf, STATES, type Said } from './path.ts';
import { PHONES, SILENCE } from './phones.ts';
import type { Line } from './script.ts';
import type { Heard } from './sound.ts';
import type { Asked } from './speaker.ts';

/** how many times round with one bell a state, with two and with four, and with each speaker's voice his own */
const ROUNDS = [{ bells: 1, times: 5 }, { bells: 2, times: 3 }, { bells: 4, times: 3 }];
const OWN_ROUNDS = 2;
/** how many moments what's common to a sound weighs against its own part's */
const SHARED = 12;
/** the least moments a bell is made of, and how far apart a bell's two halves start (of its spread) */
const FEWEST = 30;
const SPLIT = 0.3;

/** A line's sounds, each with when it was said, and what was heard of its recording. */
export interface Found { said: Said[]; heard: Heard }

/** Every line of `lines` with the time each of its sounds was said, each speaker's worked out in a
 *  thread of his own. */
export async function fitLines(lines: readonly Line[]): Promise<Map<Line, Found>> {
  const speakers = [...new Set(lines.map(({ speaker }) => speaker))].map((speaker) => {
    const his = lines.filter((line) => line.speaker === speaker);
    return { his, worker: new Worker(new URL('./speaker.ts', import.meta.url), { workerData: his }) };
  });
  const ask = <T>(asked: Asked): Promise<T[]> => Promise.all(speakers.map(async ({ worker }) => {
    worker.postMessage(asked);
    const [answer] = await once(worker, 'message');
    return answer as T;
  }));
  const gather = async (lay: Voice | null, voice: Voice): Promise<Gathered[][]> =>
    joined(await ask<Gathered[][]>({ lay, gather: voice }));
  try {
    const plain: Voice = Array.from({ length: STATES }, () => [{ share: 1, ...EVERY }]);
    let fell = await gather(null, plain);
    let voice = learn(fell);
    for (const { bells, times } of ROUNDS) {
      for (let round = 0; round < times; round++) {
        const split = voice.map((had, state) => halved(had, countOf(fell[state]), bells));
        fell = await gather(voice, split);
        voice = learn(fell);
      }
    }
    const found = await ask<Found[]>({ finish: voice, rounds: OWN_ROUNDS });
    return new Map(speakers.flatMap(({ his }, at) => his.map((line, k): [Line, Found] => [line, found[at][k]])));
  } finally {
    await Promise.all(speakers.map(({ worker }) => worker.terminate()));
  }
}

const countOf = (bells: readonly Gathered[]): number => bells.reduce((sum, { count }) => sum + count, 0);

/** What fell to each bell in all of `parts` (from other threads: their numbers alone). */
function joined(parts: readonly Gathered[][][]): Gathered[][] {
  return parts[0].map((bells, state) => bells.map((_, at) => {
    const all = new Gathered();
    for (const part of parts) all.join(part[state][at]);
    return all;
  }));
}

/** A state's bells, each split in two until there are `most`, where it's heard often enough. */
function halved(bells: Bell[], count: number, most: number): Bell[] {
  let made = bells;
  while (made.length * 2 <= most && count / (made.length * 2) >= FEWEST) {
    made = made.flatMap(({ share, mean, spread }) => [-SPLIT, SPLIT].map((off): Bell => (
      { share: share / 2, mean: mean.map((middle, k) => middle + off * Math.sqrt(spread[k])),
        spread: spread.slice() })));
  }
  return made;
}

/** Each sound learnt from what fell to it. */
function learn(fell: readonly Gathered[][]): Voice {
  return PHONES.flatMap((phone) => {
    const states = Array.from({ length: PARTS }, (_, part) => stateOf(phone, part));
    const whole = new Gathered();
    for (const state of states) for (const bell of fell[state]) whole.join(bell);
    const prior = whole.bell(EVERY, 1, 1);
    return states.map((state) => {
      const bells = fell[state];
      // (a pause is the same thing all through)
      if (phone === SILENCE && bells.length === 1) return [prior];
      const count = countOf(bells);
      return bells.map((bell) => bell.bell(prior, SHARED, (bell.count + 1) / (count + bells.length)));
    });
  });
}
