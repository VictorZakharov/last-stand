// The player's living room (its room built by world/houses/home.ts): his curios, his stash and the loft he sleeps in,
// in a wing behind the house of records, walked into through a door in the records room's back wall (`within`: from
// Kenneth, "House of records should now be personal house instead, keep trophies there, everything, stats, do the
// loft thing too", "maybe have a separate room for records... same building, expand it a bit"; the cottage across
// from the tavern it stood in before is empty again). Every hero of the slot shares it; each player who goes in is in
// a copy of his own, alone, a partner's never shown (game/home.ts). Read by data/houses.ts with every other house's
// file in this folder.
import type { House } from '../houses';
import { arrangeObject, displaySpotObjects, HOME_LOFT } from '../decor';

declare module '../houses' {
  interface RoomIds { home: true }
}

/** the stash's chest in the nook under the loft, at its front in the back wall's middle, facing the door (the room's
 *  frame; rad about y: 0 faces +z), and where its user stands, before it out in the room */
export const HOME_CHEST = { x: 0, z: -1.9, facing: 0, stand: [0, -0.75] as [number, number] };

/**
 * The loft along the back wall (world/homeLoft.ts; from Kenneth: "looks like the interior of all the other village
 * houses", "Let's do a loft, but exterior has to reflect it too"), all in the room's frame (m): its floor's top, its
 * front edge (z) and its west edge (x; it runs east to the east wall and back to the back wall), and its railing's
 * height over its floor. Its stair comes down from its front edge into the room, west of the stash's nook: its sides
 * (x), its foot (z) and how many steps (each `top / steps` up and `(foot - front) / steps` along). The room under
 * the eaves' slope: where it meets the back wall, and how far out from the back wall it reaches the ceiling's beams.
 */
export const LOFT = {
  top: HOME_LOFT.top, front: HOME_LOFT.front, west: -3.9, rail: 0.95,
  stair: { x0: -2.75, x1: -1.45, foot: 1.5, steps: 12 },
  eaves: { low: 3.85, out: 2.7 },
};

export const HOUSE: House = {
  // (the wing behind the house of records, data/village.ts `COTTAGES`' last, a storey and a half for the loft as its
  // walls outside are, `Cottage.loft`; its furniture holds the curios as the records room's did when they stood there)
  id: 'home', cottage: 8, name: 'Your House', half: [4.6, 3.6], high: 5.2, within: 'records', roomName: 'Living Room',
  // (its door, into the records room, the house's own: studded as its front door)
  door: 'studded',
  // (the loft's two gable windows, one at each end over its floor, as the cottage's gables have them outside; back
  // toward the loft's middle and up, clear of the trophy bookcase's top under the west one)
  windows: [{ side: 'west', x: 2.95, low: 3.05, high: 3.75 }, { side: 'east', x: -2.95, low: 3.05, high: 3.75 }],
  objects: () => [
    // (the stash's chest, moved in from the hall's porch: from the review, "the stash moves into the house")
    { id: 'chest', use: 'stash', at: [HOME_CHEST.x, HOME_CHEST.z], reach: 2.0, stand: HOME_CHEST.stand, label: 0.75,
      tall: 1.2, floor: 0, name: 'Stash', verb: 'Open the stash' },
    // (the curios lectern at the west wall by the door: where the curios bought stand is arranged, data/decor.ts)
    arrangeObject(),
    // (each display spot, its curio inspected or one placed there: ui/screens/curioSpot)
    ...displaySpotObjects(),
  ],
};
