// `lab ui`'s `help` state (`../uiKit.ts` `Steps`): How to play.
import { hideHelp, showHelp } from '../../../../src/ui/menus';
import { asked, caught } from '../uiKit';
import type { Found, Steps } from '../uiKit';
import type { Lab } from '../lab';
import { GITHUB_CANARY, githubFits } from '../uiGithub';
import { HELP_TEXT_CANARY, plantRulesSqueezed, rulesWhole } from '../uiHelpText';
import { KEYBOARD_CANARY, keyboardWhole, plantKeyboardFitted } from '../uiKeyboard';

/** How to play, opened as the village's notice board opens it (with `--canary`, its keyboard fitted to its rows;
 * its rules are squeezed as they're checked, through the kit that draws them). */
function openHelp(): void {
  showHelp(true);
  if (asked.canary) plantKeyboardFitted();
}

function closeHelp(): void {
  hideHelp();
}

/**
 * Its keyboard's lit keys whole, its rules a column to read, whole in the box, and its GitHub link shown clear
 * (`canary`: the link pushed out).
 */
async function helpWhole(canary: boolean, lab: Lab): Promise<Found> {
  const keyboard = keyboardWhole();
  const unplant = canary ? await plantRulesSqueezed(lab) : null;
  const rules = rulesWhole();
  await unplant?.();
  const github = await githubFits('help', canary, lab);
  return {
    lines: [...keyboard.lines, ...rules.lines, ...github.lines],
    problems: [...keyboard.problems, ...rules.problems, ...github.problems],
  };
}

const STATE: Steps = {
  order: 40,
  open: openHelp,
  close: closeHelp,
  check: helpWhole,
  canary: caught(KEYBOARD_CANARY, HELP_TEXT_CANARY, GITHUB_CANARY),
};
export default STATE;
