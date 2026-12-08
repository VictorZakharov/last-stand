// The old ruins behind the hall of heroes and the sunken stair down into the hill among them (built by
// world/places/ruins.ts): the stair's object, held to go down into the stone chamber as a house's door is (`enter`,
// `trials`), which stays shut until Hollis's quest has begun (game/trialsQuest.ts's lock on the room). Its id is still
// the crack's, the way down's first look. Read by data/village.ts with every other place's file in this folder.
import type { VillageObject } from '../village';
import { CRACK, CRACK_OUT } from '../trials';

const s = Math.sin(CRACK.facing), c = Math.cos(CRACK.facing);

/** Its object, made as data/village.ts lists every place's. */
export const place = (): VillageObject => ({
  // (pointed at in the stair's mouth, stood at on the court before its top step)
  id: 'crack', use: 'enter', into: 'trials', at: [CRACK.x - s * 0.8, CRACK.z - c * 0.8],
  reach: 2.6, stand: [CRACK.x + s * CRACK_OUT, CRACK.z + c * CRACK_OUT],
  label: 1.2, tall: 1.6, name: 'Sunken Stair', verb: 'Go down',
});
