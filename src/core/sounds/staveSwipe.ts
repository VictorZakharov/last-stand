// The ranger's Staveswipe's sounds (combat/skills/staveSwipe.ts), made of core/audio.ts's voices: a skill's own sounds
// go in a file of their own here, so a PR adding one touches no shared file. Its swing's air is Rending Cleave's at a
// light blade's weight (`sfx.cleave`): a bow's limb is about as heavy as one.
import { crack, guard, thump, throttle, voice } from '../audio';

/** The bow's limb striking a body: a dry knock of wood, a dull thump under it, no steel. */
function knock(): void {
  const v = voice(0, 0.25);
  const lane = v.lane(1, Math.random() * 0.4 - 0.2);
  crack(v, 0, 0.16, lane, 1800);
  thump(v, 0, 900, 140, 0.3, 0.22, lane, 3.6);
  v.start(); v.stopAt(v.t + 0.6);
}

/** the limb landing on what it strikes */
export const staveSwipeSounds = {
  knock: guard(() => { if (throttle('staveKnock', 60)) return; knock(); }, 'detail'),
};
