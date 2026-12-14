import { audioContext, effectsOutput } from '../core/audio';
import { rest, type performanceOf, type SpeechPose } from './hollis/poses';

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

type Scene = 'talk' | 'chess' | 'shop' | 'farewell';
type Speaker = 'scholar' | 'odo';
export interface Recording {
  url: string;
  pose: (buffer: AudioBuffer) => (seconds: number) => SpeechPose;
}
interface Speech {
  scene: Scene;
  speaker: Speaker;
  abort: AbortController;
  sound?: { source: AudioBufferSourceNode; gain: GainNode; at: number; pose: (seconds: number) => SpeechPose };
}
let current: Speech | null = null;

export const speaking = (): boolean => !!current;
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

export function playVoice(speaker: Speaker, scene: Scene, line: Recording | null, after?: Recording, delay = 0): void {
  hush();
  const ctx = audioContext(), output = effectsOutput('effects');
  if (!ctx || !output || !line) return;
  const speech: Speech = { scene, speaker, abort: new AbortController() };
  current = speech;
  const signal = speech.abort.signal;
  void (async () => {
    try {
      const response = await fetch(line.url, { signal });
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
        if (after) playVoice(speaker, scene, after, undefined, 0.55);
      };
      const pose = line.pose(buffer), at = ctx.currentTime + delay;
      speech.sound = { source, gain, at, pose };
      source.start(at);
    } catch {
      if (current === speech) current = null;
    }
  })();
}
