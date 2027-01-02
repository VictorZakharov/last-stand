// Short calls and outdoor sounds, heard only nearby. Use the detail budget so combat and speech take priority.
import type { AnimalKind } from '../../data/villageAnimals';
import type { BirdKind } from '../../world/birds/model';
import { blowAt, glide, guard, voice } from '../audio';

type Call = AnimalKind | BirdKind | 'sheep' | 'cow';
// Start, peak and end frequency, length of one call, repetitions, rasp.
const calls: Record<Exclude<Call, 'cat' | 'cow'>, [number, number, number, number, number, number]> = {
  blackbird: [1550, 2510, 1770, 0.21, 3, 0.02],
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

// The voiced pulse is shared by all the resonances of one throat. The mouth
// opens after the nasal onset, then closes while the note falls away.
function animalVoice(v: ReturnType<typeof voice>, cat: boolean, gain: number): void {
  const short = Math.random() < (cat ? 0.36 : 0.23);
  const span = (cat ? short ? 0.77 : 0.96 : short ? 1.71 : 2.32) * (0.88 + Math.random() * 0.26);
  const pitch = 0.92 + 0.16 * Math.random();
  const t = (u: number) => v.t + span * u;
  const throat = v.c.createGain();
  const body = v.osc('sawtooth', (cat ? 299 : 77) * pitch, throat);
  const contour = cat
    ? [[0.1, 329], [0.23, 432], [0.32, short ? 539 : 497], [0.49, 482], [0.7, 350], [0.85, 294], [1, 242]]
    : [[0.07, 82], [0.18, 98], [0.24, 93], [0.31, 110], [0.42, short ? 126 : 133], [0.51, 120],
      [0.61, 125], [0.71, 114], [0.82, 89], [0.87, 91], [1, 66]];
  body.frequency.setValueAtTime(body.frequency.value, v.t);
  for (const [u, hz] of contour) body.frequency.exponentialRampToValueAtTime(hz * pitch, t(u));
  v.lfo(cat ? 22 : 9, cat ? 4.6 : 1.3, body.frequency);
  v.lfo(cat ? 6.8 : 3.2, cat ? 6.2 : 1.9, body.frequency);
  // A small, irregular change of pitch with every few pulses, especially
  // the gravel in the long call. Keep it off the pitched bird sounds.
  const flutter = v.c.createBiquadFilter();
  flutter.type = 'lowpass';
  flutter.frequency.value = cat ? 61 : 36;
  v.loop(flutter);
  const rough = v.c.createGain();
  rough.gain.value = cat ? 560 : 860;
  flutter.connect(rough).connect(body.detune);
  if (!cat) {
    // Unequal alternate pulses and a rougher catch at each end of a low.
    const pulse = v.c.createGain();
    for (const [u, weight] of [[0, 0.46], [0.31, 0.13], [0.74, 0.22], [1, 0.5]])
      pulse.gain.linearRampToValueAtTime(weight, t(u));
    const lower = v.osc('triangle', 38.5 * pitch, pulse);
    lower.frequency.setValueAtTime(38.5 * pitch, v.t);
    for (const [u, hz] of contour) lower.frequency.exponentialRampToValueAtTime(hz * pitch / 2, t(u));
    rough.connect(lower.detune);
    pulse.connect(throat.gain);
  }
  const breath = v.c.createGain();
  breath.gain.value = cat ? 0.24 : 0.32;
  v.loop(breath);
  breath.connect(throat);
  const volume = v.c.createGain();
  volume.connect(v.out);
  const contourGain = volume.gain;
  contourGain.setValueAtTime(0, v.t);
  for (const [u, level] of [[0.065, 0.31], [0.19, 0.56], [0.42, 1], [0.62, 0.86], [0.81, 0.52], [0.94, 0.11], [1, 0]])
    contourGain.linearRampToValueAtTime(level * gain, t(u));
  const vowel = (q: number, level: number, shut: number, open: number, tail: number) => {
    const band = glide(v, 'bandpass', q, [[0, shut], [span * 0.13, shut], [span * 0.37, open],
      [span * 0.58, open * 0.94], [span * 0.86, tail], [span, tail * 0.91]]);
    const mix = v.c.createGain();
    mix.gain.value = level;
    throat.connect(band).connect(mix).connect(volume);
  };
  if (cat) {
    vowel(2.2, 0.078, 339, 633, 335);
    vowel(3.7, 0.132, 676, 1410, 652);
    vowel(3.6, 0.087, 2890, 2460, 1090);
  } else {
    vowel(2.9, 0.1, 162, 249, 90);
    vowel(4.7, 0.206, 208, 447, 226);
    vowel(5.1, 0.136, 653, 919, 626);
  }
  v.start();
  v.stopAt(t(1) + 0.02);
}

export const call = guard((kind: Call, metres: number) => {
  const gain = Math.max(0, 1 - metres / 19) ** 2;
  if (gain < 0.01) return;
  const v = voice(0, 0.09);
  if (kind === 'cat' || kind === 'cow') return animalVoice(v, kind === 'cat', gain);
  const [low, top, end, length, count, rasp] = calls[kind];
  const step = length * 1.32, pitch = 0.94 + Math.random() * 0.12;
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

export const animalCalls = { cat: () => call('cat', 2), cow: () => call('cow', 5) };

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
