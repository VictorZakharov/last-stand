// The stash's second chest on the hall's porch, right of its door (world/village.ts builds it beside the house's): the
// same stash as the one in the Homestead, so it is reached from the hall without the walk back to the house (from
// Kenneth: a stash chest in front of the hall of heroes). Its object, what the hero walks to and uses (its use,
// `stash`, is main.ts's, the house chest's too). Read by data/village.ts with every other place's file in this folder.
import { CHEST, type VillageObject } from '../village';

/** Its object, made as data/village.ts lists every place's (its spots read then, once the plan is made). */
export const place = (): VillageObject => ({
  // (stood before it, on the porch, facing the stair)
  id: 'hallchest', use: 'stash', at: [CHEST.x, CHEST.z], reach: 2.2, stand: [CHEST.x, CHEST.z + 1.3], label: 0.03, tall: 1.4,
  name: 'Stash', verb: 'Open the stash',
});
