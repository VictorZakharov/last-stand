// `lab decor`'s placement menu read for words cut (from review, the PC Manager's of Kenneth's round 9: "Bookcase by the
// door, ..." stood four times over, and the word that told the four apart was the one the ellipsis took). On every
// screen the UI is checked at (src/ui/AGENTS.md: desktops, a small window, a tablet each way, phones each way, the
// last four by a finger), every row's two halves of both lists are read: none may be clipped (its words wider than its
// box, or past its row's top or foot) or end in an ellipsis, and each list's rows stay one height. `--canary` writes a
// spot's name too long for two lines into its row; it must be seen.
import type { Lab, Screen } from './lab';
import type { Findings } from './decorStand';

/** a screen the menu is read on, and whether it's played by a finger (touch mode, its rows a finger's height) */
interface MenuScreen { screen: Screen; touch: boolean }

/** the screens: by the mouse first, then by a finger (a mouse's move after the first tap would end touch mode) */
const SCREENS: readonly MenuScreen[] = [
  { screen: { width: 1920, height: 1080, ratio: 1 }, touch: false },
  { screen: { width: 1280, height: 720, ratio: 1 }, touch: false },
  { screen: { width: 1024, height: 700, ratio: 1 }, touch: false },
  { screen: { width: 1180, height: 820, ratio: 2 }, touch: true },
  { screen: { width: 820, height: 1180, ratio: 2 }, touch: true },
  { screen: { width: 844, height: 390, ratio: 3 }, touch: true },
  { screen: { width: 390, height: 844, ratio: 3 }, touch: true },
  { screen: { width: 360, height: 640, ratio: 3 }, touch: true },
];
/** what the canary writes as a spot's name: more than two lines in any row's half */
const CANARY_NAME = 'A display spot whose name runs on well past anything a row of the menu could hold, '
  + 'past two lines of it at any screen this menu is drawn on, so the check must find it cut';
/** how far a box may be off (px: its edges' rounding) */
const SLACK = 1;
/** frames stepped after a screen is changed or a finger tapped */
const LAID_OUT = 3;

const menu = (): HTMLElement => document.getElementById('curios')!;

/** Why `half` (a row's `.cu-name` or `.cu-where`) shows its words cut, or null when they're whole. */
function cutIn(half: HTMLElement, row: DOMRect): string | null {
  const style = getComputedStyle(half);
  const box = half.getBoundingClientRect();
  if (style.textOverflow === 'ellipsis' && style.overflowX !== 'visible') return 'ends in an ellipsis';
  if (half.scrollWidth > half.clientWidth + SLACK) return `${half.scrollWidth} px of words in ${half.clientWidth}`;
  if (box.top < row.top - SLACK || box.bottom > row.bottom + SLACK) {
    return `${Math.round(box.height)} px of words in a row ${Math.round(row.height)} high`;
  }
  return null;
}

/** Each half of each row whose words are cut, as "<list>: <words>: why". */
function cutWords(): string[] {
  const cut: string[] = [];
  for (const list of ['.cu-pieces', '.cu-spots']) {
    for (const row of menu().querySelectorAll<HTMLElement>(`${list} .cu-item`)) {
      const rowBox = row.getBoundingClientRect();
      for (const half of row.querySelectorAll<HTMLElement>('.cu-name, .cu-where')) {
        const why = cutIn(half, rowBox);
        if (why) cut.push(`${list.slice(4)}: "${half.textContent}": ${why}`);
      }
    }
  }
  return cut;
}

/** The heights of each list's rows, as "<list> h/h". */
function rowHeights(): { said: string; uneven: boolean } {
  const parts: string[] = [];
  let uneven = false;
  for (const list of ['.cu-pieces', '.cu-spots']) {
    const rows = [...menu().querySelectorAll<HTMLElement>(`${list} .cu-item`)];
    const heights = new Set(rows.map((row) => Math.round(row.getBoundingClientRect().height)));
    uneven ||= heights.size > 1;
    parts.push(`${list.slice(4)} ${[...heights].join('/')} px`);
  }
  return { said: parts.join(', '), uneven };
}

/** The page put in touch mode by a finger's tap on the menu's title (a tap on the world would land on the menu). */
export async function tappedIn(lab: Lab): Promise<boolean> {
  // (scrolled into view first: on an upright phone the menu's box scrolls, and the title's place lay over a row)
  menu().querySelector<HTMLElement>('.sm-title')!.scrollIntoView({ block: 'nearest' });
  await window.__labClock.realFrame();
  const title = menu().querySelector<HTMLElement>('.sm-title')!.getBoundingClientRect();
  await lab.tap({ x: title.left + title.width / 2, y: title.top + title.height / 2 });
  await lab.step(LAID_OUT);
  return document.body.classList.contains('touch');
}

/** The menu (open, every curio owned) read on each screen for words cut, the canary's name planted on each; the screen
 *  and the mouse put back as they were. */
export async function menuTextRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  const was: Screen = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  const planted = menu().querySelector<HTMLElement>('.cu-spots .cu-item .cu-name')!;
  const name = planted.textContent;
  for (const { screen, touch } of SCREENS) {
    await lab.showOn(screen);
    await lab.step(LAID_OUT);
    const size = `${screen.width}x${screen.height}`;
    if (touch && !await tappedIn(lab)) f.problems.push(`the curios menu at ${size}: a tap left the page out of touch mode`);
    if (canary) planted.textContent = CANARY_NAME;
    const cut = cutWords();
    const rows = rowHeights();
    if (canary) planted.textContent = name;
    f.lines.push(`the menu's words at ${size}${touch ? ' by touch' : ''}: ${cut.length} cut, rows ${rows.said}`);
    for (const each of cut) f.problems.push(`the curios menu at ${size}: words cut: ${each}`);
    if (rows.uneven) f.problems.push(`the curios menu at ${size}: a list's rows aren't one height (${rows.said})`);
    f.moments.push(await lab.screen(`decor-menu-${size}`, [`the curios menu at ${size}`], '#curios .cu-box'));
  }
  await lab.showOn(was);
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.mouseTo({ x: 4, y: 4 });
  await lab.step(LAID_OUT);
}

/** Whether the planted name too long for its row was seen. */
export function menuTextCanaries(f: Findings): Record<string, boolean> {
  return { 'a menu name too long for its row': f.problems.some((p) => p.includes('words cut: spots: "A display spot')) };
}
