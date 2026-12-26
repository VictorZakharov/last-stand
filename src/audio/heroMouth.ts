// The mouth of a hero's own few words and hums (entities/models/emoteSpeech.ts): syllables timed by hand on each take,
// the jaw by how loud it is. The village's folk speak by their recordings' sounds instead (lips.ts).
import { clamp, lerp, smooth } from '../util';
import { rest, type SpeechPose } from './hollis/poses';

// Targets in hundredths of a second on the shipped takes. Capitals mark stressed syllables.
// m seals the lips (also b/p), f touches the teeth (also v), s narrows the gap, x rests.
// The other letters stand for the visible vowels, e.g. "move" goes m -> u -> f.
const shapes = {
  x: rest, m: rest,
  f: { open: 0.14, round: 0, smile: 0.25, brow: 0 },
  s: { open: 0.22, round: 0, smile: 0.42, brow: 0 },
  i: { open: 0.39, round: 0, smile: 0.75, brow: 0 },
  e: { open: 0.65, round: 0, smile: 0.32, brow: 0 },
  a: { open: 1, round: 0, smile: 0, brow: 0 },
  o: { open: 0.79, round: 0.69, smile: 0, brow: 0 },
  u: { open: 0.43, round: 1, smile: 0, brow: 0 },
};
type Timed = [brow: number, smile: number, score: string];

export function timedPose([brow, smile, score]: Timed): (seconds: number, energy: number) => SpeechPose {
  const accents: number[] = [];
  const keys = score.split(' ').map(token => {
    const time = Number(token.slice(0, -1)), letter = token.slice(-1);
    if (letter !== letter.toLowerCase()) accents.push(time);
    const shape = shapes[letter.toLowerCase() as keyof typeof shapes];
    return { time, shape };
  });
  let i = 0;
  return (seconds, energy) => {
    const t = seconds * 100;
    if (t < 0 || t >= keys[keys.length - 1].time) return rest;
    while (i && t < keys[i].time) i--;
    while (t >= keys[i + 1].time) i++;
    const a = keys[i], b = keys[i + 1];
    // Hold the lip seal through a plosive. Approach the next syllable over at most 120 ms.
    // Two adjacent silences can be only a few hundredths apart. Leave room for the blend.
    const pad = Math.min(2, (b.time - a.time) / 3);
    const start = Math.max(a.time + (a.shape === rest ? pad : 0), b.time - 12);
    const end = b.time - (b.shape === rest ? pad : 0);
    const blend = smooth(clamp((t - start) / (end - start), 0, 1));
    // A brow anticipates a word and settles more slowly than the lips, even on a soft consonant.
    let lift = 0;
    for (const beat of accents) {
      const d = t - beat;
      lift = Math.max(lift, smooth(Math.max(0, 1 - Math.abs(d) / (d < 0 ? 21 : 43))));
    }
    lift *= smooth(Math.min(1, t / 9, (keys[keys.length - 1].time - t) / 14));
    const mix = (part: 'open' | 'round' | 'smile') => lerp(a.shape[part], b.shape[part], blend);
    const voiced = smooth(Math.min(1, energy * 6)), wide = mix('smile') * voiced;
    return {
      open: mix('open') * voiced * Math.min(1, 0.64 + energy * 0.54),
      round: mix('round') * voiced,
      smile: clamp(wide + smile * lift, -1, 1),
      brow: brow * lift,
    };
  };
}

// Sample voiced energy every 20 ms. Low-pass first so a hiss doesn't open the jaw like a vowel.
// Smooth across neighbouring windows to lead each vowel slightly and settle into quiet gaps.
const RATE = 50;
export function articulate(buffer: AudioBuffer, pose: (seconds: number, energy: number) => SpeechPose): (seconds: number) => SpeechPose {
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
