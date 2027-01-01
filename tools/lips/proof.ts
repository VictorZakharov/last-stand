// How right the times are, by what anyone can hear in a recording without knowing its words: an "s" hisses, lips shut
// on a "p" are quiet, and a vowel is loud and doesn't hiss. The sounds are moved to and fro against the recording till
// what's heard agrees best with them: where they were found right, that is where they are. And the key's scene, whose
// voice's maker (ElevenLabs) said where each word begins, some of them 0.2 s off by the recording itself.
import { kindOf } from './phones.ts';
import type { Said } from './path.ts';
import { HEARD, type Heard } from './sound.ts';

/** where each word of the key's scene begins (s) */
const KEY_WORDS = [
  0.58, 0.89, 1.06, 1.88, 2.33, 2.76, 3.02, 3.34, 3.54, 3.66, 5.25, 5.69, 5.95, 6.35, 6.67, 6.92,
  10.85, 11.56, 11.76, 11.94, 12.59, 15.06, 15.30, 15.57, 15.78, 16.73, 17.25,
];
/** the most a speaker's sounds may be off, by what's heard, and the key's words in the middle of them (s) */
export const MOST = { sounds: 0.02, words: 0.06 };
/** what's under this isn't loud, and what has this much less of it high up doesn't hiss (dB) */
const LOUD_RANGE = 50;
const HISS_RANGE = 20;
/** how far the sounds are moved each way to see (s) */
const MOVED = 0.2;

/** How well `all` agrees with what's heard, each sound moved by `late` s: what sets hisses,
 *  closures and vowels apart. */
function agreement(all: readonly { said: readonly Said[]; heard: Heard }[], late: number): number {
  let sum = 0;
  let count = 0;
  for (const { said, heard } of all) {
    for (const { phone, from, to } of said) {
      const kind = kindOf(phone);
      if (kind !== 'hiss' && kind !== 'stop' && kind !== 'vowel') continue;
      for (let frame = Math.round((from + late) * HEARD); frame < Math.round((to + late) * HEARD); frame++) {
        if (frame < 0 || frame >= heard.loud.length) continue;
        const loud = Math.max(-1, heard.loud[frame] / LOUD_RANGE);
        const hiss = 1 + Math.max(-1, heard.hiss[frame] / HISS_RANGE);
        sum += kind === 'hiss' ? hiss : kind === 'stop' ? -loud - 0.5 : 1 + loud - hiss;
        count++;
      }
    }
  }
  return sum / count;
}

/** How late or early the sounds of `all` were found, by where they'd agree best with what's heard (s). */
export function soundsOff(all: readonly { said: readonly Said[]; heard: Heard }[], late = 0): number {
  let best = { off: 0, agrees: -Infinity };
  for (let off = -MOVED; off <= MOVED + 1e-9; off += 1 / HEARD) {
    const agrees = agreement(all, late + off);
    if (agrees > best.agrees) best = { off, agrees };
  }
  return best.off;
}

/** How far the key's words were found from where they begin, in the middle of them (s). */
export function wordsOff(said: readonly Said[], late = 0): number {
  const starts = new Map<number, number>();
  for (const { word, from } of said) if (word >= 0 && !starts.has(word)) starts.set(word, from + late);
  const off = KEY_WORDS.map((start, word) => Math.abs(starts.get(word)! - start)).sort((a, b) => a - b);
  // Both clocks tick in 10 ms steps. Subtracting seconds can put exactly 60 ms a fraction over the limit.
  return Math.round(off[Math.floor(off.length / 2)] * 1000) / 1000;
}
