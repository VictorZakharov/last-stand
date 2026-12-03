// The stone chamber under the ruins behind the hall of heroes (its cavern built by world/houses/trials.ts, the way down
// the crack between the ruins, data/places/ruins.ts): a room as a house's is, under no cottage, so its way in is the
// crack's (`way`) and its way out the tunnel back up. What stands in it to use: the Waking Stone at its middle, which
// shows the class's trial (game/trialsQuest.ts, ui/screens/trials). Read by data/houses.ts with every other house's
// file in this folder.
import type { House } from '../houses';
import { CHAMBER, CRACK } from '../trials';

declare module '../houses' {
  interface RoomIds { trials: true }
}

/** where the stone stands in the chamber's frame (x across, z back(-) to the way out(+)), and its height (m) */
export const STONE = { x: 0, z: -1.2, high: 4.2 };

export const HOUSE: House = {
  // (a cavern far larger than any house's room, and tall: from Kenneth, "very large, tall and wide, darkish")
  id: 'trials', name: CHAMBER.name, half: [13, 11], high: 15, zoom: { least: 0.75, most: 1.05 },
  way: { x: CRACK.x, z: CRACK.z, facing: CRACK.facing },
  out: { name: 'Way up', verb: 'Climb out' },
  objects: () => [
    { id: 'trialStone', use: 'trialStone', at: [STONE.x, STONE.z], reach: 3.4, stand: [STONE.x, STONE.z + 2.9],
      label: STONE.high + 0.5, tall: STONE.high, name: CHAMBER.stoneName, verb: CHAMBER.stoneVerb },
  ],
};
