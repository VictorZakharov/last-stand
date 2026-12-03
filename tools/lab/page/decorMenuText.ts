// `lab decor`'s placement menu read on every screen the UI is checked at (src/ui/AGENTS.md: desktops, a small
// window, a tablet each way, phones each way, the last four by a finger). Its cards' words: none may be clipped (a
// name wider than its box, or past its two lines; a badge wider than its pill) or end in an ellipsis (from review,
// the PC Manager's of Kenneth's round 9: "Bookcase by the door, ..." stood four times over, and the word that told
// the four apart was the one the ellipsis took), and the cards stay one size. Its room (`decorMenuRoom.ts`): on a
// phone's tabs the room's tab is turned to and pictured. `--canary` writes a curio's name too long for two lines into
// its card; it must be seen.
import type { Lab, Screen } from './lab';
import type { Findings } from './decorStand';
import { menuRoomRead } from './decorMenuRoom';

/** a screen the menu is read on, and whether it's played by a finger (touch mode, its markers a finger's size) */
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
/** what the canary writes as a curio's name: more than two lines in any card */
const CANARY_NAME = 'A curio whose name runs on well past anything a card of the menu could hold, past two lines of '
  + 'it at any screen this menu is drawn on, so the check must find it cut';
/** how far a box may be off (px: its edges' rounding) */
const SLACK = 1;
/** frames stepped after a screen is changed or a finger tapped */
const LAID_OUT = 3;

const menu = (): HTMLElement => document.getElementById('curios')!;

/** Why `part` (a card's `.cu-name` or `.cu-where`) shows its words cut, or null when they're whole. */
function cutIn(part: HTMLElement, card: DOMRect): string | null {
  const style = getComputedStyle(part);
  const box = part.getBoundingClientRect();
  if (style.textOverflow === 'ellipsis' && style.overflowX !== 'visible') return 'ends in an ellipsis';
  if (part.scrollWidth > part.clientWidth + SLACK) return `${part.scrollWidth} px of words in ${part.clientWidth}`;
  if (part.scrollHeight > part.clientHeight + SLACK) return `${part.scrollHeight} px of lines in ${part.clientHeight}`;
  if (box.top < card.top - SLACK || box.bottom > card.bottom + SLACK) return 'past its card';
  return null;
}

/** Each part of each card whose words are cut, as "<words>: why". */
function cutWords(): string[] {
  const cut: string[] = [];
  for (const card of menu().querySelectorAll<HTMLElement>('.cu-pieces .cu-item')) {
    const box = card.getBoundingClientRect();
    for (const part of card.querySelectorAll<HTMLElement>('.cu-name, .cu-where')) {
      const why = cutIn(part, box);
      if (why) cut.push(`"${part.textContent}": ${why}`);
    }
  }
  return cut;
}

/** The cards' sizes, as "w x h" each. */
function cardSizes(): { said: string; uneven: boolean } {
  const cards = [...menu().querySelectorAll<HTMLElement>('.cu-pieces .cu-item')];
  const sizes = new Set(cards.map((card) => {
    const box = card.getBoundingClientRect();
    return `${Math.round(box.width)}x${Math.round(box.height)}`;
  }));
  return { said: [...sizes].join('/'), uneven: sizes.size > 1 };
}

/** the most frames every card's picture is waited for (each curio's model drawn behind the lobby, a piece a frame) */
const PICTURES_FRAMES = 2400;

/** Every card waited for till its picture comes (the menu asks for them all as it opens), so the screens read and
 *  pictured are the cards as a player sees them a moment after opening it: a card still without one is a problem. */
async function picturesCome(lab: Lab, f: Findings): Promise<void> {
  const waiting = (): number => [...menu().querySelectorAll<HTMLImageElement>('.cu-pieces .cu-item img')]
    .filter((img) => !img.getAttribute('src')).length;
  let frames = 0;
  for (; frames < PICTURES_FRAMES && waiting(); frames++) {
    await lab.step(1);
    if (frames % 30 === 0) await window.__labClock.realFrame();
  }
  const cards = menu().querySelectorAll('.cu-pieces .cu-item').length;
  f.lines.push(`the menu's pictures: ${cards - waiting()} of ${cards} cards pictured after ${frames} frames`);
  if (waiting()) f.problems.push(`${waiting()} of the curios menu's cards had no picture after ${frames} frames`);
}

