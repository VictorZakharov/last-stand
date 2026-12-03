// The old ruins behind the hall of heroes and the crack in the rock between them (built by world/places/ruins.ts):
// the crack's object, held to go down into the stone chamber as a house's door is (`enter`, `trials`), which stays shut
// until Hollis's quest has begun (game/trialsQuest.ts's lock on the room). Read by data/village.ts with every other
// place's file in this folder.
import type { VillageObject } from '../village';
import { CRACK, CRACK_OUT } from '../trials';

/** Its object, made as data/village.ts lists every place's. */
export const place = (): VillageObject => ({
  // (stood out before its mouth, on the lawn's side)
  id: 'crack', use: 'enter', into: 'trials', at: [CRACK.x + Math.sin(CRACK.facing) * 0.4, CRACK.z + Math.cos(CRACK.facing) * 0.4],
  reach: 2.2, stand: [CRACK.x + Math.sin(CRACK.facing) * CRACK_OUT, CRACK.z + Math.cos(CRACK.facing) * CRACK_OUT],
  label: 1.6, tall: 2.6, name: 'Crack in the rock', verb: 'Go down',
});
