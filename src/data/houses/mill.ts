// The windmill's inside (its room built by world/houses/mill.ts): its works seen turning, from the shaft the sails turn
// down to the stones. A room as a house's is, under no cottage: its way in is the tower's own door (`way`; its object is
// data/places/windmill.ts). From Kenneth: "allow to go in and see the mechanism of the windmill"; "this
// should be round inside, just like the outside suggests". Read by
// data/houses.ts with every other house's file in this folder.
import type { House } from '../houses';
import { MILL, MILL_DOOR } from '../windmill';

declare module '../houses' {
  interface RoomIds { mill: true }
}

export const HOUSE: House = {
  id: 'mill', name: 'Windmill', half: [3.3, 3.3], high: 5.8, round: true,
  door: 'strapped',
  way: { x: MILL.x + Math.sin(MILL.facing) * MILL_DOOR, z: MILL.z + Math.cos(MILL.facing) * MILL_DOOR, facing: MILL.facing },
};
