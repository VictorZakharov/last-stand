// The views the keep's cellars are pictured from (`npm run castle -- --cellars <view>`), as views.ts' are the ward's
// and the keep's: a room from one end and (`back`) from the other.
import { top, type View } from './views';

/** A view from an eye's height to a spot, wide enough for a room. */
const from = (eye: [number, number, number], to: [number, number, number], fov = 76): View => ({ from: eye, to, fov });

/** Cameras in the rooms below the keep. */
export const CELLAR_VIEWS: Readonly<Record<string, View>> = {
  // sorted
  ale: from([-7.0, 1.9, 4.6], [-13.4, 1.0, 8.4]),
  aleback: from([-15.2, 1.9, 10.6], [-9.2, 0.9, 4.6]),
  bins: from([-13.8, 0.59, -0.89], [-13.8, 0.67, 1.29], 42),
  call: from([-11.15, 2.14, 1.64], [-14, 1.18, -0.81], 56),
  cellmiddle: from([10.0, 1.7, -1.35], [15.8, 0.9, -1.35]),
  cellnorth: from([10.0, 1.7, -4.35], [15.8, 0.7, -4.35]),
  cellshift: from([-13.58, 1.71, 10.52], [-15.6, 0.89, 11.26], 62),
  cellsouth: from([10.0, 1.7, 1.65], [15.8, 0.8, 1.65]),
  consignment: from([-10.2, 2.3, 1], [-13.8, 1, -1], 57),
  floor: { from: [0, 33, 9], to: [0, 0, 0.4], fov: 50 },
  gaoler: from([7.0, 1.9, -8.4], [13.6, 0.9, -9.4]),
  gaolerback: from([14.6, 1.9, -7.4], [8.6, 0.9, -10.6]),
  grain: from([7.0, 1.9, 4.2], [13.6, 0.7, 9.2]),
  grainback: from([15.2, 1.9, 11.0], [9.4, 0.8, 5.0]),
  larder: from([-7.1, 1.9, 1.9], [-13.0, 0.9, -2.2]),
  larderback: from([-15.0, 1.9, -3.3], [-9.6, 0.8, 1.2]),
  passage: from([8.4, 1.8, -5.2], [8.6, 0.9, 2.6]),
  passageback: from([7.4, 1.8, 2.2], [9.4, 0.9, -5.2]),
  siege: from([-7.1, 1.9, -11.2], [-12.8, 0.8, -7.0]),
  siegeback: from([-15.2, 1.9, -5.2], [-9.8, 0.8, -10.0]),
  top: top(0, 0, 0.72, 0),
  topeast: top(10, 0, 0.6, 0),
  topwest: top(-10, 0, 0.6, 0),
  vault: from([0, 1.9, -2.2], [0.3, 1.2, 8.0]),
  vaultale: from([-1.0, 1.7, 6.7], [-9.0, 1.0, 6.7], 60),
  vaultback: from([-5.4, 1.9, 11.0], [2.4, 1.0, 2.0]),
  vaultup: from([-1.6, 1.4, 11.2], [0.8, 3.0, 2.0], 84),
  well: from([0.6, 1.9, -3.6], [-0.4, 0.9, -10.4]),
  wellback: from([5.2, 1.9, -11.0], [-3.4, 0.7, -6.0]),
};
