// A line's words as a path of sounds, every way they may be said and every pause that may be made between them, and the
// one way through it that a recording follows (Viterbi's).
import { kindOf, lastsOf, NOISE, PHONES, SILENCE, type Saying } from './phones.ts';
import type { Line } from './script.ts';
import { HEARD } from './sound.ts';

/** the parts a sound is heard in: as it comes, as it holds and as it goes */
export const PARTS = 3;
/** how likely a pause is where one is written, and where none is */
const PAUSED = { written: 0.8, unwritten: 0.03 };
/** how likely a direction that's heard ([chuckles]) is heard as a sound of its own */
const LAUGHED = 0.9;

/** A step of the path: a part of a sound, which word's it is, and the steps it may come from. */
interface Step {
  state: number;
  sound: number;
  stays: number;
  from: { step: number; odds: number }[];
}

/** A sound of the path: which, of which of the line's words (-1: a pause or a laugh), and whether it's stressed. */
export interface PathSound { phone: string; word: number; stressed: boolean }

/** Allowed transitions and end probabilities for one utterance. */
export interface Path { steps: Step[]; sounds: PathSound[]; ends: { step: number; odds: number }[] }

/** A sound as it was said: from when to when (s). */
export interface Said extends PathSound { from: number; to: number }

const INDEX = new Map(PHONES.map((phone, at) => [phone, at]));

/** The number a part of a sound is known by. */
export const stateOf = (phone: string, part: number): number => INDEX.get(phone)! * PARTS + part;
/** Number of distinct phoneme states. */
export const STATES = PHONES.length * PARTS;

type Exits = { step: number; odds: number }[];
const less = (exits: Exits, odds: number): Exits =>
  exits.map(({ step, odds: had }) => ({ step, odds: had + Math.log(odds) }));

/** The path of `line`, its words said as `words` has them. */
export function pathOf(line: Line, words: ReadonlyMap<string, readonly Saying[]>): Path {
  const steps: Step[] = [];
  const sounds: PathSound[] = [];
  const add = (from: Exits, sound: PathSound): Exits => {
    const frames = lastsOf(sound.phone) * HEARD;
    const stays = Math.max(0.05, 1 - PARTS / Math.max(PARTS + 0.5, frames));
    let exits = from;
    const at = sounds.push(sound) - 1;
    for (let part = 0; part < PARTS; part++) {
      const step = steps.push({ state: stateOf(sound.phone, part), sound: at,
        stays: Math.log(stays), from: exits }) - 1;
      exits = [{ step, odds: Math.log(1 - stays) }];
    }
    return exits;
  };
  const apart = (phone: string): PathSound => ({ phone, word: -1, stressed: false });
  const maybe = (from: Exits, phone: string, odds: number): Exits =>
    [...less(from, 1 - odds), ...add(less(from, odds), apart(phone))];
  let exits: Exits = maybe([{ step: -1, odds: 0 }], SILENCE, PAUSED.written);
  if (line.noiseFirst) exits = maybe(maybe(exits, NOISE, LAUGHED), SILENCE, PAUSED.written);
  line.words.forEach(({ word, pause, noise }, at) => {
    const ways = words.get(word);
    if (!ways) throw new Error(`${line.speaker} ${line.id}: "${word}" isn't in words.txt`);
    exits = ways.flatMap(({ phones, stress }) => phones.reduce(
      (from, phone, k) => add(from, { phone, word: at, stressed: k === stress }), less(exits, 1 / ways.length)));
    exits = maybe(exits, SILENCE, pause ? PAUSED.written : PAUSED.unwritten);
    if (noise) exits = maybe(maybe(exits, NOISE, LAUGHED), SILENCE, PAUSED.written);
  });
  return { steps, sounds, ends: exits };
}

/** A path's steps as rows of numbers, walked thousands of times a second of sound: each step's
 *  state and odds of staying,
 *  and the steps it's come to from (`via`, `passes`), its own from `starts` of it to the next step's. */
interface Walk { states: Int32Array; stays: Float64Array; starts: Int32Array; via: Int32Array; passes: Float64Array }
const walks = new WeakMap<Path, Walk>();

