import { qualityLevel } from '../core/quality';
import { reducedMotion } from '../core/reducedMotion';
import { updateStormSound } from '../core/sounds/storm';
import { placeLife } from '../net/placeLife';
import { G } from '../state';
import { groundHeight } from '../world/ground';
import { heldWeather, weatherNow } from '../world/villageWeather';
import { stormLayer } from '../world/storm';
import { stormRoofs } from '../world/stormRoofs';
import { wetSlate } from '../world/wetSlate';
import { hourNow } from './clock';
import { shareSky } from './sharedWeather';
import { weather } from './weatherState';

let rain: ReturnType<typeof stormLayer> | undefined;
let scene: typeof G.scene | undefined;
let elapsed = 0;
const roofs = stormRoofs();
const sample = shareSky(placeLife, weather);

/** Crossing the gate or stepping under a roof never rewinds the storm. */
export function updateWeather(dt: number, draw: boolean) {
  if (G.mode !== 'menu' || !G.player || G.arena.place !== 'village') {
    rain?.hide();
    updateStormSound(dt, 0, 0, false, false);
    return;
  }
  const thunder = weather.step(dt, reducedMotion());
  sample();
  const manual = heldWeather() !== 0;
  weather.forecast(weatherNow(hourNow()), manual);
  const room = G.arena.room;
  const inside = G.arena.hallShown || !!room && room !== 'wagon' && room !== 'castle';
  const { x, z } = G.player.pos;
  if (draw) wetSlate(weather.wet);
  const outside = room === 'castle' || room === 'wagon' ? room : 'village';
  if (!inside && (weather.rain || weather.wet) && roofs.prepare(outside, x, z)) rain?.hide();
  // The hero's navigation point has y=0 even while walking atop the
  // gatehouse. Muffle the storm in the tunnel but not up on the roof.
  const sheltered = weather.rain > 0 && roofs.at(x, z) > G.player.obj.position.y + 1.65;
  const inTown = outside === 'village';
  updateStormSound(dt, weather.rain, weather.gust, thunder && !manual, inside || sheltered, !inTown);
  if (inside || !weather.rain && !weather.wet || inTown && !weather.driving && (weather.rain || manual)) {
    rain?.hide();
    elapsed = 0;
    return;
  }
  elapsed += dt;
  if (!draw) return;
  if (scene !== G.scene || !rain) {
    scene = G.scene;
    rain = stormLayer(scene, roofs);
  }
  const q = qualityLevel();
  rain.step(Math.min(elapsed, 0.1), weather.time, x, z, groundHeight, q === 'verylow' || q === 'low', G.camera);
  elapsed = 0;
}