/** The page put in touch mode by a finger's tap on the menu's title (a tap on the world would land on the menu). */
export async function tappedIn(lab: Lab): Promise<boolean> {
  // (scrolled into view first: on an upright phone the menu's box scrolls, and the title's place lay over a card)
  menu().querySelector<HTMLElement>('.sm-title')!.scrollIntoView({ block: 'nearest' });
  await window.__labClock.realFrame();
  const title = menu().querySelector<HTMLElement>('.sm-title')!.getBoundingClientRect();
  await lab.tap({ x: title.left + title.width / 2, y: title.top + title.height / 2 });
  await lab.step(LAID_OUT);
  return document.body.classList.contains('touch');
}

/** Whether the room's panel is out of sight (a phone's tabs showing the cards'). */
export const roomHidden = (): boolean => menu().querySelector<HTMLElement>('.cu-room')!.offsetParent === null;

/** A phone's tab `tab` turned to, as its player does (a tap by a finger, else a click), where it isn't shown. */
export async function turnTo(lab: Lab, tab: 'pieces' | 'spots', touch: boolean): Promise<void> {
  const panel = menu().querySelector<HTMLElement>(tab === 'spots' ? '.cu-room' : '.cu-pieces')!;
  if (panel.offsetParent !== null) return;
  const button = menu().querySelector<HTMLElement>(`.cu-tab[data-tab="${tab}"]`)!;
  if (touch) {
    const at = button.getBoundingClientRect();
    await lab.tap({ x: at.left + at.width / 2, y: at.top + at.height / 2 });
  } else await lab.clickOn(button);
  await lab.step(LAID_OUT);
}

/** The menu (open, every curio owned) read on each screen for words cut and its room, the canaries planted on each;
 *  the screen and the mouse put back as they were. */
export async function menuTextRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  const was: Screen = { width: innerWidth, height: innerHeight, ratio: devicePixelRatio };
  const planted = menu().querySelector<HTMLElement>('.cu-pieces .cu-item .cu-name')!;
  const name = planted.textContent;
  await picturesCome(lab, f);
  for (const { screen, touch } of SCREENS) {
    await lab.showOn(screen);
    await lab.step(LAID_OUT);
    const size = `${screen.width}x${screen.height}`;
    if (touch && !await tappedIn(lab)) {
      f.problems.push(`the curios menu at ${size}: a tap left the page out of touch mode`);
    }
    await turnTo(lab, 'pieces', touch);
    if (canary) planted.textContent = CANARY_NAME;
    const cut = cutWords();
    const cards = cardSizes();
    if (canary) planted.textContent = name;
    f.lines.push(`the menu's words at ${size}${touch ? ' by touch' : ''}: ${cut.length} cut, cards ${cards.said} px`);
    for (const each of cut) f.problems.push(`the curios menu at ${size}: words cut: ${each}`);
    if (cards.uneven) f.problems.push(`the curios menu at ${size}: its cards aren't one size (${cards.said})`);
    f.moments.push(await lab.screen(`decor-menu-${size}`, [`the curios menu at ${size}`], '#curios .cu-box'));
    const tabbed = roomHidden();
    await turnTo(lab, 'spots', touch);
    menuRoomRead(f, size, touch, canary);
    if (tabbed) {
      f.moments.push(await lab.screen(`decor-menu-room-${size}`, [`the curios menu's room tab at ${size}`],
        '#curios .cu-box'));
      await turnTo(lab, 'pieces', touch);
    }
  }
  await lab.showOn(was);
  await mouseBack(lab);
}

/** The mouse back after a finger: moved, so touch mode ends, and a click on the menu's title, which draws the room
 *  again for the mouse at once (else it's drawn a moment later by the browser's clock, maybe under a click). */
export async function mouseBack(lab: Lab): Promise<void> {
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.mouseTo({ x: 4, y: 4 });
  await lab.clickOn(menu().querySelector<HTMLElement>('.sm-title')!);
  await lab.step(LAID_OUT);
}

/** Whether the planted name too long for its card was seen. */
export function menuTextCanaries(f: Findings): Record<string, boolean> {
  return { 'a curio\'s name too long for its card': f.problems.some((p) => p.includes('words cut: "A curio whose')) };
}
