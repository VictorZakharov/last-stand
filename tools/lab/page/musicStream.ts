// The music streamed as a player hears it (tools/lab `musicstream`): each track's chunks decoded by this browser's own
// decoder and checked at every join and its loop's seam (`tools/music/joins.ts`, as the music tool checks them on
// ffmpeg's), then a visit of a few seconds to it played through the game's own `StreamedTrack`: the bytes it fetched
// before its first sound and over the visit, and the most decoded samples it held. With a canary, faults the checks
// must catch: every other chunk read 37 samples late, and the visit played from the whole MP3.
import type { Lab, Report } from './lab';
import { realWait } from './lab';
import type { ChunkManifest, Fade, TrackId } from '../../../src/data/music';
import { TRACKS } from '../../../src/data/music';
import { audioContext } from '../../../src/core/audio';
import { STREAM_FADER, StreamedTrack, chunkFader, chunksOf, type Chunks } from '../../../src/core/musicStream';
import { WholeTrack, type Track } from '../../../src/core/musicTrack';
import { checkJoins, cleanJoin, type Lateness, type Samples } from '../../music/joins';
import { Ears } from './musicTap';
import { FetchLog, hrefOf } from './fetchLog';
import { forgetMusicBytes } from '../../../src/core/musicBytes';
import { WHOLE_TRACKS as WHOLE } from '../../../src/core/music';

/** Playback conditions for checking streamed music. */
export interface MusicStreamOptions {
  tracks: TrackId[];
  /** plant faults the checks must catch */
  canary: boolean;
}

/** the most a visit may fetch before its first sound, and over `VISIT_S` of it (bytes): what it heard and the two
 *  chunks it fetches ahead, some 14 s of music at 44 kbps (a whole track was 1 to 1.7 MB) */
const FIRST_SOUND_BYTES = 64 * 1024;
const VISIT_BYTES = 160 * 1024;
/** the visit's length once heard (s), and the most decoded samples it may hold at once (bytes: a whole track's were
 *  20 MB a minute) */
const VISIT_S = 5;
const MOST_DECODED = 8 * 1024 * 1024;
/** the level a track is heard at (dB, RMS), the longest it may take to be heard (ms), and how often it's stepped */
const HEARD_DB = -60;
const HEAR_LIMIT_MS = 10000;
const STEP_MS = 20;
/** how it fades in and out on the visit (s) */
const VISIT_FADE: Fade = { in: 0.05, out: 0.05 };
/** how long the page is held mid-track (ms: past the chunks scheduled ahead of it, as a boot's long task holds it) */
const HELD_MS = 5000;
/** the most a streamed track schedules past the audio's clock (s: a chunk's 3 s and the 1 s it's scheduled ahead) */
const MOST_SCHEDULED_S = 4.2;
/** a lap's two parts (s): played from just past the loop's start, then from this far before its end on through the
 *  seam, as long as each part plays once heard */
const LAP_INTO_LOOP = 0.5;
const LAP_BEFORE_END = 2.5;
const LAP_FIRST_S = 10;
const LAP_SEAM_S = 6;
/** how late the canary reads every other chunk (samples) */
const CANARY_LATE = 37;
/** the rate the chunks are decoded at for their joins (their own: none resampled) */
const JOIN_RATE = 48000;
/** non-zero start time (s) for the WebAudio fader check: lands joins a fraction of a sample past integer frames, as a
 *  live AudioContext does minutes into a session, exposing any GainNode
 * left at its default value (1) before startWhen */
const FADER_BASE_S = 1.37 + 1e-13;
/** how many consecutive chunks the WebAudio fader check renders, its constant DC signal, and the largest gain error */
const FADER_CHUNKS = 5;
const FADER_DC = 0.5;
const FADER_ERROR_MOST = 0.002;

/** Samples of a decoded buffer, as the joins' check reads them. */
function samplesOf(buffer: AudioBuffer): Samples {
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
  return { channels, rate: buffer.sampleRate };
}

/** `url` fetched and decoded by this browser at `JOIN_RATE`. */
async function decodedAt(url: string): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, 1, JOIN_RATE);
  return ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
}

