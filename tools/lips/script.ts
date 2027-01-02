// What the villagers say in each recording: their scripts, as their notes list them (`src/audio/<who>/AGENTS.md`),
// a line an entry: - `quest` — The wind tore ten pages from our oldest charter... [sighs] then let go to catch my hat.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lineName } from '../../src/audio/castle/line.ts';
import { LINES } from '../../src/data/castleLines.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** Those who speak, each with a folder of recordings. */
export const SPEAKERS = ['bertram', 'castle', 'hollis', 'odo'] as const;
/** A voice with recordings in the script. */
export type Speaker = typeof SPEAKERS[number];

/** A word of a line, whether a pause is written after it, and whether he laughs or sighs there. */
export interface Word { word: string; pause: boolean; noise: boolean }

/** One recording: whose, which, its file and its words. */
export interface Line {
  speaker: Speaker;
  id: string;
  path: string;
  fallback?: string;
  words: Word[];
  noiseFirst: boolean;
}

/** the directions that are heard, not only how the words after them are said */
const HEARD = /chuckle|laugh|sigh/;
const ENTRY = /^- `(\w+)` — (.*)$/;
const PIECE = /\[([^\]]*)\]|([a-z']+)|([.,!?…;:]+)/g;

/** The words of `text`, its directions in brackets taken out. */
export function wordsOf(text: string): { words: Word[]; noiseFirst: boolean } {
  const words: Word[] = [];
  let noiseFirst = false;
  for (const [, direction, word, stop] of text.toLowerCase().replace(/[‘’]/g, "'").matchAll(PIECE)) {
    const last = words.at(-1);
    if (word) words.push({ word, pause: false, noise: false });
    else if (stop && last) last.pause = true;
    else if (direction && last) Object.assign(last, { pause: true, noise: last.noise || HEARD.test(direction) });
    else if (direction && HEARD.test(direction)) noiseFirst = true;
  }
  return { words, noiseFirst };
}

/** Where `speaker`'s recordings are. */
export const folderOf = (speaker: Speaker): string => join(ROOT, 'src/audio', speaker);

/** Every line of `speaker`'s script. */
export function scriptOf(speaker: Speaker): Line[] {
  const folder = folderOf(speaker);
  if (speaker === 'castle') {
    return Object.entries(LINES).flatMap(([who, { first, again, asked }]) =>
      [first, again, ...asked.map(([, reply]) => reply)].map((text) => {
        const id = lineName(who, text);
        const script = text.replace(/(^|\s)'|'(?=[.,?!\s]|$)/g, ' ');
        const stem = join(folder, id);
        return { speaker, id, path: stem + '.webm', fallback: stem + '.mp3', ...wordsOf(script) };
      })).filter(({ path }) => existsSync(path));
  }
  return readFileSync(join(folder, 'AGENTS.md'), 'utf8').split(/\r?\n/).flatMap((entry) => {
    const [, id, text] = ENTRY.exec(entry) ?? [];
    if (!id) return [];
    // The dispatch stays in the street dialogue index. Fit the shopkeeper's
    // real phonemes against that same take, including the two long pauses.
    const stem = speaker === 'odo' && id === 'wagon'
      ? join(folder, '../street', lineName(speaker, text)) : join(folder, id);
    return [{ speaker, id, path: stem + '.webm', fallback: stem + '.mp3', ...wordsOf(text) }];
  });
}
