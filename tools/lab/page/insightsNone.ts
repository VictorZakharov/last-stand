// `lab insights`: Study pressed with no foe picked (#964, k6). From Kenneth: "Clicking Study with no foe chosen does
// nothing visible. It should tell the player, for example 'Select a foe to study', shown near the Study button. Keep
// the layout steady." Pressed by a click as the player presses it: the line over the button says so, within the
// window and clear of the button, no study begins, and nothing in the menu moves as it comes. A foe picked after
// clears it. Its canary is the old button, disabled with none picked, which a click passes by.
import { G } from '../../../src/state';
import { studying } from '../../../src/game/study';
import { NONE_PICKED } from '../../../src/ui/screens/study/study';
import type { Lab, Pictured } from './lab';

/** the menu's parts whose places must stay put as the line comes */
const STEADY = ['.sd-box', '.sd-list', '.sd-said', '.sd-go', '.sd-close'];
/** how far a part may move (css px) */
const MOVE_SLACK = 0.5;
/** frames for the click to land and the line to be laid out */
const SETTLE = 4;
/** the problem its canary must raise */
const CANARY_PROBLEM = 'says nothing';

const el = (selector: string): HTMLElement => document.querySelector<HTMLElement>(`#study ${selector}`)!;
const boxes = (): DOMRect[] => STEADY.map((selector) => el(selector).getBoundingClientRect());
/** how many of the parts that grew a problem names */
const GREW_NAMED = 4;

/** Every element in the menu's box and its height (css px), to name what grew. */
function heights(): Map<Element, number> {
  const all = el('.sd-box').querySelectorAll('*');
  return new Map([...all].map((part) => [part, part.getBoundingClientRect().height]));
}

/** The elements whose height changed between `before` and now, the most first, named by their classes. */
function grewSince(before: Map<Element, number>): string[] {
  const grew: [string, number][] = [];
  for (const [part, was] of before) {
    const now = part.getBoundingClientRect().height;
    if (!part.isConnected || Math.abs(now - was) <= MOVE_SLACK) continue;
    grew.push([`.${[...part.classList].join('.')}`, now - was]);
  }
  grew.sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]));
  return grew.slice(0, GREW_NAMED).map(([name, by]) => `${name} ${by > 0 ? '+' : ''}${by.toFixed(1)} px`);
}

/** The parts moved past the slack between `before` and `after`, each with how far (its largest change of place or
 *  size, css px). */
function movedParts(before: DOMRect[], after: DOMRect[]): string[] {
  const moved: string[] = [];
  STEADY.forEach((selector, i) => {
    const [was, now] = [before[i], after[i]];
    const most = Math.max(Math.abs(was.left - now.left), Math.abs(was.top - now.top),
      Math.abs(was.width - now.width), Math.abs(was.height - now.height));
    if (most > MOVE_SLACK) moved.push(`${selector} by ${most.toFixed(1)} px`);
  });
  return moved;
}

/** The line's own problems: its words, its place in the window and off the button. */
function judgeLine(state: string, problems: string[]): void {
  const said = el('.sd-said');
  if (said.textContent !== NONE_PICKED) {
    const read = said.textContent;
    problems.push(`${state}: Study pressed with no foe picked ${CANARY_PROBLEM} (the line reads "${read}")`);
    return;
  }
  const line = said.getBoundingClientRect(), go = el('.sd-go').getBoundingClientRect();
  if (line.left < 0 || line.top < 0 || line.right > innerWidth || line.bottom > innerHeight) {
    problems.push(`${state}: "${NONE_PICKED}" reaches past the window`);
  }
  // (more than its one line's room it can't take, its height kept: `movedParts` reads that; cut short it could)
  if (said.scrollWidth > said.clientWidth + 1) problems.push(`${state}: "${NONE_PICKED}" is cut short`);
  if (line.bottom > go.top + MOVE_SLACK) problems.push(`${state}: "${NONE_PICKED}" lies over the Study button`);
}

/** Study pressed once with none picked, `disable` as the old button was; its lines and problems. */
async function pressedWithNone(lab: Lab, state: string, disable: boolean, problems: string[]): Promise<string> {
  const go = el('.sd-go') as HTMLButtonElement;
  el('.sd-said').textContent = '';
  go.disabled = disable;
  // (a click on the menu's words first, so the input is the mouse's as Study is pressed: the menu came by E, and the
  // first click's switch from the keys' input changes the tabs' key badges, 11 px of the box)
  await lab.clickOn(el('.sd-sub'));
  await lab.step(SETTLE);
  const before = boxes(), tall = heights();
  await lab.clickOn(go);
  await lab.step(SETTLE);
  go.disabled = false;
  judgeLine(state, problems);
  const moved = movedParts(before, boxes());
  if (moved.length) {
    problems.push(`${state}: ${moved.join(', ')} moved as the line came (grew: ${grewSince(tall).join(', ')})`);
  }
  if (studying()) problems.push(`${state}: Study with no foe picked began a study`);
  const line = el('.sd-said').getBoundingClientRect();
  return `  "${el('.sd-said').textContent}" over Study, ${line.width.toFixed(0)}x${line.height.toFixed(0)} px at `
    + `${line.left.toFixed(0)}, ${line.top.toFixed(0)} in ${innerWidth}x${innerHeight}; ${moved.length} parts moved`;
}

/** Study pressed with none picked (the menu open on its Study tab, nothing picked), pictured, then `pick` clicked and
 *  the line read cleared; with the canary, pressed again as the old disabled button. */
export async function studyWithNone(lab: Lab, pick: HTMLElement, lines: string[], problems: string[],
  canary: boolean): Promise<Pictured> {
  if (el('.sd-foe.picked')) problems.push('the menu opened with a foe picked already');
  lines.push('Study with no foe picked:');
  lines.push(await pressedWithNone(lab, 'Study with none picked', false, problems));
  await lab.mouseTo({ x: 2, y: 2 });
  const pictured = await lab.screen('insights-none-picked', [`Study pressed with no foe picked (${G.player.cls.id})`]);
  if (canary) {
    const planted: string[] = [];
    await pressedWithNone(lab, 'the canary', true, planted);
    const caught = planted.some((problem) => problem.includes(CANARY_PROBLEM));
    lines.push(`  canary (the old disabled button): ${caught ? 'caught' : 'MISSED'}`);
    if (!caught) problems.push('canary missed: the old disabled Study button said nothing and nothing was found');
  }
  await lab.clickOn(pick);
  await lab.step(2);
  if (el('.sd-said').textContent) problems.push(`a foe picked left "${el('.sd-said').textContent}" over Study`);
  return pictured;
}
