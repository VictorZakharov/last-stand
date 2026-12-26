// Linnet and Hob share the cottage by the mill with Fenn and Ena. Leave the rear wall free for the hearth.
import type { House } from '../houses';

declare module '../houses' {
  interface RoomIds { apiary: true }
}

export const HOUSE: House = {
  id: 'apiary', cottage: 2, name: 'Gardener’s Cottage', half: [4.1, 3.4], high: 3.45, door: 'grilled',
  windows: [{ side: 'east', x: 0, low: 1.18, high: 2.35 }, { side: 'west', x: 0, low: 1.2, high: 2.35 }],
};
