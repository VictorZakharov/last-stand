// The Wayfarer's Arch on the village's green, the temporary way up to Highwarden (data/castle.ts) till the castle has a
// road of its own: held to go through as a house's door is (`enter`), or pressed while the castle is off, to be told
// how to switch it on (`beta`). To take it down: this file, world/places/castle.ts,
// its line in world/villagePlan.ts' `builtAt`, and a `way` of the road's in data/houses/castle.ts. Read by
// data/village.ts with every other place's file in this folder.
import type { VillageObject } from '../village';
import { CASTLE_NAME, VILLAGE_ARCH } from '../castle';

const { x, z, facing } = VILLAGE_ARCH;
/** how far before it he stands to go through (m) */
const BEFORE = 1.2;

/** Its object, made as data/village.ts lists every place's. */
export const place = (): VillageObject => ({
  id: 'castleArch', use: 'enter', into: 'castle', at: [x, z], reach: 2.2,
  stand: [x + Math.sin(facing) * BEFORE, z + Math.cos(facing) * BEFORE],
  label: 2.0, tall: 2.9, name: CASTLE_NAME, verb: 'Enter', beta: 'castle',
});
