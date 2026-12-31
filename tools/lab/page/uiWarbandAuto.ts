// `lab ui`'s `warbandAuto` state: the light running round a card on Autoplay (`src/ui/screens/warband/autoRun.ts`; from
// the owner: "autoplay needs to animate border like in most games with autoplay cast"). With motion let run, one lap is
// stepped and the streaks read where the engine draws them: each side of the card must be crossed, by moves of a
// frame's length, and no other card may have a light. With reduced motion none may be drawn. Then a lap is filmed.
import { AUTO_RUN } from '../../../src/ui/screens/warband/autoRun';
import { husksWaitedFor } from './uiWarband';
import type { Found, Planted } from './uiKit';
import { boxOf, type Lab, type Pictured } from './lab';

/** a lap of the light (frames at 60 a second), and the frames between two of the film's pictures */
const LAP = 156;
const FILM_EVERY = 3;
/** the most a streak goes in a frame (css px): a card's round over its lap, twice over for the frames' slack */
const MOST_A_FRAME = 12;
/** what the film shows round the card (css px) */
const ROUND = 60;

/** Planted fault in the light around the automatic play card. */
export const AUTO_CANARY: Planted = { name: 'the light stands still', what: 'an Autoplay card with no light moving' };

const streaks = (card: Element): HTMLElement[] => [...card.querySelectorAll<HTMLElement>('.wb-streak')];
const sideOf = (streak: Element): string => (streak.parentElement as HTMLElement).dataset.side!;

/** Whether any of a streak shows inside its side's strip. */
function crosses(streak: Element): boolean {
  const own = boxOf(streak);
  const strip = boxOf(streak.parentElement!);
  return own.width > 0 && own.left < strip.right && own.right > strip.left
    && own.top < strip.bottom && own.bottom > strip.top;
}

/** One lap stepped: the sides crossed, and the longest move of a streak in a frame. */
async function lapRead(lab: Lab, card: Element): Promise<{ sides: Set<string>; moved: number; most: number }> {
  const sides = new Set<string>();
  let moved = 0;
  let most = 0;
  let before = new Map<Element, DOMRect>();
  for (let frame = 0; frame < LAP; frame++) {
    await lab.step(1);
    const now = new Map<Element, DOMRect>();
    for (const streak of streaks(card).filter(crosses)) {
      const box = boxOf(streak);
      const was = before.get(streak);
      const step = was ? Math.hypot(box.left - was.left, box.top - was.top) : 0;
      if (step > 0) sides.add(sideOf(streak));
      moved += step;
      most = Math.max(most, step);
      now.set(streak, box);
    }
    before = now;
  }
  return { sides, moved, most };
}

/** Check the moving light on the automatic play card. */
export async function autoLightShown(canary: boolean, lab: Lab): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  const card = await husksWaitedFor(lab);
  const still = streaks(card).filter(crosses).length;
  if (still) found.problems.push(`warband: ${still} streaks drawn under reduced motion`);
  AUTO_RUN.runs = !canary;
  await lab.reduceMotion(false);
  try {
    // (waited for afresh: what the kit draws of a card is settled as it's first waited for)
    await husksWaitedFor(lab);
    const { sides, moved, most } = await lapRead(lab, card);
    found.lines.push(`warband: Autoplay's light crossed ${sides.size} sides in a lap, ${most.toFixed(1)} px a frame`);
    if (moved === 0) found.problems.push(`warband: ${AUTO_CANARY.name}`);
    else if (sides.size < 4) found.problems.push(`warband: Autoplay's light crossed ${[...sides].join(', ')} alone`);
    if (most > MOST_A_FRAME) found.problems.push(`warband: Autoplay's light jumped ${most.toFixed(1)} px in a frame`);
    const others = [...document.querySelectorAll('#warband .wb-card:not(.wished)')];
    const lit = others.filter((other) => streaks(other).some(crosses)).length;
    if (lit) found.problems.push(`warband: ${lit} cards with a light, not on Autoplay`);
  } finally {
    AUTO_RUN.runs = true;
    await lab.reduceMotion(true);
  }
  return found;
}

/** A lap filmed, close up round the card. */
export async function autoLightFilm(lab: Lab): Promise<Pictured[]> {
  await lab.reduceMotion(false);
  const card = await husksWaitedFor(lab);
  const box = boxOf(card);
  const x = Math.max(0, box.left - ROUND);
  const y = Math.max(0, box.top - ROUND);
  const clip = { x, y, width: box.width + ROUND * 3, height: innerHeight - y };
  const frames: Pictured[] = [];
  try {
    for (let at = 0; at < LAP; at += FILM_EVERY) {
      await lab.step(FILM_EVERY);
      const label = `warband-auto-${String(at / FILM_EVERY).padStart(3, '0')}`;
      frames.push(await lab.screenNow(label, [], clip));
    }
  } finally {
    await lab.reduceMotion(true);
  }
  return frames;
}
