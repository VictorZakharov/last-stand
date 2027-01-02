import type { PlaceLife } from '../net/placeLife.ts';
import type { WeatherState } from './weatherState.ts';

/** One sky across the journey. A place can be joined midway through a
 * downpour, even if its leader has just left. Keep a recent sample so
 * catching up does not mean replaying hours of weather at the door. */
export function shareSky(life: PlaceLife, sky: WeatherState) {
  const id = 'outdoorSky';
  const areas = ['village', 'wagon', 'castle'];
  let interval = -1;
  for (const area of areas) {
    life.lives(area, id, {
      arrive() { interval = -1; },
      whole: () => sky.sample(),
      take(data) { sky.restore(data); },
      cue() {},
      // Normal game steps already advance the sky, including undrawn frames.
      // During catch-up never replay a flash or an old thunderclap.
      live(dt) { if (life.catchingUp) sky.step(dt, true); },
      agrees(a, b) {
        const us = a as ReturnType<typeof sky.sample>, other = b as typeof us;
        return Math.abs(us.time - other.time) < 0.2 && Math.abs(us.wet - other.wet) < 0.01;
      },
    });
  }
  return () => {
    if (!areas.includes(life.place)) return;
    const now = Math.floor(life.time / 16);
    if (now === interval) return;
    interval = now;
    life.beat(id);
  };
}
