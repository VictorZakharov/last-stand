import { audioContext, effectsOutput, volumeSettings } from '../core/audio';
import type { CastleSpeaker } from '../data/castle';
import type { RoomId } from '../data/houses';
import { feelingsOf, moodAt, wordsOf, type Feeling, type Mood } from '../data/moods';
import { type Node, Vec3 } from '../engine/api/index.ts';
import { on } from '../events';
import { G } from '../state';
import { castleHeads } from '../world/castle/talking';
import { dialogueReader } from './dialogueReader';
import { rest, type SpeechPose } from './hollis/poses';
import { feltIn, type Said } from './lips';
import { decode, type AudioFiles } from './recording';
import { VoiceRoom } from './voiceRoom';
import { spaceAt } from './voiceSpace';

/** Draw each line once before refilling, without repeating the last draw across refills. */
export function lineBag<T extends string>(...lines: T[]): () => T {
  let bag: T[] = [], last: T | undefined;
  return () => {
    if (!bag.length) bag = [...lines];
    let index = Math.floor(Math.random() * bag.length);
    if (bag[index] === last) index = (index + 1) % bag.length;
    last = bag.splice(index, 1)[0];
    return last;
  };
}

type Scene = 'approach' | 'farewell' | 'talk' | 'chess' | 'chessFarewell' | 'shop' | 'order';
type Speaker = 'scholar' | 'odo' | 'bertram' | CastleSpeaker;
export interface Recording extends AudioFiles {
  prepared?: Promise<AudioBuffer | null>;
  fits?: (duration: number) => boolean;
  /** how he looks as he says it (a talk's own line says so in its words: data/moods.ts) */
  mood?: Mood;
  said: Said;
  lasts?: boolean;
}
interface Speech {
  room: RoomId;
  scene: Scene;
  speaker: Speaker;
  abort: AbortController;
  line: Recording;
  after?: Recording;
  sound?: { source: AudioBufferSourceNode; gain: GainNode; at: number; long: number };
}
let current: Speech | null = null;
/** Who the talk's stage has speaking, by its own clock and with nothing played (tools/talk). */
export const STAGED: { speaker: Speaker | null; line?: { of: Said; at: number; long: number } } = { speaker: null };
let space: VoiceRoom | null = null;

// A new room may already have started its greeting in another listener.
on('roomShown', room => {
  dialogueReader.stop();
  // (a goodbye said to the end is heard through the door behind the hero, fainter)
  if (current?.line.lasts && current.sound && !room) {
    current.sound.gain.gain.setTargetAtTime(0.5, current.sound.source.context.currentTime, 0.15);
    return;
  }
  if (current && current.room !== room) hush();
  leaves(room);
});
function leaves(room: RoomId | null): void {
  if (!space || space.room === room) return;
  space.disconnect();
  space = null;
}

/** Where a voice comes from while who it is isn't at home in his room: Odo's as he carries his swords in. */
const heads: Partial<Record<Speaker, () => Node | null>> = {};
export function speaksFrom(who: Speaker, head: () => Node | null): void { heads[who] = head; }

/** Match the scene or a recording URL, including a queued chess response. */
export const speaking = (sceneOrUrl?: string): boolean =>
  (sceneOrUrl === undefined || sceneOrUrl === 'shop') && dialogueReader.active('shop') ||
  (sceneOrUrl === undefined || sceneOrUrl === 'talk') && dialogueReader.active('talk') ||
  !!current && (sceneOrUrl === undefined || current.scene === sceneOrUrl ||
    current.line.url === sceneOrUrl || current.after?.url === sceneOrUrl);

/** An audible line, excluding the fetch and the pause between chess replies. Its clock is the sound's: with that
 *  stopped (no output, or the browser holding sound back) nothing is heard and no line ever ends, and Bertram worked at
 *  the pace of a man mid-sentence for good, his mugs never cleared (#1689). */
