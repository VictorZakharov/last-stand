// Colossus Form's sounds (combat/colossusState.ts), made of core/audio.ts's voices: stone and earth, no pitch. The
// form rising over him, his steps, his slams and its crumbling at the end. Quiet against the music: a step comes
// every 0.7 s at most and must not tire the ear.
import { crack, drive, glide, grit, guard, rumble, swellAt, throttle, thump, voice, whump } from '../audio';

/** The form rising over him: a deep roar of grinding stone swelling up through half a second (slabs dragged over each
 *  other), a heavy settle as the last plate slams home, and the ground answering. */
function rise(): void {
  const v = voice(0.05, 0.5);
  // (the grinding: a low band dragged up as the slabs climb him, driven rough)
  const grind = glide(v, 'bandpass', 2.4, [[0, 140], [0.35, 420], [0.6, 260], [0.9, 120]]);
  v.loop(grind); grind.connect(drive(4)).connect(swellAt(v, 0, 0.4, 0.22, 0.5));
  // (the roar under it: a chest of noise kept low)
  const chest = glide(v, 'lowpass', 0.9, [[0, 120], [0.3, 380], [0.9, 160]]);
  v.loop(chest); chest.connect(drive(5)).connect(swellAt(v, 0.05, 0.45, 0.2, 0.6));
  grit(v, 18, 0.05, 0.5, 300, 1600, 0.06);
  whump(v, 0.5, 0.55, 0.7);
  thump(v, 0.5, 600, 60, 0.45, 0.8, v.out, 4);
  rumble(v, 0.52, 0.3, 1.3);
  v.start(); v.stopAt(v.t + 2);
}

/** A giant's step: a dull thud of weight into the earth, a little grit thrown up. */
function step(): void {
  const v = voice(0, 0.25);
  whump(v, 0, 0.34, 0.4);
  thump(v, 0, 420, 50, 0.3, 0.45, v.out, 3.5);
  grit(v, 5, 0.02, 0.2, 250, 1100, 0.04);
  v.start(); v.stopAt(v.t + 0.7);
}

/** A slam into the floor: the crack of it, the earth's weight, the floor answering and stones falling back. */
function slam(): void {
  const v = voice(0, 0.4);
  crack(v, 0, 0.22, v.out, 1800);
  whump(v, 0, 0.6, 0.7);
  thump(v, 0, 800, 70, 0.45, 0.8, v.out, 4.5);
  rumble(v, 0.03, 0.26, 1.1);
  grit(v, 10, 0.12, 0.5, 250, 1400, 0.12);
  v.start(); v.stopAt(v.t + 1.5);
}

/** The form falling off him: stone cracking apart, slabs and grit pouring down, dust settling. */
function crumble(): void {
  const v = voice(0.02, 0.45);
  crack(v, 0, 0.16, v.out, 2200);
  crack(v, 0.12, 0.12, v.out, 1500);
  grit(v, 28, 0.05, 0.9, 200, 2200, 0.14);
  const pour = glide(v, 'bandpass', 1.2, [[0, 900], [0.5, 500], [1.1, 260]]);
  v.loop(pour); pour.connect(swellAt(v, 0.05, 0.25, 0.08, 0.8));
  whump(v, 0.3, 0.35, 0.6);
  rumble(v, 0.32, 0.18, 0.9);
  v.start(); v.stopAt(v.t + 1.8);
}

export const colossusSounds = {
  rise: guard(() => { rise(); }),
  step: guard(() => { if (throttle('colossusStep', 300)) return; step(); }),
  slam: guard(() => { if (throttle('colossusSlam', 150)) return; slam(); }),
  crumble: guard(() => { crumble(); }),
};
