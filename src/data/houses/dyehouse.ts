// Madder House, home to mara and pip. Leave the rear wall free for the hearth.
import type { House } from '../houses';

declare module '../houses' {
  interface RoomIds { dyehouse: true }
}

export const HOUSE: House = {
  id: 'dyehouse', cottage: 1, name: 'Madder House', half: [4.4, 3.55], high: 3.45, door: 'panelled',
  windows: [{ side: 'east', x: 0, low: 1.18, high: 2.35 }, { side: 'west', x: 0, low: 1.2, high: 2.35 }],
};
