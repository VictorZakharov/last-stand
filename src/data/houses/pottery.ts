// Kiln End, home to nessa and bram. Leave the rear wall free for the hearth.
import type { House } from '../houses';

declare module '../houses' {
  interface RoomIds { pottery: true }
}

export const HOUSE: House = {
  id: 'pottery', cottage: 6, name: 'Kiln End', half: [4.45, 3.65], high: 3.45, door: 'studded',
  windows: [{ side: 'east', x: 0, low: 1.18, high: 2.35 }, { side: 'west', x: 0, low: 1.2, high: 2.35 }],
};
