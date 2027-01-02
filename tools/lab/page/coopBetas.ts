// `lab coop --scenarios betas`' side on each page (node/coopBetas.mjs): a beta feature in a party (the castle), which
// goes by its host's choice: this game's own choice made, its menu's switch pressed, and what it plays by.
import * as betaFeatures from '../../../src/core/betaFeatures';
import * as betaOptions from '../../../src/ui/betaOptions';
import { G } from '../../../src/state';
import type { Lab } from './lab';
import { gateOpen } from './roadGate';

/** This game's own choice made out of a party, as its menu makes it. */
export function coopChooseCastle(_lab: Lab, { on }: { on: boolean }): void {
  betaOptions.chooseBetaFor('castle', on);
}

const button = (side: 'on' | 'off'): HTMLButtonElement =>
  document.querySelector<HTMLButtonElement>(`#opt-beta-castle [data-g="${side}"]`)!;

/** The menu's switch pressed to the other side than it's on. */
export function coopPressCastle(): void {
  button(betaFeatures.betaOn('castle') ? 'off' : 'on').click();
}

/** The canary: this game let go of its host's choice, as if it never heard it. */
export function coopCastleUnheld(): void {
  betaFeatures.holdBetas(null);
}

/** What this game plays by, what its player chose, and what shows of it. */
export interface CastleSeen {
  on: boolean;
  own: boolean;
  /** Whether the two leaves stand open, when the village is shown. */
  open: boolean | null;
  /** what the menu has it as, whether it can be changed there, and why it can't as the menu says it ('' if it can) */
  menu: 'on' | 'off';
  locked: boolean;
  why: string;
  room: string | null;
}

/** How the castle stands on this game now. */
export function coopCastleSeen(): CastleSeen {
  const why = document.getElementById('beta-held')!;
  return {
    on: betaFeatures.betaOn('castle'),
    own: betaFeatures.betaWanted('castle'),
    open: G.arena.room ? null : gateOpen(),
    menu: button('on').classList.contains('active') ? 'on' : 'off',
    locked: button('on').disabled,
    why: why.classList.contains('hidden') ? '' : why.textContent!,
    room: G.arena.room,
  };
}
