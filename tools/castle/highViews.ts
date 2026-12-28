// The views the keep's second floor is pictured from (`npm run castle -- --high <view>`), as views.ts' are the ward's
// and the keep's: a room from one end and (`back`) from the other.
import { top, type View } from './views';

/** A view from an eye's height to a spot, wide enough for a room. */
const from = (eye: [number, number, number], to: [number, number, number], fov = 74): View => ({ from: eye, to, fov });

/** Cameras in the upper rooms of the keep. */
export const HIGH_VIEWS: Readonly<Record<string, View>> = {
  // sorted
  bath: from([-1.0, 2.4, 9.4], [-5.2, 0.7, 5.4]),
  bathback: from([-5.6, 2.4, 4.0], [-1.6, 0.6, 9.4]),
  chamber: from([7.1, 2.4, 9.6], [13.6, 0.8, 8.6]),
  chamberback: from([15.4, 2.5, 4.4], [8.4, 0.6, 9.4]),
  // (the whole floor, as a plan)
  floor: { from: [0, 33, 9], to: [0, 0, 0.4], fov: 50 },
  guard: from([7.0, 2.4, -6.9], [13.6, 0.8, -10.2]),
  guardback: from([15.2, 2.4, -9.6], [9.0, 0.9, -7.4]),
  library: from([-4.6, 2.5, 1.6], [2.2, 1.1, -7.4]),
  libraryback: from([4.6, 2.5, -11.2], [-1.6, 1.0, -2.6]),
  maids: from([-7.1, 2.5, 4.2], [-13.4, 0.5, 8.6]),
  maidsback: from([-14.2, 2.4, 11.2], [-9.4, 0.6, 5.2]),
  solar: from([7.1, 2.5, -5.4], [13.4, 0.7, -0.4]),
  solarback: from([15.3, 2.5, 2.4], [8.6, 0.7, -3.4]),
  star: from([-7.1, 2.5, -5.4], [-13.4, 0.7, -0.6]),
  starback: from([-15.4, 2.5, 2.0], [-9.4, 0.7, -4.0]),
  starlibrary: from([-9.4, 1.9, -3.4], [-2.0, 1.4, -3.4], 58),
  top: top(0, 0, 0.72, 0),
  topeast: top(10, 0, 0.6, 0),
  topwest: top(-10, 0, 0.6, 0),
  wardrobe: from([5.6, 2.4, 9.6], [0.6, 0.9, 5.2]),
  wardrobeback: from([0.2, 2.4, 9.0], [5.4, 0.8, 5.6]),
  watch: from([-7.0, 2.3, -8.9], [-13.4, 0.8, -9.6]),
  watchback: from([-15.3, 2.4, -6.9], [-8.4, 0.8, -10.4]),
};
