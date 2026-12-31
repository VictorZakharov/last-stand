// tools/lab `quest`: the quest panel laid out and folded as the player sees it (issue #929, from Kenneth's play of
// #1063: its title ran past the screen's edge, and "quests will live there from now on": a panel folded by an arrow).
// Each part of the drawn card (`ui/questPanel.ts`) lies inside it, the card inside the window, and a line's words
// inside its own box: a text's words are drawn across their box, so a line wider than it was squeezed or cut. Its
// arrow folds the card to its header by a mouse's click and opens it by a finger's tap, the choice kept in its cookie;
// and its size stays as the count changes. Canaries: a longer title on one line, and an arrow that does nothing.
import type { Lab, Pictured } from './lab';
import { inWindow, painted } from './questCard';
import { QUEST_CARD, questCardDrawn, questCardParts } from '../../../src/ui/questPanel';
import { QUEST_FOLD } from '../../../src/ui/questTracker';
import { uiScales } from '../../../src/ui/scale';
import { readCookie, writeCookie } from '../../../src/core/cookies';

/** What a check of the card found: lines to report, problems, and moments pictured. */
export interface CardFound { lines: string[]; problems: string[]; moments: Pictured[] }

/** A box on the screen (css px). */
type Box = { x: number; y: number; w: number; h: number };

/** the cookie the game keeps the card's fold in (`ui/questTracker.ts`) */
const FOLDED_COOKIE = 'last-stand-quest-folded';
/** how far a part may lie past the card's box, or its words past its own (css px): a pixel's rounding */
const SLACK = 1;
/** the canary's title: the hunt's said on one line and longer, as the title that ran past the card's edge */
const LONG_TITLE = ' and the Seals of the Old Chapter';
/** folded, the card is at most this share of its open height */
const FOLDED_MOST = 0.7;

const found = (): CardFound => ({ lines: [], problems: [], moments: [] });

/** Whether `part` lies inside `card`, within a pixel's rounding. */
function inside(part: Box, card: Box): boolean {
  return part.x >= card.x - SLACK && part.y >= card.y - SLACK
    && part.x + part.w <= card.x + card.w + SLACK && part.y + part.h <= card.y + card.h + SLACK;
}

/** A box in words. */
const boxText = (box: Box): string =>
  `${Math.round(box.x)},${Math.round(box.y)} ${Math.round(box.w)}x${Math.round(box.h)}`;

/** What's wrong with the card's layout as drawn now `where`. */
function layoutProblems(card: Box, where: string): string[] {
  const wrong: string[] = [];
  if (!inWindow(card)) wrong.push(`quest: the card ${where} runs off the screen (${boxText(card)})`);
  for (const part of questCardParts(uiScales.hud)) {
    if (!part.box) continue;
    if (!inside(part.box, card)) wrong.push(`quest: the card's ${part.name} ${where} lies past its edge`);
    if (part.words !== null && part.words > part.box.w + SLACK) {
      wrong.push(`quest: the card's ${part.name} ${where} is ${Math.round(part.words)} px of words in `
        + `${Math.round(part.box.w)} px`);
    }
  }
  return wrong;
}

/** The card laid out as drawn `where`: inside the window, each part inside it and each line's words inside its part.
 *  Its canary says a longer title on one line. */
export async function cardLaidOut(lab: Lab, where: string, canary: boolean): Promise<CardFound> {
  const out = found();
  const title = document.querySelector<HTMLElement>('#quest .q-title')!;
  const was = title.textContent ?? '';
  if (canary) {
    QUEST_CARD.titleOneLine = true;
    title.textContent = was + LONG_TITLE;
  }
  await painted(lab);
  const card = questCardDrawn();
  const wrong = card ? layoutProblems(card, where) : [`quest: no card drawn ${where}`];
  if (card)
    out.lines.push(`card ${where} laid out: ${boxText(card)}, ${wrong.length ? 'WRONG' : 'every part inside it'}`);
  if (!canary) {
    out.problems.push(...wrong);
    return out;
  }
  out.problems.push(...wrong.map((problem) => `${problem} (canary)`));
  if (!wrong.length) out.problems.push(`quest: a title past the card's edge ${where} went unseen (canary missed)`);
  QUEST_CARD.titleOneLine = false;
  title.textContent = was;
  await painted(lab);
  return out;
}

/** Whether the page's card is folded to its header. */
const folded = (): boolean => document.querySelector('#quest')?.classList.contains('folded') ?? false;

/** The arrow's middle as drawn, if it's shown. */
function arrowMiddle(): { x: number; y: number } | null {
  const arrow = questCardParts(uiScales.hud).find((part) => part.name === 'arrow')?.box;
  return arrow ? { x: arrow.x + arrow.w / 2, y: arrow.y + arrow.h / 2 } : null;
}

/** The card opened, as a new hunt's is: a fold kept from an earlier run in this browser undone. */
export function cardOpened(): void {
  document.querySelector('#quest')?.classList.remove('folded');
  writeCookie(FOLDED_COOKIE, '0');
}

