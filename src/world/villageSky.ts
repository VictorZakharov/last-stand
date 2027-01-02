// The village's sky, which follows the hour (world/village.ts), and Highwarden's over its ward (world/castle/room.ts).
import { Color, Maths, Mesh, Vec3 } from '../engine/api/index.ts';
import * as shapes from '../engine/api/shapes/index.ts';
import { SKY_LIGHT_FAR, sunHeight } from './skyClock';
import { villageSkyMaterial } from './skyNodes';
import { NIGHT, NOON, TWILIGHT, villageDaylight } from './villageLook';
import { weather } from '../game/weatherState';
import type { BiomeLook, RGB, Updater } from './props';

/** how much of the day it is at `hour` (0 the night, 1 the day), by the sun's height */
export const dayness = (hour: number): number => Maths.smoothstep(sunHeight(hour), -0.12, 0.35);

/** The sky over the village: the fog's colour at the horizon rising into its zenith, the sun's disc and glow by day, by
 *  night the moon and stars; clouds drifting. Set by the hour (`set`: uniforms alone). Unfogged, behind everything. */
export function buildHourSky(): { mesh: Mesh; update: Updater; set(hour: number, look: BiomeLook, cloud?: number): void } {
  const uniforms = {
    uHorizon: { value: new Color() }, uZenith: { value: new Color() }, uSun: { value: new Vec3(0, 1, 0) },
    uCloud: { value: 0 },
    uDay: { value: 0 }, uDaylight: { value: 0 }, uVisible: { value: 0 }, uTime: { value: 0 },
  };
  const mesh = new Mesh(shapes.sphere(150, 32, 16), villageSkyMaterial(uniforms));
  mesh.name = 'Outdoor sky';
  mesh.renderOrder = 100;
  mesh.frustumCulled = false;
  return {
    mesh,
    update: (_dt, t) => { uniforms.uTime.value = t; },
    set(hour, look, cloud = weather.cloud) {
      uniforms.uHorizon.value.set(look.fog.color);
      const k = Maths.smoothstep(sunHeight(hour), -0.3, 0.4);
      uniforms.uZenith.value.setRGB(...(k < 0.5 ? lerpRGB(NIGHT.sky, TWILIGHT.sky, k * 2) : lerpRGB(TWILIGHT.sky, NOON.sky, k * 2 - 1)));
      const dir = uniforms.uSun.value.set(...look.moon.pos).multiplyScalar(1 / SKY_LIGHT_FAR);
      uniforms.uCloud.value = cloud;
      uniforms.uZenith.value.lerp(uniforms.uHorizon.value, cloud * 0.77);
      uniforms.uVisible.value = Maths.smoothstep(dir.y, 0, 0.14) * (1 - cloud);
      uniforms.uDay.value = dayness(hour);
      uniforms.uDaylight.value = villageDaylight(hour);
    },
  };
}

const lerpRGB = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
