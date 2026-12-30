// Lunaveil's warnings use the attack clock. Her forewings displace the air, then the finer hindwings rustle.
import { DUST, GUST, MOONFALL, SWOOP } from '../../data/foes/lunaveil';
import { G } from '../../state';
import { blowAt, crack, glide, guard, swellAt, throttle, voice, whump } from '../audio';

type Move = 'gust' | 'swoop' | 'dust' | 'moonfall' | 'dive';
type Voice = ReturnType<typeof voice>;

// Each listener hears the cast from their own side of the arena, independent of camera zoom.
function at(v: Voice, x: number, z: number): GainNode {
  const dx = x - G.player.pos.x, dz = z - G.player.pos.z;
  const distance = Math.hypot(dx, dz);
  const right = G.camera.matrixWorld.elements;
  const pan = (dx * right[0] + dz * right[2]) / Math.max(1, distance);
  return v.lane(1 / (1 + (distance / 19) ** 2), 0.68 * pan);
}

// Two noise sources for the whole sequence. A new envelope on each stroke leaves air between the marks.
function wings(v: Voice, out: AudioNode, count: number, spacing: number, from = 0) {
  const quick = spacing < 0.35;
  const air = glide(v, 'bandpass', 1.1, [[0, 410]]);
  const silk = glide(v, 'bandpass', 1.5, [[0, 2200]]);
  v.loop(air);
  v.loop(silk);
  for (let i = 0; i < count; i++) {
    const start = from + spacing * i;
    const strength = i % 2 ? 0.8 : 1;
    const beat = v.t + start;
    air.frequency.setValueAtTime(quick ? 780 : 540, beat);
    air.frequency.exponentialRampToValueAtTime(185, beat + (quick ? 0.14 : 0.23));
    air.connect(blowAt(v, start, strength * (quick ? 0.18 : 0.32), quick ? 0.19 : 0.36, out, 0.036));
    silk.frequency.setValueAtTime(3600, beat);
    silk.frequency.exponentialRampToValueAtTime(960, beat + (quick ? 0.18 : 0.31));
    silk.connect(blowAt(v, start + 0.055, strength * 0.09, quick ? 0.14 : 0.29, out, 0.027));
  }
}

// The air drawn in under her raised wings, rising and then held a moment before the beat.
function rear(v: Voice, out: AudioNode): number {
  const end = GUST.warn;
  const air = glide(v, 'bandpass', 1.4, [[0, 190], [end * 0.85, 720], [end, 420]]);
  v.loop(air);
  air.connect(swellAt(v, 0, end * 0.8, 0.26, end * 0.16, out));
  const silk = glide(v, 'bandpass', 2, [[0, 1500], [end * 0.7, 3400]]);
  v.crackle(silk, 1.3);
  silk.connect(swellAt(v, 0.05, end * 0.7, 0.12, end * 0.2, out));
  return end;
}

// Quick wings holding her back, then nothing: she's folding for the run.
function poise(v: Voice, out: AudioNode): number {
  wings(v, out, 5, 0.15);
  const wind = glide(v, 'bandpass', 2, [[0, 300], [SWOOP.warn, 1100]]);
  v.loop(wind);
  wind.connect(swellAt(v, 0.2, SWOOP.warn * 0.9, 0.18, SWOOP.warn * 0.1, out));
  return SWOOP.warn;
}

// A dry rattle of scales shaken loose, then a sift of them as she fans the cloud over.
function shaken(v: Voice, out: AudioNode): number {
  wings(v, out, 4, 0.3);
  const scales = glide(v, 'highpass', 0.7, [[0, 2600], [DUST.flight, 5200]]);
  v.crackle(scales, 2.1);
  scales.connect(blowAt(v, 0, 0.3, 0.4, out, 0.02));
  scales.connect(swellAt(v, 0.25, DUST.flight * 0.7, 0.14, DUST.flight * 0.5, out));
  return DUST.flight * 1.2;
}