/** The track's joins as this browser decodes its chunks, against its MP3 (`late`: a canary's misplaced chunks). */
async function joinsLine(id: TrackId, chunks: Chunks, late: Lateness): Promise<{ line: string; clean: boolean }> {
  const own = samplesOf(await decodedAt(WHOLE[id]));
  const decoded = await Promise.all(chunks.urls.map(async (url) => samplesOf(await decodedAt(url))));
  const joins = checkJoins(own, chunks.manifest, decoded, late);
  const failed = joins.filter((joined) => !cleanJoin(joined));
  const lags = joins.map((joined) => Math.abs(joined.lag));
  const steps = joins.map((joined) => joined.stepRatio);
  const words = `${joins.length} joins: lag at most ${Math.max(...lags)} samples, step at most `
    + `${Math.max(...steps).toFixed(2)} of the track's own`;
  const where = failed.map((joined) => `${joined.at.toFixed(3)} s (lag ${joined.lag})`).join(', ');
  const verdict = failed.length ? `${failed.length} heard, at ${where}` : 'clean';
  return { line: `${words}: ${verdict}`, clean: !failed.length };
}

/** The track's WebAudio crossfade graph rendered at a non-zero context time with a constant signal: catches a single-
 *  sample full-scale click at `startWhen` when a GainNode defaults to 1 before its first scheduled event. */
async function faderLine(chunks: Chunks): Promise<{ line: string; clean: boolean }> {
  const { manifest } = chunks;
  const sr = manifest.rate;
  const half = manifest.fade / 2 / sr;
  const count = Math.min(manifest.chunks.length, FADER_CHUNKS);
  const totalSpan = (manifest.chunks[count - 1][1] - manifest.chunks[0][0]) / sr;
  const off = new OfflineAudioContext(1, Math.ceil((FADER_BASE_S + totalSpan + 0.1) * sr), sr);
  const maxChunk = Math.max(...manifest.chunks.slice(0, count).map(([from, to]) => to - from)) + 2 * manifest.pad;
  const buf = off.createBuffer(1, maxChunk, sr);
  buf.getChannelData(0).fill(FADER_DC);
  let spanAt = FADER_BASE_S;
  const joins: number[] = [];
  for (let i = 0; i < count; i++) {
    const [fromFrame, toFrame] = manifest.chunks[i];
    const from = fromFrame / sr, to = toFrame / sr;
    const origin = Math.max(0, fromFrame - manifest.pad) / sr;
    const playFrom = Math.max(origin, i === 0 ? 0 : from - half);
    const playTo = to + half;
    const startWhen = spanAt + (playFrom - from);
    const endAt = spanAt + (to - from);
    if (i > 0) joins.push(startWhen);
    const fader = chunkFader(off, startWhen, endAt, half);
    fader.connect(off.destination);
    const source = off.createBufferSource();
    source.buffer = buf;
    source.connect(fader);
    source.start(startWhen, playFrom - origin, playTo - playFrom);
    spanAt = endAt;
  }
  const rendered = (await off.startRendering()).getChannelData(0);
  let worst = 0;
  for (const startWhen of joins) {
    const center = Math.round(startWhen * sr);
    for (let s = Math.max(0, center - 4); s < Math.min(rendered.length, center + manifest.fade + 4); s++) {
      worst = Math.max(worst, Math.abs(rendered[s] - FADER_DC));
    }
  }
  const clean = worst <= FADER_ERROR_MOST;
  return {
    line: `WebAudio fader over ${joins.length} joins: max gain error ${(worst / FADER_DC).toFixed(4)}: ` +
      `${clean ? 'clean' : 'click'}`,
    clean,
  };
}

/** What a visit to a track fetched and held. */
interface Visit {
  firstSoundMs: number | null;
  firstSoundBytes: number;
  visitBytes: number;
  chunksFetched: number;
  mostDecoded: number;
}

/** The decoded samples a track holds now (bytes). */
function decodedBytes(track: Track): number {
  let bytes = 0;
  for (const buffer of track.pieces().keys()) bytes += buffer.length * buffer.numberOfChannels * 4;
  return bytes;
}

