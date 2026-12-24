// The castle studio's cameras (tools/castle): each a place it stands, what it looks at (m, the ward's frame) and its
// field of view. `top` ones stand where the game's top view does, so the south wall is cut away as it is in play.
import { CAMERA } from '../../src/data/balance';
import { PLACES } from '../../src/data/castle';
import { KEEP_PLACES } from '../../src/data/castleKeep';

export interface View { from: [number, number, number]; to: [number, number, number]; fov: number; top?: boolean }

/** The game's top view of (x, z) at `zoom`. */
function top(x: number, z: number, zoom: number): View {
  const distance = CAMERA.distance * zoom;
  const pitch = CAMERA.pitch;
  return {
    from: [x, Math.sin(pitch) * distance, z + Math.cos(pitch) * distance], to: [x, 0.9, z], fov: CAMERA.fov, top: true,
  };
}

/** A view of `at` from `off` it, at a face's height. */
const near = ([x, z]: readonly [number, number], off: [number, number, number], look = 1.1, fov = 40): View => ({
  from: [x + off[0], off[1], z + off[2]], to: [x, look, z], fov,
});

export const VIEWS: Record<string, View> = {
  // sorted
  anvil: near(PLACES.anvil, [3.6, 2.3, 2.4]),
  arch: { from: [-9.4, 2.4, 6.4], to: [-16.9, 1.6, 2.9], fov: 48 },
  arrive: { from: [-17.6, 2.7, 3.9], to: [0, 2.6, -3], fov: 62 },
  east: { from: [2, 5, 3], to: [16, 1.2, -1], fov: 55 },
  fire: near(PLACES.fire, [3.4, 2.4, 4.2]),
  gate: { from: [-1.6, 2.2, 10.4], to: [0.2, 2.4, 19], fov: 58 },
  keep: { from: [0, 4.2, 9], to: [0, 6.8, -17], fov: 62 },
  kitchen: near(PLACES.cauldron, [-4.2, 3, 3.4]),
  mews: near(PLACES.mews, [-3.4, 2.2, 3]),
  over: { from: [16, 26, 38], to: [0, 0, -3], fov: 45 },
  sand: near(PLACES.sand, [6.2, 3.4, 3.2]),
  stable: { from: [8.6, 2.2, 0.6], to: [14.5, 1.3, -1.6], fov: 55 },
  table: near(PLACES.table, [3.6, 2.6, 3.6]),
  top: top(0, 2, 1),
  topfar: top(0, 0, 1.15),
  topnear: top(-9, 6, 0.6),
  well: near(PLACES.well, [3.4, 2.4, 3.4]),
  west: { from: [-3, 5, 3], to: [-17, 1.2, -4], fov: 55 },
};

/** The keep's inside. */
export const KEEP_VIEWS: Record<string, View> = {
  // sorted
  armoury: { from: [-7.4, 2.6, -1.2], to: [-13.4, 1.1, -9], fov: 62 },
  chamber: { from: [7.4, 2.6, -1.2], to: [13.4, 0.9, -8.6], fov: 62 },
  hall: { from: [0, 2.6, 11], to: [0, 1.9, -8], fov: 58 },
  hearth: near(KEEP_PLACES.hearth, [5.6, 1.9, 4.2]),
  hound: near(KEEP_PLACES.hound, [-1.2, 1.1, 2.6], 0.3),
  kitchen: { from: [-7.4, 2.6, 10.6], to: [-13.4, 1, 4.6], fov: 62 },
  muniments: { from: [7.4, 2.6, 11], to: [13.4, 1, 4.4], fov: 62 },
  seat: near(KEEP_PLACES.seat, [2.2, 2, 5.4], 1.6, 45),
  top: top(0, 2, 0.72),
  topeast: top(9, 0, 0.6),
  topnear: top(0, -4, 0.4),
  topwest: top(-9, 0, 0.6),
};
