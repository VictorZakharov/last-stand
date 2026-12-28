// Pressure marks from the actual iron tyres. The lower road and the turn
// at the wash trough are swept only once. The kitchen loop leaves its own pair of marks.
import { valueNoise3 } from '../../core/patterns';
import { clamp } from '../../util';
import { DELIVERY, freightAt } from './freightRoute';
import { eased, isBuilt, isCovered, isPaved } from './wardWays';

type Water = readonly [number, number, number];
interface Mark {
  t: number;
  x: number;
  z: number;
  wet: number;
  side: number;
  nx: number;
  nz: number;
}

const bare = (x: number, z: number) => !isBuilt(x, z) && !isPaved(x, z) && !isCovered(x, z);

/** Seepage extends a little beyond the visible splashes. Pressure brings
 * that moisture to the top, especially around the oven and wash trough. */
function moisture(x: number, z: number, water: readonly Water[]) {
  let wet = 0;
  for (const [u, v, r] of water) {
    const d = Math.hypot(x - u, z - v);
    wet = Math.max(wet, eased((r * 1.65 + 0.3 - d) / (r + 0.25)));
  }
  return wet;
}

/** Half the iron tread is 30 mm. Vary the broken edges with the earth,
 * never the spacing between the wheels. The mark fades into the stone. */
export function impress(mark: Mark, fade: number) {
  const { x, z, nx, nz, wet } = mark;
  const soil = valueNoise3(x * 1.67, 4.6, z * 1.67, 73);
  const deep = fade * clamp(0.38 + soil * 0.69 + wet * 0.23, 0.17, 1);
  const trough = 1 - (0.135 + 0.075 * wet) * deep;
  const at = (out: number, y: number, light: number) => ({ x: x + nx * out, z: z + nz * out, y, light });
  const end = (s: number) => {
    const grit = valueNoise3(x * 5, 3.7 + s, z * 5, 74);
    const width = 0.83 + grit * 0.23 + wet * 0.09;
    const height = (0.002 + grit * 0.0015 + wet * 0.002) * deep;
    return [
      at(s * (0.032 + grit * 0.008), 0.0037, trough + deep * 0.04),
      at(s * width * 0.073, 0.003 + height, 1 + (0.035 - wet * 0.10) * deep),
      at(s * width * 0.133, 0.0026, 1),
    ];
  };
  return [...end(-1).reverse(), at(0, 0.0034, trough), ...end(1)];
}

/** Separate strips wherever either lip would run onto the pavement or
 * inside a building. Sampling actual axle yaw also covers the tight turn. */
export function* wheelTracks(water: readonly Water[]) {
  const { arrives, leaves, track } = DELIVERY;
  for (const [start, end] of [[0, arrives], [leaves, leaves + 24]]) {
    for (const side of [-1, 1]) {
      let strip: Mark[] = [];
      const steps = Math.ceil((end - start) / 0.174);
      for (let k = 0; k <= steps; k++) {
        const t = start + (end - start) * k / steps;
        const { ax, az, yaw } = freightAt(t);
        const nx = Math.cos(yaw), nz = -Math.sin(yaw);
        const x = ax + nx * track * side, z = az + nz * track * side;
        // Most of the yard is packed hard. Only a few patches take the
        // impression of a wheel, and each tyre crosses them independently.
        const wet = moisture(x, z, water);
        const soft = wet > 0.32 || Math.hypot(x + 26.6, z + 29.77) < 0.86
          || Math.hypot(x + 28.93, z + 23.4) < 0.67 || Math.hypot(x + 25.3, z + 16.9) < 0.78;
        if (soft && bare(x, z) && bare(x + nx * 0.16, z + nz * 0.16) && bare(x - nx * 0.16, z - nz * 0.16)) {
          strip.push({ t, x, z, wet, side, nx, nz });
        } else {
          if (strip.length > 2) yield strip;
          strip = [];
        }
      }
      if (strip.length > 2) yield strip;
    }
  }
}
