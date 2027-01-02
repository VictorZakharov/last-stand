import type { House } from '../houses';
import { VILLAGE_ARCH } from '../villageGrown';
import { roadX, WAGON_START } from '../wagon';

declare module '../houses' {
  interface RoomIds { wagon: true }
}

export const HOUSE: House = {
  id: 'wagon', name: 'Highwarden Road', beta: 'castle', later: true, way: VILLAGE_ARCH,
  high: 38, half: [29, 146], bounds: { x0: -29, x1: 29, z0: -16, z1: 146 }, zoom: { least: 0.25, most: 0.88, start: 0.76 },
  inside: { x: roadX(WAGON_START) + 2, z: WAGON_START, facing: Math.PI },
  walkOut: true,
};
