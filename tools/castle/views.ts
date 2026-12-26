// The castle studio's cameras (tools/castle): each a place it stands, what it looks at (m, the ward's frame) and its
// field of view. `top` ones stand where the game's top view does, so the south wall is cut away as it is in play.
import { CAMERA } from '../../src/data/balance';
import { PLACES, WARD } from '../../src/data/castle';
import { byFountain, GARDEN, POSTERN } from '../../src/data/castleGarden';
import { KEEP_PLACES, UPPER } from '../../src/data/castleKeep';
import { LANDING } from '../../src/world/castle/sweepLine';

export interface View { from: [number, number, number]; to: [number, number, number]; fov: number; top?: boolean;
  /** seen with the hero on the upper floor */
  up?: boolean;
  /** how high he stands on the great stair, between the floors (m) */
  stands?: number }

/** The game's top view of (x, z) at `zoom`. */
function top(x: number, z: number, zoom: number, floor = 0): View {
  const distance = CAMERA.distance * zoom;
  const pitch = CAMERA.pitch;
  return {
    from: [x, floor + Math.sin(pitch) * distance, z + Math.cos(pitch) * distance],
    to: [x, floor + 0.9, z],
    fov: CAMERA.fov,
    top: true,
    up: floor > 0,
  };
}

/** A view of `at` from `off` it, at a face's height. */
const near = ([x, z]: readonly [number, number], off: [number, number, number], look = 1.1, fov = 40): View => ({
  from: [x + off[0], off[1], z + off[2]], to: [x, look, z], fov,
});

/** A view upstairs, its heights from that floor. */
const above = (from: [number, number, number], to: [number, number, number], fov = 62): View => ({
  from: [from[0], from[1] + UPPER.top, from[2]], to: [to[0], to[1] + UPPER.top, to[2]], fov, up: true,
});

export const VIEWS: Record<string, View> = {
  // sorted
  anvil: near(PLACES.anvil, [3.6, 2.3, 2.4]),
  arch: { from: [-9.4, 2.4, 6.4], to: [-16.9, 1.6, 2.9], fov: 48 },
  arrive: { from: [-14.6, 2.6, 3.6], to: [0, 2.6, -3], fov: 62 },
  east: { from: [2, 5, 3], to: [16, 1.2, -1], fov: 55 },
  fire: near(PLACES.fire, [3.4, 2.4, 4.2]),
  fountain: near(byFountain(0, 0), [4.6, 2.5, 4.2], 1.3, 50),
  garden: { from: [GARDEN.x0 + 1.4, 3.4, GARDEN.z + 0.9], to: [GARDEN.x1, 0.6, GARDEN.z - 0.6], fov: 66 },
  gardenback: { from: [GARDEN.x1 - 1.2, 3.6, GARDEN.z + 4.6], to: [GARDEN.x0, 3.4, GARDEN.z - 3], fov: 66 },
  gardener: near(byFountain(1.3, 9.4), [2.5, 1.7, -0.9], 1.1, 46),
  gardenover: { from: [GARDEN.x + 5, 25, GARDEN.z + 27], to: [GARDEN.x - 5, 0, GARDEN.z - 3], fov: 52 },
  gate: { from: [-1.6, 2.2, 10.4], to: [0.2, 2.4, 19], fov: 58 },
  keep: { from: [0, 4.2, 9], to: [0, 6.8, -17], fov: 62 },
  kitchen: near(PLACES.cauldron, [-4.2, 3, 3.4]),
  mews: near(PLACES.mews, [-3.4, 2.2, 3]),
  over: { from: [16, 26, 38], to: [0, 0, -3], fov: 45 },
  postern: { from: [12.6, 2.7, 7.6], to: [WARD.half, 1.5, POSTERN.z], fov: 52 },
  roses: near(byFountain(5.9, 0), [-3.6, 1.8, 1.6], 1.5, 55),
  butterflies: near(byFountain(5.6, 5.8), [-2.3, 1.0, -2.1], 0.75, 52),
  rotunda: near(byFountain(14.6, 0), [-5.6, 2.1, 3], 1.9, 50),
  sand: near(PLACES.sand, [6.2, 3.4, 3.2]),
  stable: { from: [8.6, 2.2, 0.6], to: [14.5, 1.3, -1.6], fov: 55 },
  table: near(PLACES.table, [3.6, 2.6, 3.6]),
  top: top(0, 2, 1),
  topfar: top(0, 0, 1.15),
  topgarden: top(GARDEN.x, GARDEN.z + 1, 1),
  topgardennear: top(GARDEN.x + 4, GARDEN.z + 7, 0.5),
  topnear: top(-9, 6, 0.6),
  well: near(PLACES.well, [3.4, 2.4, 3.4]),
  west: { from: [-3, 5, 3], to: [-17, 1.2, -4], fov: 55 },
};

/** The keep's inside. */
export const KEEP_VIEWS: Record<string, View> = {
  // sorted
  armoury: { from: [-7.4, 2.6, -1.2], to: [-13.4, 1.1, -9], fov: 62 },
  bridge: above([0, 2.4, 4.6], [0, -1.2, -9], 66),
  chamber: { from: [7.4, 2.6, -1.2], to: [13.4, 0.9, -8.6], fov: 62 },
  council: above([7.2, 2.6, -1], [13, 0.6, -8.4]),
  counciltable: above([9.3, 1.9, -4.4], [11.3, 0.9, -6.2], 45),
  door: { from: [0, 2.6, -6.6], to: [0, 3.4, 11], fov: 64 },
  flight: { from: [2.4, 2.4, -1.6], to: [-0.8, 1.7, -9.6], fov: 62 },
  firebowl: { from: [0.3, 4.6, -6.9], to: [2, 3.7, -9.7], fov: 40 },
  gallery: above([4.9, 2.1, 2.6], [4.4, 0.4, -9]),
  hall: { from: [0, 2.6, 11], to: [0, 1.9, -8], fov: 58 },
  hearth: near(KEEP_PLACES.hearth, [5.6, 1.9, 4.2]),
  hound: near(KEEP_PLACES.hound, [-1.2, 1.1, 2.6], 0.3),
  kitchen: { from: [-7.4, 2.6, 10.6], to: [-13.4, 1, 4.6], fov: 62 },
  landing: { from: [-1.2, 4.1, -9.9], to: [5, 3.9, -9.4], fov: 70, stands: LANDING },
  longroom: above([-7.3, 2.6, -1.2], [-13.5, 0.4, -8]),
  muniments: { from: [7.4, 2.6, 11], to: [13.4, 1, 4.4], fov: 62 },
  seat: { from: [1.5, 3.5, -5.4], to: [0, 2.5, -10.4], fov: 45 },
  solar: above([-7.3, 2.6, 1.4], [-13.4, 0.5, 8.2]),
  stairfoot: { from: [0, 1.7, -3], to: [0, 3, -11], fov: 74 },
  stairs: { from: [0, 3.2, 3.4], to: [0, 2.9, -10], fov: 62 },
  stars: above([7.3, 2.5, 11.2], [13.6, 0.7, 4.6]),
  top: top(0, 2, 0.72),
  topeast: top(9, 0, 0.6),
  topnear: top(0, -4, 0.4),
  topstair: { ...top(0, -9, 0.72), stands: LANDING },
  topup: top(0, 0, 0.72, UPPER.top),
  topupeast: top(10, 0, 0.6, UPPER.top),
  topupwest: top(-10, 0, 0.6, UPPER.top),
  topwest: top(-9, 0, 0.6),
};
