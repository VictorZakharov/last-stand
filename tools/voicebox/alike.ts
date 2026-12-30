// Whose voice a take is in: `node tools/voicebox/alike.ts odo take.wav other.mp3`. Each recording is known by the
// timbre of its voiced moments (its cepstrum's means and spreads: `tools/lips/sound.ts`), read against every recording
// the villagers have. A take in his voice stands no further from his middle than his own recordings do, each of those
// read with itself left out. Its pitch, length and loudness are beside it: a take may have his voice and still be said
// too high or too low. How a line is said, and whether a word is lost, is for the ear.
import { execFile } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { DIMS, HEARD, hearSamples, samplesOf, type Heard } from '../lips/sound.ts';

const AUDIO = resolve(dirname(fileURLToPath(import.meta.url)), '../../src/audio');
/** Those with recordings enough to be told by. */
const SPEAKERS = ['bertram', 'hollis', 'odo'] as const;
/** the cepstrum's numbers read: all but the first, which is loudness */
const FROM = 1;
const TO = 13;
/** a moment is voiced within so much of the loudest and hissing no more than this (dB) */
const VOICED = { under: -28, hiss: -9 };
/** the voice's pitch is looked for between these (Hz), over so many samples at 24 kHz, where it repeats this well */
const PITCH = { low: 60, high: 340, over: 960, clear: 0.55 };
const RATE = 24000;
/** the share of the villagers' own recordings that must be told rightly, or the measure tells nothing */
const TOLD = 0.95;
/** how many recordings are heard at once */
const AT_ONCE = 6;

const run = promisify(execFile);

/** A recording as it's compared. */
export interface Voiceprint { path: string; print: number[]; pitch: number; seconds: number }

/** The middle of `values`. */
export function middle(values: readonly number[]): number {
  const sorted = [...values].sort((one, other) => one - other);
  return sorted.length ? sorted[Math.floor(sorted.length / 2)] : NaN;
}

/** The means and spreads of the cepstrum over `heard`'s voiced moments. */
export function printOf({ frames, features, loud, hiss }: Heard): number[] {
  const voiced: number[] = [];
  for (let frame = 0; frame < frames; frame++) {
    if (loud[frame] > VOICED.under && hiss[frame] < VOICED.hiss) voiced.push(frame);
  }
  const print: number[] = [];
  for (let at = FROM; at < TO; at++) {
    const values = voiced.map((frame) => features[frame * DIMS + at]);
    const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
    const spread = Math.sqrt(values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / values.length);
    print.push(mean, spread);
  }
  return print;
}

/** The voice's pitch at one moment, or 0 where it has none: how far on the sound repeats itself best. */
function pitchAt(samples: Float32Array, from: number): number {
  const shortest = Math.floor(RATE / PITCH.high);
  const longest = Math.ceil(RATE / PITCH.low);
  if (from + PITCH.over + longest >= samples.length) return 0;
  const scores: number[] = [];
  for (let lag = shortest; lag <= longest; lag++) {
    let both = 0;
    let one = 0;
    let other = 0;
    for (let at = from; at < from + PITCH.over; at += 2) {
      both += samples[at] * samples[at + lag];
      one += samples[at] ** 2;
      other += samples[at + lag] ** 2;
    }
    scores.push(both / Math.sqrt(one * other + 1e-12));
  }
  const best = Math.max(...scores);
  if (best < PITCH.clear) return 0;
  // (the first peak nearly as good: a sound that repeats after one beat repeats after two)
  const first = scores.findIndex((score, at) => score > best * 0.92 && score >= (scores[at + 1] ?? 0));
  return RATE / (first + shortest);
}

/** A recording heard. */
async function hear(path: string): Promise<Voiceprint> {
  const samples = await samplesOf(path);
  const heard = hearSamples(samples);
  const pitches: number[] = [];
  for (let frame = 0; frame < heard.frames; frame += 2) {
    if (heard.loud[frame] < VOICED.under) continue;
    const pitch = pitchAt(samples, Math.round((frame * RATE) / HEARD));
    if (pitch) pitches.push(pitch);
  }
  return { path, print: printOf(heard), pitch: middle(pitches), seconds: samples.length / RATE };
}

/** Every one of `paths`, heard a few at a time. */
async function hearEvery(paths: readonly string[]): Promise<Voiceprint[]> {
  const heard: Voiceprint[] = [];
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < paths.length) {
      const at = next++;
      heard[at] = await hear(paths[at]);
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, worker));
  return heard;
}

/** The mean of `prints`, number by number. */
const meanOf = (prints: readonly number[][]): number[] =>
  prints[0].map((_, at) => prints.reduce((sum, print) => sum + print[at], 0) / prints.length);

