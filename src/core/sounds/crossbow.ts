// The crossbow's own skills' sounds: Powderhead's fuse and blast (combat/skills/powderhead.ts), Rattlebox's box and its
// bolts (combat/skills/rattlebox.ts). Noise alone, no notes, as the bow's are.
import { crack, glide, grit, guard, iron, rumble, swellAt, throttle, thump, voice, whump } from '../audio';

/** A lit fuse, `long` s: a hiss that spits and climbs as it burns down to the charge. */
function fuse(long: number): void {
  const v = voice(0.01, 0.12);
  const hiss = glide(v, 'bandpass', 1.1, [[0, 3600], [long, 7200]]);
  v.loop(hiss); hiss.connect(swellAt(v, 0, long * 0.9, 0.16, 0.08));
  grit(v, 16, 0, long, 3000, 8000, 0.06);
  v.start(); v.stopAt(v.t + long + 0.2);
}

/** The charge going off: a hard crack, the weight of it in the ground, and earth and splinters coming down. */
function blast(): void {
  const v = voice(0, 0.4);
  crack(v, 0, 0.3, v.out, 1500);
  thump(v, 0, 1800, 90, 0.62, 0.42);
  whump(v, 0.005, 0.6, 0.38);
  rumble(v, 0.03, 0.26, 0.7);
  grit(v, 24, 0.05, 0.6, 700, 4200, 0.07);
  v.start(); v.stopAt(v.t + 1.3);
}

/** The box snapped onto the rail: wood sliding on wood, and its iron catch. */
function snap(): void {
  const v = voice(0, 0.1);
  const slide = glide(v, 'bandpass', 1.6, [[0, 500], [0.2, 1300]]);
  v.loop(slide); slide.connect(swellAt(v, 0, 0.18, 0.09, 0.05));
  crack(v, 0.24, 0.12, v.out, 1900);
  iron(v, 0.245, 3, 1500, 3400, 0.05, 0.09);
  thump(v, 0.24, 900, 220, 0.14, 0.09);
  v.start(); v.stopAt(v.t + 0.6);
}

/** One bolt of the stream: the string's snap, the box knocking as the next drops in, and a short rush of air. */
function rattle(): void {
  const v = voice(0, 0.07);
  const k = 0.93 + Math.random() * 0.14;
  crack(v, 0, 0.12, v.out, 2300 * k);
  thump(v, 0, 1200 * k, 260, 0.24, 0.09);
  const air = glide(v, 'bandpass', 1.6, [[0, 5200 * k], [0.16, 2200 * k]]);
  v.loop(air); air.connect(swellAt(v, 0, 0.02, 0.15, 0.13));
  crack(v, 0.085, 0.07, v.out, 1300 * k);
  v.start(); v.stopAt(v.t + 0.35);
}

export const crossbowSounds = {
  fuse: guard((long: number) => { if (throttle('powderFuse', 80)) return; fuse(long); }),
  blast: guard(() => { if (throttle('powderBlast', 80)) return; blast(); }),
  snap: guard(() => { snap(); }),
  rattle: guard(() => { if (throttle('rattlebox', 45)) return; rattle(); }),
};
