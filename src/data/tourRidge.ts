// Option 2 from the village layout study. Keep the page and the world workers on one plan.
import type { Cottage, Entrance, Spot } from './village';
import { grown, tourRidge } from './villageGrown';
export { tourRidge };

const south: Spot = [-8.4, 30.6], west: Spot = [-26.8, 14.8];
/** The breaks in the wall, in world metres. */
export const ridgeGates = { crypt: grown(south), forest: grown(west) };

/** Enclose the farm, the river, the library ridge and the green behind Pippin House. */
export const ridgeWall: Spot[] = [
  ...([
    [29.5, -3], [34, 2.5], [37.5, 9], [37, 16], [33.5, 22.5], [24, 27],
    [14, 31.5], [2, 33], [-4, 32.6], south, [-12.1, 27.6], [-13.08, 24.62],
    [-16.09, 23.44], [-18.7, 21.97], [-21.28, 20.49], [-24.8, 18.4], west,
    [-27.46, 8.9], [-32.26, 5.92], [-37.22, 3.01], [-40.81, -3.74], [-41.69, -13.4], [-39.79, -23.02],
  ] as Spot[]).map(grown),
  [-40, -42], [-30, -52], [-18, -52], [-12, -44],
  ...([[-1.5, -38.5], [7.5, -36.5], [9.5, -28.5], [16.5, -23.5], [22, -18], [27, -10]] as Spot[]).map(grown),
];

/** Keep the Village Life indices, including the Homestead wing at 8. The new plots are in world metres. */
export function ridgePlots(plots: readonly Cottage[]): readonly Cottage[] {
  if (!tourRidge) return plots;
  const houses = plots.slice();
  // The same plots work with the closed cottages on main and the populated ones in Village Life.
  const plot = (i: number, x: number, z: number, facing: number, path?: Spot[]): Cottage => {
    const [gx, gz] = grown([x, z]);
    return { ...plots[i], x: gx, z: gz, facing, path: path?.map(grown) };
  };
  houses[1] = plot(1, -20.79, -21.64, 0.3,
    [[-21.44, -18.37], [-22.36, -15.58], [-22.91, -12.7], [-19.4, -5.6], [-18.9, 0.4], [-16.6, 2.3]]);
  houses[2] = plot(2, -37.51, -9, 1.2);
  houses[3] = { ...plots[3], x: -16.367901, z: 22.965814, facing: Math.PI - 0.53,
    path: [[-14.172, 18.896], [-11.188, 13.33], [-4.31, 6.816]] };
  houses[4] = { ...plots[4], x: -22, z: -42, facing: 0.36,
    path: [[-20.5, -38], [-18.6, -32], [-18.5, -25], [-17, -18.4]] };
  houses[5] = plot(5, 16.4, 2.1, Math.PI - 0.1, [[16.2, -0.7], [15.6, -3.2], [15.3, -4.4]]);
  houses[6] = plot(6, 8.9, 26.8, Math.PI + 0.1, [[8.7, 24.4], [3.4, 24], [-2.6, 21.6], [-3.9, 14.3]]);
  houses[7] = { ...plots[7], x: 37.5, z: 9.5, facing: -2.65,
    path: [[36, 6.5], [32, 3], [29, -3], [26, -9]] };
  houses[9] = { ...plots[9], size: 0.76, x: 1.6, z: 29.8, facing: -1.68,
    path: [[-1.1, 29.5], [-3.2, 28.4], [-5, 28]] };
  return houses;
}

/** The lane straightens alongside Madder House before crossing the south gate. */
export function southLane({ gap, out }: Entrance): Spot[] {
  const along = (d: number): Spot => [gap[0] + out[0] * d, gap[1] + out[1] * d];
  return [[0, 5.5], [-0.75, 10], [-2.45, 15.8], [-3.98, 21], [-4.15, 25.4], along(-3.8), gap, along(2.4)];
}
