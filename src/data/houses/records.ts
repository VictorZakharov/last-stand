// The house of records, the player's house (its room built by world/houses/records.ts): its cottage, its room's size
// and what stands in it to use. His trophies, his records and the Chronicle are in this room; his living room, with his
// curios, his stash and his loft, is behind it, one room with it, open wall to wall (data/houses/home.ts). Named his on
// its door. Read by data/houses.ts with every other house's file in this folder.
import type { House } from '../houses';

declare module '../village' {
  interface VillageUses { delivery: true; deliveryBook: true }
}

// Inside the entrance's existing keep-clear area, beside the centre aisle.
// Local Hall coordinates, shifted once with the room and its village objects.
export const HOME_DELIVERY = { x: -.925, z: .98, scale: .78 };

declare module '../houses' {
  interface RoomIds { records: true }
}

/**
 * The places the house of records shows trophies at (each kind's in the order a trophy takes them where its data names
 * none; world/houses/records.ts says where each stands): four shields down the side walls' back halves, the two inner first,
 * then the two outer; six stands in the trophy cabinet against the east wall, two a shelf, its middle shelf first.
 * Every place is built whether a trophy takes it or not, as a mount or a stand waiting. The bosses to come take theirs
 * by name (`TrophyDef.place`): the Rootmother `wall-outer-left`, the Stag of Ash `wall-outer-right`, the Ossuary
 * Cantor `shelf-top-left`, its Bell-Warden `shelf-low-left`, Lunaveil `shelf-middle-right`.
 */
export const TROPHY_PLACES = {
  wall: ['wall-inner-left', 'wall-inner-right', 'wall-outer-left', 'wall-outer-right'],
  cabinet: ['shelf-middle-left', 'shelf-middle-right', 'shelf-top-left', 'shelf-top-right', 'shelf-low-left',
    'shelf-low-right'],
} as const;

/** where the great ledger's lectern stands (x, z), its back to the west wall under the board of bests, its reader
 *  facing the wall from the room (`stand`), and how far it's used from: on the rug in the room's middle it stood in the
 *  way, "this should be stowed to the side, does not make sense to have in the middle" (from Kenneth's review of the
 *  one room); in the middle of the room before, it took the living room's door's prompt (his review of #1076) */
export const LEDGER = { x: -4.05, z: 0.1, reach: 1.6, stand: [-2.8, 0.1] as const };

/** where the war table stands (x, z), on its rug across the opening into the living room, about half in each room (the
 *  rooms' walls 0.6 m apart there, `BETWEEN_ROOMS`), its near side toward the door; where its user stands, before its
 *  near side's ledge, and how far it's used from (#995: from Kenneth's review, "place war table at house -- Homestead,
 *  in middle somwhere"; then "move the table and carpet a bit to the right, so its in the middle of the two room
 *  sections", and asked, "Straddle the opening: half in the Hall, half in the living room"; then, the Hall to the right
 *  in his view, "You are very close at where I want the table, move it a bit to the right still, somewhere, small
 *  amount please": 0.4 m further into the Hall) */
export const WAR_TABLE_AT = { x: 0, z: -3.5, reach: 1.9, stand: [0, -2.3] as const };

/** Offset on the far ledge, and where the hero stands facing +z to grasp the nearest post. */
export const HOURGLASS = { x: -0.76, z: -0.615 };
const glassX = WAR_TABLE_AT.x + HOURGLASS.x, glassZ = WAR_TABLE_AT.z + HOURGLASS.z;

export const HOUSE: House = {
  // (the cottage nearest the notice board, beside the Thornwood's road: from play, its pick)
  id: 'records', cottage: 0, name: 'Homestead', roomName: 'Hall of Records', half: [4.6, 3.6], high: 3.3,
  // (what it keeps is kept: studded and locked)
  door: 'studded',
  objects: ([rx, rz]) => [
    // Approach the existing open book from the end of the desk, clear of the stool.
    { id: 'deliveryBook', use: 'deliveryBook', at: [rx - .65, 0], reach: 1.65,
      stand: [rx - 1.35, 1.06], floor: 0, label: 1.18, tall: .94,
      name: 'Delivery book', verb: 'Read deliveries', away: () => true },
    { id: 'odoDelivery', use: 'delivery', at: [HOME_DELIVERY.x, HOME_DELIVERY.z], reach: 1.12,
      stand: [HOME_DELIVERY.x + 1, HOME_DELIVERY.z], floor: 0, label: 1.12, tall: .75,
      name: 'Furniture delivery', verb: 'Collect furniture', away: () => true },
    // (the great ledger on its lectern against the west wall, under the board of bests)
    { id: 'ledger', use: 'records', at: [LEDGER.x, LEDGER.z], reach: LEDGER.reach, stand: [...LEDGER.stand], label: 1.45, tall: 1.6,
      name: 'Great Ledger', verb: 'Read the records' },
    // (the Chronicle's own lectern, at home here: the save slots, as the one on the hall's porch)
    { id: 'roomChronicle', use: 'chronicle', at: [-rx + 0.9, rz - 1.6], reach: 1.7, stand: [-rx + 2.0, rz - 1.6],
      label: 1.5, tall: 1.6, name: 'Chronicle', verb: 'Save slots' },
    { id: 'hourglass', use: 'hourglass', at: [glassX, glassZ], reach: 0.74, stand: [glassX, glassZ - 0.60],
      label: 1.36, tall: 1.2, name: 'Brass Hourglass', verb: 'Flip hourglass' },
    // (the war table in the room's middle: the trials and the custom battles, game/warTable.ts)
    { id: 'warTable', use: 'warTable', at: [WAR_TABLE_AT.x, WAR_TABLE_AT.z], reach: WAR_TABLE_AT.reach,
      stand: [...WAR_TABLE_AT.stand], label: 1.25, tall: 1.1, name: 'War Table', verb: 'Plan a battle' },
  ],
};
