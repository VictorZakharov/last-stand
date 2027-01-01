// Wardenhollow's rain. Distant sheets on both sides, a low wash of wind and individual drops close by.
import { guard, voice } from '../audio';
import { mulberry } from '../../util';

// Little bursts of spray with a short, rising bubble resonance. Wrap their tails across the seam.
// One mono buffer shared between the two ears at different speeds, released with the shower.
function patter(c: BaseAudioContext): AudioBuffer {
  const rate = 16000;
  const buffer = c.createBuffer(1, rate * 6, rate);
  const samples = buffer.getChannelData(0), random = mulberry(1999);
  for (let i = 0; i < 490; i++) {
    const at = Math.floor(random() * samples.length);
    const size = random(), level = 0.08 + 0.37 * size ** 3;
    const pitch = (750 + 2300 * (1 - size) + random() * 1100) * 2 * Math.PI / rate;
    const decay = Math.exp(-1 / (36 + size * 90));
    let phase = 0, wave = 0, amplitude = level;
    for (let j = 0; amplitude > 0.0005; j++) {
      phase += pitch * (1 + j * 0.0012);
      wave = wave * 0.53 + random() - 0.5;
      samples[(at + j) % samples.length] += amplitude * (wave + 0.35 * Math.sin(phase));
      amplitude *= decay;
    }
  }
  return buffer;
}

// In drizzle there is time to hear a single bead land and scatter. Most strike stone,
// a few plop into water. Two uneven speeds keep the gaps different on either side.
function sprinkle(c: BaseAudioContext) {
  const rate = 16000, random = mulberry(1707);
  const buffer = c.createBuffer(1, rate * 11, rate), samples = buffer.getChannelData(0);
  for (let i = 0; i < 67; i++) {
    const at = Math.floor(random() * samples.length);
    const water = random() < 0.18, size = random();
    const pitch = (water ? 680 + random() * 820 : 1700 + random() * 1800) * 2 * Math.PI / rate;
    const decay = Math.exp(-1 / ((water ? 118 : 39) + 74 * size));
    let level = 0.09 + 0.28 * size ** 2, phase = 0, noise = 0;
    for (let j = 0; level > 0.0004; j++) {
      phase += pitch * (1 + j * (water ? 0.0016 : 0.00028));
      noise = noise * 0.61 + random() - 0.5;
      samples[(at + j) % samples.length] += Math.min(1, j / 9) * level
        * (noise + (water ? 0.44 : 0.12) * Math.sin(phase));
      level *= decay;
    }
  }
  return buffer;
}

const beginRain = guard(() => {
  const v = voice(0, 0.035), drops = patter(v.c);
  const beads = sprinkle(v.c), sparse = v.c.createGain();
  const outside = v.c.createBiquadFilter();
  outside.type = 'lowpass';
  outside.Q.value = -3;
  outside.connect(v.out);
  const wash = v.c.createGain(), close = v.c.createGain();
  wash.gain.value = close.gain.value = sparse.gain.value = 0;
  sparse.connect(outside);
  wash.connect(outside);
  close.connect(outside);
  for (const side of [-1, 1]) {
    const air = v.sweep('bandpass', 1150, 1150, 1, 0.38);
    v.loop(air).playbackRate.value = 0.82 + side * 0.11;
    const gust = v.lane(0.09, side * 0.76, wash);
    v.lfo(side < 0 ? 0.093 : 0.127, 0.011, gust.gain);
    air.connect(gust);
    const taps = v.loop(v.lane(0.34, side * 0.87, close), drops);
    taps.playbackRate.value = 0.96 + side * 0.17;
    v.loop(v.lane(0.48, side * 0.69, sparse), beads).playbackRate.value = 1 + side * 0.12;
  }
  const wind = v.sweep('bandpass', 265, 265, 1, 0.72);
  v.loop(wind).playbackRate.value = 0.57;
  wind.connect(v.lane(0.125, 0, wash));
  v.out.gain.value = 0;
  v.start();
  return {
    change(strength: number, cover: number) {
      const now = v.c.currentTime;
      const air = 1 - cover, light = Math.min(1, Math.max(0, (0.6 - strength) / 0.3));
      outside.frequency.setTargetAtTime(1100 + (4300 + strength * 3200) * air * air, now, 0.72);
      v.out.gain.setTargetAtTime(0.45 + 0.55 * air, now, 0.56);
      wash.gain.setTargetAtTime(strength ** 1.35 * (1 - 0.28 * light), now, 0.32);
      close.gain.setTargetAtTime(Math.sqrt(strength) * (1 - 0.93 * light), now, 0.12);
      sparse.gain.setTargetAtTime(light * Math.sqrt(strength) * 1.32, now, 0.18);
    },
    stop() { v.end(0.7); },
  };
}, 'detail');

/** One voice for the whole shower. Changes of place and weather ease on the audio clock. */
export function rainSound() {
  let playing: ReturnType<typeof beginRain>;
  let last = 0, underCover = 0;
  return (strength: number, sheltered = 0) => {
    if (strength <= 0.012) {
      playing?.stop();
      playing = undefined;
      return;
    }
    if (playing && Math.abs(strength - last) < 0.002 && underCover === sheltered) return;
    playing ??= beginRain();
    playing?.change(strength, sheltered);
    last = strength;
    underCover = sheltered;
  };
}
