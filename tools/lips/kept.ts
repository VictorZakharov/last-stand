// What the tool leaves in the repository: each speaker's tracks, which the game plays
// (`src/audio/<who>/lips.json`), and
// what each was made from (`made.json`, kept here and never shipped), so a recording or a script changed since is told.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SCENES } from './scenes.ts';
import { folderOf, scriptOf, SPEAKERS, type Line, type Speaker } from './script.ts';

/** Timed phoneme strings indexed by recording. */
export type Tracks = Record<string, string>;
const MADE = join(import.meta.dirname, 'made.json');

/** Every recording there is, the scenes' too. */
export const everyLine = (): Line[] => [...SPEAKERS.flatMap(scriptOf), ...SCENES];

/** The stable key for a line across all speakers. */
export const nameOf = ({ speaker, id }: Line): string => `${speaker}/${id}`;

/** What a line's track is made from: its recording, its words and how each is said. */
export function printOf(line: Line, words: ReadonlyMap<string, unknown>): string {
  const said = line.words.map(({ word }) => [word, words.get(word)]);
  const hash = createHash('sha1').update(readFileSync(line.path));
  if (line.fallback) hash.update(readFileSync(line.fallback));
  return hash.update(JSON.stringify(said)).digest('hex').slice(0, 10);
}

const readJson = <T>(path: string): Record<string, T> =>
  (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {});

/** Load a speaker’s timed lines. */
export const readTracks = (speaker: Speaker): Tracks => readJson<string>(join(folderOf(speaker), 'lips.json'));
/** Read the fingerprints of previously processed recordings. */
export const readMade = (): Record<string, string> => readJson<string>(MADE);

const sorted = (all: Record<string, string>): string =>
  `${JSON.stringify(Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1))), null, 2)}\n`;

/** `tracks`, by line, written where the game reads them, and what they were made from. */
export function keep(tracks: ReadonlyMap<Line, string>, words: ReadonlyMap<string, unknown>): void {
  const fingerprints = readMade();
  for (const speaker of new Set([...tracks.keys()].map(({ speaker }) => speaker))) {
    for (const key of Object.keys(fingerprints)) if (key.startsWith(speaker + '/')) delete fingerprints[key];
    const his = [...tracks].filter(([line]) => line.speaker === speaker).map(([{ id }, track]) => [id, track]);
    writeFileSync(join(folderOf(speaker), 'lips.json'), sorted(Object.fromEntries(his)));
  }
  for (const line of tracks.keys()) fingerprints[nameOf(line)] = printOf(line, words);
  writeFileSync(MADE, sorted(fingerprints));
}
