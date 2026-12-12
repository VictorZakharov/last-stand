// The flask is already at the mouth when Healing Draught fires. Liquid flows out
// in two uneven surges as air enters the neck, then a softer swallow and breath.
// Mix the short-lived bubbles into one mono buffer rather than a node per bubble.
import { mulberry } from '../../util';

const made = new WeakMap<BaseAudioContext, AudioBuffer>();

export function draughtBuffer(c: BaseAudioContext): AudioBuffer {
  const cached = made.get(c);
  if (cached) return cached;
  const rate = c.sampleRate;
  const sound = c.createBuffer(1, Math.ceil(0.84 * rate), rate);
  const wave = sound.getChannelData(0);
  const random = mulberry(4172);
  const tau = 2 * Math.PI;
  // Each pocket of air rings briefly, rising as it pinches off. The larger
  // bubbles at the lip are lower and last longer than the spray around them.
  function bubble(at: number, hz: number, life: number, level: number) {
    const start = Math.round(at * rate);
    const rise = 0.42 + random() * 0.68;
    for (let i = 0; i < life * rate; i++) {
      const t = i / rate, u = t / life;
      const phase = tau * hz * t * (1 + 0.5 * rise * u);
      wave[start + i] += level * (1 - Math.exp(-t * 1300)) * Math.exp(-4.6 * u)
        * (Math.sin(phase) + 0.18 * Math.sin(phase * 1.93));
    }
  }
  for (const [at, depth, level] of [[0.026, 330, 1], [0.20, 266, 0.92], [0.37, 306, 0.37]]) {
    bubble(at, depth, 0.123, 0.42 * level);
    bubble(at + 0.035, depth * 0.61, 0.14, 0.46 * level);
    for (let i = 0; i < 35; i++) {
      const small = random();
      bubble(at + random() * 0.121, 352 + small * small * 1500, 0.067 - small * 0.034,
        level * (0.072 + 0.125 * random()) * (1 - small * 0.62));
    }
  }

  // A wet rush between the gulps. The constriction moves down the throat,
  // relaxes, then gives way to air. Drive the resonances with filtered noise.
  const bell = (t: number, centre: number, width: number) => Math.exp(-(((t - centre) / width) ** 2));
  let low = 0, band = 0, air = 0;
  for (let i = 0; i < wave.length; i++) {
    const t = i / rate, noise = random() * 2 - 1;
    const swallow = bell(t, 0.131, 0.046) + 0.9 * bell(t, 0.306, 0.057);
    const hz = 270 + 300 * bell(t, 0.093, 0.044) + 220 * bell(t, 0.26, 0.042);
    const step = tau * hz / rate;
    low += step * band;
    band += step * (noise - low - band * 0.34);
    air += 0.18 * (noise - air);
    const flow = bell(t, 0.15, 0.128) + 0.72 * bell(t, 0.32, 0.1);
    const breath = bell(t, 0.53, 0.105);
    wave[i] += Math.min(1, t * 75) * (band * (0.145 * swallow + 0.045 * flow)
      + air * (0.055 * flow + 0.04 * breath));
  }
  made.set(c, sound);
  return sound;
}
