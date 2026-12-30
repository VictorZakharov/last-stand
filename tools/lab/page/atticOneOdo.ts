// `lab attic --parts broken`, its last moment: one Odo about the village, never two. He fetches his swords from the
// forge (game/swordPickup.ts) and he leads a hero to the Hall (game/odoLead.ts), each a figure of his own: at the
// forge's errand he doesn't come out to lead till he's back, and leading he can't be off on it.
// Its canary sends him to the forge while he leads: the two of him must be seen.
import { onErrand } from '../../../src/chess/villagers';
import { ATTIC } from '../../../src/game/atticQuest';
import { odoFree } from '../../../src/game/forgeRound';
import { leadOver, odoOut } from '../../../src/game/odoLead';
import { pickupNow } from '../../../src/game/swordPickup';
import { G } from '../../../src/state';
import { odoMade } from './attic';
import type { Lab } from './lab';

/** the most the forge may take to be built, and frames for him to be well out of his door */
const BUILT = 1800, OUT = 240;

const both = (): boolean => !!pickupNow.odo?.out && !!odoOut();

/** What's wrong of the two of him, and what was seen. */
export async function oneOdo(lab: Lab, canary: boolean): Promise<{ problems: string[]; line: string }> {
  const problems: string[] = [];
  leadOver();
  G.profile.questAttic = ATTIC.none;
  await lab.until(() => !!pickupNow.odo, BUILT, 'the forge was never built');
  const forge = pickupNow.odo!;
  const back = (): void => {
    forge.inside();
    pickupNow.pickup!.door = 0;
  };
  back();

  // --- out for his swords as the quest is taken up again ---
  forge.setsOut();
  await lab.step(5);
  if (!onErrand('odo')) problems.push('one Odo: he never set out for the forge, so nothing was tried');
  G.profile.questAttic = ATTIC.led;
  for (let i = 0; i < OUT / 10; i++) {
    await lab.step(10);
    // (his figure is made in real time)
    await window.__labClock.realFrame();
    if (both()) {
      problems.push('one Odo: he came out to lead while he was off to the forge');
      break;
    }
  }
  back();
  await odoMade(lab);

  // --- leading ---
  if (odoFree([])) problems.push('one Odo: he could leave for the forge while he leads');
  if (canary) forge.setsOut();
  await lab.step(5);
  if (both()) problems.push('one Odo: two of him are out');
  back();
  leadOver();
  G.profile.questAttic = ATTIC.none;
  await lab.step(5);
  if (!odoFree([])) problems.push('one Odo: he was kept from the forge once he had done leading');
  return { problems, line: `the forge's errand and the lead: ${problems.length ? 'wrong' : 'one of him throughout'}` };
}
