// The swords' way from the forge to Odo's shop (world/swordPickup.ts): where the crate is packed, where the donkey stands
// between times, the ways it and Odo go, all in the village's frame (x, z in m; yaw in rad about y, 0 facing +z).
import { CAMPFIRE, COTTAGES, type Spot } from './village';
import { deliveryLane } from './deliveryLane';

export interface Place { x: number; z: number; yaw: number }

/** The swords' crate (m): its length, width and height, its boards' thickness, and how high its ropes' grips are. */
export const CRATE = { long: 1.12, wide: 0.42, high: 0.34, board: 0.02, grip: 0.235 };
/** Each of the two trestles it's packed on: how far either side of its middle they stand, along it (m), a beam's length
 *  across it and its thickness, and how far its feet spread. */
export const TRESTLE_STAND = { apart: 0.36, long: 0.5, beam: 0.075, foot: { along: 0.23, out: 0.17 } };

/** the crate on its trestles, off the sword rack's outer end: its middle, its length's way, how high it stands on them */
export const TRESTLES: Place & { high: number } = { x: 12.81, z: -18.38, yaw: -0.7, high: 0.6 };
/** the empty crates kept for the next loads, one on another by the forge's far corner: the lowest's middle */
export const STACK: Place = { x: 11.89, z: -19.83, yaw: -0.35 };
/** the smith's way to them from the donkey's head: down beside the cart, round its tail, and in between the trestles' far
 *  end and the hay crib */
export const SPARE_WAY: readonly Spot[] = [[14.13, -15.61], [13.23, -16.69], [11.89, -17.55], [11.88, -18.40]];
/** the donkey as it waits, its saddle over this: on the forge's left, its nose to the road, the cart's tail to the crate */
export const WAITS: Place = { x: 12.62, z: -13.71, yaw: -0.1 };

/** where Odo and the smith stand to talk, each facing the other */
export const MEETS: { odo: Place; smith: Place } = {
  odo: { x: 14.25, z: -16.25, yaw: 2.68 }, smith: { x: 14.72, z: -17.19, yaw: -0.464 },
};

const east = COTTAGES[3].x > 0;
const lane = deliveryLane(COTTAGES[3], CAMPFIRE);
// Join each spoke head-on, then turn round the fountain inside the paving.
// Cutting straight across either lip pulled the trailing wheel onto the lawn.
const square: Spot[] = [
  [9.8, -2.1], [7.3, -1.32], [5.6, -1.7], [3.55, -3.6], [1.4, -4.7],
  [-1.2, -4.8], [-3.6, -3.9], [-4.95, -0.25], [-6.78, 1.44], [-10.6, 2.2],
];

/** out of the forge's yard east of its lamp, by the road, round the fountain's far side, down the west road, off it by the
 *  campfire, and round before the shop to stand with the cart's tail to its door */
export const TO_SHOP: readonly Spot[] = east ? [
  [12.62, -13.71], [12.8, -12.2], [13.8, -9.6], [16, -7.9], [18.1, -7.6], ...lane.arrive,
] : [
  [12.62, -13.71], [12.8, -12.2], [13.8, -9.6], [14.4, -6.9], [13.3, -4.2], ...square, ...lane.arrive,
];
/** home from it by the west road and fountain, up past the forge and round to the left */
export const HOME: readonly Spot[] = east ? [
  ...lane.leave, [16.5, -10.8], [16.2, -13.4], [14.9, -14.9], [13.3, -14.6], [12.7, -13.2], [12.45, -12.0], [12.35, -11.02],
] : [
  ...lane.leave, ...square.slice().reverse(), [12.2, -2.6], [14.8, -4.6], [16.2, -7.6], [16.5, -10.8],
  [16.2, -13.4], [14.9, -14.9], [13.3, -14.6], [12.7, -13.2], [12.45, -12.0], [12.35, -11.02],
];
/** how far it backs at the end of it, into its place (m) */
export const BACKS = 2.7;

/** Odo from his shop's foot to the donkey's head */
export const ODO_COMES: readonly Spot[] = east ? [
  ...lane.walk, [18.2, -7.6], [16, -7.9], [14.2, -9.4], [13.75, -11.9],
] : [
  ...lane.walk, [-11.4, 2.7], [-7.2, 0.4], [-5.0, -2.6], [-2.2, -4.5], [1.2, -4.8], [4.8, -3.8], [8.8, -2.3], [12.4, -2.6], [14.2, -5.4], [14.2, -9.4], [13.75, -11.9],
];
/** and from there up to the smith */
export const ODO_NEARS: readonly Spot[] = [[13.95, -13.2], [14.2, -14.8]];

