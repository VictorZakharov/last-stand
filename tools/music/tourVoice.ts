// The village tour's voice made from the narrator's one take (`npm run music -- tour-voice <take.mp3> <out.mp3>`):
// the take is cut into one clip a stop (where `tourClips.ts` finds the stops change), each clip trimmed to its speech,
// faded 15 ms at both ends (no click), brought to the same loudness, slowed with its pitch kept (`--tempo`, 0.92: the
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
/** the silence after each clip in the packed file (s): 0.9 left the tour 1.0 s of dead air at each stop's end, with the fade over it; 0.45 let the next cut's fade begin 0.17 s after a line's last word, before the sound out of the device (later than the element's clock) had said it, so "and the Mage" was said over the next place */
const GAP = 0.6;
/** the silence put after each sentence inside a clip (s), the narrator's own pause kept besides */
const BREATH = 0;
/** the shortest silence inside a clip that may be a sentence's end (s, at the noise floor `QUIET`) */
const LEAST_PAUSE = 0.22;
const QUIET = '-38dB';
/** the loudness every clip is brought to (dB, mean volume), and the loudest a clip's peak may be left (dB) */
const MEAN_DB = -21;
const PEAK_DB = -1.5;
const RATE = 44100;
const BITRATE = '64k';

/** One clip's place in the packed file (s from its start) and the stop it says. */
export interface ClipPlace { id: string; start: number; length: number; parts?: { start: number; length: number }[] }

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

/** Where a clip is cut into its sentences: the middles of its `count` longest silences (s in the clip), in order. */
function pauseCuts(clip: string, count: number): number[] {
  if (count < 1) return [];
  const found = parseSilences(ffmpeg(['-i', clip, '-af', `silencedetect=noise=${QUIET}:d=${LEAST_PAUSE}`, '-f', 'null', '-']));
  const inside = found.filter((silence) => silence.start > 0.3 && silence.end - silence.start >= LEAST_PAUSE);
  const longest = [...inside].sort((x, y) => (y.end - y.start) - (x.end - x.start)).slice(0, count);
  return longest.map((silence) => (silence.start + silence.end) / 2).sort((x, y) => x - y);
}

/** The spans between cuts over a clip of `total` s. */
function cutSpans(cuts: number[], total: number): [number, number][] {
  const edges = [0, ...cuts, total];
  return edges.slice(1).map((edge, k): [number, number] => [edges[k], edge]);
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
    ffmpeg(['-ss', b.from.toFixed(4), '-to', b.to.toFixed(4), '-i', take, '-ac', '1', '-ar', String(RATE),
      '-af', `atempo=${tempo}`, raw]);
    const level = volumeOf(raw);
    const gain = Math.min(MEAN_DB - level.mean, PEAK_DB - level.peak);
    const sentences = TOUR_SCRIPT[i].text.split(/(?<=[.!?])\s+/).length;
    const cuts = pauseCuts(raw, sentences - 1);
    const spans = cutSpans(cuts, lengthOf(raw));
    const pieces = spans.map((span, k) => {
      const piece = join(OUT, `${String(i + 1).padStart(2, '0')}-${id}.${k}.wav`);
      const last = k === spans.length - 1;
      const length = span[1] - span[0];
      const fades = `afade=t=in:d=${FADE},afade=t=out:st=${Math.max(0, length - FADE).toFixed(4)}:d=${FADE}`;
      ffmpeg(['-ss', span[0].toFixed(4), '-to', span[1].toFixed(4), '-i', raw, '-af',
        `volume=${gain.toFixed(2)}dB,${fades},apad=pad_dur=${last ? GAP : BREATH}`, piece]);
      return { piece, length: lengthOf(piece) - (last ? GAP : BREATH) };
    });
    const clipList = join(OUT, `clip-${i + 1}.txt`);
    writeFileSync(clipList, pieces.map((p) => `file '${p.piece.replace(/\\/g, '/')}'`).join('\n'));
    ffmpeg(['-f', 'concat', '-safe', '0', '-i', clipList, '-ac', '1', '-ar', String(RATE), wav]);
    const seconds = lengthOf(wav);
    let within = 0;
    const parts = pieces.map((p) => {
      const part = { start: Number(within.toFixed(4)), length: Number(p.length.toFixed(4)) };
      within += p.length + BREATH;
      return part;
    });
    places.push({ id, start: Number(at.toFixed(4)), length: Number((seconds - GAP).toFixed(4)),
      ...(parts.length === sentences ? { parts } : {}) });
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

/** The command: `tour-voice <take.mp3> <out.mp3> [--tempo 0.92]`. */
export function tourVoiceCommand(args: string[]): void {
  const [take, out] = args.filter((a) => !a.startsWith('--'));
  const at = args.indexOf('--tempo');
  const tempo = at >= 0 ? Number(args[at + 1]) : 0.92;
  if (!take || !out || !(tempo > 0.5 && tempo <= 1.5)) {
    console.error('usage: npm run music -- tour-voice <take.mp3> <out.mp3> [--tempo 0.92]');
    process.exit(2);
  }
  const places = makeVoice(take, out, tempo);
  for (const p of places) console.log(`${p.id.padEnd(9)} ${p.start.toFixed(2).padStart(7)} s  ${p.length.toFixed(2)} s`);
  const last = places[places.length - 1];
  console.log(`${places.length} clips, ${(last.start + last.length).toFixed(2)} s, tempo ${tempo}: ${out}`);
  readFileSync(out);
}
