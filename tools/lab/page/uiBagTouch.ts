// tools/lab ui `bagTouch`: the open bag under a finger, at the chest (`uiSort.ts`'s stores). Two faults were on `main`:
// the emotes' round button was drawn over the bag's rail, half of Skills under it (co-op's chat button stands at the
// same edge), and the title's buttons were 19 px across on a phone, 1.5 px apart. What is read is what a finger gets:
// - each round button of the screen's edges that shows with the bag open, against the bag's rail and panel as drawn;
//   the emotes' must be back once the bag is shut;
// - each title button's box as presses find it, walked outwards from its middle a px at a time along both ways: a
//   finger's tall everywhere, a finger's wide where the panel spans the screen. A finger's tap well under its picture
//   must press it. The items and the tabs keep every press on their own boxes.
// The emotes' button also makes room as the chat's comes with no window over them (a friend's invite taken): it stayed
// over it. Four canaries: the emotes' button shown again, the chat's put back at the edge, the emotes' not told of the
// chat's, the title's buttons pressed on their pictures alone (`FINGER_REACH`).
import { overPanels } from '../../../src/core/input';
import { boxOf, middleOf, seenOf, type Lab, type PagePoint } from './lab';
import { showPanels } from './lobbyPanels';
import type { Found, Planted } from './uiKit';

/** what each canary plants, named in the problem it must cause */
export const BAG_PLANTS: Planted[] = [
  { name: '#emote-btn lies over', what: 'the emotes\' button shown over the open bag' },
  { name: '#btn-chat lies over', what: 'the chat\'s button left at the edge' },
  { name: '#emote-btn stays over', what: 'the emotes\' button not told of the chat\'s' },
  { name: 'to a finger', what: 'the title\'s buttons pressed on their pictures alone' },
];
/** the round buttons round the screen's edges */
const ROUND = ['#emote-btn', '#btn-chat', '#btn-pause', '#btn-full', '#btn-view', '#btn-scores'];
/** the bag's parts none of them may lie over */
const BAG = ['#lobby-rail', '#loadout', '.menu-right'];
/** the least a finger is given (css px): less in height only where a tab and an item leave less between them */
const FINGER = 35;
/** the least it's given there too (css px): a small phone's, its lobby at the smallest scale */
const LEAST_TALL = 28;
/** how far from a button's middle its box is walked (css px) */
const WALK = 60;
/** how far under a button's picture a finger's tap must still press it (css px) */
const TAP_UNDER = 4;
/** frames for the page and the kit to follow a change */
const FOLLOW_FRAMES = 3;

/** a finger's reach past a small control's box, where the commit has it (an A/B's other side may not) */
const HITS = Object.values(import.meta.glob<{ FINGER_REACH?: { on: boolean } }>('../../../src/ui/kit/sheetHits.ts',
  { eager: true }))[0].FINGER_REACH;

const element = (selector: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`lab: ui: bagTouch: no ${selector}`);
  return found;
};

/** `selector`'s box where it shows, else null. */
function shownBox(selector: string): DOMRect | null {
  const found = document.querySelector(selector);
  const box = found && seenOf(found) ? boxOf(found) : null;
  return box && box.width >= 1 ? box : null;
}

/** Whether two boxes share any room. */
const meet = (one: DOMRect, other: DOMRect): boolean => one.left < other.right && other.left < one.right
  && one.top < other.bottom && other.top < one.bottom;

/** A box as a report says it. */
const said = (box: DOMRect): string =>
  `${box.left.toFixed(0)},${box.top.toFixed(0)} to ${box.right.toFixed(0)},${box.bottom.toFixed(0)}`;

/** The co-op chat's button shown as a room shows it, till the returned function lets it go: in the state's picture
 *  too, where its place beside the bag is seen. */
export function chatShown(): () => void {
  const lists = ['#btn-chat', '#chat'].map((selector) => element(selector).classList);
  for (const list of lists) {
    const toggle = list.toggle.bind(list);
    list.toggle = (token: string, on?: boolean): boolean => (token === 'hidden' ? false : toggle(token, on));
    list.remove('hidden');
  }
  return () => {
    for (const list of lists) {
      delete (list as Partial<DOMTokenList>).toggle;
      list.add('hidden');
    }
  };
}

