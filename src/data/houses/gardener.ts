// Linnet Vale and Hob Fenner live in the farmhouse by the washing line, across the river from the mill.
import type { House } from '../houses';

declare module '../houses' {
  interface RoomIds { gardener: true }
}

export const HOUSE: House = {
  id: 'gardener', cottage: 1, name: 'Gardener’s Cottage', half: [4.35, 3.6], high: 3.45, door: 'strapped',
  windows: [{ side: 'east', x: 0, low: 1.2, high: 2.35 }, { side: 'west', x: 0, low: 1.2, high: 2.35 }],
};
