// The warrior's Reaver's Return's sounds (combat/skills/reaversReturn.ts), made of core/audio.ts's voices: no note in
// any of them, air, steel and leather. A heavy blade thrown spinning is heard as what it does: the air it cuts
// beating as it turns, rising as it comes near and falling as it goes, and at its end the grip slapped into a palm.
import { crack, glide, guard, swellAt, throttle, voice, whump } from '../audio';

/** The throw let go: a short heavy rush of air off the arm. */
function hurl(): void {
  const v = voice(0, 0.2);
  const air = glide(v, 'bandpass', 1.3, [[0, 700], [0.25, 2200]]);
  v.loop(air); air.connect(swellAt(v, 0, 0.06, 0.28, 0.25));
  v.start(); v.stopAt(v.t + 0.5);
}

/** The blade in the air `dur` s: the air it cuts beating `rate` times a second as it turns (a gain's swing on band
 *  noise, no pitch), loudest as it's near; returns a setter of how near it is (0 far, 1 at him) and a stop. */
function whirl(dur: number, rate: number): { near(k: number): void; stop(): void } {
  const v = voice(0.05, 0.25);
  const { c, t } = v;
  const band = c.createBiquadFilter(); band.type = 'bandpass'; band.Q.value = 1.2; band.frequency.value = 1500;
  const beat = c.createGain(); beat.gain.value = 0.5;
  v.lfo(rate, 0.45, beat.gain);
  const level = v.lane(0.3, 0);
  v.loop(band); band.connect(beat).connect(level);
  const endAt = t + dur + 0.3;
  v.start(); v.stopAt(endAt);
  let done = false;
  return {
    near(k) {
      if (done) return;
      const now = c.currentTime;
      level.gain.setTargetAtTime(0.06 + 0.3 * k, now, 0.05);
      band.frequency.setTargetAtTime(900 + 1400 * k, now, 0.05);
    },
    stop() { if (!done && c.currentTime < endAt) v.end(0.12); done = true; },
  };
}

/** Caught: the grip slapped into the palm, a dull knock of the hand round it and the faintest tick of steel. */
function caught(): void {
  const v = voice(0, 0.15);
  whump(v, 0, 0.35, 0.12);
  crack(v, 0, 0.12, v.out, 3800);
  v.start(); v.stopAt(v.t + 0.4);
}

/** a Reaver's Return thrown, flying and caught */
export const reaversReturnSounds = {
  hurl: guard(() => hurl()),
  whirl: guard((dur: number, rate: number) => whirl(dur, rate), 'cue'),
  caught: guard(() => { if (throttle('reaverCaught', 150)) return; caught(); }),
};
