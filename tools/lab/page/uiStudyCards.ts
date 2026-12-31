// `lab ui`'s `studyCards` state (src/ui/topMiddle.ts): the small cards
// that come by themselves at the top's middle, each
// shown while a study's tracker stands there: every one must show whole inside the window and over none of the tracker,
// whose Read and Stop a click then reaches. From `lab insights`: the prompt to send a performance report came over the
// tracker on a slow PC, and the click on Read went to the prompt. Its canary has the cards take no heed of the tracker.
// And the `cardsTogether` state: every two of them shown at once in the village, neither over the other and both inside
// the window (from `lab saverefused` on a loaded PC: the prompt lay over the card saying the browser isn't saving).
import { putAway } from '../../../src/perf/consent';
import { TOP_CARDS, TOP_MIDDLE } from '../../../src/ui/topMiddle';
import type { Found, Planted } from './uiKit';
import type { Lab, Pictured } from './lab';
import { openPerfAsk } from './uiPerfAsk';
import { intoStudy } from './uiStudyTrack';
import { boxOf } from './uiTouch';

const PROMPT = '#perf-ask';
/** the cards by their page elements, but the report's prompt, which is asked for as the game asks */
const CARDS = TOP_CARDS.map((id) => `#${id}`).filter((selector) => selector !== PROMPT);
/** the words given to a card shown by its class alone where it has none until the game says them */
const WORDS: Record<string, string> = {
  '#beta-notice .bn-title': 'You\'re trying the castle',
  '#beta-notice .bn-what': 'Highwarden, the Marshal\'s castle, is a beta feature: it\'s still being built.',
  '#beta-notice .bn-yes': 'Got it',
  '#ch-arrival span': 'Brother Hollis is on his way…',
  '#duel-ask-text': 'A partner asks for your place on the left.',
  '#cloud-toast .ct-text': 'This browser is not saving your progress. Keep this page open: the game keeps trying.',
};
const TRACK = '#study-track';
/** frames for a card to be drawn and to take its place */
const DRAWN = 4;
/** half a pixel's rounding of an edge (css px) */
const EDGE = 0.5;
/** the prompt as it was read, for the state's pictures (put away again by the time they're taken) */
let prompted: Pictured[] = [];
/** the problem the canary must raise */
export const STUDY_CARDS_CANARY: Planted = {
  name: 'lies over the study\'s tracker', what: 'the cards stood with no heed of the study\'s tracker',
};

/** the problem `cardsTogether`'s canary must raise */
export const CARDS_TOGETHER_CANARY: Planted = {
  name: 'lies over #cloud-toast', what: 'the cards stood with no heed of each other',
};

/** A study begun in the library, by mouse. */
export async function openStudyCards(lab: Lab): Promise<void> {
  await intoStudy(lab);
}

/** `selector`'s card read against the tracker and the window, now that it shows. */
function cardRead(selector: string): Found {
  const card = boxOf(selector);
  const track = boxOf(TRACK);
  if (!card) return { lines: [], problems: [`studyCards: ${selector} isn't shown`] };
  if (!track) return { lines: [], problems: ['studyCards: the study\'s tracker isn\'t shown'] };
  const gap = card.top - track.bottom;
  const lines = [`  ${selector}: ${card.width.toFixed(0)}x${card.height.toFixed(0)} px, `
    + `${gap.toFixed(0)} px under the tracker`];
  const problems: string[] = [];
  const beside = card.right <= track.left || card.left >= track.right;
  if (!beside && gap < -EDGE) problems.push(`studyCards: ${selector} lies over the study's tracker`);
  const inside = card.left >= -EDGE && card.top >= -EDGE && card.right <= innerWidth + EDGE
    && card.bottom <= innerHeight + EDGE;
  if (!inside) problems.push(`studyCards: ${selector} reaches past the window`);
  return { lines, problems };
}

/** `selector`'s card shown by its page element's class (given words where the game hasn't yet), or put away. */
function showByHand(selector: string, shown: boolean): void {
  document.querySelector<HTMLElement>(selector)!.classList.toggle('hidden', !shown);
  if (!shown) return;
  for (const [words, said] of Object.entries(WORDS)) {
    const element = document.querySelector<HTMLElement>(words)!;
    if (words.startsWith(selector) && !element.textContent) element.textContent = said;
  }
}

