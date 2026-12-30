// The Homeward Horn's call (Odo's quest): one long low note that opens into the fifth over it and dies away over the
// roofs, made of a player's lips and a horn's throat: a stack of reeds slightly apart, darker the softer it's blown.
// `boy`, a child's first try at it: it cracks and wavers before it holds.
import { effectsOutput, guard, glide, swellAt, throttle, voice } from '../audio';

function blow(kind: 'full' | 'boy' | 'far'): void {
  const v = voice(0, kind === 'far' ? 0.85 : 0.55), ctx = v.out.context as BaseAudioContext, t = v.t;
  const base = 146.8, long = kind === 'boy' ? 3.4 : 4.4, up = kind === 'boy' ? 1.35 : 1.15;
  const loud = kind === 'far' ? 0.1 : 0.2;
  const throat = ctx.createBiquadFilter();
  throat.type = 'lowpass';
  throat.Q.value = 1.1;
  const open = kind === 'far' ? 620 : 1500;
  throat.frequency.setValueAtTime(240, t);
  throat.frequency.linearRampToValueAtTime(open * 0.7, t + 0.35);
  throat.frequency.linearRampToValueAtTime(open, t + up + 0.6);
  throat.frequency.exponentialRampToValueAtTime(200, t + long);
  const body = ctx.createGain();
  body.gain.setValueAtTime(0.0001, t);
  body.gain.linearRampToValueAtTime(loud * 0.8, t + 0.22);
  if (kind === 'boy') {
    body.gain.linearRampToValueAtTime(loud * 0.2, t + 0.5);
    body.gain.linearRampToValueAtTime(loud * 0.75, t + 0.85);
  }
  body.gain.linearRampToValueAtTime(loud * 0.62, t + up - 0.05);
  body.gain.linearRampToValueAtTime(loud, t + up + 0.5);
  body.gain.setValueAtTime(loud, t + long - 1.3);
  body.gain.exponentialRampToValueAtTime(0.0001, t + long);
  throat.connect(body);
  body.connect(v.out);
  for (const [share, off, gain] of [[1, 0, 0.5], [1, 5, 0.4], [1, -6, 0.4], [0.5, 2, 0.22], [2, -3, 0.12]] as const) {
    const reed = ctx.createOscillator(), level = ctx.createGain();
    reed.type = 'sawtooth';
    reed.detune.value = off;
    level.gain.value = gain;
    const f = reed.frequency;
    f.setValueAtTime(base * share * 0.94, t);
    f.linearRampToValueAtTime(base * share, t + 0.16);
    if (kind === 'boy') {
      f.setValueAtTime(base * share * 1.06, t + 0.42);
      f.linearRampToValueAtTime(base * share, t + 0.8);
    }
    f.setValueAtTime(base * share, t + up);
    f.exponentialRampToValueAtTime(base * share * 1.5, t + up + 0.09);
    reed.connect(level);
    level.connect(throat);
    reed.start(t);
    reed.stop(t + long + 0.05);
  }
  // (the breath in it)
  const breath = glide(v, 'bandpass', 0.8, [[0, 900], [long, 700]]);
  v.loop(breath);
  breath.connect(swellAt(v, 0, 0.15, loud * 0.12, long * 0.8));
  v.start(); v.stopAt(t + long + 1.2);
}

export const hornSounds = {
  call: guard((kind: 'full' | 'boy' | 'far' = 'full') => {
    if (!effectsOutput() || throttle('hornCall', 1200)) return;
    blow(kind);
  }),
};
