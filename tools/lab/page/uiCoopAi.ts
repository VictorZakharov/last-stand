// `lab ui --states coopAiHeroes`: Play together's create page in Versus mode with its AI heroes rows (ui/coop.ts's
// `aiRows`; from the owner: "choose how many AI characters are playing", "choose difficulty level... Easy, Medium,
// Hard, Expert"). Create room and Versus clicked as a player clicks them, the skill buttons found dimmed while no AI
// hero is asked for, then 4 AI heroes and Expert clicked: each row drawn inside the dialog, each button inside its
// row and clear of the next, the pressed ones lit, and Open the room drawn whole in the page (from play, the two rows
// pushing it under the page's foot: "where is open room button? lol"). Its canary widens the counts past the dialog
// (squeezed narrower, the row's least width held it).
import { boxOf, type Lab } from './lab';
import { closeCoopDialog, onItsPage, openCoopDialog } from './uiCoop';
import { plantInCoop } from './coopPlant';
import type { Found } from './uiKit';

/** what the canary's squeeze is found as, and what it plants */
export const AI_ROWS_CANARY = { name: 'the AI heroes row', what: 'AI heroes counts widened past the dialog' };
/** the canary's least width for the counts (px), past any dialog's */
const WIDENED = 4000;
/** the frames a plant or a click takes to be drawn */
const DRAWN_FRAMES = 3;
/** how far a box may stand past another's edge and still count as inside it (px: the kit rounds to whole pixels) */
const SLACK = 1;
/** what is clicked: the count and the level */
const PICKED = { count: '4', level: 'expert' };
/** each group of the row: its element, its name, and the button that must be lit once they're clicked */
const GROUPS = [
  { at: '.coop-ai-counts', name: 'AI heroes', lit: '4' },
  { at: '.coop-levels', name: 'AI skill', lit: 'Expert' },
] as const;

/** whether every skill button was dimmed before a count was picked */
let dimmedFirst = false;

/** `inner` inside `outer`, within the slack. */
function inside(inner: DOMRect, outer: DOMRect): boolean {
  return inner.left >= outer.left - SLACK && inner.right <= outer.right + SLACK
    && inner.top >= outer.top - SLACK && inner.bottom <= outer.bottom + SLACK;
}

/** Whether two boxes overlap by more than the slack. */
function overlap(a: DOMRect, b: DOMRect): boolean {
  return Math.min(a.right, b.right) - Math.max(a.left, b.left) > SLACK
    && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > SLACK;
}

/** The control `selector` (in the dialog) clicked where the engine draws it, as a player clicks it. */
async function clickDrawn(lab: Lab, selector: string): Promise<void> {
  const control = await onItsPage(selector, lab);
  if (!control) throw new Error(`coopAiHeroes: no ${selector} to click`);
  await lab.clickOn(control);
  await lab.step(DRAWN_FRAMES);
}

/** The create page opened, Versus picked, and the AI heroes asked for as a player asks: 4 of them, Expert. */
export async function openCoopAi(lab: Lab): Promise<void> {
  await openCoopDialog(lab);
  await clickDrawn(lab, '.coop-tab-create');
  await clickDrawn(lab, '.coop-mode[data-versus="1"]');
  // A resize pass reopens the same form. Start the disabled-state check at zero on every display.
  if (!document.querySelector('.coop-ai.on[data-ai="0"]')) await clickDrawn(lab, '.coop-ai[data-ai="0"]');
  dimmedFirst = [...document.querySelectorAll<HTMLButtonElement>('#coop .coop-ai-level')].every((b) => b.disabled);
  await clickDrawn(lab, `.coop-ai[data-ai="${PICKED.count}"]`);
  await clickDrawn(lab, `.coop-ai-level[data-level="${PICKED.level}"]`);
  // Exercise a round trip through the shortcut as well as the original manual setup.
  const hunt = '.coop-mode[data-mode="hunt"]';
  if (!document.querySelector(hunt)) return; // A/B against a game from before Expert Hunt.
  await clickDrawn(lab, '.coop-ai[data-ai="1"]');
  await clickDrawn(lab, '.coop-ai-level[data-level="easy"]');
  await clickDrawn(lab, hunt);
  await clickDrawn(lab, '.coop-mode[data-mode="versus"]');
  const one = document.querySelector('.coop-ai.on[data-ai="1"]');
  if (!one || !document.querySelector('.coop-ai-level.on[data-level="easy"]')) {
    throw new Error('Expert Hunt lost the custom Versus settings');
  }
  await clickDrawn(lab, '.coop-mode[data-mode="party"]');
  await clickDrawn(lab, hunt);
  if (!document.querySelector(hunt + '.active')) throw new Error('Expert Hunt did not stay selected');
}