/** A visit to `track` from its top: stepped until heard, then `VISIT_S` more, then let go. */
async function visit(ctx: AudioContext, track: Track, urls: string[]): Promise<Visit> {
  const hrefs = new Set(urls.map(hrefOf));
  // (measured as a first visit: the page keeps every file it fetched, src/core/musicBytes.ts)
  forgetMusicBytes();
  const fetched = new FetchLog((url) => hrefs.has(url));
  const ears = new Ears();
  const began = window.__labClock.realNow();
  const result: Visit = { firstSoundMs: null, firstSoundBytes: 0, visitBytes: 0, chunksFetched: 0, mostDecoded: 0 };
  try {
    let heardAt: number | null = null;
    for (;;) {
      const now = window.__labClock.realNow();
      if (heardAt === null && now - began > HEAR_LIMIT_MS) break;
      if (heardAt !== null && now - heardAt > VISIT_S * 1000) break;
      track.load(ctx);
      track.step(ctx, STEP_MS / 1000, true, VISIT_FADE);
      ears.follow([track.shown(ctx)]);
      result.mostDecoded = Math.max(result.mostDecoded, decodedBytes(track));
      await realWait(STEP_MS);
      if (heardAt === null && (ears.levels().get(track.id) ?? -Infinity) > HEARD_DB) {
        heardAt = window.__labClock.realNow();
        result.firstSoundMs = heardAt - began;
        result.firstSoundBytes = fetched.total();
      }
    }
    result.visitBytes = fetched.total();
    result.chunksFetched = fetched.bytes.size;
  } finally {
    fetched.remove();
    ears.remove();
    track.dispose(ctx);
  }
  return result;
}

/** Stepped as the game steps a wanted track until it's heard, or `HEAR_LIMIT_MS` has gone (ms taken, or null). */
async function untilHeard(ctx: AudioContext, track: Track, ears: Ears): Promise<number | null> {
  const began = window.__labClock.realNow();
  while (window.__labClock.realNow() - began < HEAR_LIMIT_MS) {
    track.load(ctx);
    track.step(ctx, STEP_MS / 1000, true, VISIT_FADE);
    ears.follow([track.shown(ctx)]);
    await realWait(STEP_MS);
    if ((ears.levels().get(track.id) ?? -Infinity) > HEARD_DB) return window.__labClock.realNow() - began;
  }
  return null;
}

/** The page held past every chunk scheduled while `track` plays (its sources all run out unseen, as a long task
 *  holds a booting page), then the track heard again. */
async function heldLine(ctx: AudioContext, track: Track, problems: string[]): Promise<string> {
  const ears = new Ears();
  try {
    if ((await untilHeard(ctx, track, ears)) === null) return 'never heard before the hold';
    const heldFrom = ctx.currentTime;
    const until = window.__labClock.realNow() + HELD_MS;
    while (window.__labClock.realNow() < until) {
      // (the page's thread held, the audio's clock running on)
    }
    // (its sources' ends are let in before it's stepped)
    await realWait(0);
    // (the audio's clock ran past all it had scheduled: the state the hold must leave)
    const ranOut = ctx.currentTime - heldFrom > MOST_SCHEDULED_S;
    if (!ranOut) problems.push(`${track.id}'s hold left it sources scheduled: it measured nothing`);
    const again = await untilHeard(ctx, track, ears);
    if (again === null) problems.push(`${track.id} wasn't heard again after the page was held ${HELD_MS} ms`);
    const after = again === null ? 'never heard again' : `heard again after ${again.toFixed(0)} ms`;
    return `the page held ${HELD_MS} ms${ranOut ? '' : ' (nothing ran out)'}: ${after}`;
  } finally {
    ears.remove();
    track.dispose(ctx);
  }
}

/** Stepped as the game steps a wanted track until it's heard, then `seconds` more; whether it was heard. */
async function playFor(ctx: AudioContext, track: Track, ears: Ears, seconds: number): Promise<boolean> {
  if ((await untilHeard(ctx, track, ears)) === null) return false;
  const until = window.__labClock.realNow() + seconds * 1000;
  while (window.__labClock.realNow() < until) {
    track.load(ctx);
    track.step(ctx, STEP_MS / 1000, true, VISIT_FADE);
    await realWait(STEP_MS);
  }
  return true;
}

