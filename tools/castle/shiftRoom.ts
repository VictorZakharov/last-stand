import { COLUMNS } from '../../src/data/castleCellars.ts';

// Faces of the furniture and walls on either side, including both jambs.
export const larder = [
  [-16, -15.33, -2.55, 1.05], [-12.25, -10.35, -0.05, 0.75], [-14.34, -13.26, 1.02, 1.56],
  [-12.37, -10.21, -0.84, -0.36], [-14.31, -13.29, -3.37, -2.17],
  [-6.6, -6, -12, -2.1], [-6.6, -6, -0.2, 5.75], [-6.6, -6, 7.65, 12],
  [-6, -5, 0.75, 4.15], [-6.35, -4.85, 4.75, 5.35], [-15.5, -8.05, 2.9, 4.45],
  [-11.69, -10.91, 6.21, 6.99], [-12.49, -11.91, 6.56, 7.14], [-10.8, -10.2, 6.75, 7.35],
  [-16, -15.54, 4.4, 8.8], [-12, -8.5, 10.7, 12],
];

// Include the full working area of the other kitchen staff.
export const pantry = [
  [-16, -15.09, 2.95, 4.23], [-11.08, -10.19, 2.95, 4.23],
  [-16, -14.93, 4.95, 7.05], [-16, -6.6, 1.7, 2], [-12.5, -9.9, 5.675, 6.725],
  // Complete working range of the cook, and the page's visit.
  [-14.45, -10.87, 4.86, 6.32], [-8.32, -7.68, 3.38, 4.02],
];

/** Distance from a boot or palm to the nearest fixture in this room. */
export function clearance({ x, z }: { x: number; z: number }, boxes: number[][]) {
  let gap = Infinity;
  for (const [west, east, north, south] of boxes) {
    gap = Math.min(gap, Math.hypot(Math.max(west - x, 0, x - east), Math.max(north - z, 0, z - south)));
  }
  if (boxes === larder) for (const [a, b] of COLUMNS) gap = Math.min(gap, Math.hypot(x - a, z - b) - 0.48);
  return gap;
}