/** Every round button shown that lies over the bag. */
function overBag(lines: string[]): string[] {
  const problems: string[] = [];
  for (const selector of ROUND) {
    const box = shownBox(selector);
    if (!box) continue;
    lines.push(`  bag: ${selector} shows at ${said(box)}`);
    for (const part of BAG) {
      const under = shownBox(part);
      if (under && meet(box, under)) problems.push(`${selector} lies over ${part} (${said(under)})`);
    }
    if (box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight) {
      problems.push(`${selector} reaches past the window`);
    }
  }
  return problems;
}

/** The round buttons with the bag open and shut, the chat's among them as in a room. */
async function roundProblems(lab: Lab, lines: string[], canary: boolean): Promise<string[]> {
  // (the panel slid in, and the overlays' clearance of it at rest)
  await lab.step(FOLLOW_FRAMES * 10);
  const problems = overBag(lines);
  if (!shownBox('#btn-chat')) problems.push('the chat\'s button isn\'t shown as in a room');
  if (canary) problems.push(...await plantedOver(lab));
  // (shut with no chat's button, so the emotes' rests in its own place before a room is joined)
  element('#btn-chat').classList.add('hidden');
  await showPanels(lab, null);
  await lab.step(FOLLOW_FRAMES * 10);
  if (!shownBox('#emote-btn')) problems.push('the emotes\' button is gone with the bag shut');
  problems.push(...await joinedProblems(lab, lines, canary));
  await showPanels(lab, 'chest');
  await lab.step(FOLLOW_FRAMES * 10);
  return problems;
}

/** The chat's button come as a room is joined with no window open: the emotes', at rest in its place, stands clear. */
async function joinedProblems(lab: Lab, lines: string[], canary: boolean): Promise<string[]> {
  const chat = element('#btn-chat').classList;
  const emotes = element('#emote-btn').classList;
  const alone = shownBox('#emote-btn');
  if (canary) emotes.toggle = (): boolean => false;
  chat.remove('hidden');
  await lab.step(FOLLOW_FRAMES);
  const [above, under] = [shownBox('#btn-chat'), shownBox('#emote-btn')];
  delete (emotes as Partial<DOMTokenList>).toggle;
  if (canary) emotes.add('under-chat');
  if (!alone || !above || !under) return ['the round buttons aren\'t both shown in a room'];
  lines.push(`  bag: a room joined, #btn-chat at ${said(above)}, #emote-btn from ${said(alone)} to ${said(under)}`);
  // (at rest anywhere but where the chat's comes, it would be clear of it by chance)
  if (!meet(alone, above)) return ['the emotes\' button wasn\'t where the chat\'s comes: nothing was tried'];
  return meet(above, under) ? ['#emote-btn stays over #btn-chat as a room is joined'] : [];
}

/** What `overBag` finds with both buttons as they stood on `main`. */
async function plantedOver(lab: Lab): Promise<string[]> {
  const emotes = element('#emote-btn').classList;
  emotes.remove('hidden');
  const style = element('#chat').style;
  const read = style.getPropertyValue.bind(style);
  style.getPropertyValue = (name: string): string => (name.startsWith('--clear') ? '0px' : read(name));
  await lab.step(FOLLOW_FRAMES);
  const problems = overBag([]);
  delete (style as Partial<CSSStyleDeclaration>).getPropertyValue;
  emotes.add('hidden');
  await lab.step(FOLLOW_FRAMES);
  return problems;
}

/** The button of the title's row a press at `at` is on, if any. */
const pressedAt = (at: PagePoint): Element | null =>
  overPanels.element(at.x, at.y)?.closest('.stash-head > button') ?? null;

/** How far from `button`'s middle a press is still its own, going (`right`, `down`) a px at a time (css px). */
function reachOf(button: Element, right: number, down: number): number {
  const middle = middleOf(button);
  for (let far = 1; far <= WALK; far++) {
    if (pressedAt({ x: middle.x + right * far, y: middle.y + down * far }) !== button) return far - 1;
  }
  return WALK;
}

