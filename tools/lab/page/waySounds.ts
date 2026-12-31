// `lab waysound`: the Trials' three sounds from Kenneth's files (round 23; core/sounds/trialWay.ts), each placed on
// the moment it's for, read frame by frame on the game's clock against what's drawn:
// - the teleport's onset on the cut, coming down the sunken stair (the frame he's first in the chamber) and going
//   back up (the frame he's first back in the village);
// - the suck's climax on the frame half dark as he's swallowed by the stone (`frameDarkened`, the grade's own veil);
// - the come-out's burst on the frame the stone bursts (`EMERGE_HOLD.bursts`);
// each within a frame of it, each asked with its file decoded; then the rise begun again and skipped by Space as he's
// drawn in: nothing of the suck may play on (cut, its gain at nothing). Each one's peak at the effects' master is held
// under the cave music's peak at the music's, and the heap's old sound going down must be gone (`rubbleSounds.down`).
// Its canary lands every mark a quarter second late, which every moment must catch.
import type { Lab, Report } from './lab';
import { intoChamber } from './intoChamber';
import { realWait } from './lab';
import { letBrowserGo } from './browserTurns';
import { begin, kept, leave, type Seen } from './trialShots';
import { toVillage } from './village';
import { G } from '../../../src/state';
import { CAVE } from '../../../src/data/music';
import { effectsOutput, musicOutput } from '../../../src/core/audio';
import { MUSIC_LEVEL, musicShown } from '../../../src/core/music';
import { sampleBuffer, SAMPLES_PLAYING, type SampleDef } from '../../../src/core/samples';
import {
  WAY_SOUND_HOLD, WAY_SOUNDS, WAY_SOUNDS_ASKED, waySoundsPlaying, type WaySound,
} from '../../../src/core/sounds/trialWay';
import { rubbleSounds } from '../../../src/core/sounds/rubble';
import { frameDarkened } from '../../../src/core/renderer';
import { EMERGE_HOLD, wayStep } from '../../../src/game/trialRise';
import { leaveRoom } from '../../../src/game/rooms';
import { openRuins } from '../../../src/game/trialsQuest';
import { on } from '../../../src/events';

/** What `lab waysound` is asked. */
export interface WaySoundOptions { canary: boolean }

/** one frame of the game's clock (s), and the slack a time read off it is given */
const FRAME = 1 / 60;
const SLACK = 1e-6;
/** the most frames a way may take, and the browser's own time waited for a file to decode (ms) and how often */
const WAY_FRAMES = 12 * 60;
const DECODE_MOST = 15000;
const DECODE_POLL = 50;
/** the browser's own time given a cut to fade (ms: past its 40 ms) */
const CUT_WAIT = 150;
/** frames into his being drawn in that the skip is pressed */
const SKIP_AFTER = 20;
/** how far under the music's peak each must stand at least (dB) */
const UNDER_MUSIC = 0;

/** A sound placed: the moment it's for (s on the game's clock), when it was asked to land, and whether heard. */
interface Placed { sound: WaySound; moment: string; at: number | null; asked: number | null; heard: boolean }

/** A file's samples waited for on the browser's time (false: never decoded). */
async function decoded(def: SampleDef): Promise<boolean> {
  const asked = window.__labClock.realNow();
  while (!sampleBuffer(def)) {
    if (window.__labClock.realNow() - asked > DECODE_MOST) return false;
    await realWait(DECODE_POLL);
  }
  return true;
}

/** The last time `sound` was asked since `from` asks: when its mark is to land, and whether it was heard. */
function askedSince(sound: WaySound, from: number): { at: number; heard: boolean } | null {
  const asks = WAY_SOUNDS_ASKED.slice(from).filter((ask) => ask.sound === sound);
  return asks.at(-1) ?? null;
}

