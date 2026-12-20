// `lab coop --scenarios versus`'s steps for what a foe player is shown as and what he sees as a ghost
// (node/coopVersusSides.mjs judges them): the party's frames read as the page has them, V pressed as he presses it,
// a foe killed under him on the fight's simulator, and the canaries' switches. From play: "being killed in 3rd person
// or 1st, should move back to top down view.... while in ghost mode should not be possible to change to 3rd or 1st...
// it shows "watching" at the top... but I'm not a spectator in versus mode", "when selecting to play as foes.... it
// still shows I'm a mage in the list of players". Loaded with `coopVersus.ts`, as it runs.
import { enemyById } from '../../../src/entities/enemyAI';
import { GHOST_VIEW } from '../../../src/game/versus';
import { FOES_SHOWN } from '../../../src/ui/versusRoles';
import type { Lab } from './lab';

/** A party frame as the page has it: its name, what it says the player is, his state, the mark its card draws. */
export interface FrameSeen {
  name: string;
  role: string;
  state: string;
  mark: string;
  /** this game's own player's frame */
  self: boolean;
}

/** the times V is pressed as a ghost: once, which would turn the view on were it free (three go round the three
 *  views, back from above) */
const PRESSES = 1;

/** Every party frame on this page. */
export function framesSeen(): FrameSeen[] {
  const frames = [...document.querySelectorAll<HTMLElement>('#party .pf')];
  const text = (frame: HTMLElement, part: string): string => frame.querySelector(part)?.textContent?.trim() ?? '';
  return frames.map((frame) => ({
    name: text(frame, '.pf-name'),
    role: text(frame, '.pf-class'),
    state: text(frame, '.pf-state'),
    mark: frame.dataset.cls ?? '',
    self: frame.classList.contains('self'),
  }));
}

/** V pressed `PRESSES` times, as a player presses it, a few frames between. */
export async function pressView(lab: Lab): Promise<void> {
  for (let press = 0; press < PRESSES; press++) {
    await lab.step(1, () => ({ keys: ['v'] }));
    await lab.step(3);
  }
}

/** Foe `id` killed on this page's game (the fight's simulator's: its death reported to the others). */
export function killFoe(id: number): void {
  const foe = enemyById(id);
  if (foe?.alive) foe.die();
}

/** The canaries' switches: the ghost's view kept from above (`ghost`), and a foe player shown as his side (`roles`). */
export function sidesShown(ghost: boolean, roles: boolean): void {
  GHOST_VIEW.kept = ghost;
  FOES_SHOWN.on = roles;
}
