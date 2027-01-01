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
      samples[(at + j) % samples.length] += Math.min(1, j / 5) * amplitude * (wave + 0.35 * Math.sin(phase));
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
    const scatter = Math.round(rate * (0.018 + 0.047 * random()));
    let level = 0.09 + 0.28 * size ** 2, phase = 0, noise = 0;
    for (let j = 0; level > 0.0004; j++) {
      phase += pitch * (1 + j * (water ? 0.0016 : 0.00028));
      noise = noise * 0.61 + random() - 0.5;
      samples[(at + j) % samples.length] += Math.min(1, j / 9) * level
        * (noise + (water ? 0.44 : 0.12) * Math.sin(phase));
      if (size > 0.56) samples[(at + j + scatter) % samples.length] += level * 0.23 * noise;
      level *= decay;
    }
  }
  return buffer;
}

// Drops on the roof have a dull impact and a short wooden resonance. Vary
// the damping with size so they never ring in unison.
function roofDrops(c: BaseAudioContext) {
  const rate = 12000, random = mulberry(412);
  const buffer = c.createBuffer(1, rate * 9, rate), samples = buffer.getChannelData(0);
  for (let i = 0; i < 176; i++) {
    const at = Math.floor(random() * samples.length);
    const size = random() ** 2;
    const pitch = (290 + 370 * (1 - size) + random() * 230) * 2 * Math.PI / rate;
    const decay = Math.exp(-1 / (80 + 132 * size));
    let level = 0.08 + size * 0.26, noise = 0;
    for (let j = 0; level > 0.0003; j++) {
      noise += 0.46 * (random() - 0.5 - noise);
      const body = Math.sin(j * pitch) + 0.52 * Math.sin(j * pitch * 1.63);
      samples[(at + j) % samples.length] += Math.min(1, j / 18) * level * (noise + 0.085 * body);
      level *= decay;
    }
  }
  return buffer;
}

const beginRain = guard(() => {
  const v = voice(0, 0.035), drops = patter(v.c);
  const beads = sprinkle(v.c), sparse = v.c.createGain();
  const timber = roofDrops(v.c), roof = v.c.createGain();
  roof.gain.value = 0;
  roof.connect(v.out);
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
    // The nearer edge of a passing sheet brightens before the wind catches the other side.
    v.lfo(side < 0 ? 0.053 : 0.071, 166, air.frequency);
    v.loop(air).playbackRate.value = 0.82 + side * 0.11;
    const gust = v.lane(0.09, side * 0.76, wash);
    v.lfo(side < 0 ? 0.093 : 0.127, 0.011, gust.gain);
    air.connect(gust);
    const taps = v.loop(v.lane(0.34, side * 0.87, close), drops);
    taps.playbackRate.value = 0.96 + side * 0.17;
    v.loop(v.lane(0.48, side * 0.69, sparse), beads).playbackRate.value = 1 + side * 0.12;
    v.loop(v.lane(0.39, side * 0.51, roof), timber).playbackRate.value = 0.97 + side * 0.128;
  }
  const wind = v.sweep('bandpass', 265, 265, 1, 0.72);
  v.loop(wind).playbackRate.value = 0.57;
  wind.connect(v.lane(0.125, 0, wash));
  v.out.gain.value = 0;
  v.start();
  return {
    change(strength: number, cover: number, inside: number) {
      const now = v.c.currentTime;
      // A portico stops drops overhead, but the surrounding street is still audible.
      // Only walls screen out the high frequencies and most of the distant wash.
      const air = (1 - inside) * (1 - 0.21 * cover);
      const light = Math.min(1, Math.max(0, (0.6 - strength) / 0.3));
      outside.frequency.setTargetAtTime(1030 + (4370 + strength * 3200) * air * air, now, 0.72);
      v.out.gain.setTargetAtTime(0.49 + 0.51 * air, now, 0.56);
      // Shorter release keeps the roof from getting louder as the outdoor mix fades up.
      roof.gain.setTargetAtTime(cover * (0.5 + inside * 0.5) * strength ** 0.85, now, cover > 0.5 ? 0.47 : 0.24);
      wash.gain.setTargetAtTime(strength ** 1.35 * (1 - 0.28 * light), now, 0.32);
      const nearby = Math.sqrt(strength) * (1 - 0.32 * cover * (1 - inside));
      close.gain.setTargetAtTime(nearby * (1 - 0.93 * light), now, 0.28);
      sparse.gain.setTargetAtTime((0.3 + light * 1.02) * nearby, now, 0.32);
    },
    stop() { v.end(0.7); },
  };
}, 'detail');

/** One voice for the whole shower. Changes of place and weather ease on the audio clock. */
export function rainSound() {
  let playing: ReturnType<typeof beginRain>;
  let last = 0, underCover = 0, enclosed = 0;
  return (strength: number, sheltered = 0, inside = sheltered) => {
    if (strength <= 0.012) {
      playing?.stop();
      playing = undefined;
      return;
    }
    if (playing && Math.abs(strength - last) < 0.002 && Math.abs(underCover - sheltered) < 0.005
      && Math.abs(enclosed - inside) < 0.005) return;
    playing ??= beginRain();
    playing?.change(strength, sheltered, inside);
    last = strength;
    underCover = sheltered;
    enclosed = inside;
  };
}