function walkOf(path: Path): Walk {
  const had = walks.get(path);
  if (had) return had;
  const { steps } = path;
  const ways = steps.map(({ from }) => from.filter(({ step }) => step >= 0));
  const starts = new Int32Array(steps.length + 1);
  ways.forEach((from, at) => { starts[at + 1] = starts[at] + from.length; });
  const all = ways.flat();
  const walk: Walk = {
    states: Int32Array.from(steps, ({ state }) => state),
    stays: Float64Array.from(steps, ({ stays }) => stays),
    starts,
    via: Int32Array.from(all, ({ step }) => step),
    passes: Float64Array.from(all, ({ odds }) => odds),
  };
  walks.set(path, walk);
  return walk;
}

/** The way through `path` that `frames` moments follow best, each known to be a state by `odds[state][frame]` (its
 *  log-likelihood): the step at each moment. */
export function follow(path: Path, frames: number, odds: readonly Float32Array[]): Int32Array {
  const { steps, ends } = path;
  const { states, stays, starts, via, passes } = walkOf(path);
  const count = steps.length;
  const came = new Int32Array(frames * count);
  let before = new Float64Array(count).fill(-Infinity);
  let now = new Float64Array(count);
  steps.forEach((step, at) => {
    const first = step.from.find(({ step: from }) => from < 0);
    if (first) before[at] = first.odds + odds[step.state][0];
  });
  for (let frame = 1; frame < frames; frame++) {
    for (let at = 0; at < count; at++) {
      let best = before[at] + stays[at];
      let last = at;
      for (let way = starts[at]; way < starts[at + 1]; way++) {
        const reached = before[via[way]] + passes[way];
        if (reached > best) {
          best = reached;
          last = via[way];
        }
      }
      now[at] = best + odds[states[at]][frame];
      came[frame * count + at] = last;
    }
    [before, now] = [now, before];
  }
  return wayBack(came, count, frames, lastOf(before, ends));
}

/** The likeliest step for a recording to end on. */
function lastOf(reached: Float64Array, ends: Path['ends']): number {
  let last = -1;
  let best = -Infinity;
  for (const { step, odds } of ends) {
    if (step >= 0 && reached[step] + odds > best) {
      best = reached[step] + odds;
      last = step;
    }
  }
  if (last < 0) throw new Error('the recording is too short for its words');
  return last;
}

function wayBack(came: Int32Array, count: number, frames: number, last: number): Int32Array {
  const way = new Int32Array(frames);
  let step = last;
  for (let frame = frames - 1; frame >= 0; frame--) {
    way[frame] = step;
    step = came[frame * count + step];
  }
  return way;
}

/** The sounds that `way` goes through, each with when it was said. */
export function saidOn(path: Path, way: Int32Array): Said[] {
  const said: Said[] = [];
  let last = -1;
  way.forEach((step, frame) => {
    const { sound } = path.steps[step];
    if (sound !== last) said.push({ ...path.sounds[sound], from: frame / HEARD, to: frame / HEARD });
    said.at(-1)!.to = (frame + 1) / HEARD;
    last = sound;
  });
  return said;
}

/** A first idea of the odds of each state at each moment, by its kind alone: how loud it is and how much it hisses. */
export function roughOdds(loud: Float32Array, hiss: Float32Array): Float32Array[] {
  const kinds = {
    vowel: { loud: -8, spread: 7, hiss: -28, wide: 9 },
    voiced: { loud: -15, spread: 8, hiss: -26, wide: 10 },
    stop: { loud: -32, spread: 12, hiss: -12, wide: 12 },
    hiss: { loud: -24, spread: 8, hiss: -1.5, wide: 4 },
    breath: { loud: -30, spread: 10, hiss: -8, wide: 9 },
    silence: { loud: -62, spread: 12, hiss: -10, wide: 15 },
    noise: { loud: -28, spread: 12, hiss: -14, wide: 12 },
  };
  return PHONES.flatMap((phone) => {
    const kind = kinds[kindOf(phone)];
    const odds = Float32Array.from(loud, (level, frame) =>
      -Math.log(kind.spread * kind.wide) - 0.5 * ((level - kind.loud) / kind.spread) ** 2
      - 0.5 * ((hiss[frame] - kind.hiss) / kind.wide) ** 2);
    return Array.from({ length: PARTS }, () => odds);
  });
}