/** Each title button's box as presses find it, and what lies round it left its own presses. */
function fingerProblems(lines: string[]): string[] {
  const problems: string[] = [];
  const row = [...document.querySelectorAll<HTMLElement>('.stash-head > button')];
  const buttons = row.filter((button) => seenOf(button));
  // (where the panel spans the screen the row has the room: at a wide screen's five columns it's full)
  const wide = shownBox('#lobby-rail') !== null;
  const spans = buttons.map((button) => ({
    across: reachOf(button, 1, 0) + reachOf(button, -1, 0) + 1,
    tall: reachOf(button, 0, 1) + reachOf(button, 0, -1) + 1,
  }));
  buttons.forEach((button, at) => {
    const { across, tall } = spans[at];
    const tallest = Math.max(LEAST_TALL, Math.min(FINGER, roomAt(button)));
    if (tall < tallest || (wide && across < FINGER)) {
      problems.push(`#${button.id} is ${across} x ${tall} px to a finger (${FINGER} x ${tallest.toFixed(0)} at least)`);
    }
  });
  const drawn = boxOf(buttons[0]);
  lines.push(`  bag: the title's buttons drawn ${drawn.width.toFixed(1)} px, to a finger `
    + spans.map(({ across, tall }) => `${across} x ${tall}`).join(', '));
  lines.push(`  bag: the grid's top at ${boxOf(element('#inventory')).top.toFixed(1)} px`);
  problems.push(...neighbourProblems(buttons));
  return problems;
}

/** What stands right over and under `button`: the nearest worn slot or tab over it, the nearest item under it. */
function neighbours(button: Element): { over?: DOMRect; under?: DOMRect } {
  const { x, y } = middleOf(button);
  const boxes = (selector: string): DOMRect[] => [...document.querySelectorAll(selector)]
    .filter((element_) => seenOf(element_))
    .map((element_) => boxOf(element_))
    .filter((box) => box.left < x && x < box.right);
  const over = boxes('.menu-right .tab, #equip .eslot').filter((box) => box.bottom < y);
  const under = boxes('#inventory .sitem').filter((box) => box.top > y);
  return {
    over: over.sort((one, other) => other.bottom - one.bottom)[0],
    under: under.sort((one, other) => one.top - other.top)[0],
  };
}

/** The whole px a finger could have at `button`, up to what stands over it and down to what stands under it. */
function roomAt(button: Element): number {
  const { over, under } = neighbours(button);
  const { y } = middleOf(button);
  const up = over ? y - over.bottom : FINGER;
  const down = under ? under.top - y : FINGER;
  return Math.floor(Math.min(up, FINGER / 2) + Math.min(down, FINGER / 2)) - 1;
}

/** Every item under the title's buttons, and what's over them, pressed at its nearest edge: its own still. */
function neighbourProblems(buttons: Element[]): string[] {
  const problems: string[] = [];
  for (const button of buttons) {
    const { x } = middleOf(button);
    const { over, under } = neighbours(button);
    if (under && pressedAt({ x, y: under.top + 1 })) {
      problems.push(`#${button.id} takes the press on the item under it`);
    }
    if (over && pressedAt({ x, y: over.bottom - 1.5 })) {
      problems.push(`#${button.id} takes the press on what's over it`);
    }
  }
  return problems;
}

/** Each title button tapped by a finger under its picture: whether it was pressed (kept from doing its work). */
async function tapProblems(lab: Lab): Promise<string[]> {
  const problems: string[] = [];
  for (const button of document.querySelectorAll<HTMLButtonElement>('.stash-head > button:not(:disabled)')) {
    let heard = 0;
    const hear = (event: Event): void => {
      heard++;
      event.stopImmediatePropagation();
    };
    button.addEventListener('click', hear, true);
    const box = boxOf(button);
    await lab.tap({ x: middleOf(button).x, y: box.bottom + TAP_UNDER });
    await lab.step(1);
    button.removeEventListener('click', hear, true);
    if (heard !== 1) problems.push(`#${button.id} tapped ${TAP_UNDER} px under its picture was pressed ${heard} times`);
  }
  return problems;
}

/** The whole check; with the canary, each fault put back and looked for. */
export async function bagTouchCheck(canary: boolean, lab: Lab): Promise<Found> {
  const lines: string[] = [];
  const problems = await roundProblems(lab, lines, canary);
  if (HITS) HITS.on = !canary;
  try {
    problems.push(...fingerProblems(lines), ...await tapProblems(lab));
  } finally {
    if (HITS) HITS.on = true;
  }
  return { lines, problems: problems.map((problem) => `bagTouch: ${problem}`) };
}
