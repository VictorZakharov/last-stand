// The game's music (`src/audio/music/`): where a piece repeats, one period of it made into a seamless loop, and that
// loop's seam checked as a browser decodes and loops it. Run through `npm run music -- <command>` (README.md).
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { TRACKS, type TrackId } from '../../src/data/music.ts';
import { type Audio, decode, encodeMp3, encodeOpus, readWav, resample } from './audio.ts';
import { CHUNK_RATE, KBPS, type ChunkLayout, decodeChunks, layOut, once, spokenLayout, writeChunks } from './chunks.ts';
import { checkJoins, cleanJoin, type Lateness } from './joins.ts';
import { findLoops, likenessAlong, type Loop, loopFrom, loopSeconds, SHORTEST, WINDOW } from './loops.ts';
import { ONSET_HOP, onsetsNear, padded } from './onsets.ts';
import { findPeriods } from './period.ts';
import { clean, even, fadeLevel, levelDb, seams } from './seam.ts';
import { clipPaths, cutClip, loopClip, readClip, type Reading } from './sfx.ts';
import { drawMap } from './similarity.ts';
import { makeTrack } from './track.ts';
import { tourVoiceCommand } from './tourVoice.ts';

/** where the pictures go */
const OUT = join(dirname(fileURLToPath(import.meta.url)), 'out');
/** the MP3s' quality (LAME's VBR, 0 best to 9 smallest: 5 is about 110 kbps) and rate */
const QUALITY = 5;
const RATE = 44100;
/** how far off its loop's end the canary puts the seam (s) */
const CANARY_OFF = 0.037;
/** how late the canary reads every other chunk (frames) */
const CANARY_LATE = 37;
/** how far the onsets' canary shifts the piece (s), and how far round `--near` onsets are looked for by default */
const ONSET_SHIFT = 0.25;
const ONSET_WITHIN = 1.0;
/** Mono effects use Opus (kb/s). A loop needs the track's higher MP3 quality to keep its seam clean. */
const SFX_KBPS = 28;
const SFX_QUALITY = 7;
const SFX_FADE = 0.1;

const USAGE = `usage: npm run music -- <command>
  period <wav>                                     where a piece repeats itself
  loops <wav> [--shortest s] [--lag s]             where a piece can loop
  map <wav>                                        the piece's self-similarity pictured: tools/music/out
  make <wav> <mp3> --from s --to s [--crossfade s] a loop made into an MP3 track and its Opus chunks, each checked
  make <piece> <mp3> --once                        a complete cutscene song with no loop
  chunks <mp3> [--kbps n]                          stream an existing master using its loop in TRACKS
  joins <mp3> [--canary]                           the joins of a track's chunks (in the folder named for it)
  levels <mp3>...                                  how loud each track is, and the gain matching the first
  onsets <mp3> --near s [--within s] [--canary]    the strongest onsets round a moment (a cutscene's hit)
  tour-chunks <mp3>                                stream the packed narration without recutting it
  tour-voice <take.mp3> <out.mp3> [--tempo 0.95]   the village tour's narrator cut into clips, packed
  seam <mp3> --start s --end s [--canary]          an MP3's loop seam as a browser decodes and loops it
  sfx <clip> [--from s --to s --fade s --gain dB --out name.webm]
                                                   measure or cut a mono effect into Opus WebM and MP3
  sfxloop <clip> --out name.webm [--from s --to s --crossfade s --gain dB]
                                                   loop an effect and check the seam in both formats`;

/** The piece's likeliest periods. */
function showPeriods(path: string): void {
  const audio = readWav(path);
  const channels = audio.channels.length;
  console.log(`${basename(path)}: ${audio.seconds.toFixed(3)} s at ${audio.rate} Hz, ${channels} channels`);
  for (const period of findPeriods(audio)) {
    console.log(`  period ${period.seconds.toFixed(4)} s: frames alike ${period.alike.toFixed(3)}, waveform ` +
      `${period.waveform.toFixed(4)}, repeating from ${period.repeatsFrom.toFixed(2)} s to ` +
      `${period.repeatsTo.toFixed(2)} s`);
  }
}