/**
 * A lap of the loop played as its two ends: from just past its start until the chunks there are let go, then from
 * just before its end on through the seam into those chunks again, which must not be fetched again (held as they
 * came). With `letGoBetween`, the canary, the files fetched are let go between the two, as before they were kept.
 */
async function lapLine(ctx: AudioContext, id: TrackId, chunks: Chunks, letGoBetween: boolean): Promise<Lap> {
  const track = new StreamedTrack(id, chunks, () => undefined);
  const hrefs = new Set(chunks.urls.map(hrefOf));
  // (from none kept, so the lap's own first part fetches what its second must not fetch again)
  forgetMusicBytes();
  const fetched = new FetchLog((url) => hrefs.has(url));
  const ears = new Ears();
  const [loopStart, loopEnd] = chunks.manifest.loop.map((frame) => frame / chunks.manifest.rate);
  try {
    // For a film, revisit the final bars and ensure the clock stops instead of starting a second lap.
    const once = TRACKS[id].once;
    track.leftAt(ctx, once ? loopEnd - LAP_FIRST_S : loopStart + LAP_INTO_LOOP);
    const first = await playFor(ctx, track, ears, LAP_FIRST_S);
    if (letGoBetween) forgetMusicBytes();
    track.leftAt(ctx, loopEnd - LAP_BEFORE_END);
    const seam = await playFor(ctx, track, ears, LAP_SEAM_S);
    // (through the seam: back in the loop's first seconds)
    const crossed = once ? track.position(ctx) === loopEnd : track.position(ctx) < loopStart + LAP_SEAM_S;
    const again = [...fetched.counts.entries()].filter(([, count]) => count > 1);
    const names = again.map(([url]) => url.split('/').pop()?.replace(/-[\w-]+\.webm$/, '') ?? url);
    return { heard: first && seam, crossed, fetchedAgain: names };
  } finally {
    fetched.remove();
    ears.remove();
    track.dispose(ctx);
  }
}

/** What a lap through the seam did. */
interface Lap {
  heard: boolean;
  crossed: boolean;
  /** the chunks fetched more than once, by name */
  fetchedAgain: string[];
}

/** A lap in words, and its problems: not heard, not through the seam (it measured nothing), or a chunk fetched
 *  again. */
function judgeLap(id: TrackId, lap: Lap, problems: string[]): string {
  const boundary = TRACKS[id].once ? 'end of the cue' : 'loop seam';
  if (!lap.heard) problems.push(`${id}'s lap wasn't heard`);
  if (!lap.crossed) problems.push(`${id} never reached the ${boundary}`);
  if (lap.fetchedAgain.length) problems.push(`${id}'s lap fetched ${lap.fetchedAgain.join(', ')} again`);
  const again = lap.fetchedAgain.length ? `${lap.fetchedAgain.length} chunks fetched again` : 'no chunk fetched again';
  return `${boundary}: ${lap.crossed ? 'reached' : 'missed'}, ${again}`;
}

/** A visit in words, and its problems against the budgets. */
function judgeVisit(id: TrackId, visited: Visit, problems: string[]): string {
  const kb = (bytes: number) => `${(bytes / 1024).toFixed(0)} KB`;
  if (visited.firstSoundMs === null) problems.push(`${id} wasn't heard within ${HEAR_LIMIT_MS} ms`);
  if (visited.firstSoundBytes > FIRST_SOUND_BYTES) {
    const most = kb(FIRST_SOUND_BYTES);
    problems.push(`${id} fetched ${kb(visited.firstSoundBytes)} before its first sound (${most} at most)`);
  }
  if (visited.visitBytes > VISIT_BYTES) {
    problems.push(`${id}'s ${VISIT_S} s visit fetched ${kb(visited.visitBytes)} (${kb(VISIT_BYTES)} at most)`);
  }
  if (visited.mostDecoded > MOST_DECODED) {
    problems.push(`${id} held ${kb(visited.mostDecoded)} decoded (${kb(MOST_DECODED)} at most)`);
  }
  const heard = visited.firstSoundMs === null ? 'never heard' : `heard after ${visited.firstSoundMs.toFixed(0)} ms`;
  return `${heard} and ${kb(visited.firstSoundBytes)}; a ${VISIT_S} s visit fetched ${kb(visited.visitBytes)} `
    + `(${visited.chunksFetched} files), holding ${kb(visited.mostDecoded)} decoded at most`;
}

