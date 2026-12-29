// Lunaveil's warnings use the attack clock. Her forewings displace the air, then the finer hindwings rustle.
import { ECHO, MOONFALL, SHEAR, STARS } from '../../data/foes/lunaveil';
import { G } from '../../state';
import { blowAt, crack, glide, guard, swellAt, throttle, voice, whump } from '../audio';

type Move = 'echoes' | 'moonshear' | 'starfall' | 'flock' | 'moonfall' | 'dive';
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

// Each moonlit mark trails a fine spray. The silence before it erupts leaves the impact to the ground slam.
function echoes(v: Voice, out: AudioNode, count: number): number {
  wings(v, out, count, ECHO.delay);
  const dust = glide(v, 'bandpass', 2.6, [[0, 3400], [ECHO.warn, 1700]]);
  v.crackle(dust, 1.34);
  const tail = Math.min(ECHO.delay * 0.8, ECHO.warn * 0.55);
  for (let i = 0; i < count; i++) {
    dust.connect(blowAt(v, i * ECHO.delay + 0.06, 0.23, tail, out, 0.018));
  }
  return (count - 1) * ECHO.delay + 0.06 + tail;
}

// Paired crescents brush past in opposite directions, a quick answering hiss on the second edge.
function shear(v: Voice, out: AudioNode, count: number): number {
  wings(v, out, count, SHEAR.delay);
  for (const side of [-1, 1]) {
    const lane = v.lane(1, side * 0.52, out);
    const edge = glide(v, 'bandpass', 4, [[0, 1200]]);
    v.loop(edge);
    for (let i = 0; i < count; i++) {
      const start = SHEAR.delay * i + (side > 0 ? 0.045 : 0);
      edge.frequency.setValueAtTime(side > 0 ? 4700 : 900, v.t + start);
      edge.frequency.exponentialRampToValueAtTime(side > 0 ? 920 : 4200, v.t + start + SHEAR.delay * 0.72);
      edge.connect(swellAt(v, start, start + 0.062, 0.17, 0.15, lane));
    }
  }
  return count * SHEAR.delay + 0.06;
}

// A single wide downstroke. The pressure gathers overhead then cuts out just before the shower lands.
function starfall(v: Voice, out: AudioNode): number {
  const end = STARS.warn;
  wings(v, out, 1, end);
  const wind = glide(v, 'bandpass', 2.1, [[0, 340], [end * 0.74, 2300], [end, 480]]);
  v.loop(wind);
  wind.connect(v.flange(swellAt(v, 0, end * 0.79, 0.2, end * 0.19, out), 4, 2, 1.5, 0.34));
  const sparks = glide(v, 'highpass', 0.6, [[0, 4900], [end, 1800]]);
  v.crackle(sparks, 1.65);
  sparks.connect(swellAt(v, end * 0.18, end * 0.84, 0.17, end * 0.13, out));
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

export const lunaveilCue = guard((move: Move, x: number, z: number, second: boolean) => {
  if (throttle('lunaveil-' + move, 90)) return;
  const v = voice(0, 0.24), out = at(v, x, z);
  if (move === 'flock') {
    wings(v, out, 5, 0.115);
    v.start();
    v.stopAt(v.t + 0.72);
    return;
  }
  const span = move === 'echoes' ? echoes(v, out, second ? 3 : 2)
    : move === 'moonshear' ? shear(v, out, second ? 4 : 3)
    : move === 'moonfall' ? climb(v, out)
    : move === 'dive' ? dive(v, out)
    : starfall(v, out);
  v.start();
  v.stopAt(v.t + span + 0.025);
}, 'cue');

// Trigger from the actual hit, not a delayed copy of the cast. A dead or interrupted moth cannot strike later.
export const lunaveilImpact = guard((move: Exclude<Move, 'echoes' | 'flock' | 'dive'>, x: number, z: number) => {
  if (throttle('lunaveil-hit-' + move, 75)) return;
  const fall = move === 'moonfall', shower = fall || move === 'starfall';
  const v = voice(0, shower ? 0.36 : 0.14), out = at(v, x, z);
  const span = fall ? 1.1 : shower ? 0.72 : 0.24;
  whump(v, 0, fall ? 0.55 : shower ? 0.32 : 0.13, span * 0.76, out);
  crack(v, 0, shower ? 0.1 : 0.075, out, shower ? 2100 : 3700);
  const scatter = glide(v, 'bandpass', 2.5, [[0, 3400], [span, shower ? 520 : 1350]]);
  v.crackle(scatter, shower ? 1.44 : 2.1);
  scatter.connect(blowAt(v, 0.018, shower ? 0.31 : 0.17, span, out));
  v.start();
  v.stopAt(v.t + span + 0.05);
}, 'cue');
