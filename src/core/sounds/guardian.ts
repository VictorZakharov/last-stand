// The stone guardians' own sounds (entities/deepstone.ts plays them): a footfall of a carved slate giant, and the stone
// grinding as one rises off its knee. Made of core/audio.ts's voices, noise alone: stone, never a note.
import { glide, grit, guard, rumble, swellAt, throttle, thump, voice, whump } from '../audio';

/** how loud each is against the rest (`lab sound guardian.step,guardian.rise`) */
const LEVEL = 0.3;
/**
 * The Guardian's footfall under the boss music (round 23, Kenneth: "the footsteps break the beat: about a quarter the
 * gain, softer attack, lower rate"): its gain a share of what it was, its start eased in over `soft` s (it was 2 ms,
 * a knock), and one stride in `every` heard. Its blows and its beam are as loud as they were. `old` plays it as
 * round 22 did, for `lab sound guardianWalk --canary`.
 */
export const GUARDIAN_STEP = { gain: 0.25, soft: 0.04, every: 2, old: false };

/** A footfall: a low thud of stone on stone, a little grit kicked up; `heavy` the Guardian's (0..1). */
function step(heavy: number): void {
  const soft = GUARDIAN_STEP.old ? 0.002 : 0.002 + (GUARDIAN_STEP.soft - 0.002) * heavy;
  const gain = GUARDIAN_STEP.old ? 1 : 1 - (1 - GUARDIAN_STEP.gain) * heavy;
  const v = voice(soft, 0.25);
  thump(v, 0, 900 - 300 * heavy, 70, (0.3 + 0.4 * heavy) * LEVEL * gain, 0.25 + 0.2 * heavy);
  grit(v, 6, 0.02, 0.35, 1500, 5000, 0.02 * LEVEL * gain);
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

/** the Guardian's strides since his last heard one */
let strides = 0;
/** Whether the Guardian's stride is heard (one in `GUARDIAN_STEP.every`); a sentinel's always is. */
function heard(heavy: number): boolean {
  if (heavy < 0.5 || GUARDIAN_STEP.old) return true;
  strides = (strides + 1) % GUARDIAN_STEP.every;
  return strides === 0;
}

/** each throttled, so four sentinels stepping together don't stack */
export const guardianSounds = {
  step: guard((heavy: number) => {
    if (!heard(heavy) || throttle('guardianStep', 120)) return;
    step(heavy);
  }),
  rise: guard((heavy: number) => { if (throttle('guardianRise', 400)) return; rise(heavy); }),
};
