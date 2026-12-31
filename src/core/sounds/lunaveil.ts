// Lunaveil's warnings use the attack clock. Her forewings displace the air, then the finer hindwings rustle.
import { COCOON, EYES, MOONFALL, RING } from '../../data/foes/lunaveil';
import { G } from '../../state';
import { blowAt, crack, glide, guard, swellAt, throttle, voice, whump } from '../audio';

type Move = 'eyes' | 'ring' | 'cocoon' | 'stir' | 'moonfall' | 'dive';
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

// Her wings thrown open, then a thin whine that climbs as their eyes do.
function opening(v: Voice, out: AudioNode): number {
  const end = EYES.warn;
  wings(v, out, 1, 1);
  const air = glide(v, 'bandpass', 1.6, [[0, 240], [end * 0.9, 980], [end, 1200]]);
  v.loop(air);
  air.connect(swellAt(v, 0.15, end * 0.8, 0.24, end * 0.1, out));
  const whine = glide(v, 'bandpass', 14, [[0, 900], [end, 2700]]);
  v.loop(whine);
  whine.connect(swellAt(v, 0.3, end * 0.76, 0.42, end * 0.08, out));
  return end;
}

// Quick wings all the way round, the dry sift of what falls off them, then slow heavy beats as she fans it in.
function round(v: Voice, out: AudioNode): number {
  const whole = RING.come + RING.fly, end = whole + RING.close;
  wings(v, out, 12, whole / 12);
  wings(v, out, 3, RING.close / 3, whole);
  const scales = glide(v, 'highpass', 0.7, [[0, 2600], [whole, 5200], [end, 3000]]);
  v.crackle(scales, 2.1);
  scales.connect(swellAt(v, RING.come * 0.6, whole, 0.2, RING.close, out));
  const wind = glide(v, 'bandpass', 1.5, [[RING.come, 520], [RING.come + RING.fly * 0.5, 1250], [whole, 420]]);
  v.loop(wind);
  wind.connect(swellAt(v, RING.come * 0.7, RING.come + RING.fly * 0.5, 0.34, RING.fly * 0.6, out));
  return end;
}

// Silk drawn off and wound on, turn after turn, tighter each time.
function winding(v: Voice, out: AudioNode): number {
  const end = COCOON.wrap + 0.3;
  const drawn = glide(v, 'bandpass', 3, [[0, 1500], [end, 3600]]);
  v.loop(drawn);
  for (let i = 0; i < 5; i++) drawn.connect(blowAt(v, i * COCOON.wrap / 5, 0.2 + 0.03 * i, 0.2, out, 0.06));
  const strands = glide(v, 'highpass', 0.8, [[0, 3200], [end, 4800]]);
  v.crackle(strands, 1.8);
  strands.connect(swellAt(v, 0, COCOON.wrap * 0.8, 0.16, 0.4, out));
  return end;
}

// The threads giving one by one, over a swell from inside.
function straining(v: Voice, out: AudioNode): number {
  const end = COCOON.stir;
  for (let i = 0; i < 6; i++) crack(v, end * (1 - 0.86 ** (i * 2.2)), 0.05 + 0.012 * i, out, 1500 + 170 * i);
  const air = glide(v, 'bandpass', 1.2, [[0, 130], [end, 620]]);
  v.loop(air);
  air.connect(swellAt(v, 0, end * 0.95, 0.4, end * 0.05, out));
  return end;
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

const CUES: Record<Move, (v: Voice, out: AudioNode) => number> = {
  eyes: opening, ring: round, cocoon: winding, stir: straining, moonfall: climb, dive,
};

export const lunaveilCue = guard((move: Move, x: number, z: number) => {
  if (throttle('lunaveil-' + move, 90)) return;
  const v = voice(0, 0.24);
  const span = CUES[move](v, at(v, x, z));
  v.start();
  v.stopAt(v.t + span + 0.025);
}, 'cue');

// The flash: one hard clap of all four wings, and what's left of the whine ringing off.
function flash(v: Voice, out: AudioNode): number {
  const span = 0.9;
  whump(v, 0, 0.26, 0.3, out);
  const ring = glide(v, 'bandpass', 14, [[0, 2900], [span, 1300]]);
  v.loop(ring);
  ring.connect(blowAt(v, 0, 0.5, span, out, 0.012));
  const air = glide(v, 'bandpass', 0.9, [[0, 1700], [span, 300]]);
  v.loop(air);
  air.connect(blowAt(v, 0, 0.34, span * 0.7, out, 0.02));
  return span;
}

// Silk ripped down its length, and her fall out of it.
function ripped(v: Voice, out: AudioNode): number {
  const span = 0.8;
  const rip = glide(v, 'bandpass', 1.3, [[0, 1300], [0.3, 3800], [span, 1600]]);
  v.crackle(rip, 2.4);
  rip.connect(blowAt(v, 0, 0.5, 0.45, out, 0.03));
  whump(v, 0.24, 0.24, 0.4, out);
  return span;
}

// It gives all at once.
function burstOut(v: Voice, out: AudioNode): number {
  const span = 1.1;
  whump(v, 0, 0.5, 0.7, out);
  crack(v, 0, 0.12, out, 2400);
  const wind = glide(v, 'bandpass', 0.8, [[0, 1500], [span, 220]]);
  v.loop(wind);
  wind.connect(blowAt(v, 0, 0.6, span, out, 0.02));
  return span;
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

const IMPACTS = { eyes: flash, tear: ripped, burst: burstOut, moonfall: crash };

// Trigger from the actual blow, not a delayed copy of the cast. A dead or interrupted moth cannot strike later.
export const lunaveilImpact = guard((move: keyof typeof IMPACTS, x: number, z: number) => {
  if (throttle('lunaveil-hit-' + move, 75)) return;
  const v = voice(0, move === 'moonfall' || move === 'burst' ? 0.36 : 0.26);
  const span = IMPACTS[move](v, at(v, x, z));
  v.start();
  v.stopAt(v.t + span + 0.05);
}, 'cue');
