// Cache short, procedurally generated takes. Hundreds of bubbles and splashes
// cost one source per pour, with the same effects slider and budget as the river.
import { ease, EMPTY, flow, LAST_DROPS, release, SPILL } from '../../data/farmWater';
import { mulberry } from '../../util';
import { blowAt, glide, guard, playClip, thump, voice } from '../audio';

type Water = 'scoop' | 'trough' | 'soil' | 'wood';
const takes = new Map<Water, AudioBuffer>();
const rate = 24000;
const near = (metres: number) => Math.max(0, 1 - metres / 13) ** 2;

function water(what: Water) {
  const garden = what === 'soil', scoop = what === 'scoop', wood = what === 'wood';
  const random = mulberry(garden ? 213 : scoop ? 784 : 3352);
  const clip = new AudioBuffer({ length: rate * (wood ? 0.4 : 2), numberOfChannels: 1, sampleRate: rate });
  const out = clip.getChannelData(0);
  // Air pockets ring briefly and rise in pitch as they shrink. The wooden
  // bucket has a much longer, falling resonance on contact with the ground.
  function pop(at: number, hz: number, decay: number, level: number, shift: number) {
    let phase = 0;
    const start = Math.round(at * rate);
    for (let k = 0; k < 6 * decay * rate && start + k < out.length; k++) {
      const u = k / (decay * rate);
      phase += 2 * Math.PI * hz / rate * (1 + shift * u);
      out[start + k] += level * Math.sin(phase) * Math.exp(-u) * Math.min(1, k / 6);
    }
  }
  if (wood) {
    pop(0, 176, 0.054, 0.41, -0.024);
    pop(0.004, 367, 0.026, 0.23, -0.02);
    pop(0.037, 910, 0.014, 0.065, 0.01);
  }
  // The rush at the lip starts first. Delay the grainier landing by the
  // flight time, which gets shorter as the rim rolls down.
  const start = release(SPILL, garden).flight, end = release(EMPTY, garden).flight;
  const arrival = (time: number) => SPILL + (time - start) / (1 + (end - start) / (EMPTY - SPILL));
  let low = 0, mid = 0, high = 0, turbulence = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate, n = random() * 2 - 1;
    low += 0.057 * (n - low);
    mid += 0.35 * (n - mid);
    high += 0.84 * (n - high);
    turbulence += 0.009 * (n - turbulence);
    const rush = scoop ? ease(t / 0.13) * ease((1.05 - t) / 0.71) : flow(t + SPILL);
    const hit = scoop ? rush : flow(arrival(t));
    const wash = (mid - low) * (0.13 * rush + (garden ? 0.083 : 0.19) * hit);
    const spray = (high - mid) * (garden ? 0.17 : 0.096) * hit;
    out[i] += wood ? 0.5 * mid * Math.exp(-t * 96) : (wash + spray) * (1 + 3.9 * turbulence);
  }
  if (!wood) {
    for (let t = scoop ? 0 : start; t < 1.6; t += 0.0018 + random() * 0.005) {
      const strength = scoop ? ease(t / 0.08) * ease((1.09 - t) / 0.81) : flow(arrival(t));
      if (!strength) continue;
      const r = random(), hz = garden ? 1250 + r * 3400 : 345 + 3100 * r * r + (scoop ? 285 * t : 0);
      pop(t, hz, 0.002 + 3.4 / hz, strength * (0.025 + random() * (garden ? 0.052 : 0.134)), 0.066);
    }
    for (const t of [0.02, 0.19, 0.39, 0.67, 0.98]) {
      pop(t, 208 + 212 * random(), 0.016, (scoop ? 0.16 : 0.072) * (1 - 0.58 * t), 0.086);
    }
    for (const t of LAST_DROPS) {
      const at = scoop ? 1.03 : EMPTY - SPILL + release(EMPTY + t, garden).flight;
      pop(at + t, 760 + 1480 * random(), 0.009,
        (garden ? 0.043 : 0.105) * (1 - 2 * t), 0.11);
    }
  }
  takes.set(what, clip);
  return clip;
}

const play = (what: Water) => guard((metres: number = 1) => {
  const gain = near(metres);
  if (gain < 0.015) return;
  playClip(takes.get(what) ?? water(what), { gain: gain * (what === 'wood' ? 0.17 : 0.39),
    rate: 0.987 + 0.026 * Math.random(), wet: 0.045 });
}, 'detail');

export const farmSounds = {
  scoop: play('scoop'), soil: play('soil'), trough: play('trough'), wood: play('wood'),
  feed: guard((metres: number = 1) => {
    const gain = near(metres);
    if (gain < 0.015) return;
    const v = voice(0, 0.05), lane = v.lane(gain, 0);
    const grains = glide(v, 'highpass', 0.71, [[0, 3400], [0.45, 2000]]);
    v.crackle(grains, 1.3);
    grains.connect(blowAt(v, 0, 0.055, 0.27, lane, 0.035));
    for (let k = 0; k < 7; k++) thump(v, 0.44 + Math.random() * 0.21, 1200 + Math.random() * 2400, 800, 0.013, 0.035, lane);
    v.start();
    v.stopAt(v.t + 0.77);
  }, 'detail'),
};
