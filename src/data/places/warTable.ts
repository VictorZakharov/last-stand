// The war table before the yard's fence, east of the weapons rack: where a custom battle is set up (#995; its spot and
// its steps data/warTable.ts, its spot data/village.ts `WAR_TABLE_SPOT`, its use, `warTable`, registered by its card, ui/warTable.ts). Read by data/village.ts
// with every other place's file in this folder.
import { WAR_TABLE_SPOT, type VillageObject } from '../village';

/** Its object, made as data/village.ts lists every place's (its spot read then, once the plan is made). */
export const place = (): VillageObject => {
  const at = WAR_TABLE_SPOT;
  // (stood at its near side, the square's, the battlefield before him)
  const off = at.deep + 0.75;
  return {
    id: 'warTable', use: 'warTable', at: [at.x, at.z], reach: 2.3,
    stand: [at.x + Math.sin(at.facing) * off, at.z + Math.cos(at.facing) * off], label: 1.55, tall: 1.3,
    name: 'War Table', verb: 'Plan a custom battle',
  };
};
