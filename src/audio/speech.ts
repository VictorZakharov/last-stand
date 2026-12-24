import { audioContext, effectsOutput } from '../core/audio';
import type { RoomId } from '../data/houses';
import { type Node, Vec3 } from '../engine/api/index.ts';
import { on } from '../events';
import { G } from '../state';
import { rest, type performanceOf, type SpeechPose } from './hollis/poses';
import { VoiceRoom } from './voiceRoom';

// Sample voiced energy every 20 ms. Low-pass first so a hiss doesn't open the jaw like a vowel.
// Smooth across neighbouring windows to lead each vowel slightly and settle into quiet gaps.
const RATE = 50;
export function articulate(buffer: AudioBuffer, pose: ReturnType<typeof performanceOf>): (seconds: number) => SpeechPose {
  const pcm = buffer.getChannelData(0);
  const hop = Math.round(buffer.sampleRate / RATE);
  const frames = new Float32Array(Math.ceil(pcm.length / hop) + 2);
  const alpha = 1 - Math.exp(-2 * Math.PI * 1200 / buffer.sampleRate);
  let bass = 0;
  for (let i = 0; i < pcm.length; i++) {
    bass += alpha * (pcm[i] - bass);
    frames[1 + Math.floor(i / hop)] += bass * bass;
  }
  for (let i = 1; i < frames.length - 1; i++) {
    const rms = Math.sqrt(frames[i] / hop);
    frames[i] = Math.min(1, Math.max(0, Math.log10(Math.max(0.01, rms) * 100) / 1.3));
  }
  const jaw = new Float32Array(frames.length);
  for (let i = 1; i < frames.length - 1; i++) {
    jaw[i] = 0.25 * frames[i - 1] + 0.45 * frames[i] + 0.3 * frames[i + 1];
  }
  return seconds => {
    const t = seconds * RATE + 0.5, i = Math.floor(t);
    return pose(seconds, (jaw[i] ?? 0) * (1 - t + i) + (jaw[i + 1] ?? 0) * (t - i));
  };
}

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
type Speaker = 'scholar' | 'odo' | 'bertram';
export interface Recording {
  url: string;
  prepared?: Promise<AudioBuffer | null>;
  fits?: (duration: number) => boolean;
  /** heard to its end, though the hero has left the room */
  lasts?: boolean;
  pose: (buffer: AudioBuffer) => (seconds: number) => SpeechPose;
}
interface Speech {
  room: RoomId;
  scene: Scene;
  speaker: Speaker;
  abort: AbortController;
  line: Recording;
  after?: Recording;
  sound?: { source: AudioBufferSourceNode; gain: GainNode; at: number; long: number; pose: (seconds: number) => SpeechPose };
}
let current: Speech | null = null;
let space: VoiceRoom | null = null;

// A new room may already have started its greeting in another listener.
on('roomShown', room => {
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
  !!current && (sceneOrUrl === undefined || current.scene === sceneOrUrl ||
    current.line.url === sceneOrUrl || current.after?.url === sceneOrUrl);

/** An audible line, excluding the fetch and the pause between chess replies. Its clock is the sound's: with that
 *  stopped (no output, or the browser holding sound back) nothing is heard and no line ever ends, and Bertram worked at
 *  the pace of a man mid-sentence for good, his mugs never cleared (#1689). */
export function addressing(who: Speaker): boolean {
  const sound = current?.speaker === who && current.sound;
  if (!sound || sound.source.context.state !== 'running') return false;
  const now = sound.source.context.currentTime;
  return now >= sound.at && now < sound.at + sound.long;
}

const atSpeaker = new Vec3(), right = new Vec3();
function placeVoice(space: VoiceRoom, who: Speaker, start: boolean): void {
  const rooms = G.arena.rooms;
  const actor = who === 'odo' ? rooms.merchant?.odo?.() : who === 'bertram' ? rooms.tavern?.keeper?.() : rooms.library?.folk?.();
  if (!actor || !G.player || !G.arena.room) return;
  const head = heads[who]?.() ?? ('joints' in actor ? actor.joints.head : actor.head.face);
  head.getWorldPosition(atSpeaker).sub(G.player.pos);
  right.set(1, 0, 0).applyQuaternion(G.camera.quaternion).setY(0).normalize();
  space.place(atSpeaker.x, atSpeaker.y - (G.player.sitting.sat ? 1.15 : 1.55), atSpeaker.z, right.x, right.z, start);
}

export function stepVoice(): void {
  if (space && current?.sound) placeVoice(space, current.speaker, false);
}

export function speechPose(who: Speaker = 'scholar'): SpeechPose {
  const s = current?.speaker === who && current.sound;
  return s ? s.pose(s.source.context.currentTime - s.at) : rest;
}

export function hush(scene?: Scene): void {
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

async function decode(ctx: AudioContext, url: string, signal: AbortSignal): Promise<AudioBuffer> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(response.statusText);
  return ctx.decodeAudioData(await response.arrayBuffer());
}

/** Fetch time-sensitive speech before the cue. A failed preload gets a normal attempt at playback. */
export function prepareVoice(line: Recording, signal: AbortSignal): Recording {
  const ctx = audioContext();
  return ctx ? { ...line, prepared: decode(ctx, line.url, signal).catch(() => null) } : line;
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
      const buffer = prepared ?? await decode(ctx, line.url, signal);
      if (signal.aborted) return;
      if (line.fits && !line.fits(buffer.duration)) {
        current = null;
        return;
      }
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      if (scene === 'farewell' || scene === 'chessFarewell') gain.gain.value = 1.32;
      space ??= new VoiceRoom(room, output);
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
      const pose = line.pose(buffer), at = ctx.currentTime + delay;
      speech.sound = { source, gain, at, long: buffer.duration, pose };
      source.start(at);
    } catch {
      if (current === speech) current = null;
    }
  })();
}