/** Open the room as drawn: whole inside its page's box and the dialog, not scrolled under its foot. */
function hostShown(within: DOMRect, problems: string[]): string {
  const host = document.querySelector('#coop #btn-coop-host');
  const page = document.querySelector('#coop .coop-create');
  if (!host || !page) {
    problems.push('coopAiHeroes: no Open the room on the create page');
    return '  Open the room: none';
  }
  const box = boxOf(host);
  const whole = inside(box, boxOf(page)) && inside(box, within);
  if (!whole) problems.push('coopAiHeroes: Open the room isn\'t drawn whole in the create page');
  return `  Open the room: ${box.width.toFixed(0)}x${box.height.toFixed(0)} px, ${whole ? 'in sight' : 'cut off'}`;
}

/** The row as drawn: inside the dialog, each group's buttons inside it and clear of each other, the picked ones lit. */
function measureRows(): Found {
  const lines: string[] = [];
  const problems: string[] = [];
  const dialog = document.querySelector('#coop .modal-box');
  const row = document.querySelector<HTMLElement>('#coop .coop-ai-row');
  if (!dialog || !row) return { lines, problems: ['coopAiHeroes: no AI heroes row shown'] };
  const within = boxOf(dialog);
  const rowBox = boxOf(row);
  if (!inside(rowBox, within)) problems.push('coopAiHeroes: the AI heroes row stands outside the dialog');
  for (const group of GROUPS) {
    const buttons = [...row.querySelectorAll<HTMLElement>(`${group.at} button`)];
    const boxes = buttons.map((button) => boxOf(button));
    const spilt = boxes.filter((each) => !inside(each, rowBox)).length;
    const crossed = boxes.slice(1).filter((each, index) => overlap(each, boxes[index])).length;
    const lit = buttons.filter((button) => button.classList.contains('on')).map((b) => b.textContent?.trim());
    lines.push(`  ${group.name}: ${buttons.length} buttons, lit ${lit.join(', ') || 'none'}`);
    if (spilt) problems.push(`coopAiHeroes: ${spilt} of the ${group.name} buttons spill out of the AI heroes row`);
    if (crossed) problems.push(`coopAiHeroes: ${crossed} of the ${group.name} buttons overlap the one before`);
    if (lit.length !== 1 || lit[0] !== group.lit) {
      problems.push(`coopAiHeroes: ${group.name} lit ${lit.join(', ') || 'none'}, not ${group.lit} as clicked`);
    }
  }
  lines.push(`  the row: ${rowBox.width.toFixed(0)}x${rowBox.height.toFixed(0)} px`);
  lines.push(hostShown(within, problems));
  if (!dimmedFirst) problems.push('coopAiHeroes: the AI skill buttons could be pressed with no AI hero asked for');
  return { lines, problems };
}

/** The rows checked, and with `canary` checked again with the counts' row squeezed. */
export async function coopAiShown(canary: boolean, lab: Lab): Promise<Found> {
  const found = measureRows();
  if (!canary) return found;
  const unplant = plantInCoop([{ at: '#coop .coop-ai-counts', box: { minWidth: WIDENED } }]);
  const counts = document.querySelector<HTMLElement>('#coop .coop-ai-counts');
  const before = counts?.style.minWidth ?? '';
  if (!unplant && counts) counts.style.minWidth = `${WIDENED}px`;
  await lab.step(DRAWN_FRAMES);
  const planted = measureRows();
  if (unplant) unplant();
  else if (counts) counts.style.minWidth = before;
  await lab.step(DRAWN_FRAMES);
  return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
}

export { closeCoopDialog as closeCoopAi };
