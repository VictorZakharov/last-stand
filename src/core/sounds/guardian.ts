// The stone guardians' own sounds (entities/deepstone.ts plays them): a footfall of a carved slate giant, and the stone
// grinding as one rises off its knee. Made of core/audio.ts's voices, noise alone: stone, never a note.
import { glide, grit, guard, rumble, swellAt, throttle, thump, voice, whump } from '../audio';

/** how loud each is against the rest (`lab sound guardian.step,guardian.rise`) */
const LEVEL = 0.3;

/** A footfall: a low thud of stone on stone, a little grit kicked up; `heavy` the Guardian's (0..1). */
function step(heavy: number): void {
  const v = voice(0.002, 0.25);
  thump(v, 0, 900 - 300 * heavy, 70, (0.3 + 0.4 * heavy) * LEVEL, 0.25 + 0.2 * heavy);
  grit(v, 6, 0.02, 0.35, 1500, 5000, 0.02 * LEVEL);
  v.start();
  v.stopAt(v.t + 0.9);
}

/** Rising off its knee: the stone grinding as its joints move, a settling knock, grit falling off it. */
function rise(heavy: number): void {
  const v = voice(0.05, 0.5);
  const grind = glide(v, 'bandpass', 1.4, [[0, 110], [0.6, 220], [1.2, 160]]);
  v.loop(grind);
  grind.connect(swellAt(v, 0.05, 0.9, (0.05 + 0.04 * heavy) * LEVEL, 0.6));
  rumble(v, 0.1, (0.04 + 0.05 * heavy) * LEVEL, 1.3);
  whump(v, 1.15, (0.14 + 0.16 * heavy) * LEVEL, 0.45);
  grit(v, 20, 0.2, 1.4, 1200, 6000, 0.025 * LEVEL);
  v.start();
  v.stopAt(v.t + 2.2);
}

/** each throttled, so four sentinels stepping together don't stack */
export const guardianSounds = {
  step: guard((heavy: number) => { if (throttle('guardianStep', 120)) return; step(heavy); }),
  rise: guard((heavy: number) => { if (throttle('guardianRise', 400)) return; rise(heavy); }),
};