/** How much each number moves between one speaker's own recordings, over all the speakers. */
export function spreadsOf(groups: readonly (readonly number[][])[]): number[] {
  const middles = groups.map(meanOf);
  const count = groups.reduce((sum, group) => sum + group.length, 0);
  return middles[0].map((_, at) => {
    let sum = 0;
    groups.forEach((group, who) => {
      for (const print of group) sum += (print[at] - middles[who][at]) ** 2;
    });
    return Math.sqrt(sum / count);
  });
}

/** How far `print` is from `to`, each number against how much it moves within a voice. */
export function apart(print: readonly number[], to: readonly number[], spreads: readonly number[]): number {
  const sum = print.reduce((total, value, at) => total + ((value - to[at]) / spreads[at]) ** 2, 0);
  return Math.sqrt(sum / print.length);
}

/** How loud `path` is said (LUFS). */
async function loudness(path: string): Promise<number> {
  const { stderr } = await run('ffmpeg', ['-hide_banner', '-i', path, '-af', 'ebur128', '-f', 'null', '-']);
  // (told as it goes, and the whole's last)
  return Number([...stderr.matchAll(/I:\s+(-?[\d.]+) LUFS/g)].at(-1)?.[1]);
}

type Speaker = typeof SPEAKERS[number];

/** `speaker`'s recordings in the game, but for those among `takes`. */
function recordingsOf(speaker: Speaker, takes: readonly string[]): string[] {
  const asked = new Set(takes.map((take) => resolve(take)));
  return readdirSync(join(AUDIO, speaker))
    .filter((file) => file.endsWith('.mp3'))
    .map((file) => join(AUDIO, speaker, file))
    .filter((path) => !asked.has(path));
}

/** Each of the villagers' own recordings, itself left out of its speaker's middle: how many are told to be his, and
 *  how far `who`'s stand from his own middle, the nearest first. */
export function toldApart(prints: readonly (readonly number[][])[], who: number, spreads: readonly number[]):
{ right: number; all: number; own: number[] } {
  let right = 0;
  const own: number[] = [];
  prints.forEach((group, speaker) => group.forEach((print, at) => {
    const from = prints.map((others, other) => {
      const read = other === speaker ? others.filter((_, one) => one !== at) : others;
      return apart(print, meanOf(read), spreads);
    });
    if (from.indexOf(Math.min(...from)) === speaker) right++;
    if (speaker === who) own.push(from[speaker]);
  }));
  own.sort((one, other) => one - other);
  return { right, all: prints.flat().length, own };
}

async function main(asked: string, ...takes: string[]): Promise<void> {
  const who = SPEAKERS.indexOf(asked as Speaker);
  if (who < 0 || !takes.length) throw new Error(`Expected <${SPEAKERS.join('|')}> and the takes to compare`);
  const files = SPEAKERS.map((speaker) => recordingsOf(speaker, takes));
  const heard = await hearEvery([...files.flat(), ...takes.map((take) => resolve(take))]);
  const compared = heard.slice(files.flat().length);
  const groups = files.map((paths) => heard.filter(({ path }) => paths.includes(path)));
  const prints = groups.map((group) => group.map(({ print }) => print));
  const spreads = spreadsOf(prints);
  const { right, all, own } = toldApart(prints, who, spreads);
  console.log(`the villagers' own recordings told rightly: ${right} of ${all}`);
  if (right / all < TOLD) throw new Error('the measure can\'t tell the villagers apart');
  const most = own[Math.floor(own.length * 0.95)];
  const pitches = groups[who].map(({ pitch }) => pitch).sort((one, other) => one - other);
  console.log(`${asked}'s own ${own.length}: ${middle(own).toFixed(2)} from his middle,`
    + ` 19 in 20 within ${most.toFixed(2)}; pitch ${middle(pitches).toFixed(0)} Hz`
    + ` (${pitches[0].toFixed(0)} to ${pitches.at(-1)!.toFixed(0)})`);
  for (const take of compared) {
    const from = prints.map((group) => apart(take.print, meanOf(group), spreads));
    const near = SPEAKERS[from.indexOf(Math.min(...from))];
    const whose = from[who] <= most ? 'his' : 'NOT HIS';
    const loud = await loudness(take.path);
    console.log(`${basename(take.path)}: ${from[who].toFixed(2)} from his middle, ${whose}`
      + ` (nearest ${near}); pitch ${take.pitch.toFixed(0)} Hz, ${take.seconds.toFixed(2)} s, ${loud} LUFS`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main(...process.argv.slice(2) as [string, ...string[]]).catch((error: Error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
