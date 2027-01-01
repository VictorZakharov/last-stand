// The donkey's cart heard on its way (game/swordPickup.ts plays these): a hoof set down, the wheels over the stones, wood
// knocked on wood, a sword laid with the others. Made of core/audio.ts's voices, noise alone, `near` (0 to 1) the hero's
// share of each, by how far off he is.
import { forgeEffect } from '../../audio/forgeHearing';
import { glide, grit, guard, iron, swellAt, throttle, thump } from '../audio';

const LEVEL = 0.3;

/** A small hard hoof on trodden ground. */
function hoof(near: number): void {
  const v = forgeEffect(0.002, 0.15), by = LEVEL * near * (0.8 + Math.random() * 0.4);
  thump(v, 0, 1500 + Math.random() * 500, 260, by * 0.2, 0.055);
  grit(v, 3, 0, 0.05, 900, 2600, by * 0.06);
  v.start(); v.stopAt(v.t + 0.3);
}

/** The wheels turning, a stretch of it: called on while they do, each running into the next; a creak now and then. */
function wheels(near: number, pace: number): void {
  if (throttle('cartWheels', 380)) return;
  const v = forgeEffect(0.05, 0.12), by = LEVEL * near * pace;
  const low = glide(v, 'bandpass', 0.9, [[0, 190], [0.4, 240], [0.8, 180]]);
  v.loop(low); low.connect(swellAt(v, 0, 0.2, by * 0.3, 0.4));
  grit(v, 7, 0.02, 0.6, 500, 1900, by * 0.09);
  if (Math.random() < 0.22) {
    const from = 620 + Math.random() * 240, creak = glide(v, 'bandpass', 14, [[0, from], [0.12, from * 1.25], [0.3, from * 0.9]]);
    v.loop(creak); creak.connect(swellAt(v, 0.05, 0.14, by * 0.35, 0.2));
  }
  v.start(); v.stopAt(v.t + 0.9);
}

/** Wood on wood, `hard` (0 to 1): the crate set down, the tailboard, the shop's door. */
function knock(near: number, hard: number): void {
  const v = forgeEffect(0.002, 0.2), by = LEVEL * near * (0.4 + 0.6 * hard);
  thump(v, 0, 1100, 190, by * 0.55, 0.12);
  thump(v, 0.035, 700, 160, by * 0.2, 0.1);
  v.start(); v.stopAt(v.t + 0.5);
}

/** A blade laid among others in straw. */
function clink(near: number): void {
  const v = forgeEffect(0.002, 0.25), by = LEVEL * near;
  iron(v, 0, 4, 2600, 7600, by * 0.14, 0.24);
  grit(v, 8, 0, 0.18, 1800, 5200, by * 0.07);
  v.start(); v.stopAt(v.t + 0.6);
}

export const cartSounds = {
  hoof: guard((near: number) => { if (near > 0) hoof(near); }),
  wheels: guard((near: number, pace: number) => { if (near > 0) wheels(near, pace); }),
  knock: guard((near: number, hard: number) => { if (near > 0) knock(near, hard); }),
  clink: guard((near: number) => { if (near > 0) clink(near); }),
};
