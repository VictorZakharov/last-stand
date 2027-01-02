// The commands of `npm run lips` (README.md).
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fitLines, type Found } from './fit.ts';
import { everyLine, keep, nameOf, readTracks } from './kept.ts';
import { curveOf } from './mouth.ts';
import { readWords } from './phones.ts';
import { pictureOf, type Curve } from './picture.ts';
import { MOST, soundsOff, wordsOff } from './proof.ts';
import { SPEAKERS, type Line } from './script.ts';
import { soundsIn, trackOf, trimmed } from './track.ts';

const OUT = join(import.meta.dirname, 'out');
/** how late the canary puts every sound (s) */
const CANARY = 0.1;
const ms = (seconds: number): string => `${Math.round(seconds * 1000)} ms`;

/** Whether `fitted`'s times are right (`proof.ts`), said a speaker at a time; a canary late by
 *  `CANARY` must be told. */
function proved(fitted: ReadonlyMap<Line, Found>): boolean {
  const all = [...fitted].map(([line, { said, heard }]) => ({ line, heard, said: trimmed(said, heard) }));
  let right = true;
  const key = all.find(({ line }) => nameOf(line) === 'hollis/key');
  if (key) {
    const words = wordsOff(key.said);
    console.log(`the key's scene: its words ${ms(words)} off in the middle (at most ${ms(MOST.words)})`);
    right = words <= MOST.words;
  }
  for (const speaker of SPEAKERS) {
    const his = all.filter(({ line }) => line.speaker === speaker);
    if (!his.length) continue;
    const off = soundsOff(his);
    const late = soundsOff(his, CANARY);
    console.log(`${speaker}: ${his.length} recordings, his sounds ${ms(off)}`
      + ` off by what's heard (at most ${ms(MOST.sounds)});`
      + ` put ${ms(CANARY)} late, ${ms(late)}`);
    if (Math.abs(late + CANARY) > 2 * MOST.sounds)
      throw new Error(`the canary passed: ${speaker}'s sounds put late weren't told`);
    right &&= Math.abs(off) <= MOST.sounds;
  }
  return right;
}

/** Every recording's track made anew, and kept if its times are right. */
async function make(castle: boolean): Promise<boolean> {
  const lines = everyLine().filter(({ speaker }) => (speaker === 'castle') === castle);
  if (!lines.length) throw new Error('No matching recordings');
  const fitted = await fitLines(lines);
  if (!proved(fitted)) return false;
  const tracks = new Map([...fitted].map(([line, { said, heard }]) => [line, trackOf(said, heard)]));
  keep(tracks, readWords());
  console.log(`${tracks.size} tracks, ${[...tracks.values()].reduce((sum, { length }) => sum + length, 0)} letters`);
  return true;
}

const CURVES: readonly { colour: string; of: string }[] = [
  { colour: '#ff5d5d', of: 'open' }, { colour: '#5db4ff', of: 'round' }, { colour: '#7dff8a', of: 'wide' },
  { colour: '#ffffff', of: 'shut' },
];

/** Each of `names` ("hollis/quest") as a picture: its pitches, its sounds and its mouth. */
async function picture(names: readonly string[]): Promise<boolean> {
  mkdirSync(OUT, { recursive: true });
  for (const name of names) {
    const line = everyLine().find((one) => nameOf(one) === name);
    const track = line && readTracks(line.speaker)[line.id];
    if (!track) throw new Error(`no recording ${name}`);
    const curves = CURVES.map(({ colour, of }): Curve => ({ colour, at: curveOf(track, of) }));
    const file = join(OUT, `${name.replace('/', '-')}.png`);
    writeFileSync(file, await pictureOf(line.path, soundsIn(track), curves));
    console.log(relative(process.cwd(), file));
  }
  return true;
}

/** `npm run lips -- <command>`. */
export async function main([command, ...rest]: readonly string[]): Promise<void> {
  if (command === 'script') {
    if (rest.length > 1) throw new Error('lips script [folder]');
    const { writeScript } = await import('./lines.ts');
    return writeScript(rest[0] ?? OUT);
  }
  if (command !== 'make' && command !== 'picture') throw new Error('lips: make, script or picture (README.md)');
  if (command === 'make' && rest.length && rest.join(' ') !== 'castle') throw new Error('lips make [castle]');
  const right = await (command === 'make' ? make(rest[0] === 'castle') : picture(rest));
  if (!right) {
    console.log('FAILED');
    process.exitCode = 1;
  }
}