/** Frames stepped (the browser let go after each) till `happened`: the game's time of that frame, or null. */
async function frameOf(lab: Lab, happened: () => boolean): Promise<number | null> {
  for (let frame = 0; frame < WAY_FRAMES; frame++) {
    await lab.step(1, kept);
    await letBrowserGo();
    if (happened()) return G.time;
  }
  return null;
}

/** The placed sound read: its moment's frame against its mark. */
function placed(sound: WaySound, moment: string, at: number | null, from: number): Placed {
  const ask = askedSince(sound, from);
  return { sound, moment, at, asked: ask?.at ?? null, heard: ask?.heard ?? false };
}

/** Down the stair and back up, the teleport placed on each cut. */
async function teleports(lab: Lab): Promise<Placed[]> {
  const asks = WAY_SOUNDS_ASKED.length;
  await toVillage(lab);
  // (the stair's open: its sound is fetched then, on the browser's time, which a step of the lab's never gives)
  openRuins();
  await lab.step(1, kept);
  await decoded(WAY_SOUNDS.teleport);
  // (the cut's moment: the room shown in the village's stead, as `enterRoom` shows it and says so)
  let cutDown: number | null = null;
  const heard = on('roomEntered', (id) => { if (id === 'trials') cutDown = G.time; });
  await intoChamber(lab).finally(heard);
  const first = placed('teleport', 'coming down the stair, the cut', cutDown, asks);
  const upAsks = WAY_SOUNDS_ASKED.length;
  await decoded(WAY_SOUNDS.teleport);
  leaveRoom();
  const cutUp = G.arena.room === null ? G.time : null;
  await lab.step(30, kept);
  return [first, placed('teleport', 'going back up, the cut', cutUp, upAsks)];
}

/** The rise and the way back, the suck and the come-out placed on what's drawn. */
async function theWay(lab: Lab, seen: Seen): Promise<Placed[]> {
  await intoChamber(lab);
  await decoded(WAY_SOUNDS.suckIn);
  await decoded(WAY_SOUNDS.comeOut);
  const asks = WAY_SOUNDS_ASKED.length;
  if (!await begin(lab, seen)) return [];
  const dark = await frameOf(lab, () => wayStep()?.kind === 'drawn' && frameDarkened() >= 0.5);
  const suck = placed('suckIn', 'swallowed, the frame half dark', dark, asks);
  if (!await leave(lab, seen)) return [suck];
  const backAsks = WAY_SOUNDS_ASKED.length;
  const bursts = EMERGE_HOLD.bursts;
  const burst = await frameOf(lab, () => EMERGE_HOLD.bursts > bursts);
  await frameOf(lab, () => !wayStep());
  return [suck, placed('comeOut', 'the stone bursting', burst, backAsks)];
}

/** The rise begun again and skipped by Space as he's drawn in: the suck cut, nothing of it heard on. */
async function skippedCut(lab: Lab, seen: Seen, lines: string[], problems: string[]): Promise<void> {
  if (!await begin(lab, seen)) return;
  await frameOf(lab, () => wayStep()?.kind === 'drawn' && wayStep()!.since >= SKIP_AFTER * FRAME);
  const suck = SAMPLES_PLAYING.find((heard) => heard.def === WAY_SOUNDS.suckIn);
  await lab.press('Space');
  await lab.step(1, kept);
  await realWait(CUT_WAIT);
  const left = suck ? suck.gain.gain.value : null;
  const playingOn = waySoundsPlaying();
  lines.push(
    `the rise skipped as he's drawn in: the suck ` +
    `${suck ? `cut ${suck.cut}, its gain ${left?.toFixed(3)}` : 'never played'}, ` +
      `${playingOn} of the way's sounds playing on`
  );
  if (!suck) problems.push('the skip: the suck never played to be cut');
  else if (!suck.cut || (left ?? 1) > 0.001) problems.push('the skip: the suck went on');
  if (playingOn) problems.push(`the skip: ${playingOn} of the way's sounds played on`);
  await leave(lab, seen);
  await frameOf(lab, () => !wayStep());
}

