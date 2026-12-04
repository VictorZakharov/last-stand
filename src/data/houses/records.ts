// The house of records, the player's house (its room built by world/houses/records.ts): its cottage, its room's size
// and what stands in it to use. His trophies, his records and the Chronicle are in this room; his living room, with his
// curios, his stash and his loft, is behind it, through the door in its back wall (data/houses/home.ts). Named his on
// its door. Read by data/houses.ts with every other house's file in this folder.
import type { House } from '../houses';

declare module '../houses' {
  interface RoomIds { records: true }
}

/**
 * The places the house of records shows trophies at (each kind's in the order a trophy takes them where its data names
 * none; world/houses/records.ts says where each stands): four shields on the back wall, the two by the tapestry first,
 * then the two outer; six stands in the trophy cabinet against the east wall, two a shelf, its middle shelf first.
 * Every place is built whether a trophy takes it or not, as a mount or a stand waiting. The bosses to come take theirs
 * by name (`TrophyDef.place`): the Rootmother `wall-outer-left`, the Stag of Ash `wall-outer-right`, the Ossuary
 * Cantor `shelf-top-left` (its encounter's: its Bell-Warden guards are no boss of their own, and have no trophy);
 * `shelf-middle-right` waits for a boss to come.
 */
export const TROPHY_PLACES = {
  wall: ['wall-inner-left', 'wall-inner-right', 'wall-outer-left', 'wall-outer-right'],
  cabinet: ['shelf-middle-left', 'shelf-middle-right', 'shelf-top-left', 'shelf-top-right', 'shelf-low-left',
    'shelf-low-right'],
} as const;

/** where the great ledger's lectern stands (x, z), on the rug's east half: in the room's middle it stood in the way to
 *  the living room's door, and its prompt took the door's (from Kenneth's review of #1076: "Read the records" at the
 *  door), and how far it's used from (short of the door's own place) */
export const LEDGER = { x: 1.1, z: -0.9, reach: 1.6 };

export const HOUSE: House = {
  // (the cottage nearest the notice board, beside the Thornwood's road: from play, its pick)
  id: 'records', cottage: 0, name: 'Your House', roomName: 'Hall of Records', half: [4.6, 3.6], high: 3.3,
  // (what it keeps is kept: studded and locked)
  door: 'studded',
  objects: ([rx, rz]) => [
    // (the great ledger on its lectern, before the trophies, beside the way to the back door)
    { id: 'ledger', use: 'records', at: [LEDGER.x, LEDGER.z], reach: LEDGER.reach, stand: [LEDGER.x, LEDGER.z + 1.3], label: 1.45, tall: 1.6,
      name: 'Great Ledger', verb: 'Read the records' },
    // (the Chronicle's own lectern, at home here: the save slots, as the one on the hall's porch)
    { id: 'roomChronicle', use: 'chronicle', at: [-rx + 0.9, rz - 1.6], reach: 1.7, stand: [-rx + 2.0, rz - 1.6],
      label: 1.5, tall: 1.6, name: 'Chronicle', verb: 'Save slots' },
  ],
};
