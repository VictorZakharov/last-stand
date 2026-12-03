// The player's own house (its room built by world/houses/home.ts): the empty cottage across the crypt's road from the
// tavern, made the save slot's house (from Victor's review of #1076: "the empty house across the tavern... the
// player's own house", its curios placed there and the stash moved in). Every hero of the slot shares it; each player
// who goes in is in a copy of his own, alone, a partner's never shown (game/home.ts). Read by data/houses.ts with every
// other house's file in this folder.
import type { House } from '../houses';
import { arrangeObject } from '../decor';

declare module '../houses' {
  interface RoomIds { home: true }
}

/** the stash's chest against the back wall's middle, facing the door (the room's frame; rad about y: 0 faces +z) and
 *  where its user stands, before it */
export const HOME_CHEST = { x: 0, z: -3.05, facing: 0, stand: [0, -1.75] as [number, number] };

export const HOUSE: House = {
  // (the cottage on the crypt's road, across it from the tavern's door; as the house of records inside, so its
  // furniture holds the curios as that room's did)
  id: 'home', cottage: 7, name: 'Your House', half: [4.6, 3.6], high: 3.3,
  objects: () => [
    // (the stash's chest, moved in from the hall's porch: from the review, "the stash moves into the house")
    { id: 'chest', use: 'stash', at: [HOME_CHEST.x, HOME_CHEST.z], reach: 2.0, stand: HOME_CHEST.stand, label: 0.75,
      tall: 1.2, name: 'Stash', verb: 'Open the stash' },
    // (the curios lectern at the west wall by the door: where the curios bought stand is arranged, data/decor.ts)
    arrangeObject(),
  ],
};
