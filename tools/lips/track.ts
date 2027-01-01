// A recording's sounds as the game keeps them (Bulwark's `SpokenLine` reads them: mouth.ts): word by word, each sound's
// name and how long it lasts in hundredths of a second, a ' on the vowels he leans on. "x18 dh4ah3
// w5ih'8n5d4": a pause,
// "the wind".
import { kindOf, NOISE, SILENCE } from './phones.ts';
import type { Said } from './path.ts';
import { HEARD, type Heard } from './sound.ts';

/** under this he's silent (dB under his loudest), and how much of a silence may be a sound's own as it starts: the
 *  shutting of a stop, or any other's (s) */
const SILENT = -46;
const OWN_SILENCE = { stop: 0.1, other: 0.02 };
/** the least a sound is left with (s) */
const LEAST = 0.03;
/** how far apart he leans on two vowels (s), and how much quieter than the line's loudest one he
 *  leans on may be (dB) */
const LEANS = { apart: 0.75, within: 14 };

const isPause = ({ phone }: Said): boolean => phone === SILENCE;

/** `said` with the silence before a sound taken off it: the first sound after a pause had all of the pause, a click of
 *  his lips in it and all, so it's counted back from the sound's end to the last moment he was silent. */
export function trimmed(said: readonly Said[], { loud }: Heard): Said[] {
  const silent = (frame: number): boolean => loud[frame] < SILENT;
  return said.flatMap((sound, at): Said[] => {
    if (isPause(sound)) return [sound];
    const first = Math.round(sound.from * HEARD);
    let frame = Math.round(sound.to * HEARD);
    while (frame > first && silent(frame - 1)) frame--;
    while (frame > first && !silent(frame - 1)) frame--;
    // (none of it silent, or all of it)
    if (frame === first) return [sound];
    const own = kindOf(sound.phone) === 'stop' ? OWN_SILENCE.stop : OWN_SILENCE.other;
    const from = Math.min(frame / HEARD - own, sound.to - LEAST);
    if (from <= sound.from + 0.005) return [sound];
    // (a silence in the middle of a word stays that word's)
    const word = said[at - 1]?.word === sound.word ? sound.word : -1;
    return [{ phone: SILENCE, word, stressed: false, from: sound.from, to: from }, { ...sound, from }];
  });
}

/** `said` with pauses one after another made one. */
function joined(said: readonly Said[]): Said[] {
  const all: Said[] = [];
  for (const sound of said) {
    const last = all.at(-1);
    if (last && isPause(last) && isPause(sound) && last.word === sound.word) last.to = sound.to;
    else all.push({ ...sound });
  }
  return all;
}

/** a chuckle in a pause: how loud at least (dB under his loudest), how long, how long after the word before it (or it's
 *  that word dying away), and how much sooner his mouth opens for it than it's heard (s) */
const CHUCKLE = { over: -17, least: 0.04, after: 0.03, ahead: 0.03 };

/** `said` with what is heard in the middle of a pause, a chuckle's short bursts, as sounds of their own. (Not in a
 *  word's own silence: a click there cut the word in two, and every mood after it came a word late.) */
export function chuckled(said: readonly Said[], { loud }: Heard): Said[] {
  const { over, least, after, ahead } = CHUCKLE;
  return joined(said).flatMap((sound): Said[] => {
    if (!isPause(sound) || sound.word >= 0) return [sound];
    const parts: Said[] = [];
    const last = Math.round(sound.to * HEARD);
    let ends = sound.from;
    for (let frame = Math.round((sound.from + after) * HEARD); frame < last; frame++) {
      const first = frame;
      while (frame < last && loud[frame] > over) frame++;
      const quietBefore = first > 0 && loud[first - 1] <= over;
      if (!quietBefore || frame === last || (frame - first) / HEARD < least) continue;
      const from = Math.max(ends, first / HEARD - ahead);
      if (from > ends) parts.push({ ...sound, from: ends, to: from });
      ends = frame / HEARD;
      parts.push({ ...sound, phone: NOISE, word: -1, from, to: ends });
    }
    return [...parts, { ...sound, from: ends }];
  });
}

/** Which of `said` he leans on: the loudest of its stressed vowels, none close to a louder one. */
function leans(said: readonly Said[], { loud }: Heard): Set<Said> {
  const heard = said.filter(({ stressed }) => stressed).map((sound) => {
    const levels = loud.slice(Math.round(sound.from * HEARD), Math.round(sound.to * HEARD));
    return { sound, level: Math.max(...levels), at: (sound.from + sound.to) / 2 };
  }).sort((a, b) => b.level - a.level);
  const chosen: typeof heard = [];
  for (const one of heard) {
    if (one.level < heard[0].level - LEANS.within) break;
    if (chosen.every(({ at }) => Math.abs(at - one.at) > LEANS.apart)) chosen.push(one);
  }
  return new Set(chosen.map(({ sound }) => sound));
}

const NAMES: Record<string, string> = { [SILENCE]: 'x', [NOISE]: 'ha' };

/** The sounds `track` holds, each with when it begins and ends (s) and which word it's of, a pause's under none. */
export function soundsIn(track: string): Said[] {
  const said: Said[] = [];
  let ends = 0;
  let word = -1;
  for (const together of track.split(' ')) {
    const sounds = [...together.matchAll(/([a-z]+)('?)(\d+)/g)];
    const pause = sounds.every(([, phone]) => phone === NAMES[SILENCE] || phone === NAMES[NOISE]);
    if (!pause) word++;
    for (const [, phone, leant, long] of sounds) {
      const from = ends;
      ends += Number(long) / HEARD;
      said.push({ phone, stressed: leant !== '', word: pause ? -1 : word, from, to: ends });
    }
  }
  return said;
}

/** `said` as the game keeps it. */
export function trackOf(all: readonly Said[], heard: Heard): string {
  const said = chuckled(trimmed(all, heard), heard);
  const leant = leans(said, heard);
  // Lips start rounding during the glide in a quick "you". Give the vowel up to 20 ms of the Y
  // without moving the word or cutting the glide shorter than any other sound.
  for (let i = 1; i < said.length; i++) {
    const glide = said[i - 1], vowel = said[i];
    if (glide.phone !== 'Y' || vowel.phone !== 'UW' || glide.word !== vowel.word) continue;
    const ahead = Math.min(0.02, glide.to - glide.from - LEAST, 0.11 - (vowel.to - vowel.from));
    if (ahead > 0) {
      vowel.from -= ahead;
      glide.to = vowel.from;
    }
  }
  let track = '';
  let last: Said | null = null;
  for (const sound of said) {
    const long = Math.round(sound.to * HEARD) - Math.round(sound.from * HEARD);
    if (long <= 0) continue;
    const apart = last && (sound.word !== last.word || sound.word < 0);
    track += `${apart ? ' ' : ''}${NAMES[sound.phone] ?? sound.phone.toLowerCase()}`
      + `${leant.has(sound) ? "'" : ''}${long}`;
    last = sound;
  }
  return track;
}
