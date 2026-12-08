// The Waking Stone's sounds (world/trials/stone.ts moves it, game/trialsQuest.ts touches it), made of core/audio.ts's
// voices, noise alone: stone on stone, never a note or a tune (from Kenneth's round 5: "the stone animates as you
// approach and as you Touch the stone ... with a sound of its own"). Its stir as he comes near: a low grinding, as of a
// great stone turning in its seat, slow to come and slow to go. Its waking as he touches it: the grind heavier and
// rising, and a deep shudder of the rock. Low bands alone: the rasp, the trickle of grit and the breath of air that
// were over them heard as static, or water trying to be heard (Kenneth's round 16: "remove that static sound").
import { glide, guard, rumble, swellAt, throttle, voice } from '../audio';

/** The stone stirring as he comes near: a slow low grind. */
function stir(): void {
  const v = voice(0.3, 0.5);
  // (the grind: noise in a low band drifting up and back as it turns, never settling on a pitch)
  const grind = glide(v, 'bandpass', 1.6, [[0, 120], [0.9, 190], [1.8, 150], [2.6, 110]]);
  v.loop(grind);
  grind.connect(swellAt(v, 0, 0.9, 0.045, 1.9));
  v.start();
  v.stopAt(v.t + 3.2);
}

/** The stone waking as he touches it: the grind heavier and rising, the rock shuddering under it. */
function wake(): void {
  const v = voice(0.05, 0.6);
  const grind = glide(v, 'bandpass', 1.4, [[0, 100], [0.5, 170], [1.2, 260], [2.0, 180]]);
  v.loop(grind);
  grind.connect(swellAt(v, 0, 0.6, 0.08, 1.8));
  // (the shudder: the rock's own low rumble as it turns in the air)
  rumble(v, 0.15, 0.06, 1.4);
  v.start();
  v.stopAt(v.t + 3.2);
}

/** the stone stirring as he comes near, and waking as he touches it */
export const stoneSounds = {
  stir: guard(() => { if (throttle('stoneStir', 8000)) return; stir(); }),
  wake: guard(() => { if (throttle('stoneWake', 1500)) return; wake(); }),
};
