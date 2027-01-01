// The little forest in the village's south-east corner and the ways
// trodden through it and over the river to the farm.
import type { Spot } from './village';

/** its middle, how far it reaches either way (x, z), how many trees and how close they stand (m) */
export const LITTLE_WOOD = { at: [24, 29.6] as Spot, reach: [12.5, 9.5] as Spot, n: 26, apart: 2.5 };
/** its clearing, where no tree stands (m) */
export const WOOD_CLEARING = { x: 24, z: 28.6, r: 2.7 };
/** From the south lane past the clearing to the lane east of the tavern. */
export const WOOD_WAYS: readonly (readonly Spot[])[] = [
  [[-3.9, 14.3], [-2.6, 21.6], [3.4, 24.0], [8.7, 24.4], [12.6, 24.1], [13.3, 27.5], [13.8, 29.4], [17, 28], [24, 28.6], [27.6, 22], [28, 13.6], [25.8, 7], [25.3, 0.5], [24.4, -4.4]],
];
/** From the hall over the footbridge to the garden gate, with branches to Honeycomb Cottage
 *  on the mill bank and Madder House on the village bank. */
export const FARM_WAYS: readonly (readonly Spot[])[] = [
  [[-14.2, -19.5], [-20, -17.4], [-28, -14.8], [-34, -14.4], [-38.6, -15.2], [-39, -20], [-40.4, -25.2], [-44.7, -25.6]],
  [[-38.6, -14.6], [-43, -14], [-46.4, -10.4], [-47.6, -6]],
  [[-28.03, -7.45], [-27.75, -10.3], [-27.68, -12.3], [-28, -14.8]],
];
