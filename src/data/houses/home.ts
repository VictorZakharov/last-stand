// The player's living room (its room built by world/houses/home.ts): his curios, his stash and the loft he sleeps in,
// in a wing behind the house of records, one room with the records room, open wall to wall (`within`: from
// Kenneth, "House of records should now be personal house instead, keep trophies there, everything, stats, do the
// loft thing too", "maybe have a separate room for records... same building, expand it a bit"; the cottage across
// from the tavern it stood in before is empty again). Every hero of the slot shares it. In co-op only invited
// visitors share the owner's scene (game/home.ts). Read by data/houses.ts with every other house's
// file in this folder.
import { boardObject } from '../../chess/villagers';
import type { House } from '../houses';
import { birds, CATALOGUE, mechanismIds, mechanisms } from '../../furniture/data/joinery';
import { arrangeObject, displaySpotObjects, HOME_LOFT } from '../decor';

declare module '../houses' {
  interface RoomIds { home: true }
}

/** the stash's chest in the nook under the loft, at its front, its west end 0.03 m off the loft's west front post (x -0.52, 0.14 wide: from Kenneth, of its end through it, "it goes through a wood beam on the left"), leaving 0.4 m to the east one (the gap the walk planner needs is the nook's front, between the east posts), facing the door (the room's
 *  frame; rad about y: 0 faces +z), and where its user stands, before it out in the room (its back 1.68 m off the
 *  wall, its front a little out past the loft's edge: a body walks behind it under the loft, the walk planner's margin
 *  with it and a cell of its grid to spare, wherever the grid's rows fall) */
export const HOME_CHEST = { x: 0.23, z: -1.55, facing: 0, stand: [0.23, -0.6] as [number, number] };
/** the chest's size as it is built (world/village.ts `buildChest`: width, depth, height of its box, with its iron bands out
 *  a hair past its sides) and how far its open lid reaches past them (m): back over its hinge and up, the lid swung 1.4 rad.
 *  `lab loft` holds this whole box off every post and beam of the loft (`stashClear`: from Kenneth, twice, of its end through the
 *  wood beam on its left, "Again FIX"). */
/** the Wordwatch table's middle, out on the open floor between the stair and the hearth's desk, its eight chairs
 *  (1.09 m out) clear of the stair's east side, the desk's stool and the stash's chest (world/homeWordwatch.ts) */
export const HOME_WORDWATCH = { x: 1.3, z: 1.2 };
export const HOME_CHEST_BOX = { w: 1.15 + 0.04, d: 0.7 + 0.04, h: 0.55, lidBack: 0.4, lidUp: 0.8 };

/**
 * The loft along the back wall (world/homeLoft.ts; from Kenneth: "looks like the interior of all the other village
 * houses", "Let's do a loft, but exterior has to reflect it too"), all in the room's frame (m): its floor's top, its
 * front edge (z), and its railing's height over its floor. Its stair comes down from its front edge into the room,
 * west of the stash's nook: its sides (x; the west one the loft's west edge too, it runs east to the east wall and back
 * to the back wall), its foot (z) and how many steps (each `top / steps` up and `(foot - front) / steps` along). The
 * stair is 1.5 m wide, as the doorway into the room was before it opened wall to wall (at 1.1 m a mage's staff met its
 * rails, from Victor's review of #1076: "stairs need to be wider, same like door"), its east side moved 0.3 m east, and stands 1.6 m clear of the
 * round table against the west wall: a body walks between them, and the walk planner finds the way, its margin to spare (Victor's review: "this area should be walkable").
 */
export const LOFT = {
  top: HOME_LOFT.top, front: HOME_LOFT.front, rail: 0.95,
  stair: { x0: -2.1, x1: -0.6, foot: 1.5, steps: 12 },
};

export const HOUSE: House = {
  // (the wing behind the house of records, data/village.ts `COTTAGES`' last, a storey and a half for the loft as its
  // walls outside are, `Cottage.loft`; its furniture holds the curios as the records room's did when they stood there)
  id: 'home', cottage: 8, name: 'Homestead', half: [4.6, 3.6], high: 5.2, within: 'records', roomName: 'Living Room',
  // (its door, into the records room, the house's own: studded as its front door)
  door: 'studded',
  // (the loft's two gable windows, one at each end over its floor, as the cottage's gables have them outside; back
  // toward the loft's middle and up, clear of the trophy bookcase's top under the west one and of the bed's headboard
  // under the east; and one in the back wall over the washstand, as the cottage's back has it at the loft's height);
  // under the loft two in the back wall, the house's outside, one over the window seat and one west of the stash's
  // chest, clear of the pewter shelf between (none in its front, the wall it shares with the Hall of Records: from
  // Kenneth's review of #1076, "Just have those windows in the back instead")
  windows: [
    { side: 'west', x: 2.95, low: 3.45, high: 4.15 }, { side: 'east', x: -2.95, low: 3.45, high: 4.15 },
    { side: 'back', x: -0.1, low: 3.25, high: 3.95 },
    { side: 'back', x: -1.25, low: 1.1, high: 1.95 }, { side: 'back', x: 2.65, low: 1.1, high: 1.95 },
  ],
  objects: () => [
    boardObject('home'),
    ...mechanismIds.map(id => ({
      id, use: 'wind' as const, at: [0, 0] as [number, number], stand: [0, CATALOGUE[id].d / 2 + .72] as [number, number],
      reach: CATALOGUE[id].d / 2 + 1.12, floor: 0, label: mechanisms[id].tall + .06, tall: mechanisms[id].tall,
      name: CATALOGUE[id].name, verb: mechanisms[id].verb, away: () => true,
    })),
    ...[...birds, 'lantern' as const].map(id => ({
      id, use: 'flight' as const, at: [0, 0] as [number, number], stand: [0, 1.6] as [number, number],
      reach: 2.1, floor: 0, label: 1.74, tall: 1.7, name: CATALOGUE[id].name,
      verb: id === 'lantern' ? 'Release fireflies' : 'Call bird', away: () => true,
    })),
    { id: 'homeStill', use: 'still', at: [0, 0], reach: 1.45, stand: [-.13, .91], floor: 0, label: 1.47,
      tall: 1.42, name: 'Copper still', verb: 'Draw a cup', away: () => true },
    { id: 'homeWordwatch', use: 'wordwatch', at: [HOME_WORDWATCH.x, HOME_WORDWATCH.z],
      stand: [HOME_WORDWATCH.x, HOME_WORDWATCH.z + 1.6], reach: 1.9, floor: 0, label: 1.05, tall: .82,
      name: 'Wordwatch', verb: 'Play cards' },
    // (the stash's chest, moved in from the hall's porch: from the review, "the stash moves into the house")
    { id: 'chest', use: 'stash', at: [HOME_CHEST.x, HOME_CHEST.z], reach: 2.0, stand: HOME_CHEST.stand, label: 0.75,
      tall: 1.2, floor: 0, name: 'Stash', verb: 'Open the stash' },
    // (the curios lectern at the west wall by the door: where the curios bought stand is arranged, data/decor.ts)
    arrangeObject(),
    // (each display spot, its curio inspected or one placed there: ui/screens/curioSpot)
    ...displaySpotObjects(),
  ],
};
