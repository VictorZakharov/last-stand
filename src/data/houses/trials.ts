// The stone chamber under the ruins behind the hall of heroes (its cavern built by world/houses/trials.ts, the way down
// the sunken stair in the ruins, data/places/ruins.ts): a room as a house's is, under no cottage, so its way in is the
// stair's (`way`) and its way out the tunnel back up. What stands in it to use: the Waking Stone at its middle, which
// shows the class's trial (game/trialsQuest.ts, ui/screens/trials). Read by data/houses.ts with every other house's
// file in this folder.
import type { House } from '../houses';
import { CAMERA } from '../balance';
import { CHAMBER, CRACK } from '../sunkenTrials';

declare module '../houses' {
  interface RoomIds { trials: true }
}

/** where the stone stands in the chamber's frame (x across, z back(-) to the way out(+)), how high its middle floats
 *  over the floor and how high its top reaches (m) */
export const STONE = { x: 0, z: -2, float: 3.1, high: 4.9 };

/** where he comes down into the tunnel behind the chamber's front rock (world/trials/shape.ts' `TUNNEL`), facing along
 *  it to its bend (rad about y: π/2 faces +x), so the chamber is out of sight till he walks out of its mouth; and where
 *  the way up stands (on the stair he came down, its middle where he may climb, so it's in reach from its foot to as
 *  far up as he goes: world/trials/shape.ts' `UP_STAIR`) and he stands to use it */
export const ARRIVE = { x: -4.4, z: 22, facing: Math.PI / 2 };
export const CLIMB = { at: [-7.45, 22] as [number, number], stand: [-6.4, 22] as [number, number] };

export const HOUSE: House = {
  // (an island of rock in a vast cavern, its edges dropping to water far below, the roof lost high in the dark: from
  // Kenneth, "cave wayyyy too small, and it should be like an island ish thing, around it are crevices/cliff off into
  // some water wayyyy down, and ceiling should be a lot higher"; `half` is the island's reach, the cavern far wider)
  id: 'trials', name: CHAMBER.name, half: [16, 15], high: 46,
  // (it starts out wide, the island seen, and the wheel and a pinch take it in as close as anywhere: held from 0.75 in,
  // the zoom came in at its closest and the wheel did nothing toward him, from play: "cannot zoom in the camera in top
  // down"; and out no further than the cavern fills the frame: out to 1.3 the eye rose over the walls' top, 31 m, and
  // the frame showed the void round them and their outsides, "when zoomed out too far, seeing junk", `lab trialzoom`)
  zoom: { least: CAMERA.minZoom, most: 0.85, start: 0.75 },
  way: { x: CRACK.x, z: CRACK.z, facing: CRACK.facing },
  out: { name: 'Way up', verb: 'Ascend', at: CLIMB.at, stand: CLIMB.stand },
  inside: ARRIVE,
  objects: () => [
    { id: 'trialStone', use: 'trialStone', at: [STONE.x, STONE.z], reach: 3.6, stand: [STONE.x, STONE.z + 3.1],
      label: STONE.high + 0.5, tall: STONE.high, name: CHAMBER.stoneName, verb: CHAMBER.stoneVerb },
  ],
};
