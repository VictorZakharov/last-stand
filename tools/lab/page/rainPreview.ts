// The weather slider on the lab clock, shared by the film and its soundtrack.
import { HALL, TERRACE, yardToWorld } from '../../../src/data/village';
import { YARD_DRESSING } from '../../../src/data/yardDressing';
import { lookOf } from '../../../src/engine/custom';
import { G } from '../../../src/state';
import { DataTexture, Mesh, Vec3 } from './sceneApi.ts';

// The same lab can load an older game without rain on the other side of an A/B.
const weather = Object.values(import.meta.glob<typeof import('../../../src/world/villageWeather')>(
  '../../../src/world/villageWeather.ts', { eager: true }))[0];
const audio = Object.values(import.meta.glob<typeof import('../../../src/core/sounds/rain')>(
  '../../../src/core/sounds/rain.ts', { eager: true }))[0];

/** Tests of direct sunlight need a clear sky even at hours which happen to be rainy on Auto. */
export function clearSky() {
  const previous = weather?.heldWeather();
  weather?.holdWeather(weather.WEATHER.findIndex(stop => stop.label === 'Clear'));
  return () => weather?.holdWeather(previous);
}

/** Inspect the map bound for drawing, including the barrel opening and the roof over the hall. */
export function rainContacts(lines: string[], problems: string[]) {
  const mesh = G.arena.shownGroup().getObjectByName('passing shower');
  if (!(mesh instanceof Mesh) || Array.isArray(mesh.material)) throw new Error('Missing rain mesh');
  const map = lookOf(mesh.material)?.maps?.[0];
  if (!(map instanceof DataTexture) || !(map.image.data instanceof Uint8Array)) throw new Error('Missing rain map');
  const { width, data } = map.image;
  const sample = (x: number, z: number) => {
    const cell = (n: number) => Math.floor((n / 96 + 0.5) * width);
    const k = (cell(z) * width + cell(x)) * 4;
    return { cm: data[k] + data[k + 1] * 256, water: data[k + 3] };
  };
  const [x, z] = YARD_DRESSING.water;
  const lid = sample(...yardToWorld(x - 0.15, z));
  const mouth = sample(...yardToWorld(x + 0.17, z));
  const table = sample(...yardToWorld(...YARD_DRESSING.table.at));
  const basin = sample(1.45, 0.6);
  const roof = sample(TERRACE.x, (HALL.wall + HALL.door) / 2);
  if (roof.cm < 500) problems.push('Rain reached the hall through its roof at ' + roof.cm + ' cm');
  lines.push('Rain contact in cm, lid ' + lid.cm + ', table ' + table.cm + ', fountain ' + basin.cm);
  if (lid.cm < 84 || lid.water || mouth.water !== 128) problems.push('Rain missed the lid or the barrel opening');
  if (table.cm < 77 || table.cm > 92) problems.push('Rain missed the mending table');
  if (basin.water !== 255 || basin.cm !== 57) problems.push('Rain missed the fountain water');
}

/** Fixed close-ups of the half-open barrel and the paving facing the eastern bench. */
export function rainCamera(view: 'barrel' | 'bench') {
  if (view === 'barrel') {
    const [x, z] = yardToWorld(3.82, -5.92);
    const [tx, tz] = yardToWorld(2.94, -6.95);
    G.camera.position.set(x, 1.8, z);
    G.camera.lookAt(new Vec3(tx, 0.68, tz));
  } else {
    G.camera.position.set(3.6, 1.38, 4.6);
    G.camera.lookAt(new Vec3(6.9, 0.23, 1.53));
  }
  G.camera.updateMatrixWorld(true);
}

/** Seconds from the first frame and the stop to select at that time. */
export const RAIN_PREVIEW = [
  { at: 0, index: 1 },
  { at: 0.5, index: 3 },
  { at: 3, index: 4 },
  { at: 6, index: 5 },
  { at: 9.5, index: 1 },
] as const;

/** Play the continuous voice through the slider changes, then start a second shower under cover. */
export async function rainPreview(context: OfflineAudioContext): Promise<void> {
  const listen = audio.rainSound();
  const timeline = [...RAIN_PREVIEW, { at: 11, index: 5 }, { at: 13, index: 1 }];
  for (const { at, index } of timeline) {
    if (at === 0) continue;
    void context.suspend(at).then(() => {
      listen(weather.WEATHER[index].sky?.rain ?? 0, at === 11);
      return context.resume();
    });
  }
}