/** Where the piece can loop (with `lag`, how alike it sounds that far on from each moment). */
function showLoops(path: string, shortest: number, lag: number | undefined): void {
  const audio = readWav(path);
  if (lag !== undefined) {
    console.log(`${basename(path)}: how alike it sounds ${lag.toFixed(4)} s on, the ${WINDOW.toFixed(0)} s from ` +
      'each moment');
    for (const [second, likeness] of likenessAlong(audio, lag)) {
      const bar = '#'.repeat(Math.trunc(Math.max(0, likeness - 0.5) * 60));
      console.log(`  ${second.toFixed(2).padStart(7)} s: ${likeness.toFixed(3)} ${bar}`);
    }
    return;
  }
  const { beat, loops } = findLoops(audio, 6, shortest);
  console.log(`${basename(path)}: ${audio.seconds.toFixed(3)} s, ${beat.tempo.toFixed(1)} beats a minute`);
  for (const loop of loops) {
    console.log(`  from ${loop.start.toFixed(3)} s to ${loop.end.toFixed(4)} s (${loopSeconds(loop).toFixed(4)} s, ` +
      `${loop.beats.toFixed(2)} beats): ${likenessLine(loop)}`);
  }
}

/** How alike a loop's ends are, as its line ends. */
function likenessLine(loop: Loop): string {
  return `alike ${loop.alike.toFixed(3)}, onsets ${loop.onsets.toFixed(3)}, waveform ${loop.waveform.toFixed(3)}`;
}

/** The MP3's seam after each delay a decoder might add; whether every one is clean. */
function showSeams(path: string, loopStart: number, loopEnd: number): boolean {
  const audio = decode(path, RATE);
  let every = true;
  for (const seam of seams(audio, loopStart, loopEnd)) {
    const verdict = clean(seam) ? 'clean' : 'HEARD';
    every = every && clean(seam);
    console.log(`  seam after a decoder's ${(seam.delay * 1000).toFixed(0)} ms: the join ` +
      `${seam.differsDb.toFixed(1)} dB under the music, its largest step ${seam.stepRatio.toFixed(2)} of ` +
      `straight's: ${verdict}`);
  }
  return every;
}

/** The piece's loop from about `start` to about `end` (s) made into a track, written as an MP3 and its seam checked
 *  as a browser decodes it. */
function make(path: string, out: string, start: number, end: number, fade: number): void {
  const audio = readWav(path);
  const loop = loopFrom(audio, start, end);
  console.log(`${basename(path)}: the loop from ${loop.start.toFixed(4)} s to ${loop.end.toFixed(4)} s ` +
    `(${loopSeconds(loop).toFixed(4)} s, ${loop.beats.toFixed(2)} beats): ${likenessLine(loop)}`);
  const track = makeTrack(audio, loop.start, loop.end, fade, loop.waveform);
  mkdirSync(dirname(out), { recursive: true });
  encodeMp3(track.audio, out, QUALITY, RATE);
  const size = statSync(out).size / 1024;
  console.log(`  ${out}: ${track.audio.seconds.toFixed(3)} s, ${size.toFixed(0)} KB; loop it from ` +
    `${track.loopStart.toFixed(6)} s to ${track.loopEnd.toFixed(6)} s`);
  const level = fadeLevel(decode(out, RATE), loop.end, fade);
  console.log(`  the crossfade: ${level.quietest.toFixed(1)} to ${level.loudest.toFixed(1)} dB a quarter second, ` +
    `the music round it ${level.aroundQuietest.toFixed(1)} to ${level.aroundLoudest.toFixed(1)}: ` +
    `${even(level) ? 'even' : 'UNEVEN'}`);
  if (!showSeams(out, track.loopStart, track.loopEnd) || !even(level)) process.exitCode = 1;
  const own = resample(track.audio, CHUNK_RATE);
  const manifest = layOut(own, track.loopStart, track.loopEnd);
  const dir = chunksDir(out);
  const bytes = writeChunks(own, dir, basename(dir), manifest);
  const kbps = (bytes * 8) / own.seconds / 1000;
  const chunkSize = `${(bytes / 1024).toFixed(0)} KB (${kbps.toFixed(1)} kbps)`;
  console.log(`  ${dir}: ${manifest.chunks.length} chunks, ${chunkSize}; ` +
    `the loop ${manifest.loop[0]} to ${manifest.loop[1]} at ${CHUNK_RATE} Hz`);
  if (!showJoins(own, manifest, dir)) process.exitCode = 1;
}

/** Keep a film cue's timing and its original ending, including the decay. */
function makeCue(path: string, out: string): void {
  const audio = decode(path, CHUNK_RATE);
  const manifest = once(audio);
  mkdirSync(dirname(out), { recursive: true });
  encodeMp3(audio, out, QUALITY, RATE);
  const dir = chunksDir(out);
  const bytes = writeChunks(audio, dir, basename(dir), manifest);
  console.log(`${out}: ${audio.seconds.toFixed(3)} s, ${manifest.chunks.length}`
    + ` chunks, ${(bytes / 1024).toFixed(0)} KB`);
  if (!showJoins(audio, manifest, dir)) process.exitCode = 1;
}

