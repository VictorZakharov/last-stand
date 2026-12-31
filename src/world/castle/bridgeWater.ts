// The cut at the foot of the walls. Keep its cross sections on the actual dug
// line, including the change of direction in the middle of the gate arch.
import { DITCH } from './pass/lie.ts';

export const WET_HALF = DITCH.half;
export const WEIR = { half: 4.6, foot: -4.4, top: -0.88 };

/** The western tail runs into the foot of a stone weir before the crag
 * falls away. Extend the eastern head into dry ground. */
export function waterRows() {
  const { line } = DITCH;
  const rows: { x: number; z: number; nx: number; nz: number; along: number; y: number }[] = [];
  const sides = line.slice(1).map(([x, z], i) => {
    const dx = x - line[i][0], dz = z - line[i][1], long = Math.hypot(dx, dz);
    return { x: dx / long, z: dz / long, long };
  });
  const offsets = line.map((_, i) => {
    const a = sides[Math.max(0, i - 1)], b = sides[Math.min(i, sides.length - 1)];
    const scale = 1 / (1 + a.x * b.x + a.z * b.z);
    return { x: -(a.z + b.z) * scale, z: (a.x + b.x) * scale };
  });
  let start = 0;
  sides.forEach(({ x: dx, z: dz, long }, i) => {
    const a = offsets[i], b = offsets[i + 1];
    const count = Math.ceil(long / 1.25);
    const last = i === sides.length - 1;
    for (let j = 0; j <= (last ? count + 1 : count - 1); j++) {
      const share = Math.min(1, j / count);
      const d = j > count ? long + WET_HALF : long * share;
      const x = line[i][0] + dx * d, z = line[i][1] + dz * d;
      const nx = a.x + (b.x - a.x) * share, nz = a.z + (b.z - a.z) * share;
      const along = start + d;
      rows.push({ x, z, nx, nz, along, y: -1.71 + 0.0035 * along });
    }
    start += long;
  });
  return rows;
}
