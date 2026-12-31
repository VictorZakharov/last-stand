// `lab merchant`'s Curios tab (`src/ui/screens/decor/decor.ts`, in Odo's window): turned to from the trade, its day's
// cards and then one piece to buy, each within the window at whatever `--screen` gives, the window as large as on the
// Gear tab, and both pictured. The cards' pictures are waited for first: made a piece a frame, a picture taken at once
// showed their spinners.
import { boxOf } from './lab';
import type { Lab, Pictured } from './lab';

/** the frames a click settles for, and the most the cards' pictures are waited for */
const SETTLE = 10;
const PICTURES_FRAMES = 900;

const element = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;

/** The parts of `selectors` that leave the window, by their selectors. */
function leaving(selectors: readonly string[]): string[] {
  const out: string[] = [];
  for (const selector of selectors) {
    for (const el of document.querySelectorAll<HTMLElement>(selector)) {
      const box = boxOf(el);
      const inside =
        box.width > 0 &&
        box.left >= -1 &&
        box.top >= -1 &&
        box.right <= innerWidth + 1 &&
        box.bottom <= innerHeight + 1;
      if (!inside)
        out.push(
          `${selector} (${box.left.toFixed(0)},${box.top.toFixed(0)} ${box.width.toFixed(0)}x${box.height.toFixed(0)})`
        );
    }
  }
  return out;
}

/** Waits till every curio card has its picture. */
async function cardPictures(lab: Lab): Promise<void> {
  const waiting = (): boolean =>
    [...document.querySelectorAll('#decor-buy img')].some(img => !img.getAttribute('src'));
  for (let frames = 0; frames < PICTURES_FRAMES && waiting(); frames++) {
    await lab.step(1);
    if (frames % 30 === 0) await window.__labClock.realFrame();
  }
}

/** The Curios tab turned to, read and pictured, and the window turned back to Gear. */
export async function curiosTab(lab: Lab, lines: string[], problems: string[], moments: Pictured[]): Promise<void> {
  const size = (): string => {
    const box = boxOf(element('#merchant .mc-box'));
    return `${box.width.toFixed(0)}x${box.height.toFixed(0)}`;
  };
  const gear = size();
  await lab.clickOn(element('#merchant .mc-tab[data-tab="curios"]'));
  await lab.step(SETTLE);
  await cardPictures(lab);
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.step(2);
  const listed = leaving(['#merchant .mc-box', '#merchant .mc-tab', '#decor-buy .db-restock', '#decor-buy .db-card',
    '#decor-buy .db-list-close']);
  const list = size();
  moments.push(await lab.screen('merchant-curios', ['the Curios tab: today\'s pieces']));
  const card = document.querySelector<HTMLElement>('#decor-buy .db-card');
  let one: string[] = [];
  let shown = 'no card';
  if (card) {
    await lab.clickOn(card);
    await lab.step(SETTLE);
    await cardPictures(lab);
    await lab.mouseTo({ x: 2, y: 2 });
    await lab.step(2);
    one = leaving(['#merchant .mc-box', '#merchant .mc-tab', '#decor-buy .db-restock', '#decor-buy .db-fill',
      '#decor-buy .db-buy', '#decor-buy .db-back', '#decor-buy .db-close']);
    shown = size();
    moments.push(await lab.screen('merchant-curio-buy', ['the Curios tab: one piece to buy']));
  }
  await lab.clickOn(element('#merchant .mc-tab[data-tab="gear"]'));
  await lab.step(SETTLE);
  lines.push(`the Curios tab: the window ${gear} on Gear, ${list} as a list, ${shown} as one piece; `
    + `outside the window: ${[...listed, ...one].join('; ') || 'nothing'}`);
  if (listed.length) problems.push(`the Curios tab's list leaves the window: ${listed.join('; ')}`);
  if (one.length) problems.push(`the Curios tab's piece leaves the window: ${one.join('; ')}`);
  if (!card) problems.push('the Curios tab lists no piece');
  else if (list !== gear || shown !== gear)
    problems.push(`the window changes size on the Curios tab: ${gear}, ${list}, ${shown}`);
}