/** Encode from the packed MP3 so changing the delivery never changes a spoken cue. */
function tourChunks(path: string): void {
  const audio = decode(path, CHUNK_RATE, 1);
  const dir = chunksDir(path);
  const layout = spokenLayout(audio);
  const bytes = writeChunks(audio, dir, basename(dir), layout);
  console.log(`${dir}: ${layout.chunks.length} Opus chunks, ${bytes} bytes`);
  joinsCheck(path, false);
}

/** Where a track's chunks go: the folder beside its MP3, named for it. */
function chunksDir(mp3: string): string {
  return join(dirname(mp3), basename(mp3, extname(mp3)));
}

/** The chunks' joins against `own` (the track at the chunks' rate); whether every one is clean. */
function showJoins(own: Audio, manifest: ChunkLayout, dir: string, late?: Lateness): boolean {
  const joins = checkJoins(own, manifest, decodeChunks(dir, basename(dir), manifest), late);
  const failed = joins.filter((joined) => !cleanJoin(joined));
  if (!joins.length) return true;
  const worst = (pick: (joined: (typeof joins)[number]) => number) => Math.max(...joins.map(pick));
  console.log(`  ${joins.length} joins: the largest step ` +
    `${worst((joined) => joined.stepRatio).toFixed(2)} of the track's own, the error at most ` +
    `${worst((joined) => joined.errorDb - joined.sidesDb).toFixed(1)} dB over the chunks alone: ` +
    `${failed.length ? `${failed.length} HEARD` : 'clean'}`);
  for (const joined of failed) {
    console.log(`    at ${joined.at.toFixed(3)} s${joined.seam ? ' (the seam)' : ''}: step ` +
      `${joined.stepRatio.toFixed(2)}, lag ${joined.lag}, error ${joined.errorDb.toFixed(1)} dB against ` +
      `${joined.sidesDb.toFixed(1)}`);
  }
  return failed.length === 0;
}

/** A track's chunks' joins checked against its MP3 (with `canary`, every other chunk read late, which must be
 *  heard). */
function joinsCheck(mp3: string, canary: boolean): void {
  const dir = chunksDir(mp3);
  const manifest = JSON.parse(readFileSync(join(dir, 'chunks.json'), 'utf8')) as ChunkLayout;
  const own = decode(mp3, CHUNK_RATE);
  const late: Lateness = (index) => (canary && index % 2 === 1 ? CANARY_LATE : 0);
  let every = showJoins(own, manifest, dir, late);
  if (canary) {
    console.log(`  canary, every other chunk ${CANARY_LATE} samples late: ${every ? 'missed' : 'caught'}`);
    every = !every;
  }
  if (!every) process.exitCode = 1;
}

/** An MP3's seam checked (with `canary`, put off its loop's end, which the check must hear). */
function seamCheck(path: string, loopStart: number, loopEnd: number, canary: boolean): void {
  const off = canary ? CANARY_OFF : 0.0;
  let every = showSeams(path, loopStart, loopEnd + off);
  if (canary) {
    console.log(`  canary, the seam ${(off * 1000).toFixed(0)} ms off: ${every ? 'missed' : 'caught'}`);
    every = !every;
  }
  if (!every) process.exitCode = 1;
}

/** The strongest onsets within `within` s of `near` s (with `canary`, the piece shifted by `ONSET_SHIFT` too, and
 *  the strongest checked to move by it, to a frame). */
function showOnsets(path: string, near: number, within: number, canary: boolean): void {
  const audio = decode(path, RATE);
  const mono = audio.mono();
  const found = onsetsNear(mono, RATE, near, within);
  console.log(`${basename(path)}: the strongest onsets within ${within.toFixed(2)} s of ${near.toFixed(3)} s`);
  for (const onset of found) {
    console.log(`  ${onset.at.toFixed(3)} s: strength ${onset.strength.toFixed(2)}, the quarter second after it ` +
      `${onset.riseDb >= 0 ? '+' : ''}${onset.riseDb.toFixed(1)} dB on the one before`);
  }
  if (!canary || found.length === 0) return;
  const moved = onsetsNear(padded(mono, RATE, ONSET_SHIFT), RATE, near + ONSET_SHIFT, within)[0];
  const off = moved ? moved.at - ONSET_SHIFT - found[0].at : Infinity;
  const caught = Math.abs(off) <= ONSET_HOP / RATE;
  console.log(`  canary, the piece ${(ONSET_SHIFT * 1000).toFixed(0)} ms later: its strongest onset moved by ` +
    `${((off + ONSET_SHIFT) * 1000).toFixed(1)} ms: ${caught ? 'caught' : 'MISSED'}`);
  if (!caught) process.exitCode = 1;
}

