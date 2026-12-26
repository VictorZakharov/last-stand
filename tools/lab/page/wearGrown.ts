// One of the village's folk in all he's drawn in as a player sees him close, for a command that looks at him so: by
// themselves the lab's pages grow each in the coarsest alone (`GROWING` in src/entities/models/person/growing.ts).
import type { Lab } from './lab';
import type { Who } from '../../../src/entities/models/person/who';
import type { Worn } from '../../../src/entities/models/person/worn';
import { whileStepped } from './whileStepped';

type Growing = typeof import('../../../src/entities/models/person/growing');

/** the module he's grown by, where the tree has it (an A/B's older commit has none) */
const GROWING = Object.values(
  import.meta.glob<Growing>('../../../src/entities/models/person/growing.ts', { eager: true }),
)[0];

/** `who` in all he's drawn in here: in what, and how long each took; null where the tree grows none. `pictured`: as
 *  for his picture, his finest drawn from anywhere and his eyes held open. */
export async function wearGrown(
  lab: Lab, who: Who, worn: Worn, problems: string[], pictured = false,
): Promise<string | null> {
  if (!GROWING) return null;
  // (for this ask alone: left on, his room would put them on him too)
  GROWING.GROWING.finest = true;
  const asked = GROWING.finenesses().map((fineness) => GROWING.grownHead(who, fineness));
  GROWING.GROWING.finest = false;
  const took: string[] = [];
  for (const coming of asked) {
    const grown = await whileStepped(lab, coming);
    if (!grown || grown === 'late') {
      problems.push(`${who}'s head wasn't grown`);
      continue;
    }
    took.push(`${grown.fineness} in ${(grown.ms / 1000).toFixed(1)} s`);
    await whileStepped(lab, worn.wear(grown, pictured));
  }
  if (!worn.real) problems.push(`${who} has no head on`);
  return `${who} grown ${took.join(', ')}`;
}
