// Short, quiet phrases through the effects bus. The bill pose follows the same syllables.
import { playClip } from '../audio';

export type Bird = 'macaw' | 'blueTit' | 'barnOwl';
export const songTimes = { macaw: 2.04, blueTit: 3.34, barnOwl: 4.16 };
export const cycles = { macaw: 17.2, blueTit: 13.8, barnOwl: 21.6 };

// Offset, length, start and end frequency, pitch arc, relative level.
const calls = {
  macaw: [[0, .27, 918, 1450, 430, .82], [.335, .39, 1390, 815, 237, 1]],
  blueTit: [[0, .108, 4410, 3270, 560, .84], [.187, .102, 4150, 3560, 703, .9],
    ...Array.from({ length: 8 }, (_, i) => [.38 + .068 * i, .06, 3720 + 147 * Math.sin(i), 2640, 380, .85 - i * .054])],
  barnOwl: [[0, .57, 820, 558, 266, .94], [.71, .29, 710, 510, 87, .57]],
};

export function calling(id: Bird, phase: number) {
  let open = 0;
  for (const [at, len] of calls[id]) {
    const u = (phase - songTimes[id] - at) / len;
    if (u > 0 && u < 1) open = Math.sin(Math.PI * u);
  }
  return open;
}

const samples = new Map<Bird, AudioBuffer>();
function song(id: Bird, near: number) {
  let clip = samples.get(id);
  if (!clip) {
    const rate = 32000, tau = Math.PI * 2;
    clip = new AudioBuffer({ length: rate, numberOfChannels: 1, sampleRate: rate });
    const out = clip.getChannelData(0);
    // Air through the syrinx. A narrow band of breath opens out into a husky hiss on the owl.
    let seed = 3511;
    for (const [at, length, f0, f1, curve, level] of calls[id]) {
      let angle = 0, low = 0, high = 0;
      for (let i = 0; i < length * rate; i++) {
        const t = i / rate, u = t / length;
        const noise = (seed = Math.imul(seed, 1664525) + 1013904223 | 0) / 2147483648;
        low += .12 * (noise - low);
        high += .51 * (noise - high);
        const air = high - low;
        const hz = f0 + (f1 - f0) * u + curve * Math.sin(Math.PI * u);
        angle += tau * hz / rate * (1 + .021 * Math.sin(t * 89) + (id === 'barnOwl' ? .74 : .062) * air);
        const voice = id === 'barnOwl' ? air * 2.3 + .24 * Math.sin(angle)
          : Math.sin(angle) + .15 * Math.sin(2 * angle) + .093 * air + (id === 'macaw' ? .19 * Math.sin(3 * angle) : 0);
        out[Math.round(at * rate) + i] = voice * level * Math.sin(Math.PI * u) ** .91;
      }
    }
    samples.set(id, clip);
  }
  return playClip(clip, { gain: .031 * near, wet: .11 });
}

export const birds = {
  macaw: (near = 1) => song('macaw', near),
  blueTit: (near = 1) => song('blueTit', near),
  barnOwl: (near = 1) => song('barnOwl', near),
};
