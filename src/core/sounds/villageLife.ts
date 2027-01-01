// Short calls and outdoor sounds, heard only nearby. Use the detail budget so combat and speech take priority.
import type { AnimalKind } from '../../data/villageAnimals';
import type { BirdKind } from '../../world/birds/model';
import { blowAt, glide, guard, voice } from '../audio';

type Call = AnimalKind | BirdKind | 'sheep' | 'cow';
// Start, peak and end frequency, length of one call, repetitions, rasp.
const calls: Record<Call, [number, number, number, number, number, number]> = {
  blackbird: [1550, 2510, 1770, 0.21, 3, 0.02],
  cat: [440, 675, 335, 0.56, 1, 0.08],
  cow: [94, 137, 85, 1.15, 1, 0.12],
  dog: [240, 365, 128, 0.19, 2, 0.62],
  dove: [470, 545, 450, 0.36, 3, 0.05],
  finch: [3260, 4650, 3700, 0.085, 5, 0.04],
  goat: [320, 475, 288, 0.63, 1, 0.21],
  hen: [540, 710, 365, 0.115, 3, 0.38],
  magpie: [1210, 1670, 845, 0.106, 4, 0.66],
  rabbit: [103, 92, 54, 0.085, 1, 0.9],
  robin: [2760, 3600, 2170, 0.145, 3, 0.03],
  rooster: [392, 530, 280, 0.16, 2, 0.42],
  sheep: [252, 358, 220, 0.76, 1, 0.16],
  swallow: [3470, 5280, 2950, 0.11, 2, 0.05],
};

export const call = guard((kind: Call, metres: number) => {
  const gain = Math.max(0, 1 - metres / 19) ** 2;
  if (gain < 0.01) return;
  const [low, top, end, length, count, rasp] = calls[kind];
  const v = voice(0, 0.09), step = length * 1.32, pitch = 0.94 + Math.random() * 0.12;
  if (kind === 'cat') {
    // A closed, nasal onset opens into a vowel. The jaw closes before the breath runs out.
    const k = 0.83 + Math.random() * 0.26, span = 0.52 + 0.24 * Math.random();
    const mouth = glide(v, 'bandpass', 1.9, [[0, 525], [span * 0.36, 1300], [span, 610]]);
    const nose = glide(v, 'lowpass', 0.9, [[0, 680], [span * 0.23, 1450], [span * 0.9, 560]]);
    const cat = v.osc('triangle', 338 * k, nose);
    nose.connect(mouth);
    nose.connect(blowAt(v, 0, gain * 0.074, 0.8 * span, v.out, span * 0.16));
    mouth.connect(blowAt(v, span * 0.13, gain * 0.126, span * 0.62, v.out, span * 0.21));
    for (const [at, f] of [[0.12, 410], [0.31, 594], [0.47, 561], [0.78, 412], [1, 289]])
      cat.frequency.exponentialRampToValueAtTime(f * k, v.t + span * at);
    v.lfo(18, 8, cat.frequency);
    v.start();
    v.stopAt(v.t + span + 0.05);
    return;
  }
  const throat = glide(v, 'bandpass', 1.1, [[0, top * 1.4], [step * count, top]]);
  const note = v.osc(top > 2000 || kind === 'dove' ? 'sine' : 'sawtooth', low, throat);
  const noise = v.c.createGain();
  noise.gain.value = rasp;
  v.loop(noise);
  noise.connect(throat);
  for (let i = 0; i < count; i++) {
    const at = step * i, t = v.t + at, scale = pitch * (i % 2 ? 1.13 : 1);
    note.frequency.setValueAtTime(low * scale, t);
    note.frequency.exponentialRampToValueAtTime(top * scale, t + length * 0.32);
    note.frequency.exponentialRampToValueAtTime(end * scale, t + length);
    throat.connect(blowAt(v, at, gain * (top > 2000 ? 0.026 : 0.09), length * 0.85, v.out, length * 0.15));
  }
  v.lfo(kind === 'goat' || kind === 'sheep' ? 14 : 6, top * 0.035, note.frequency);
  v.start();
  v.stopAt(v.t + count * step);
}, 'detail');

export const outdoors = guard((kind: 'lake' | 'leaves' | 'river' | 'mill' | 'wings', gain: number) => {
  if (gain < 0.04) return;
  const v = voice(0, 0.08);
  const [hz, seconds, volume] = {
    lake: [470, 2.4, 0.13], leaves: [2250, 3.1, 0.048], river: [960, 2.7, 0.11],
    mill: [190, 0.65, 0.19], wings: [1220, 0.13, 0.12],
  }[kind];
  const air = glide(v, 'bandpass', kind === 'mill' ? 5 : 0.85,
    [[0, hz], [seconds * 0.36, hz * 1.5], [seconds, hz * 0.68]]);
  v.loop(air);
  air.connect(blowAt(v, 0, volume * gain, seconds * 0.7, v.out, seconds * 0.3));
  if (kind === 'river') {
    // Low continuous wash under short, separate riffles, with no regular loop beat.
    for (const [t, f] of [[0, 315], [0.41, 1690], [1.22, 2460], [1.88, 1100]]) {
      const ripple = glide(v, 'bandpass', 1.1, [[t, f], [t + 0.7, f * (0.74 + Math.random() * 0.62)]]);
      v.loop(ripple);
      ripple.connect(blowAt(v, t, gain * (t ? 0.044 : 0.113), t ? 0.54 : 2, v.out, t ? 0.19 : 0.6));
    }
  }
  if (kind === 'wings') air.connect(blowAt(v, 0.14, volume * gain * 0.7, 0.12, v.out, 0.025));
  v.start();
  v.stopAt(v.t + seconds + 0.18);
}, 'detail');