// One deep beat as she gathers, then hard quick ones climbing away.
function climb(v: Voice, out: AudioNode): number {
  const { gather } = MOONFALL;
  wings(v, out, 1, 1, 0.1);
  wings(v, out, 5, 0.34, gather);
  const wind = glide(v, 'bandpass', 1.6, [[gather, 260], [gather + MOONFALL.climb, 1500]]);
  v.loop(wind);
  wind.connect(swellAt(v, gather, gather + 0.45, 0.26, MOONFALL.climb, out));
  return gather + 1.9;
}

// A thin whistle that falls as she does, cut off by the ground.
function dive(v: Voice, out: AudioNode): number {
  const end = MOONFALL.lock;
  const wind = glide(v, 'bandpass', 5, [[0, 3600], [end * 0.6, 2500], [end, 420]]);
  v.loop(wind);
  wind.connect(swellAt(v, 0, end * 0.92, 0.34, end * 0.08, out));
  const dust = glide(v, 'highpass', 0.6, [[0, 5200], [end, 2600]]);
  v.crackle(dust, 1.6);
  dust.connect(swellAt(v, 0, end * 0.7, 0.12, end * 0.25, out));
  return end;
}

const CUES: Record<Move, (v: Voice, out: AudioNode) => number> = { gust: rear, swoop: poise, dust: shaken, moonfall: climb, dive };

export const lunaveilCue = guard((move: Move, x: number, z: number) => {
  if (throttle('lunaveil-' + move, 90)) return;
  const v = voice(0, 0.24);
  const span = CUES[move](v, at(v, x, z));
  v.start();
  v.stopAt(v.t + span + 0.025);
}, 'cue');

// One heavy beat and the wind it throws, dying away as it goes from her.
function gale(v: Voice, out: AudioNode): number {
  const span = GUST.reach / GUST.speed + 0.25;
  whump(v, 0, 0.3, 0.34, out);
  const wind = glide(v, 'bandpass', 0.9, [[0, 950], [span, 210]]);
  v.loop(wind);
  wind.connect(blowAt(v, 0, 0.62, span, out, 0.05));
  const leaves = glide(v, 'bandpass', 1.8, [[0, 2600], [span, 1300]]);
  v.crackle(leaves, 1.7);
  leaves.connect(blowAt(v, 0.05, 0.2, span * 0.9, out, 0.05));
  return span;
}

// She goes by: a rush that rises to her nearest and drops in pitch as she's past.
function rush(v: Voice, out: AudioNode): number {
  const near = SWOOP.fly * 0.5, end = SWOOP.fly + 0.2;
  const wind = glide(v, 'bandpass', 1.5, [[0, 620], [near, 1700], [near + 0.18, 820], [end, 260]]);
  v.loop(wind);
  wind.connect(swellAt(v, 0, near, 0.55, end - near, out));
  return end;
}

// The ground giving under her as she strikes it.
function crash(v: Voice, out: AudioNode): number {
  const span = 1.1;
  whump(v, 0, 0.55, span * 0.76, out);
  crack(v, 0, 0.1, out, 2100);
  const scatter = glide(v, 'bandpass', 2.5, [[0, 3400], [span, 520]]);
  v.crackle(scatter, 1.44);
  scatter.connect(blowAt(v, 0.018, 0.31, span, out));
  return span;
}

const IMPACTS = { gust: gale, swoop: rush, moonfall: crash };

// Trigger from the actual blow, not a delayed copy of the cast. A dead or interrupted moth cannot strike later.
export const lunaveilImpact = guard((move: keyof typeof IMPACTS, x: number, z: number) => {
  if (throttle('lunaveil-hit-' + move, 75)) return;
  const v = voice(0, move === 'moonfall' ? 0.36 : 0.26);
  const span = IMPACTS[move](v, at(v, x, z));
  v.start();
  v.stopAt(v.t + span + 0.05);
}, 'cue');