export function addressing(who: Speaker): boolean {
  if (STAGED.speaker) return STAGED.speaker === who;
  if (who === 'odo' && dialogueReader.counterPose()) return true;
  const sound = current?.speaker === who && current.sound;
  if (!sound || sound.source.context.state !== 'running') return false;
  const now = sound.source.context.currentTime;
  return now >= sound.at && now < sound.at + sound.long;
}

const atSpeaker = new Vec3(), right = new Vec3();
/** The head of whoever speaks here. */
function headOf(who: Speaker) {
  const rooms = G.arena.rooms;
  const outside = heads[who]?.();
  if (outside) return outside;
  const actor = who === 'odo' ? rooms.merchant?.odo?.() : who === 'bertram' ? rooms.tavern?.keeper?.()
    : who === 'scholar' ? rooms.library?.folk?.() : undefined;
  return actor ? ('joints' in actor ? actor.joints.head : actor.head) : castleHeads.get(who);
}

/** The space `who` is heard in: the one before if it's still theirs, or if they stand between two. */
function spaceFor(room: RoomId, who: Speaker, output: AudioNode): VoiceRoom {
  const { x, y, z } = headOf(who)?.getWorldPosition(atSpeaker) ?? atSpeaker.set(0, 0, 0);
  const rings = spaceAt(room, x, z, y - 1.55);
  if (space && (rings === undefined || space.space?.id === rings?.id)) return space;
  space?.disconnect();
  return new VoiceRoom(room, rings ?? null, output);
}

/** The voice relative to the hero's ears, with left and right set by the view. */
export function voiceOffset(head: Node): [dx: number, dy: number, dz: number, rightX: number, rightZ: number] {
  head.getWorldPosition(atSpeaker).sub(G.player.pos);
  right.set(1, 0, 0).applyQuaternion(G.camera.quaternion).setY(0).normalize();
  return [atSpeaker.x, atSpeaker.y - (G.player.sitting.sat ? 1.15 : 1.55), atSpeaker.z, right.x, right.z];
}

function placeVoice(space: VoiceRoom, who: Speaker, start: boolean): void {
  const head = headOf(who);
  if (head && G.player) space.place(...voiceOffset(head), start);
}

/** A frame of whoever speaks here: where his voice comes from, and how he looks. */
export function stepVoice(dt: number): void {
  if (dialogueReader.active('street') || dialogueReader.active('talk') || dialogueReader.active('shop')) {
    const { master, effects } = volumeSettings();
    if (!master || !effects || G.paused) dialogueReader.stop();
  }
  if (space && current?.sound) placeVoice(space, current.speaker, false);
  feel(dt);
}

/** The line someone tells in his talk: its moods, how long it takes to read, and how far into it he is (s). `heard`:
 *  its moods as they come in his voice, and which recording's that is. */
let telling: {
  who: Speaker; line: string; feelings: Feeling[]; long: number; t: number; heard?: { of: Said; felt: Feeling[] };
} | null = null;
/** how whoever spoke last looks, and for how much longer (s) */
const looks: { who: Speaker | null; mood: Mood; left: number } = { who: null, mood: 'calm', left: 0 };
/** how long a letter takes to read, and how long he keeps his look once he has said it (s) */
const READ = 0.055, KEPT = 1.6;

/** `who` tells `line`, its moods marked in it (null: his talk is over). Said before its voice is asked for. */
export function tells(who: Speaker, line: string | null): void {
  telling = line === null ? null : { who, line, feelings: feelingsOf(line), long: Math.max(1, wordsOf(line).length * READ), t: 0 };
}

/** How `who` looks for what he's saying or has just said (null: for nothing he said). */
export const moodOf = (who: Speaker): Mood | null => (looks.who === who && looks.left > 0 ? looks.mood : null);

/** His look follows his voice through the line, each mood a moment ahead of its words, or the time the line takes to
 *  read where nothing is heard. */