/** The context, started by a key as a player's first key starts it. */
async function runningContext(lab: Lab): Promise<AudioContext> {
  const ctx = audioContext();
  if (!ctx) throw new Error('lab: musicstream: the game has no audio context');
  if (ctx.state !== 'running') await lab.press('KeyJ');
  for (let attempt = 0; ctx.state !== 'running' && attempt < 40; attempt++) await realWait(STEP_MS);
  if (ctx.state !== 'running') throw new Error('lab: musicstream: the audio context never started');
  return ctx;
}

/** A canary's line: whether the check caught its fault, a problem if not. */
function canaryLine(what: string, caught: boolean, problems: string[]): string {
  if (!caught) problems.push(`the canary's fault went unseen: ${what}`);
  return `  canary, ${what}: ${caught ? 'caught' : 'missed'}`;
}

/** `lab musicstream`: each track's joins as this browser decodes them, and a visit to it streamed. */
export async function musicStream(lab: Lab, options: MusicStreamOptions): Promise<Report> {
  const ctx = await runningContext(lab);
  const lines: string[] = [];
  const problems: string[] = [];
  for (const id of options.tracks) {
    const chunks = chunksOf(id);
    if (!chunks) {
      problems.push(`${id} has no chunks`);
      continue;
    }
    lines.push(`${id}: ${chunks.urls.length} chunks, its loop ${loopLine(chunks.manifest, id)}`);
    const joins = await joinsLine(id, chunks, () => 0);
    if (!joins.clean) problems.push(`${id}'s joins: ${joins.line}`);
    lines.push(`  ${joins.line}`);
    const fader = await faderLine(chunks);
    if (!fader.clean) problems.push(`${id}'s fader: ${fader.line}`);
    lines.push(`  ${fader.line}`);
    const streamed = new StreamedTrack(id, chunks, () => problems.push(`${id}: a chunk wouldn't decode`));
    lines.push(`  ${judgeVisit(id, await visit(ctx, streamed, chunks.urls), problems)}`);
    const held = new StreamedTrack(id, chunks, () => problems.push(`${id}: a chunk wouldn't decode`));
    lines.push(`  ${await heldLine(ctx, held, problems)}`);
    lines.push(`  ${judgeLap(id, await lapLine(ctx, id, chunks, false), problems)}`);
    if (!options.canary) continue;
    const lapProblems: string[] = [];
    judgeLap(id, await lapLine(ctx, id, chunks, true), lapProblems);
    const lapCaught = lapProblems.some((problem) => problem.includes('again'));
    lines.push(canaryLine('the chunks\' bytes let go between the lap\'s two parts', lapCaught, problems));
    const late = await joinsLine(id, chunks, (index) => (index % 2 === 1 ? CANARY_LATE : 0));
    lines.push(canaryLine(`every other chunk ${CANARY_LATE} samples late`, !late.clean, problems));
    STREAM_FADER.silenceBeforeStart = false;
    const leaked = await faderLine(chunks).finally(() => { STREAM_FADER.silenceBeforeStart = true; });
    lines.push(canaryLine('chunk fader left at default gain 1 before start', !leaked.clean, problems));
    const wholeProblems: string[] = [];
    const whole = new WholeTrack(id, WHOLE[id]);
    judgeVisit(id, await visit(ctx, whole, [WHOLE[id]]), wholeProblems);
    lines.push(canaryLine('the visit played from the whole MP3', wholeProblems.length > 0, problems));
  }
  return { text: lines.join('\n'), problems };
}

/** The chunks' loop against `TRACKS`' (ms apart: lined up to the sample, so within a few samples). */
function loopLine(manifest: ChunkManifest, id: TrackId): string {
  const [start, end] = manifest.loop.map((frame) => frame / manifest.rate);
  const apart = Math.max(Math.abs(start - TRACKS[id].loop[0]), Math.abs(end - TRACKS[id].loop[1])) * 1000;
  return `${start.toFixed(4)} to ${end.toFixed(4)} s (${apart.toFixed(2)} ms from TRACKS')`;
}