/** A clip's reading as a line: its loudest, its peak, its onset and its end. */
function readingLine(reading: Reading): string {
  return `loudest ${reading.loudest.toFixed(1)} dB (5 ms), peak ${reading.peak.toFixed(1)} dB, its onset at ` +
    `${reading.onset.toFixed(3)} s, its sound ended by ${reading.end.toFixed(3)} s`;
}

/** Encode both files from the same cut and report each as decoded. */
function writeEffect(source: string, out: string, audio: Audio, quality: number): string[] {
  const paths = clipPaths(source, out);
  mkdirSync(dirname(out), { recursive: true });
  encodeOpus(audio, paths[0], SFX_KBPS);
  encodeMp3(audio, paths[1], quality, RATE);
  for (const path of paths) {
    const made = decode(path, RATE);
    console.log(`  ${path}, ${(statSync(path).size / 1024).toFixed(1)} KB` +
      ` as decoded: ${made.seconds.toFixed(3)} s, ${readingLine(readClip(made))}`);
  }
  return paths;
}

/** A sound effect read (its onset, its end, its level), and cut from `from` to `to` into `out` where given. */
function sfx(path: string, line: CommandLine): void {
  const audio = decode(path, RATE);
  const reading = readClip(audio);
  console.log(`${basename(path)}: ${audio.seconds.toFixed(3)} s, ${readingLine(reading)}`);
  const out = line.options.out;
  if (typeof out !== 'string') return;
  const cut = {
    from: seconds(line, 'from', reading.onset),
    to: seconds(line, 'to', reading.end),
    fadeOut: seconds(line, 'fade', SFX_FADE),
    gainDb: seconds(line, 'gain', 0),
  };
  console.log(`  cut ${cut.from.toFixed(3)} to ${cut.to.toFixed(3)} s`
    + ` (${(cut.to - cut.from).toFixed(3)} s), faded out ` +
    `over ${cut.fadeOut} s, ${cut.gainDb} dB`);
  writeEffect(path, out, cutClip(audio, cut), SFX_QUALITY);
}

/** A sound effect made into a loop and written to `out`, its seam checked as a browser decodes it. */
function sfxLoop(path: string, line: CommandLine): void {
  const audio = decode(path, RATE);
  const out = line.options.out;
  if (typeof out !== 'string') return usage(2);
  const from = seconds(line, 'from', 0);
  const to = seconds(line, 'to', audio.seconds);
  const loop = loopClip(audio, from, to, seconds(line, 'crossfade', 0.4), seconds(line, 'gain', 0));
  console.log(`${basename(path)}: ${from} to ${to} s, loop from ${loop.loopStart.toFixed(4)} s to ` +
    `${loop.loopEnd.toFixed(4)} s`);
  for (const file of writeEffect(path, out, loop.audio, QUALITY)) {
    console.log(`  ${file}`);
    if (!showSeams(file, loop.loopStart, loop.loopEnd)) process.exitCode = 1;
  }
}

/** Each track's loudness (its RMS, dB) and the gain that plays it as loud as the first. */
function showLevels(paths: string[]): void {
  const levels = paths.map((path) => levelDb(decode(path, RATE).mono()));
  paths.forEach((path, index) => {
    const gain = 10 ** ((levels[0] - levels[index]) / 20);
    console.log(`  ${basename(path)}: ${levels[index].toFixed(1)} dB; as loud as ${basename(paths[0])} at a gain ` +
      `of ${gain.toFixed(3)}`);
  });
}

/** The piece's self-similarity pictured. */
function showMap(path: string): void {
  const stem = basename(path, extname(path)).replace(/^[- ]+|[- ]+$/g, '');
  const picture = join(OUT, `${stem}-map.png`);
  drawMap(readWav(path), picture);
  console.log(`${basename(path)}: its self-similarity in ${picture}`);
}

/** The command line: a command, its paths and its options. */
interface CommandLine {
  command: string;
  paths: string[];
  options: Record<string, string | boolean | undefined>;
}

