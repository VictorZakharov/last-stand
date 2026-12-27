// The sounds of a word (ARPAbet), what kind each is, and how each word of the villagers' lines is said (words.txt).
import { readFileSync } from 'node:fs';

/** What a sound is made of, as its loudness and its hiss tell it: enough to start the fitting from (`fit.ts`). */
export type Kind = 'vowel' | 'voiced' | 'stop' | 'hiss' | 'breath' | 'silence' | 'noise';

/** silence between words, and what a direction such as [chuckles] has him do there */
export const SILENCE = 'SIL';
/** Label for non-speech noise. */
export const NOISE = 'NSE';

/** each kind's sounds, and how long one lasts as a rule (s) */
const KINDS: Record<Kind, { sounds: string; lasts: number }> = {
  vowel: { sounds: 'AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW', lasts: 0.1 },
  voiced: { sounds: 'L M N NG R W Y', lasts: 0.065 },
  stop: { sounds: 'B D G K P T', lasts: 0.07 },
  hiss: { sounds: 'CH JH S SH Z', lasts: 0.1 },
  breath: { sounds: 'DH F HH TH V', lasts: 0.065 },
  silence: { sounds: SILENCE, lasts: 0.2 },
  noise: { sounds: NOISE, lasts: 0.5 },
};

/** each vowel that glides from one place to another, or a vowel said short */
const LASTS: Record<string, number> = { AH: 0.06, IH: 0.065, UH: 0.065,
  AW: 0.15, AY: 0.15, EY: 0.13, OW: 0.14, OY: 0.17 };

/** Every sound there is, in one order. */
export const PHONES: readonly string[] = Object.values(KINDS).flatMap(({ sounds }) => sounds.split(' '));

const KIND_OF = new Map(Object.entries(KINDS).flatMap(([kind, { sounds }]) =>
  sounds.split(' ').map((phone): [string, Kind] => [phone, kind as Kind])));

/** What kind of sound `phone` is. */
export const kindOf = (phone: string): Kind => KIND_OF.get(phone)!;

/** How long `phone` lasts as a rule (s). */
export const lastsOf = (phone: string): number => LASTS[phone] ?? KINDS[kindOf(phone)].lasts;

/** One way a word is said: its sounds, and which its stress falls on (-1: none). */
export interface Saying { phones: string[]; stress: number }

/** A saying as it's written in words.txt ("HH AE1 N D"); a sound that is heard once (the one in "pleasure") is said as
 *  the nearest that's heard often. */
function sayingOf(written: string, word: string): Saying {
  const sounds = written.trim().split(/\s+/);
  const phones = sounds.map((sound) => sound.replace(/1$/, '').replace(/^ZH$/, 'SH'));
  const lost = phones.find((phone) => !KIND_OF.has(phone));
  if (lost) throw new Error(`words.txt: "${word}" has no sound ${lost}`);
  return { phones, stress: sounds.findIndex((sound) => sound.endsWith('1')) };
}

/** Each word of words.txt and the ways it's said. */
export function readWords(path = new URL('./words.txt', import.meta.url)): Map<string, Saying[]> {
  const words = new Map<string, Saying[]>();
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    if (!line || line.startsWith('#')) continue;
    const at = line.indexOf(' ');
    const word = line.slice(0, at);
    words.set(word, line.slice(at).split('|').map((written) => sayingOf(written, word)));
  }
  return words;
}
