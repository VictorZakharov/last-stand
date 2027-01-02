// The village's light by the hour (world/village.ts): its night's, twilight's and day's, mixed by the sun's height
// (world/skyClock.ts), and its environment's colours. Apart from the village's build so a room lit as the village
// (world/chairsRoom.ts) takes it without the village's page modules: the room builders load in a worker
// (world/roomBuild.worker.ts, `npm run check:worker-imports`).
import { Color, Maths, Vec3 } from '../engine/api/index.ts';
import { tunable } from '../core/tuning';
import { weather } from '../game/weatherState';
import { SKY_LIGHT_FAR, skyLightDir, sunHeight } from './skyClock';
import type { BiomeLook, EnvColours, RGB } from './props';

/** the village's environment: a clear sky's, blue overhead and the meadow's green low */
export const VILLAGE_ENV: EnvColours = { sky: [0.5, 0.62, 0.78], panel: [1.25, 1.2, 1.05] };

/** the village's light at each height of the sun (its sine): the night's, the twilight's and the day's */
// (a bright moonlit night, a golden evening, a clear spring day)
export const NIGHT = {
  fog: 0x1c2640, sky: [0.02, 0.03, 0.08] as RGB,
  hemi: 0x6a7cb8, ground: 0x18201a, hemiI: 1.0,
  light: 0xbcccff, lightI: 1.4, env: 0.32, adapt: 1, eyes: 0.7,
};
export const TWILIGHT = {
  fog: 0xc89a80, sky: [0.16, 0.2, 0.42] as RGB,
  hemi: 0xd8b49a, ground: 0x3a3418, hemiI: 1.0,
  light: 0xffaa60, lightI: 2.8, env: 0.5, adapt: 1.5, eyes: 1.25,
};
// Keep warm ground bounce under the eaves without filling the whole scene with white light.
export const NOON = tunable('villageDay', {
  fog: 0x9fc5e5, sky: [0.065, 0.265, 0.73] as RGB,
  hemi: 0xecf4ff, ground: 0xbdb29c, hemiI: 2.62,
  light: 0xfff4e3, lightI: 3.5, env: 0.69, adapt: 2.15, eyes: 1,
});

const _a = new Color(), _b = new Color();
/** `a` to `b` by `k`, as a hex colour. */
const mixHex = (a: number, b: number, k: number): number => _a.set(a).lerp(_b.set(b), k).getHex();

/** The share of daytime light above twilight. The sky, fog and grade follow the same sun. */
export const villageDaylight = (hour: number): number => Maths.smoothstep(sunHeight(hour), 0.02, 0.5);

/** The village's look at `hour`: night to twilight as the sun nears the horizon, twilight to day as it climbs. */
export function lookAt(hour: number, cloud = weather.cloud): Omit<BiomeLook, 'env'> {
  const s = sunHeight(hour);
  const toTwilight = Maths.smoothstep(s, -0.35, -0.02);
  const toDay = villageDaylight(hour);
  const low = s < 0.02;
  const [from, to, k] = low ? [NIGHT, TWILIGHT, toTwilight] as const : [TWILIGHT, NOON, toDay] as const;
  const mist = mixHex(mixHex(from.fog, to.fog, k), mixHex(0x293142, 0x83939e, toDay), cloud * 0.9);
  const flash = weather.flash;
  const fog = flash ? mixHex(mist, 0xcddefa, flash * 0.47) : mist;
  const dir = skyLightDir(hour, new Vec3());
  // At grazing angles the sky still lights the village as direct light dies away behind the treeline.
  const direct = Maths.smoothstep(dir.y, 0, 0.28);
  const light = Maths.lerp(from.lightI, to.lightI, k);
  const fill = Maths.lerp(from.hemiI, to.hemiI, k) + 0.12 * light * (1 - direct);
  dir.multiplyScalar(SKY_LIGHT_FAR);
  return {
    background: fog,
    fog: { color: fog, near: 26 + 10 * toDay - cloud * 24, far: 135 - cloud * 83 },
    hemi: { sky: mixHex(from.hemi, to.hemi, k), ground: mixHex(from.ground, to.ground, k),
      intensity: fill * (1 - 0.22 * cloud * toDay + flash * 0.82) },
    moon: { color: mixHex(from.light, to.light, k), intensity: light * direct * (1 - 0.83 * cloud + flash),
      pos: [dir.x, dir.y, dir.z] },
    envIntensity: Maths.lerp(from.env, to.env, k),
    adapt: Maths.lerp(from.adapt, to.adapt, k),
    eyes: Maths.lerp(from.eyes, to.eyes, k),
  };
}
