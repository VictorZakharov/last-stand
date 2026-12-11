// The Trials' two scenes' sounds (game/keyScene.ts, game/victoryScene.ts), made of core/audio.ts's voices: air and
// weight, no note in any of them (Kenneth's rule for spells: "no notes"; nothing here sings). The key's rising: a band
// of air drawn upward with a soft shimmer of grit, then its settling a breath lower; the victory's swell: the Deep's
// held breath let out, a deep soft weight under it, and a bright air rising after.
import { glide, grit, guard, rumble, swellAt, throttle, voice, whump } from '../audio';

/** The key lifting off the table: air drawn up through a band, a fine shimmer over it, `for` s. */
function rise(span: number): void {
  const v = voice(0.05, 0.4);
  const air = glide(v, 'bandpass', 1.6, [[0, 700], [span, 3400]]);
  v.loop(air); air.connect(swellAt(v, 0, span * 0.7, 0.07, span * 0.3));
  grit(v, 22, 0.1, span * 0.8, 3000, 8000, 0.03);
  v.start(); v.stopAt(v.t + span + 0.6);
}

/** The key settling on his palm: a soft close of the air, a faint weight. */
function settle(): void {
  const v = voice(0.02, 0.3);
  const air = glide(v, 'bandpass', 1.4, [[0, 2600], [0.5, 1000]]);
  v.loop(air); air.connect(swellAt(v, 0, 0.12, 0.06, 0.5));
  whump(v, 0, 0.2, 0.12);
  v.start(); v.stopAt(v.t + 1);
}

/** The Trial won: the Deep's breath let out (a falling band), a deep weight under it, a bright air rising after. */
function victory(): void {
  const v = voice(0.05, 0.6);
  const out = glide(v, 'bandpass', 1.0, [[0, 2200], [1.6, 420]]);
  v.loop(out); out.connect(swellAt(v, 0, 0.4, 0.13, 1.4));
  rumble(v, 0, 0.5, 1.8);
  whump(v, 0.05, 0.45, 0.3);
  const bright = glide(v, 'bandpass', 1.8, [[1.4, 1800], [3.6, 6400]]);
  v.loop(bright); bright.connect(swellAt(v, 1.4, 2.6, 0.06, 1.4));
  grit(v, 26, 1.6, 2.2, 4000, 9000, 0.025);
  v.start(); v.stopAt(v.t + 4.6);
}

/** the key's rise and settling, the victory's swell */
export const trialSceneSounds = {
  keyRise: guard(() => { if (throttle('keyRise', 500)) return; rise(5.6); }),
  keySettle: guard(() => { if (throttle('keySettle', 500)) return; settle(); }),
  victory: guard(() => { if (throttle('trialVictory', 1000)) return; victory(); }),
};
