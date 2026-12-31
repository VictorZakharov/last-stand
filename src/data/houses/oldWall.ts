// The night the old wall fell, as Odo remembers it (Odo's quest, game/atticQuest.ts): a stage for its film alone
// (game/hornFilm.ts), built as the film first needs it and reached from the attic, never walked into.
import type { House } from '../houses';

declare module '../houses' {
  interface RoomIds { oldWall: true }
}

export const HOUSE: House = {
  id: 'oldWall', name: 'The Old Wall', half: [40, 60], high: 40, from: 'attic', later: true,
  inside: { x: 0, z: 9, facing: Math.PI },
  out: { name: 'The attic', verb: 'Go back', at: [0, 58], stand: [0, 57] },
};
