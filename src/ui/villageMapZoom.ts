// How far the large map is zoomed in and which part of it is before him (ui/villageMap.ts): the wheel, two fingers and a drag
// (villageMapGestures.ts) ask it, and it eases there about the point under the pointer. Everything here is in shares of the
// sheet as it lies whole, so it holds at any window's size. From the owner: "zoom in out with mouse wheel, our map is large
// now, would be very helpful".

/** What's seen of the sheet: how many times its whole size it's drawn, and how far its top left corner stands off where the
 *  whole sheet's does, across and down (0 or less: shares of the whole sheet's sides). */
export interface MapView { zoom: number; x: number; y: number }
/** A place on the whole sheet's box (shares of its sides), as the pointer has it. */
export interface OnBox { x: number; y: number }

/** the whole sheet, and as close as it comes */
export const WHOLE: Readonly<MapView> = { zoom: 1, x: 0, y: 0 };
export const CLOSEST = 3;
/** how fast it comes to what's asked (1/s), and how near is there (of the zoom's own logarithm) */
const RATE = 14, THERE = 0.002;

const within = (value: number, least: number, most: number): number => Math.min(most, Math.max(least, value));

/** `view` moved no further than keeps the sheet over the whole of its box. */
function kept({ zoom, x, y }: MapView): MapView {
  // (`+ 0`: no -0 at the whole sheet)
  return { zoom, x: within(x, 1 - zoom, 0) + 0, y: within(y, 1 - zoom, 0) + 0 };
}

/** `view` drawn `zoom` times the whole sheet's size, what lies under `about` staying there. */
export function zoomedAbout(view: MapView, zoom: number, about: OnBox): MapView {
  const to = within(zoom, 1, CLOSEST), by = to / view.zoom;
  return kept({ zoom: to, x: about.x - (about.x - view.x) * by, y: about.y - (about.y - view.y) * by });
}

/** `view` drawn along by `across` and `down`. */
export const dragged = (view: MapView, across: number, down: number): MapView =>
  kept({ ...view, x: view.x + across, y: view.y + down });

/** The map drawn `zoom` times its whole size with `place` of the sheet (shares of its sides) in the middle of its box, or as near it
 *  as leaves no part of the box bare. */
export const centredOn = (place: OnBox, zoom: number): MapView => kept({ zoom, x: 0.5 - place.x * zoom, y: 0.5 - place.y * zoom });

/** What stays where it is as the map comes from lying whole to `view`, closer: about it, it ends there. */
export const comesAbout = ({ zoom, x, y }: MapView): OnBox => ({ x: -x / (zoom - 1), y: -y / (zoom - 1) });

/** `view` a step of `dt` s nearer `goal`'s zoom, about `about`; at once where it's all but there, or with `still` motion. */
export function eased(view: MapView, goal: number, about: OnBox, dt: number, still = false): MapView {
  const left = Math.log(goal / view.zoom);
  if (still || Math.abs(left) < THERE) return zoomedAbout(view, goal, about);
  return zoomedAbout(view, view.zoom * Math.exp(left * (1 - Math.exp(-RATE * dt))), about);
}

/** Whether the map is drawn larger than it lies whole. */
export const isZoomed = (view: MapView): boolean => view.zoom > 1.001;
