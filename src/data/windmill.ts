// The farm's windmill (its build: world/places/windmill.ts; its inside: data/houses/mill.ts; the maps draw it from here).

/** Where it stands and the way its sails face (its sails' shaft along +z of its own), its tower's radii at its foot and
 *  its top, its height and its cap's (m). */
export const MILL = { x: -49.6, z: -3.6, facing: 1.25, foot: 2.05, top: 1.5, high: 6.1, cap: 2.1 };
/** how far out from its middle the face of its door is (m), under the sails' shaft */
export const MILL_DOOR = 2.12;
/** the sails: how long and wide, how far up the stock their cloth starts, their shaft's height, how far before the
 *  tower's middle they turn (m), how much they lean back and how fast they go (rad, rad/s) */
export const SAILS = { long: 4.05, wide: 0.98, from: 0.75, hub: 6.55, out: 2.3, lean: 0.12, speed: 0.55 };
