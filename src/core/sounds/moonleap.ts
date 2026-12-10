// The ranger's Moonleap's sounds (combat/skills/moonleap.ts), made of core/audio.ts's voices: air, earth and the bow,
// nothing with a pitch. In the air the world is heard as she hears it, slowed and muffled: a low rush of wind that
// swells and dies over the whole leap, and each moon arrow a deep, breathy pull of air.
import { glide, grit, guard, rumble, swellAt, throttle, thump, voice, whump } from '../audio';

/** The spring off the ground and the long float: the earth pushed away under her, then the air going by, low and
 *  muffled as through water, swelling as she rises and dying as she comes down over `secs` s. */
function rise(secs: number): void {
  const v = voice(0, 0.55);
  whump(v, 0, 0.45, 0.3);
  grit(v, 10, 0.01, 0.25, 500, 2200, 0.05);
  // (the rush past her: a dark band of noise sliding down as she slows at the top, and up again as she falls)
  const air = glide(v, 'lowpass', 0.7, [[0, 900], [0.25, 520], [secs * 0.5, 260], [secs * 0.92, 480]]);
  v.loop(air); air.connect(swellAt(v, 0.02, 0.5, 0.22, secs * 0.9));
  // (and a softer whistle of wind over it, its band wandering slowly: never a note, as it's wide)
  const wind = glide(v, 'bandpass', 1.2, [[0, 1400], [secs * 0.3, 700], [secs * 0.7, 900], [secs, 1200]]);
  v.loop(wind); wind.connect(swellAt(v, 0.3, secs * 0.45, 0.05, secs * 0.6));
  v.start(); v.stopAt(v.t + secs + 0.4);
}

/** A moon arrow loosed in the slowed air: the string's thrum stretched into a deep pull of breath. */
function loose(): void {
  const v = voice(0, 0.5);
  const pull = glide(v, 'bandpass', 2.2, [[0, 2200], [0.22, 520], [0.45, 300]]);
  v.loop(pull); pull.connect(swellAt(v, 0, 0.04, 0.18, 0.4));
  v.start(); v.stopAt(v.t + 0.55);
}

/** The landing: her weight on the ground, the dust thrown out in a ring and the earth's answer under it. */
function land(): void {
  const v = voice(0, 0.4);
  thump(v, 0, 1800, 160, 0.6, 0.35);
  grit(v, 22, 0.01, 0.4, 600, 4200, 0.06);
  rumble(v, 0.02, 0.22, 0.6);
  v.start(); v.stopAt(v.t + 1);
}

/** the leap's rise and float, a moon arrow's loose and the landing */
export const moonleapSounds = {
  rise: guard((secs: number) => { if (throttle('moonleapRise', 300)) return; rise(secs); }),
  loose: guard(() => { if (throttle('moonleapLoose', 60)) return; loose(); }),
  land: guard(() => { if (throttle('moonleapLand', 300)) return; land(); }),
};
