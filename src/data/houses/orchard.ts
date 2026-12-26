// Pippin House, home to orrin and lark. Leave the rear wall free for the hearth.
import type { House } from '../houses';

declare module '../houses' {
  interface RoomIds { orchard: true }
}

export const HOUSE: House = {
  id: 'orchard', cottage: 7, name: 'Pippin House', half: [4.6, 3.7], high: 3.45, door: 'strapped',
  windows: [{ side: 'east', x: 0, low: 1.18, high: 2.35 }, { side: 'west', x: 0, low: 1.2, high: 2.35 }],
};
