// `lab ui`'s `pauseAbandon`: Abandon run held as a player holds it, at a smooth frame rate and at slow ones, by the
// mouse, a finger and a key. From play: "abandon run button glitches on low FPS": its fill never forgot the first
// press, so from the second on it stood full the moment it was pressed, for the whole hold, or went on from the press
// before (52% a frame after it). The check that was here stepped frames as fast as the page could and held it once.
// Each play is one hand's (`holdPlay.ts`): a click, which must only say to hold; then a hold let go well short and
// pressed again soon after, which goes on from where the fill had run back to, and held through. Every frame's fill is
// read off the screen and held to the hold (`holdJudge.ts`). Its canary plants the fill as it was.
import { HOLD_FAULTS, judgeHold } from './holdJudge';
import { playHold, type Hand, type HoldPlay, type HoldStep } from './holdPlay';
import { mouseBack, touchMode } from './uiTouch';
import { showPause } from '../../../src/ui/menus';
import { plantInPause } from '../../../src/ui/pauseSheet';
import { now } from '../../../src/ui/kit/motion';
import type { Lab } from './lab';
import type { Found, Planted } from './uiKit';

/** the problem the fill's canary must raise */
export const FILL_CANARY: Planted = { name: HOLD_FAULTS.fill, what: 'the fill that never forgot the first press' };

/** the plays: whose hand, a frame's length (ms of the browser's time), and what makes the game slow: its main thread
 *  (`busy`: a press waits for the frame's end) or its GPU (the page free between frames) */
const PLAYS: { hand: Hand; frameMs: number; busy: boolean }[] = [
  { hand: 'mouse', frameMs: 17, busy: false },
  { hand: 'mouse', frameMs: 60, busy: false },
  { hand: 'mouse', frameMs: 60, busy: true },
  { hand: 'mouse', frameMs: 150, busy: false },
  { hand: 'mouse', frameMs: 150, busy: true },
  { hand: 'mouse', frameMs: 300, busy: false },
  { hand: 'mouse', frameMs: 300, busy: true },
  { hand: 'key', frameMs: 150, busy: false },
  { hand: 'key', frameMs: 300, busy: true },
  { hand: 'finger', frameMs: 150, busy: false },
  { hand: 'finger', frameMs: 300, busy: true },
];
/** the play the canary's fill is read in */
const CANARY_PLAY = PLAYS[1];
/** what's done to it (ms after the play begins): a click, a hold let go short of its end, a press soon after */
export const ABANDON_STEPS: HoldStep[] = [
  { at: 150, does: 'press' }, { at: 230, does: 'lift' },
  { at: 600, does: 'press' }, { at: 1500, does: 'lift' },
  { at: 1800, does: 'press' },
];
/** the longest a play lasts (ms): the hold's end and well past it, on a commit whose hold is longer too */
const LASTS_MS = 4600;

/** Find the button the player holds to abandon a run. */
export const abandonButton = (): HTMLElement => document.querySelector<HTMLElement>('#btn-abandon')!;
/** whether the run was abandoned: Abandon closes the pause menu as it leaves the run */
export const abandoned = (): boolean => document.querySelector('#pause')!.classList.contains('hidden');

/** The pause menu open over a run, one set up again if the last was left. */
export async function pausedInRun(lab: Lab, hand: Hand): Promise<void> {
  if (abandoned()) await lab.setup({});
  else showPause(false);
  if (hand === 'finger') await touchMode(lab);
  showPause(true);
  await lab.madeWhole();
}

/** One play of the button, judged. */
async function played(lab: Lab, { hand, frameMs, busy }: Omit<HoldPlay, 'steps' | 'lasts'>): Promise<Found> {
  await pausedInRun(lab, hand);
  const button = abandonButton();
  const play = { hand, frameMs, busy, steps: ABANDON_STEPS, lasts: LASTS_MS };
  const name = `${hand}, ${frameMs} ms frames${busy ? ', the page held' : ''}`;
  const { line, problems } = judgeHold(await playHold(lab, button, play, abandoned),
    { name, holdMs: Number(button.dataset.holdMs), frameMs });
  return { lines: [line], problems: problems.map((problem) => `pauseAbandon: ${problem}`) };
}

/** Every play of the button, one after another. */
export async function abandonHeld(lab: Lab): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  for (const play of PLAYS) {
    const { lines, problems } = await played(lab, play);
    found.lines.push(...lines);
    found.problems.push(...problems);
  }
  await mouseBack(lab);
  return found;
}

/** The button's fill planted as it was, its clock begun at the first frame that ever drew it held and never let go. */
function plantOldFill(): () => void {
  let since: number | null = null;
  const unplant = plantInPause([{ at: '.hold-btn.holding', paint: (element, w, h) => {
    since ??= now();
    const share = Math.min(1, ((now() - since) * 1000) / Number((element as HTMLElement).dataset.holdMs));
    return { key: `planted ${share}`, paint: (context) => {
      context.fillStyle = 'rgba(255,170,110,.55)';
      context.fillRect(0, 0, w * share, h);
    } };
  } }]);
  if (!unplant) throw new Error('lab: ui: pauseAbandon: the pause menu is not drawn, so nothing can be planted in it');
  return unplant;
}

/** The play with the old fill planted: its problems, which the canary looks for. */
export async function abandonPlanted(lab: Lab): Promise<Found> {
  const unplant = plantOldFill();
  try {
    return await played(lab, CANARY_PLAY);
  } finally {
    unplant();
  }
}
