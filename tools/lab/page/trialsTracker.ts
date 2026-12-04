// tools/lab `trials`: the quest card with the Trials' quest taken up, as the player sees it (from Kenneth's play of
// #1130's preview: the step "Go through the crack in the ruins behind the hall of heroes" ran past the card's right
// edge, cut mid-word, a faint copy under it). The card is laid out as `quest`'s check of it has it (each part inside
// the card, a line's words inside its own box: `questCardLayout.ts`), no two of its lines drawn over each other, and
// pictured round itself. Its canary is `quest`'s: the title said on one line and longer.
import type { Clip, Lab, Pictured } from './lab';
import { cardLaidOut, cardOpened } from './questCardLayout';
import { painted } from './questCard';
import { questCardDrawn, questCardParts, type CardPart } from '../../../src/ui/questPanel';
import { uiScales } from '../../../src/ui/scale';

/** What the card's check found: its lines, its problems and whether its canary was caught. */
export interface TrackerFound { lines: string[]; problems: string[]; caught: boolean }

/** the room left round the card in its picture (css px) */
const AROUND = 12;

/** how far two of the card's lines may overlap (css px): a pixel's rounding */
const SLACK = 1;

/** Whether two parts' boxes overlap by more than a pixel's rounding. */
function overlap(one: CardPart, other: CardPart): boolean {
  const a = one.box;
  const b = other.box;
  if (!a || !b) return false;
  const across = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const down = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return across > SLACK && down > SLACK;
}

/** The card's lines drawn over each other, by name (the title and its arrow stand side by side, never over). */
function overlaps(): string[] {
  const parts = questCardParts(uiScales.hud);
  const wrong: string[] = [];
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      if (overlap(parts[i], parts[j])) wrong.push(`quest: the card's ${parts[i].name} and ${parts[j].name} overlap`);
    }
  }
  return wrong;
}

/** The card's box with room round it, for its picture. */
function clipRound(card: { x: number; y: number; w: number; h: number }): Clip {
  const x = Math.max(0, card.x - AROUND);
  const y = Math.max(0, card.y - AROUND);
  return { x, y, width: card.w + AROUND * 2, height: card.h + AROUND * 2 };
}

/** The card with the quest taken up, out of doors: laid out inside itself and pictured (`canary`: a longer title said
 *  on one line, which must be found). */
export async function trackerChecked(lab: Lab, moments: Pictured[], canary: boolean): Promise<TrackerFound> {
  cardOpened();
  await painted(lab);
  const laid = await cardLaidOut(lab, 'with the Trials quest', false);
  const lineOver = overlaps();
  laid.problems.push(...lineOver);
  laid.lines.push(`card's lines with the Trials quest: ${lineOver.length ? 'OVERLAP' : 'none over another'}`);
  const card = questCardDrawn();
  if (card) {
    const note = 'the quest card with the Trials quest taken up: its step wrapped inside it';
    moments.push(await lab.screen('trials-tracker', [note], clipRound(card)));
  }
  const found: TrackerFound = { lines: laid.lines, problems: laid.problems, caught: true };
  if (!canary) return found;
  const planted = await cardLaidOut(lab, 'with the Trials quest', true);
  found.caught = !planted.problems.some((problem) => problem.includes('canary missed'));
  return found;
}
