// Only URLs and pose cues ship in the bundle. A missing clip leaves the card and game usable.
import { audioContext, effectsOutput } from '../core/audio';
import type { TalkContext } from '../data/talk';
import { performanceOf, rest, type SpeechPose } from './hollis/poses';

export const clips = {
  again: new URL('./hollis/again.mp3', import.meta.url).href,
  black: new URL('./hollis/black.mp3', import.meta.url).href,
  brilliant: new URL('./hollis/brilliant.mp3', import.meta.url).href,
  castle: new URL('./hollis/castle.mp3', import.meta.url).href,
  challengeHand: new URL('./hollis/challengeHand.mp3', import.meta.url).href,
  challenges: new URL('./hollis/challenges.mp3', import.meta.url).href,
  check: new URL('./hollis/check.mp3', import.meta.url).href,
  checked: new URL('./hollis/checked.mp3', import.meta.url).href,
  chess: new URL('./hollis/chess.mp3', import.meta.url).href,
  draw: new URL('./hollis/draw.mp3', import.meta.url).href,
  full: new URL('./hollis/full.mp3', import.meta.url).href,
  fullHand: new URL('./hollis/fullHand.mp3', import.meta.url).href,
  hunt: new URL('./hollis/hunt.mp3', import.meta.url).href,
  lost: new URL('./hollis/lost.mp3', import.meta.url).href,
  mate: new URL('./hollis/mate.mp3', import.meta.url).href,
  none: new URL('./hollis/none.mp3', import.meta.url).href,
  promote: new URL('./hollis/promote.mp3', import.meta.url).href,
  queen: new URL('./hollis/queen.mp3', import.meta.url).href,
  quest: new URL('./hollis/quest.mp3', import.meta.url).href,
  questDone: new URL('./hollis/questDone.mp3', import.meta.url).href,
  questHand: new URL('./hollis/questHand.mp3', import.meta.url).href,
  ready: new URL('./hollis/ready.mp3', import.meta.url).href,
  resign: new URL('./hollis/resign.mp3', import.meta.url).href,
  rumour: new URL('./hollis/rumour.mp3', import.meta.url).href,
  self: new URL('./hollis/self.mp3', import.meta.url).href,
  stones: new URL('./hollis/stones.mp3', import.meta.url).href,
  take: new URL('./hollis/take.mp3', import.meta.url).href,
  trade: new URL('./hollis/trade.mp3', import.meta.url).href,
  village: new URL('./hollis/village.mp3', import.meta.url).href,
  white: new URL('./hollis/white.mp3', import.meta.url).href,
};
export type HollisLine = keyof typeof clips;

export function reply(node: string, c: TalkContext): HollisLine | null {
  const full = c.challengeCount === c.challengeNeed;
  switch (node) {
    case 'quest': return c.questStarted ? 'hunt' : 'quest';
    case 'challengeHand': return full ? 'fullHand' : 'challengeHand';
    case 'challenges': return c.challengeDone ? (full ? 'full' : 'stones') : c.challengeReady ? 'ready' : 'challenges';
    case 'none': case 'questHand': case 'questDone': case 'chess':
    case 'self': case 'village': case 'rumour': return node;
    default: return null;
  }
}

// Sample voiced energy every 20 ms. Low-pass first so a hiss doesn't open the jaw like a vowel.
// Smooth across neighbouring windows to lead each vowel slightly and settle into quiet gaps.
const RATE = 50;
export function articulation(buffer: AudioBuffer, line: HollisLine): (seconds: number) => SpeechPose {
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
  const pose = performanceOf(line);
  return seconds => {
    const t = seconds * RATE + 0.5, i = Math.floor(t);
    return pose(seconds, (jaw[i] ?? 0) * (1 - t + i) + (jaw[i + 1] ?? 0) * (t - i));
  };
}

type Scene = 'talk' | 'chess';
interface Speech {
  scene: Scene;
  abort: AbortController;
  sound?: { source: AudioBufferSourceNode; gain: GainNode; at: number; pose: (seconds: number) => SpeechPose };
}
let current: Speech | null = null;

export function speechPose(): SpeechPose {
  const s = current?.sound;
  return s ? s.pose(s.source.context.currentTime - s.at) : rest;
}
export const mouthOpen = (): number => speechPose().open;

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

export function speak(scene: Scene, line: HollisLine | null, after?: HollisLine): void {
  hush();
  const ctx = audioContext(), output = effectsOutput('effects');
  if (!ctx || !output || !line) return;
  const speech: Speech = { scene, abort: new AbortController() };
  current = speech;
  const signal = speech.abort.signal;
  void (async () => {
    try {
      const response = await fetch(clips[line], { signal });
      if (!response.ok) throw new Error(response.statusText);
      const buffer = await ctx.decodeAudioData(await response.arrayBuffer());
      if (signal.aborted) return;
      const source = ctx.createBufferSource(), gain = ctx.createGain();
      source.buffer = buffer;
      source.connect(gain).connect(output);
      source.onended = () => {
        source.disconnect();
        gain.disconnect();
        if (current !== speech) return;
        current = null;
        if (after) speak(scene, after);
      };
      const pose = articulation(buffer, line), at = ctx.currentTime + (line === 'again' ? 0.55 : 0);
      speech.sound = { source, gain, at, pose };
      source.start(at);
    } catch {
      if (current === speech) current = null;
    }
  })();
}
