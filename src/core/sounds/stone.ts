// The Waking Stone's sounds (world/trials/stone.ts moves it, game/trialsQuest.ts touches it), made of core/audio.ts's
// voices, noise alone: stone on stone and the air of the chamber, never a note or a tune (from Kenneth's round 5: "the
// stone animates as you approach and as you Touch the stone ... with a sound of its own"). Its stir as he comes near: a
// low grinding, as of a great stone turning in its seat, slow to come and slow to go. Its waking as he touches it: the
// grind heavier and rising, a deep shudder of the rock, grit falling off it, and a breath of air through the cavern
// after. Soft against the music, as the hunt's are.
import { glide, grit, guard, rumble, swellAt, throttle, voice } from '../audio';

/** The stone stirring as he comes near: a slow low grind, grit trickling off it. */
function stir(): void {
  const v = voice(0.3, 0.5);
  // (the grind: noise in a low band drifting up and back as it turns, never settling on a pitch)
  const grind = glide(v, 'bandpass', 1.2, [[0, 140], [0.9, 230], [1.8, 170], [2.6, 120]]);
  v.loop(grind); grind.connect(swellAt(v, 0, 0.9, 0.05, 1.9));
  // (its rasp over it, higher and thinner, rising and falling with it)
  const rasp = glide(v, 'bandpass', 2.4, [[0, 700], [1.0, 1100], [2.2, 800]]);
  v.loop(rasp); rasp.connect(swellAt(v, 0.2, 1.0, 0.014, 1.6));
  grit(v, 9, 0.4, 1.8, 1800, 5200, 0.012);
  v.start(); v.stopAt(v.t + 3.2);
}

/** The stone waking as he touches it: the grind heavier and rising, the rock shuddering under it, grit falling, and the
 *  cavern's air breathing out after. */
function wake(): void {
  const v = voice(0.05, 0.6);
  const grind = glide(v, 'bandpass', 1.1, [[0, 110], [0.5, 190], [1.2, 320], [2.0, 210]]);
  v.loop(grind); grind.connect(swellAt(v, 0, 0.6, 0.08, 1.8));
  // (the shudder: the rock's own low rumble as it turns in the air)
  rumble(v, 0.15, 0.05, 1.4);
  const rasp = glide(v, 'bandpass', 2, [[0, 600], [0.7, 1500], [1.6, 900]]);
  v.loop(rasp); rasp.connect(swellAt(v, 0.1, 0.7, 0.02, 1.3));
  grit(v, 22, 0.2, 1.6, 1500, 6500, 0.018);
  // (the air after: a wide soft breath, high and fading, as if the cavern sighed)
  const air = glide(v, 'bandpass', 0.8, [[0, 2600], [1.4, 4200], [2.8, 3000]]);
  v.loop(air); air.connect(swellAt(v, 0.8, 1.6, 0.02, 1.6));
  v.start(); v.stopAt(v.t + 3.6);
}

/** the stone stirring as he comes near, and waking as he touches it */
export const stoneSounds = {
  stir: guard(() => { if (throttle('stoneStir', 8000)) return; stir(); }),
  wake: guard(() => { if (throttle('stoneWake', 1500)) return; wake(); }),
};
