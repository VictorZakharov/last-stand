// `lab ui`'s village card states (`uiStates/card*.ts`): the card a village object opens (`src/ui/villageCard.ts`),
// one page a state: a portal's (its starting wave and Enter), the War Table's,
// the chronicle's (the records and the save slots), the duel's menu, the great ledger. Each checked within the window
// with its page's own control shown; the canary hides that control, caught as none shown.
import { showVillageCard } from '../../../src/ui/villageCard';
import { HOUSE_OBJECTS } from '../../../src/data/houses';
import { selectTraining } from '../../../src/ui/menus';
import { drawnFor } from '../../../src/ui/kit/press';
import { VILLAGE_OBJECTS, type VillageObject, type VillageUse } from '../../../src/data/village';
import { boxOf, seenOf, type Lab } from './lab';
import { drawNow } from './light';
import { drawnCanvas, webGpuPixels } from './pixels';
import { caught, type Found } from './uiKit';

/** frames for the card to be written and drawn */
const SETTLE = 3;

/** Each page's control: what the page is for, which must show. */
const CONTROL: Record<CardPage, { selector: string; name: string }> = {
  portal: { selector: '#btn-start', name: 'Enter' },
  chronicle: { selector: '#btn-saves', name: 'the save slot button' },
  pvp: { selector: '#pvp-size', name: 'the fight\'s size' },
  records: { selector: '.rec-book', name: 'the ledger\'s pages' },
  warTable: { selector: '#war-modes', name: 'the mode selector' },
};

/** The card's pages, by the use of the object that opens each. */
export type CardPage = Extract<VillageUse, 'portal' | 'chronicle' | 'pvp' | 'records' | 'warTable'>;

/** The object opening `page`: the village's own, or the house of records' ledger, which is a room's. */
function objectFor(page: CardPage): VillageObject {
  const found = [...VILLAGE_OBJECTS, ...HOUSE_OBJECTS].find((object) => object.use === page);
  if (found) return found;
  const ledger: Partial<VillageObject> = { id: 'ledger', use: 'records', name: 'The Great Ledger' };
  return ledger as VillageObject;
}

/** The card opened on `page`. */
export async function openCard(lab: Lab, page: CardPage): Promise<void> {
  if (page === 'portal') selectTraining(false);
  showVillageCard(objectFor(page));
  await lab.step(SETTLE);
}

/** The card put away. */
export function closeCard(): void {
  selectTraining(false);
  showVillageCard(null);
}

/** A box as words. */
const boxWords = (box: DOMRect): string =>
  `${box.width.toFixed(0)}x${box.height.toFixed(0)} px at ${box.left.toFixed(0)}, ${box.top.toFixed(0)}`;

/** frames for the UI kit to draw the canary's plant */
const PLANT_FRAMES = 2;

/** Whether `inner` lies within `outer` (to half a px). */
const within = (inner: DOMRect, outer: DOMRect): boolean => inner.left >= outer.left - 0.5
  && inner.right <= outer.right + 0.5 && inner.top >= outer.top - 0.5 && inner.bottom <= outer.bottom + 0.5;

/** how far down from the selector's top its brass is looked for (css px),
 * and the least of its light over a key that the
 *  value between the keys must show too */
const FRAME_DEEP = 3;
const FRAME_KEPT = 0.6;
/** where the canary reads instead: this far down, on the card's bare ground over the selector (css px) */
const OFF_FRAME = -7;

/** The wave selector's brass frame read along its top off the frame drawn: over the wave's own number it's as bright as
 *  over the key before it (from play: the number's dark ground covered the frame over its whole width). */
