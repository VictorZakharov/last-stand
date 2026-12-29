// A beta feature's window (src/ui/screens/betaNotice/) as `lab ui` opens it: each thing it says in turn (whether to
// try it, that he's trying it, its arch used while it's off, and that in a party), within the window with its buttons
// under a pointer, and on touch each a finger's height. `lab castleswitch` plays when each comes and what it does.
import { holdBetas } from '../../../src/core/betaFeatures';
import { role, type Role } from '../../../src/net/role';
import { showBetaNotice, type BetaSays } from '../../../src/ui/screens/betaNotice/betaNotice';
import { boxOf, type Lab, type Pictured } from './lab';
import { SCREEN_CANARY, screenShown, type ScreenShown } from './uiScreens';
import { mouseBack, touchMode } from './uiTouch';
import type { Found } from './uiKit';

/** what it says, each as it's opened: its name for the report, and who he is in a party that holds the features */
const SAYINGS: readonly { name: string; says: BetaSays; party?: Role; buttons: number }[] = [
  { name: 'whether to try it', says: 'ask', buttons: 2 },
  { name: 'that he is trying it', says: 'trying', buttons: 1 },
  { name: 'the arch used while it is off', says: 'asleep', buttons: 2 },
  { name: 'the arch used by a guest without it', says: 'asleep', party: 'guest', buttons: 1 },
  { name: 'the arch used by a host without it', says: 'asleep', party: 'host', buttons: 1 },
];
/** the least height of a button on touch (css px) */
const FINGER_PX = 44;
/** the frames the engine's kit takes to lay a window out */
const KIT_FRAMES = 3;

const putAway = async (lab: Lab): Promise<void> => {
  const box = document.getElementById('beta-notice')!;
  const button = box.querySelector<HTMLElement>('.bn-no:not(.hidden)') ?? box.querySelector<HTMLElement>('.bn-yes');
  if (!box.classList.contains('hidden')) button!.click();
  holdBetas(null);
  await lab.step(KIT_FRAMES);
};

const showOne = async (lab: Lab, { says, party }: typeof SAYINGS[number]): Promise<void> => {
  await putAway(lab);
  if (party) holdBetas([]);
  // (his part in the party for the words alone: no party runs under it)
  const part = role.current;
  role.current = party ?? part;
  showBetaNotice('castle', says);
  role.current = part;
  await lab.step(KIT_FRAMES * 2);
};

/** The first of what it says opened, in touch mode with `touch`. */
export async function openBetaNotice(lab: Lab, touch: boolean): Promise<void> {
  if (touch) await touchMode(lab);
  await showOne(lab, SAYINGS[0]);
}

/** Put away, the mouse back. */
export async function closeBetaNotice(lab: Lab): Promise<void> {
  await putAway(lab);
  await mouseBack(lab);
}

/** Each thing it says checked; with the canary, one stood outside the window. */
export async function betaNoticeShown(state: string, canary: boolean, lab: Lab): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  const touch = document.body.classList.contains('touch');
  for (const saying of SAYINGS) {
    await showOne(lab, saying);
    const screen: ScreenShown = {
      named: `the window saying ${saying.name}`, root: '#beta-notice', box: '#beta-notice .bn-box',
      controls: '#beta-notice .btn', least: saying.buttons, also: ['#beta-notice .bn-what', '#beta-notice .bn-where'],
    };
    const { lines, problems } = await screenShown(state, screen, canary && saying === SAYINGS[0], lab);
    found.lines.push(...lines);
    found.problems.push(...problems);
    for (const button of document.querySelectorAll('#beta-notice .btn:not(.hidden)')) {
      const { height } = boxOf(button);
      if (touch && height < FINGER_PX - 0.5) {
        found.problems.push(`${state}: "${button.textContent}" is ${height.toFixed(0)} css px tall (${FINGER_PX})`);
      }
    }
  }
  return found;
}

/** Each thing it says after the first, which the state's own picture has. */
export async function betaNoticePictured(lab: Lab): Promise<Pictured[]> {
  const pictures: Pictured[] = [];
  for (const saying of SAYINGS.slice(1)) {
    await showOne(lab, saying);
    pictures.push(await lab.screen(saying.name));
  }
  return pictures;
}

export { SCREEN_CANARY };