/** The arguments read, or the usage printed and the process ended. */
function readCommandLine(args: string[]): CommandLine {
  try {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: {
        shortest: { type: 'string' },
        lag: { type: 'string' },
        from: { type: 'string' },
        to: { type: 'string' },
        crossfade: { type: 'string' },
        start: { type: 'string' },
        end: { type: 'string' },
        near: { type: 'string' },
        within: { type: 'string' },
        kbps: { type: 'string' },
        once: { type: 'boolean' },
        canary: { type: 'boolean' },
        fade: { type: 'string' },
        gain: { type: 'string' },
        out: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
      },
    });
    if (values.help || positionals.length === 0) usage(values.help ? 0 : 2);
    return { command: positionals[0], paths: positionals.slice(1), options: values };
  } catch (error) {
    console.error((error as Error).message);
    return usage(2);
  }
}

function usage(code: number): never {
  (code === 0 ? console.log : console.error)(USAGE);
  process.exit(code);
}

/** Option `name` as a number of seconds: `fallback` when left out, the usage when required and missing. */
function seconds(line: CommandLine, name: string, fallback?: number): number {
  const value = line.options[name];
  if (value === undefined && fallback !== undefined) return fallback;
  const number = Number(value);
  if (typeof value !== 'string' || !Number.isFinite(number)) {
    console.error(`--${name} needs a number of seconds`);
    return usage(2);
  }
  return number;
}

/** The paths a command takes (`count` of them), the usage when they aren't given, and the first checked to exist. */
function pathsOf(line: CommandLine, count: number): string[] {
  if (line.paths.length !== count) usage(2);
  if (!existsSync(line.paths[0])) {
    console.error(`no such file: ${line.paths[0]}`);
    process.exit(1);
  }
  return line.paths;
}

/** Runs the command `args` (the command line after `npm run music --`) asks for. */
export function main(args: string[]): void {
  if (args[0] === 'tour-voice') {
    tourChunks(tourVoiceCommand(args.slice(1)));
    return;
  }
  const line = readCommandLine(args);
  if (line.command === 'levels') {
    if (line.paths.length === 0) usage(2);
    showLevels(line.paths);
    return;
  }
  if (line.command === 'period') showPeriods(pathsOf(line, 1)[0]);
  else if (line.command === 'loops') {
    const lag = line.options.lag === undefined ? undefined : seconds(line, 'lag');
    showLoops(pathsOf(line, 1)[0], seconds(line, 'shortest', SHORTEST), lag);
  } else if (line.command === 'map') showMap(pathsOf(line, 1)[0]);
  else if (line.command === 'make') {
    const [wav, mp3] = pathsOf(line, 2);
    if (line.options.once) makeCue(wav, mp3);
    else make(wav, mp3, seconds(line, 'from'), seconds(line, 'to'), seconds(line, 'crossfade', 2.0));
  } else if (line.command === 'chunks') {
    const [path] = pathsOf(line, 1);
    const id = basename(chunksDir(path)) as TrackId;
    const track = TRACKS[id];
    if (!track) throw new Error('unknown track: ' + id);
    const audio = decode(path, CHUNK_RATE);
    const manifest = layOut(audio, ...track.loop);
    const dir = chunksDir(path);
    const kbps = Number(line.options.kbps ?? KBPS);
    if (!Number.isInteger(kbps) || kbps < KBPS || kbps > 44) throw new Error('expected 32 to 44 kbps');
    writeChunks(audio, dir, id, manifest, kbps);
    if (!showJoins(audio, manifest, dir)) process.exitCode = 1;
  } else if (line.command === 'tour-chunks') {
    tourChunks(pathsOf(line, 1)[0]);
  } else if (line.command === 'joins') {
    joinsCheck(pathsOf(line, 1)[0], line.options.canary === true);
  } else if (line.command === 'onsets') {
    showOnsets(pathsOf(line, 1)[0], seconds(line, 'near'), seconds(line, 'within', ONSET_WITHIN),
      line.options.canary === true);
  } else if (line.command === 'sfx') sfx(pathsOf(line, 1)[0], line);
  else if (line.command === 'sfxloop') sfxLoop(pathsOf(line, 1)[0], line);
  else if (line.command === 'seam') {
    seamCheck(pathsOf(line, 1)[0], seconds(line, 'start'), seconds(line, 'end'), line.options.canary === true);
  } else {
    console.error(`no such command: ${line.command}`);
    usage(2);
  }
}