function frameChecked(lab: Lab, canary: boolean): Found {
  const selector = boxOf(document.getElementById('opt-wave')!);
  const [key, value] = ['button', '.wv-val'].map((each) => boxOf(document.querySelector(`#opt-wave ${each}`)!));
  drawNow(lab);
  const scale = drawnCanvas().width / innerWidth;
  const brightest = (over: DOMRect, down: number): number => {
    const left = over.left + over.width * 0.4;
    const area = { left, top: selector.top + down, width: over.width * 0.2, height: FRAME_DEEP };
    const { data } = webGpuPixels({
      left: area.left * scale, top: area.top * scale, width: area.width * scale, height: area.height * scale,
    });
    let most = 0;
    for (let i = 0; i < data.length; i += 4) most = Math.max(most, data[i] + data[i + 1] + data[i + 2]);
    return most / 3;
  };
  const over = [brightest(key, 0), brightest(value, canary ? OFF_FRAME : 0)];
  const [onKey, onValue] = over.map((light) => light.toFixed(0));
  const lines = [`  the selector's frame: ${onKey} of 255 over a key, ${onValue} over the wave`];
  const broken = over[1] < over[0] * FRAME_KEPT;
  return {
    lines,
    problems: broken ? [`card portal: the selector's frame is broken over the wave (${onValue} of ${onKey})`] : [],
  };
}

/** The card within the window, its title and its page's control shown. */
export async function cardChecked(lab: Lab, page: CardPage, canary: boolean): Promise<Found> {
  const control = CONTROL[page];
  const controlElement = document.querySelector(`#vcard ${control.selector}`);
  // (read before the plant: the card laid out without its control has the selector elsewhere)
  const frame = page === 'portal' ? frameChecked(lab, canary) : undefined;
  if (canary) controlElement?.classList.add('hidden');
  // (the plant drawn by the UI kit in its next frames: read at once, the card still showed the control)
  if (canary) await lab.step(PLANT_FRAMES);
  const window_ = new DOMRect(0, 0, innerWidth, innerHeight);
  const card = boxOf(document.getElementById('vcard')!);
  const title = document.querySelector('#vcard .vc-title')!;
  const controlBox = controlElement && seenOf(controlElement) ? boxOf(controlElement) : new DOMRect();
  const lines = [
    `  the card: ${boxWords(card)}, titled "${title.textContent}"`,
    `  ${control.name}: ${boxWords(controlBox)}`,
  ];
  const problems: string[] = [];
  if (card.width < 1) problems.push(`card ${page}: not shown`);
  else if (!within(card, window_)) problems.push(`card ${page}: reaches past the window`);
  if (controlBox.width < 1) problems.push(`card ${page}: no ${control.name} shown`);
  else if (!within(controlBox, card)) problems.push(`card ${page}: ${control.name} past the card`);
  // (every visible `.btn.big` inside the card — e.g. "Enter the Training Grounds" — must keep its own text panel inside
  // both the button and the card: with `.btn`'s `whole: true` inherited, long labels overflowed past both)
  for (const button of document.querySelectorAll<HTMLElement>('#vcard .btn.big')) {
    if (!seenOf(button)) continue;
    const btnBox = boxOf(button);
    if (!within(btnBox, card)) problems.push(`card ${page}: button "${button.textContent?.trim()}" past the card`);
    const panel = drawnFor(button);
    for (const child of panel?.inside ?? []) {
      const r = child.rect();
      if (!r || r.w < 1) continue;
      const childBox = new DOMRect(r.x, r.y, r.w, r.h);
      if (!within(childBox, btnBox)) {
        problems.push(
          `card ${page}: button "${button.textContent?.trim()}" text (${boxWords(childBox)}) overflows its button (` +
          `${boxWords(btnBox)})`
        );
      }
    }
  }
  if (canary) controlElement?.classList.remove('hidden');
  if (frame) {
    lines.push(...frame.lines);
    problems.push(...frame.problems);
  }
  return { lines, problems };
}

/** What the canary must raise; a portal's, its selector's frame read off the frame too. */
const HIDDEN = { name: 'shown', what: 'the page\'s control hidden' };
/** Check that a hidden village card is detected. */
export const cardCanary = caught(HIDDEN);
/** Check the planted faults specific to portal cards. */
export const portalCanary = caught(HIDDEN, {
  name: 'frame is broken',
  what: 'the selector read where it has no frame',
});