function feel(dt: number): void {
  looks.left -= dt;
  const sound = current?.sound, clock = sound?.source.context;
  const heard = STAGED.line ?? (current && sound && clock?.state === 'running'
    ? { at: clock.currentTime - sound.at, long: sound.long, of: current.line.said } : null);
  if (telling && (!current || (current.scene === 'talk' && current.speaker === telling.who))) {
    if (heard) telling.t = Math.max(0, heard.at / heard.long) * telling.long;
    else if (!current || sound) telling.t += dt;
    if (telling.t < telling.long) {
      const mood = (heard && moodHeard(telling, heard.of, heard.at)) ?? moodAt(telling.feelings, telling.t / telling.long);
      Object.assign(looks, { who: telling.who, mood, left: KEPT });
    }
  } else if (current?.line.mood && heard && heard.at >= 0) Object.assign(looks, { who: current.speaker, mood: current.line.mood, left: KEPT });
}

/** His mood so many seconds into `of` (null: when its words are said isn't known yet). */
function moodHeard(told: NonNullable<typeof telling>, of: Said, seconds: number): Mood | null {
  if (told.heard?.of !== of) {
    const felt = feltIn(told.feelings, told.line, of);
    if (!felt) return null;
    told.heard = { of, felt };
  }
  return moodAt(told.heard.felt, seconds);
}

export function speechPose(who: Speaker = 'scholar'): SpeechPose {
  if (STAGED.speaker === who && STAGED.line) return STAGED.line.of.pose(STAGED.line.at);
  const s = current?.speaker === who && current.sound;
  if (s) return current!.line.said.pose(s.source.context.currentTime - s.at);
  return who === 'odo' ? dialogueReader.counterPose() ?? rest : rest;
}

export function hush(scene?: Scene): void {
  if (!scene) dialogueReader.stop();
  else if (scene === 'talk' || scene === 'shop') dialogueReader.stop(scene);
  if (!current || (scene && current.scene !== scene)) return;
  const { sound, abort } = current;
  current = null;
  abort.abort();
  if (sound) {
    const now = sound.source.context.currentTime;
    sound.gain.gain.setTargetAtTime(0, now, 0.005);
    sound.source.stop(now + 0.025);
  }
}

/** Fetch time-sensitive speech before the cue. A failed preload gets a normal attempt at playback. */
export function prepareVoice(line: Recording, signal: AbortSignal): Recording {
  const ctx = audioContext();
  return ctx ? { ...line, prepared: decode(ctx, line, signal).catch(() => null) } : line;
}

/** Keep the result audible on a quick exit. Replace any queued rematch invitation
 *  and let the room change or a new conversation cancel both lines together. */
export function chessFarewell(speaker: Speaker, line: Recording): void {
  if (current?.scene === 'chess' && current.speaker === speaker) {
    current.scene = 'chessFarewell';
    current.after = line;
  } else playVoice(speaker, 'chessFarewell', line);
}

export function playVoice(speaker: Speaker, scene: Scene, line: Recording | null, after?: Recording, delay = 0): void {
  hush();
  const room = G.arena.room;
  if (!room) return;
  const ctx = audioContext(), output = effectsOutput('effects');
  if (!ctx || !output || !line) return;
  const speech: Speech = { room, scene, speaker, line, after, abort: new AbortController() };
  current = speech;
  const signal = speech.abort.signal;
  void (async () => {
    try {
      const prepared = line.prepared && await line.prepared;
      if (signal.aborted) return;
      const buffer = prepared ?? await decode(ctx, line, signal);
      if (signal.aborted) return;
      if (line.fits && !line.fits(buffer.duration)) {
        current = null;
        return;
      }
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      if (scene === 'farewell' || scene === 'chessFarewell') gain.gain.value = 1.32;
      space = spaceFor(room, speaker, output);
      placeVoice(space, speaker, true);
      source.connect(gain).connect(space.input);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        if (current !== speech) return;
        current = null;
        if (line.lasts) leaves(G.arena.room);
        if (speech.after) playVoice(speaker, speech.scene, speech.after, undefined, 0.55);
      };
      const at = ctx.currentTime + delay;
      speech.sound = { source, gain, at, long: buffer.duration };
      source.start(at);
    } catch {
      if (current === speech) current = null;
    }
  })();
}
