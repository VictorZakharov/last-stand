// The little forest in the village's south-east corner, the woodcutter's cottage at its edge (from Kenneth: "add little
// forest, expand a bit more"), and the ways trodden through it and over the river to the farm (data/garden.ts, the
// farmhouse and the barn of `COTTAGES`, data/villageAnimals.ts).
import type { Spot } from './village';

/** its middle, how far it reaches either way (x, z), how many trees and how close they stand (m) */
export const LITTLE_WOOD = { at: [24, 29.6] as Spot, reach: [12.5, 9.5] as Spot, n: 26, apart: 2.5 };
/** its clearing, where no tree stands (m) */
export const WOOD_CLEARING = { x: 24, z: 28.6, r: 2.7 };
/** the way through it: from the woodcutter's door by the clearing to the lane between the tavern and Odo's shop */
export const WOOD_WAYS: readonly (readonly Spot[])[] = [
  [[11.8, 31.2], [17, 28], [24, 28.6], [27.6, 22], [28, 13.6], [25.8, 7], [25.3, 0.5], [24.4, -4.4]],
];
/** the farm's ways: from the hall's west side over the plank footbridge to the garden's gate and the animals past it, and
 *  round to the mill and the barn */
export const FARM_WAYS: readonly (readonly Spot[])[] = [
  [[-14.2, -19.5], [-20, -17.4], [-28, -14.8], [-34, -14.4], [-38.6, -15.2], [-39, -20], [-40.4, -25.2], [-44.7, -25.6]],
  [[-38.6, -14.6], [-43, -14], [-46.4, -10.4], [-47.6, -6]],
  [[-28.03, -7.45], [-27.75, -10.3], [-27.68, -12.3], [-28, -14.8]],
];
