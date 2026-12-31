// The Hall of Heroes' attic: the long loft between its rafters, reached by the hall's ladder and a hatch in its boards
// (data/ladders.ts), a round window in its front gable over the square.
import type { House } from '../houses';
import { HALL_LADDER, HATCH } from '../ladders';

declare module '../houses' {
  interface RoomIds { attic: true }
}

/** the round window in the front gable: its middle's height and its radius (m), and its two shutters inside */
export const ROUND_WINDOW = { y: 1.44, r: 0.6 };

/** Odo's den at the far end: the partition's line and half its gap (m), the wardrobe shoved across it and how far it
 *  turns on its west foot as it's pushed aside (rad), and his father's chest with the horn on it */
export const DEN = { wall: -3.35, gap: 0.62, wardrobe: { w: 1.36, h: 1.78, d: 0.5 }, turns: 1.42, chest: { x: 0.12, z: -5.25 } };

/** where the window's light is given back from (the attic's frame), and how strong: over the roof down on the boards, the
 *  room then the den, and under the boards up at the slopes, so all of it is lit from well off. (Hung under the ridge,
 *  each burned a spot on the boards over it like a bulb, and the hats under it white) */
export const BOUNCES = [[0, 4.4, 2.6, 26], [0, 4.4, -0.8, 34], [0, 4.4, -4.4, 34], [0, -3, -1, 26]] as const;

export const HOUSE: House = {
  id: 'attic', name: 'Hall Attic', half: [3.2, 6], high: 2.64, later: true,
  inside: { x: HATCH.x, z: HATCH.z - 0.26, facing: Math.PI },
  way: { x: HALL_LADDER.x, z: HALL_LADDER.z, facing: 0 },
  out: { name: 'Hall ladder', verb: 'Climb down', at: [HATCH.x, HATCH.z + HATCH.back / 2], stand: [HATCH.x, HATCH.z - 0.26] },
  objects: ([, lz]) => [
    // (from the boards before the window, clear of the hatch on its east)
    { id: 'atticShutters', use: 'shutters', at: [0, lz - 0.2], reach: 1.7, stand: [-0.2, lz - 1.05], label: 2.05, tall: 2.1,
      name: 'Shutters', verb: 'Throw open' },
    { id: 'atticWardrobe', use: 'wardrobe', at: [0.42, DEN.wall + 0.3], reach: 1.5, stand: [0.42, DEN.wall + 1.02], label: 1.5, tall: 1.8,
      name: 'Wardrobe', verb: 'Push aside' },
    { id: 'atticCloth', use: 'hornCloth', at: [DEN.chest.x, DEN.chest.z], reach: 1.5, stand: [DEN.chest.x + 0.1, DEN.chest.z + 0.98], label: 1.05, tall: 0.9,
      name: 'Something under a cloth', verb: 'Call Odo over' },
  ],
};
