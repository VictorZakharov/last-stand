// `ui`, which a command's work calls by name on the page (side.command: page/commands/AGENTS.md).
import type { Armour, Lab, Report } from '../lab';
import { setTunes } from '../tunes';
import type { UiOptions } from '../ui';

/** What `lab ui` sets before a state: the game's tunable values, and the armour the hero wears (`--wear`). */
interface UiSetUp {
  tune?: Record<string, number[]>;
  wear?: Armour[];
}

/**
 * `lab ui`: the game's UI in its states (the lobby, a tooltip, the run's HUD with the world's labels, the choice after
 * a wave, the pause menu), each pictured whole with its boxes as shares of the window.
 */
export async function ui(lab: Lab, command: UiOptions & UiSetUp): Promise<Report> {
  setTunes(command.tune ?? {});
  // (dressed before each state: a state that sets a run up builds him afresh, as the boot rolled him)
  if (command.wear) lab.dress(command.wear);
  const { ui: uiRound } = await import('../ui');
  return uiRound(lab, command);
}