/** A placed sound's line, and what's wrong with it. */
function placedLine(read: Placed, problems: string[]): string {
  if (read.at === null) {
    problems.push(`${read.sound}: ${read.moment} never came`);
    return `${read.sound}: ${read.moment} never came`;
  }
  if (read.asked === null) {
    problems.push(`${read.sound}: never asked for (${read.moment})`);
    return `${read.sound}: never asked for`;
  }
  const off = read.asked - read.at;
  const ms = Math.round(off * 1000);
  if (Math.abs(off) > FRAME + SLACK) problems.push(`${read.sound}: its mark ${ms} ms off ${read.moment}`);
  if (!read.heard) problems.push(`${read.sound}: asked before its file was decoded (${read.moment})`);
  return `${read.sound}: its mark ${ms} ms off ${read.moment}${read.heard ? '' : ', unheard (not decoded)'}`;
}

/** The loudest sample of a buffer (0 to 1). */
function peakOf(buffer: AudioBuffer): number {
  let peak = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    for (const sample of buffer.getChannelData(channel)) peak = Math.max(peak, Math.abs(sample));
  }
  return peak;
}

/** A level in dB. */
const db = (level: number): number => 20 * Math.log10(Math.max(level, 1e-9));

/** Each one's peak at the effects' master against the cave music's at the music's (dB). */
function loudnessLines(lines: string[], problems: string[]): void {
  const music = musicShown().find((track) => track.id === CAVE.chamber)?.pieces.keys().next().value;
  const effects = effectsOutput()?.gain.value ?? 0;
  const musicGain = (musicOutput() as GainNode | null)?.gain.value ?? 0;
  if (!music) {
    problems.push('the cave music was never decoded to weigh the sounds against');
    return;
  }
  const musicPeak = db(peakOf(music) * MUSIC_LEVEL * musicGain);
  for (const [sound, def] of Object.entries(WAY_SOUNDS) as [WaySound, SampleDef][]) {
    const buffer = sampleBuffer(def);
    if (!buffer) {
      problems.push(`${sound}: not decoded to weigh`);
      continue;
    }
    const peak = db(peakOf(buffer) * def.gain * effects);
    lines.push(`${sound}: its peak ${peak.toFixed(1)} dB, the cave music's ${musicPeak.toFixed(1)} dB`);
    if (peak > musicPeak - UNDER_MUSIC) problems.push(`${sound}: its peak over the cave music's`);
  }
}

/** Every moment read; with `canary` every mark a quarter second late, which each must catch. */
export async function waySounds(lab: Lab, options: WaySoundOptions): Promise<Report> {
  const seen: Seen = { lines: [], problems: [], moments: [] };
  const lines: string[] = [];
  const problems: string[] = [];
  lab.drawing = true;
  await lab.reduceMotion(false);
  WAY_SOUND_HOLD.late = options.canary ? 0.25 : 0;
  let reads: Placed[] = [];
  try {
    reads = [...await teleports(lab), ...await theWay(lab, seen)];
    if (!options.canary) await skippedCut(lab, seen, lines, problems);
  } finally {
    WAY_SOUND_HOLD.late = 0;
    await lab.reduceMotion(true);
  }
  for (const read of reads) lines.push(placedLine(read, problems));
  loudnessLines(lines, problems);
  const old = 'down' in rubbleSounds;
  lines.push(`the heap's old sound going down: ${old ? 'still there' : 'gone'}`);
  if (old) problems.push('the heap\'s old sound going down is still there');
  problems.push(...seen.problems);
  await toVillage(lab);
  if (!options.canary) return { text: lines.join('\n'), problems };
  const late = problems.filter((problem) => problem.includes('ms off')).length;
  const caught = late === reads.length && reads.length === 4;
  lines.push(
    `canary (every mark 250 ms late): ${caught ? 'caught on every moment' : `caught on ${late} of ${reads.length}`}`
  );
  return { text: lines.join('\n'), problems: caught ? [] : [...problems, 'canary: a late mark went unseen'] };
}