/** `selector`'s card shown by its page element's class, read, and put away. */
async function shownByHand(lab: Lab, selector: string): Promise<Found> {
  showByHand(selector, true);
  await lab.step(DRAWN);
  const found = cardRead(selector);
  showByHand(selector, false);
  await lab.step(1);
  return found;
}

/** The two cards read as they stand together: neither over the other, both inside the window. */
function pairRead(one: string, other: string): Found {
  const a = boxOf(one);
  const b = boxOf(other);
  if (!a || !b) return { lines: [], problems: [`cardsTogether: ${a ? other : one} isn't shown`] };
  const [upper, lower] = a.top <= b.top ? [a, b] : [b, a];
  const gap = lower.top - upper.bottom;
  const problems: string[] = [];
  const beside = a.right <= b.left || b.right <= a.left;
  if (!beside && gap < -EDGE) problems.push(`cardsTogether: ${one} lies over ${other} by ${(-gap).toFixed(0)} px`);
  if (lower.bottom > innerHeight + EDGE) {
    problems.push(`cardsTogether: ${one} and ${other} together reach past the window's foot`);
  }
  return { lines: [`  ${one} and ${other}: ${gap.toFixed(0)} px apart`], problems };
}

/** Every two of the cards shown at once and read, the pairs with the report's prompt last; the prompt with the card
 *  of a refused save pictured. */
async function everyPair(lab: Lab): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  const read = async (one: string, other: string): Promise<void> => {
    await lab.step(DRAWN);
    const pair = pairRead(one, other);
    found.lines.push(...pair.lines);
    found.problems.push(...pair.problems);
  };
  for (const [i, other] of CARDS.entries()) {
    showByHand(other, true);
    for (const one of CARDS.slice(i + 1)) {
      showByHand(one, true);
      await read(one, other);
      showByHand(one, false);
    }
    showByHand(other, false);
  }
  await openPerfAsk(lab);
  for (const other of CARDS) {
    showByHand(other, true);
    await read(PROMPT, other);
    if (other === '#cloud-toast') {
      prompted.push(await lab.screen(TOP_MIDDLE.clearsCards ? 'the prompt under a card' : 'the prompt over a card'));
    }
    showByHand(other, false);
  }
  return found;
}

/** Every two cards checked; with the canary, again with no heed of each other. */
export async function cardsTogetherChecked(lab: Lab, canary: boolean): Promise<Found> {
  const found = await everyPair(lab);
  if (!canary) return found;
  putAway();
  TOP_MIDDLE.clearsCards = false;
  try {
    const planted = await everyPair(lab);
    return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
  } finally {
    TOP_MIDDLE.clearsCards = true;
    await lab.step(DRAWN);
  }
}

/** Every card read in turn, the report's prompt last, pictured. */
async function everyCard(lab: Lab): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  const add = (one: Found): void => {
    found.lines.push(...one.lines);
    found.problems.push(...one.problems);
  };
  for (const selector of CARDS) add(await shownByHand(lab, selector));
  await openPerfAsk(lab);
  await lab.step(DRAWN);
  add(cardRead(PROMPT));
  const place = TOP_MIDDLE.clearsTrack ? 'under' : 'over';
  prompted.push(await lab.screen(`the prompt ${place} the tracker`));
  return found;
}

/** The prompt pictured as it was read, given once. */
export async function studyCardsPictures(): Promise<Pictured[]> {
  const taken = prompted;
  prompted = [];
  return taken;
}

/** The cards checked; with the canary, again with no heed of the tracker. */
export async function studyCardsChecked(lab: Lab, canary: boolean): Promise<Found> {
  const found = await everyCard(lab);
  if (!canary) return found;
  putAway();
  TOP_MIDDLE.clearsTrack = false;
  try {
    const planted = await everyCard(lab);
    return { lines: found.lines, problems: [...found.problems, ...planted.problems] };
  } finally {
    TOP_MIDDLE.clearsTrack = true;
    await lab.step(DRAWN);
  }
}
