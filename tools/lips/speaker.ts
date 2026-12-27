// One speaker's recordings, in a thread of their own (`fit.ts` starts one a speaker): laid along
// their words with what's
// known of every sound so far, and what fell to each sound handed back.
import { parentPort, workerData } from 'node:worker_threads';
import { Gathered, addLogs, halfDistance, oddsOf, shapeOf, type Voice } from './bells.ts';
import { follow, pathOf, roughOdds, saidOn, type Path } from './path.ts';
import { readWords } from './phones.ts';
import type { Line } from './script.ts';
import { DIMS, hearAll, level, type Heard } from './sound.ts';

/** how many moments all voices' sound weighs against his own */
const OWN = 25;

/** A recording being fitted. */
interface Fitted { heard: Heard; path: Path; way: Int32Array }

/** What a speaker is asked: his recordings laid along their words with `voice` (none: as they are), and handed back
 *  what fell to each of `split`'s bells; or, at the end, laid with a voice of his own `rounds` times and read. */
export type Asked = { lay: Voice | null; gather: Voice } | { finish: Voice; rounds: number };

const lines = workerData as Line[];
const words = readWords();
const heard = await hearAll(lines.map(({ path }) => path));
const fitted = lines.map((line, at): Fitted => {
  const { frames, loud, hiss } = heard[at];
  const path = pathOf(line, words);
  return { heard: heard[at], path, way: follow(path, frames, roughOdds(loud, hiss)) };
});
level(heard);

function lay(voice: Voice): void {
  for (const recording of fitted) {
    const odds: Float32Array[] = [];
    for (const { state } of recording.path.steps) odds[state] ??= oddsOf(voice[state], recording.heard);
    recording.way = follow(recording.path, recording.heard.frames, odds);
  }
}

/** What each bell of `voice` has of the moments that fell to its state. */
function gather(voice: Voice): Gathered[][] {
  const gathered = voice.map((bells) => bells.map(() => new Gathered()));
  const shapes = voice.map((bells) => bells.map(shapeOf));
  const odds: number[] = [];
  for (const { heard, path, way } of fitted) {
    way.forEach((step, frame) => {
      const { state } = path.steps[step];
      const bells = voice[state];
      let all = -Infinity;
      bells.forEach(({ mean }, at) => {
        const { least, tight } = shapes[state][at];
        odds[at] = least - halfDistance(mean, tight, heard.features, frame * DIMS);
        all = addLogs(all, odds[at]);
      });
      bells.forEach((_, at) => {
        const share = Math.exp(odds[at] - all);
        if (share > 1e-3) gathered[state][at].take(heard.features, frame * DIMS, share);
      });
    });
  }
  return gathered;
}

/** `voice` as his recordings say it. */
function ownVoice(voice: Voice): Voice {
  const gathered = gather(voice);
  return voice.map((bells, state) => bells.map((bell, at) => gathered[state][at].bell(bell, OWN, bell.share)));
}

parentPort!.on('message', (asked: Asked) => {
  if ('finish' in asked) {
    for (let round = 0; round < asked.rounds; round++) lay(ownVoice(asked.finish));
    parentPort!.postMessage(fitted.map(({ path, way }, at) => ({ said: saidOn(path, way), heard: heard[at] })));
    return;
  }
  if (asked.lay) lay(asked.lay);
  parentPort!.postMessage(gather(asked.gather));
});
