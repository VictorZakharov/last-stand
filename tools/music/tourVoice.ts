// The village tour's voice made from the narrator's one take (`npm run music -- tour-voice <take.mp3> <out.mp3>`):
// the take is cut into one clip a stop (where `tourClips.ts` finds the stops change), each clip trimmed to its speech,
// faded 15 ms at both ends (no click), brought to the same loudness, slowed with its pitch kept (`--tempo`, 0.95: the
// take ran quick) and packed one after another into a single mono MP3 with a gap of silence after each, so the game
// fetches and decodes one file and plays each clip from its place in it. It writes the places (`tourVoice.json`) beside
// the MP3, and every clip as a WAV in `out/tour/` for listening to.
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOUR_SCRIPT } from '../../src/data/tourScript.ts';
import { parseSilences, pickBoundaries, type Silence } from './tourClips.ts';

const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out', 'tour');
/** how much silence is kept round a clip's speech (s), beside the silence it was cut from */
const PAD = 0.08;
/** a clip's fades at its ends (s) */
const FADE = 0.015;
/** the silence after each clip in the packed file (s) */
const GAP = 0.15;
/** the loudness every clip is brought to (dB, mean volume), and the loudest a clip's peak may be left (dB) */
const MEAN_DB = -21;
const PEAK_DB = -1.5;
const RATE = 44100;
const BITRATE = '64k';

/** One clip's place in the packed file (s from its start) and the stop it says. */
export interface ClipPlace { id: string; start: number; length: number }

/** ffmpeg (on the path) run with `args`; what it printed on stderr. */
function ffmpeg(args: string[]): string {
  const run = spawnSync('ffmpeg', ['-hide_banner', '-y', ...args], { encoding: 'utf8', maxBuffer: 2 ** 28 });
  if (run.status !== 0) throw new Error(`ffmpeg ${args.join(' ')} failed: ${run.stderr}`);
  return run.stderr;
}

/** A file's length (s). */
function lengthOf(path: string): number {
  const log = ffmpeg(['-i', path, '-f', 'null', '-']);
  const times = [...log.matchAll(/time=(\d+):(\d+):([\d.]+)/g)];
  const last = times[times.length - 1];
  return Number(last[1]) * 3600 + Number(last[2]) * 60 + Number(last[3]);
}

/** The speech's `from` and `to` (s): the take less its leading and trailing silence. */
function speechSpan(silences: Silence[], total: number): [number, number] {
  const first = silences[0];
  const last = silences[silences.length - 1];
  return [first.start < 0.05 ? first.end : 0, last.end > total - 0.05 ? last.start : total];
}

/** The mean and peak volume of a file (dB). */
function volumeOf(path: string): { mean: number; peak: number } {
  const log = ffmpeg(['-i', path, '-af', 'volumedetect', '-f', 'null', '-']);
  return { mean: Number(/mean_volume: (-?[\d.]+)/.exec(log)![1]), peak: Number(/max_volume: (-?[\d.]+)/.exec(log)![1]) };
}

/** The clips' bounds in the take (s): each from the end of the silence before it to the start of the one after, the
 *  take's own ends for the first and last, kept PAD from the speech. */
export function clipBounds(take: string, total: number): { from: number; to: number }[] {
  const log = ffmpeg(['-i', take, '-af', 'silencedetect=noise=-40dB:d=0.3', '-f', 'null', '-']);
  const silences = parseSilences(log);
  const [from, to] = speechSpan(silences, total);
  const inside = silences.filter((s) => s.start > from && s.end < to);
  const stops = pickBoundaries(inside, TOUR_SCRIPT.map((l) => l.text.length), from, to);
  return TOUR_SCRIPT.map((_, i) => ({
    from: i === 0 ? Math.max(0, from - PAD) : stops[i - 1].end - PAD,
    to: i === TOUR_SCRIPT.length - 1 ? Math.min(total, to + PAD) : stops[i].start + PAD,
  }));
}

/** The take cut, levelled, slowed and packed: the MP3 at `outPath`, and its places beside it. */
export function makeVoice(take: string, outPath: string, tempo: number): ClipPlace[] {
  mkdirSync(OUT, { recursive: true });
  const total = lengthOf(take);
  const bounds = clipBounds(take, total);
  const places: ClipPlace[] = [];
  const wavs: string[] = [];
  let at = 0;
  bounds.forEach((b, i) => {
    const id = TOUR_SCRIPT[i].id;
    const raw = join(OUT, `${String(i + 1).padStart(2, '0')}-${id}.raw.wav`);
    const wav = join(OUT, `${String(i + 1).padStart(2, '0')}-${id}.wav`);
    const length = (b.to - b.from) / tempo;
    const fades = `afade=t=in:d=${FADE},afade=t=out:st=${(length - FADE).toFixed(4)}:d=${FADE}`;
    ffmpeg(['-ss', b.from.toFixed(4), '-to', b.to.toFixed(4), '-i', take, '-ac', '1', '-ar', String(RATE),
      '-af', `atempo=${tempo}`, raw]);
    const level = volumeOf(raw);
    const gain = Math.min(MEAN_DB - level.mean, PEAK_DB - level.peak);
    ffmpeg(['-i', raw, '-af', `volume=${gain.toFixed(2)}dB,${fades},apad=pad_dur=${GAP}`, wav]);
    const seconds = lengthOf(wav);
    places.push({ id, start: Number(at.toFixed(4)), length: Number((seconds - GAP).toFixed(4)) });
    at += seconds;
    wavs.push(wav);
  });
  const list = join(OUT, 'list.txt');
  writeFileSync(list, wavs.map((w) => `file '${w.replace(/\\/g, '/')}'`).join('\n'));
  ffmpeg(['-f', 'concat', '-safe', '0', '-i', list, '-ac', '1', '-ar', String(RATE), '-c:a', 'libmp3lame',
    '-b:a', BITRATE, outPath]);
  writeFileSync(outPath.replace(/\.mp3$/, '.json'), `${JSON.stringify({ tempo, gap: GAP, clips: places }, null, 2)}\n`);
  return places;
}

/** The command: `tour-voice <take.mp3> <out.mp3> [--tempo 0.95]`. */
export function tourVoiceCommand(args: string[]): void {
  const [take, out] = args.filter((a) => !a.startsWith('--'));
  const at = args.indexOf('--tempo');
  const tempo = at >= 0 ? Number(args[at + 1]) : 0.95;
  if (!take || !out || !(tempo > 0.5 && tempo <= 1.5)) {
    console.error('usage: npm run music -- tour-voice <take.mp3> <out.mp3> [--tempo 0.95]');
    process.exit(2);
  }
  const places = makeVoice(take, out, tempo);
  for (const p of places) console.log(`${p.id.padEnd(9)} ${p.start.toFixed(2).padStart(7)} s  ${p.length.toFixed(2)} s`);
  const last = places[places.length - 1];
  console.log(`${places.length} clips, ${(last.start + last.length).toFixed(2)} s, tempo ${tempo}: ${out}`);
  readFileSync(out);
}