/** What's wrong with the card as a click on its arrow left it, from `open`. */
function foldProblems(open: Box, shut: Box | null): string[] {
  const kept = readCookie(FOLDED_COOKIE);
  const wrong: string[] = [];
  if (!folded()) wrong.push('quest: the arrow clicked never folded the card');
  if (!shut || shut.h > open.h * FOLDED_MOST) {
    wrong.push(`quest: folded, the card is ${shut ? Math.round(shut.h) : 0} px tall of ${Math.round(open.h)}`);
  }
  if (questCardParts(uiScales.hud).some((part) => part.name === 'count')) {
    wrong.push('quest: folded, the card still shows its count');
  }
  if (kept !== '1') wrong.push(`quest: the fold isn't kept (its cookie "${kept}")`);
  return wrong;
}

/** The card opened again by a finger's tap on its arrow: its line, problems and picture. */
async function openedByTap(lab: Lab, shut: Box | null, out: CardFound): Promise<void> {
  const at = arrowMiddle();
  if (at) await lab.tap(at);
  await painted(lab);
  const again = questCardDrawn();
  const reopened = !folded() && !!again && !!shut && again.h > shut.h * 1.4;
  const kept = readCookie(FOLDED_COOKIE);
  out.lines.push(`card opened by a tap: ${reopened ? 'open' : 'STILL FOLDED'}, kept "${kept}"`);
  if (!reopened) out.problems.push('quest: the arrow tapped never opened the card');
  if (kept !== '0') out.problems.push('quest: the card opened isn\'t kept open');
  out.moments.push(await lab.screen('quest-card-touch', ['opened again by a tap: the arrow a finger\'s size']));
}

/** The arrow folds the card to its header by a mouse's click and opens it again by a finger's tap, each kept in the
 *  cookie; pictured folded and opened. Its canary has the arrow do nothing. */
export async function cardFolds(lab: Lab, canary: boolean): Promise<CardFound> {
  const out = found();
  await painted(lab);
  const open = questCardDrawn();
  const at = arrowMiddle();
  if (!open || !at) {
    out.problems.push('quest: no card or arrow drawn to fold');
    return out;
  }
  if (canary) QUEST_FOLD.dead = true;
  await lab.click(at);
  await painted(lab);
  const shut = questCardDrawn();
  const wrong = foldProblems(open, shut);
  out.lines.push(`card folded by a click: ${folded() ? 'folded' : 'OPEN'}, ${shut ? Math.round(shut.h) : 0} px tall `
    + `of ${Math.round(open.h)}, kept "${readCookie(FOLDED_COOKIE)}"`);
  if (canary) {
    QUEST_FOLD.dead = false;
    out.problems.push(...wrong.map((problem) => `${problem} (canary)`));
    if (!wrong.length) out.problems.push('quest: an arrow doing nothing went unseen (canary missed)');
    return out;
  }
  out.problems.push(...wrong);
  if (shut) out.problems.push(...layoutProblems(shut, 'folded'));
  out.moments.push(await lab.screen('quest-card-folded', ['the card folded to its header by its arrow']));
  await openedByTap(lab, shut, out);
  // (the mouse moved again, out of touch mode)
  await lab.mouseTo({ x: innerWidth / 2, y: innerHeight / 2 });
  await lab.mouseTo({ x: innerWidth / 2 + 40, y: innerHeight / 2 + 20 });
  await painted(lab);
  return out;
}

/** The card's open size at two readings, the count changed between them and nothing else: the same, or it jumped. */
export function cardSteady(first: Box | null, second: Box | null, between: string): CardFound {
  const out = found();
  if (!first || !second) return out;
  const same = Math.abs(first.w - second.w) <= SLACK && Math.abs(first.h - second.h) <= SLACK;
  out.lines.push(`card ${between}: ${Math.round(first.w)}x${Math.round(first.h)} and `
    + `${Math.round(second.w)}x${Math.round(second.h)}${same ? ', the same' : ', MOVED'}`);
  if (!same) out.problems.push(`quest: the card changed size ${between}`);
  return out;
}

/** The card folded by its arrow and pictured as `name`, then opened again by it (out of doors, the minimap above it:
 *  the pictures a PR shows). Its problem if the arrow left it as it was. */
export async function pictureFolded(lab: Lab, name: string, note: string): Promise<CardFound> {
  const out = found();
  await painted(lab);
  const at = arrowMiddle();
  if (!at) return { ...out, problems: ['quest: no arrow drawn to fold the card by'] };
  await lab.click(at);
  await painted(lab);
  if (!folded()) out.problems.push(`quest: the arrow clicked never folded the card (${note})`);
  out.moments.push(await lab.screen(name, [note]));
  const back = arrowMiddle();
  if (back) await lab.click(back);
  await painted(lab);
  if (folded()) out.problems.push(`quest: the arrow clicked never opened the card again (${note})`);
  return out;
}