/** the donkey's hay (world/donkeyHay.ts): its crib by the forge's far corner, and where the smith stands to it; his way
 *  there from his fire, and on from it to the donkey's head; how far before its saddle's middle it's set and how far off
 *  that he stands (m); where he's back at his work; after which swords he brings it, and how long each is to last (s: the
 *  one hung last but one is gone as the donkey sets off with the load); and what he says */
export const HAY = {
  crib: { x: 10.16, z: -17.05, yaw: 0.12, half: [0.36, 0.46], high: 0.44 } as const,
  stands: { x: 11.03, z: -17.0, yaw: -Math.PI / 2 } as Place,
  way: [[14.75, -17.7], [14.1, -16.75], [12.6, -16.95]] as readonly Spot[], along: [[11.23, -16.2], [11.6, -14.2]] as readonly Spot[],
  ahead: 0.88, off: 0.55, back: { x: 15.05, z: -18.05, yaw: 2.6 } as Place,
  lasts: { 2: 385, 5: 300 } as Partial<Record<number, number>>, says: ['There you go, lass.', 'Eat up, old girl.', 'Don’t rush it.'],
} as const;

/** Leave the wheel tracks to the Wayfarer's Arch free of street furniture.
 * The return swings wide to let the cart back into the forge yard. */
export const ARCH_LANE: Spot[] = [[12.58, -12.1], [13.36, -9.35], [13.28, -6.2], [11.45, -3.4],
  [10.3, -1.6], [9.74, 0.3], [9.85, 1.91], [10.86, 3], [12.36, 3]];
export const ARCH_RETURN: Spot[] = [[15.5, -11.45], [15.33, -13.68], [14.35, -14.5],
  [13.2, -14.56], [12.73, -13.86], [12.39, -11.2]];

/** the grass its wheels and hooves have worn, off the roads: the way there and back, its own place by the forge, the
 *  ground before the shop's door; each a line, how wide (m), and how much is left of it */
export const WORN: readonly { along: readonly Spot[]; wide: number; left: number }[] = [
  { along: ARCH_LANE, wide: 2.9, left: 0.16 }, { along: ARCH_RETURN, wide: 3.2, left: 0.19 },
  // Both wheels follow inside the donkey's turns. Wear one broad dirt lane at
  // the forge and shop, including the joins to the cobbles, with soft shoulders.
  ...[TO_SHOP.slice(0, 6), TO_SHOP.slice(-lane.arrive.length - 1), HOME.slice(-10)].flatMap((along) => [
    { along, wide: 3.3, left: 0.42 }, { along, wide: 2.6, left: 0 },
  ]),
  { along: lane.leave, wide: 3.6, left: 0.42 }, { along: lane.leave, wide: 3.1, left: 0 },
  // The inside wheel cuts the final corner at each unloading spot.
  { along: [lane.arrive.at(-5)!, lane.arrive.at(-2)!], wide: 2.4, left: 0 },
  { along: [HOME.at(-7)!, HOME.at(-4)!], wide: 2.4, left: 0 },
  { along: [[12.95, -17.0], [12.35, -11.6]], wide: 2.9, left: 0.45 }, { along: [[12.9, -16.6], [12.4, -12.4]], wide: 2.1, left: 0 },
  { along: [[13.9, -17.4], [14.4, -15.6]], wide: 1.8, left: 0.35 }, { along: [[11.0, -17.0], [11.8, -16.9]], wide: 1.5, left: 0.3 },
  { along: [lane.walk[0], lane.leave[0]], wide: 1.8, left: 0.35 },
];

/** in Odo's shop (its room's own frame: x across, z to its door): the crate's way in from before the door, to where it's
 *  set down; where the two say goodbye; the smith's way out; and where Odo's sword rack hangs on the west wall */
export const CARRIED_IN: readonly Spot[] = [[0, 3.1], [-0.35, 2.55], [-1.1, 2.2], [-2.0, 1.95], [-2.65, 1.35], [-2.85, 0.4]];
export const GOODBYE: { odo: Place; smith: Place } = { odo: { x: -1.95, z: 0.32, yaw: 0 }, smith: { x: -1.95, z: 1.36, yaw: Math.PI } };
export const OUT_AGAIN: readonly Spot[] = [[-1.55, 2.05], [-0.7, 2.45], [0, 3.2]];
export const SHOP_RACK = { x: -4.6, z: -2.02, low: 0.92, gap: 0.165, slots: 6 };
