// `lab guidewalk --wheel`: the guide's words turned down and back by the wheel while its pictures are still being
// made, as a player reads them on a first visit (from play, a picture of the ranger's tips, the last three bullets
// with no words: "this looks broken"): each hero's How to play, which scrolls on his card, and each page of the tips.
// A picture's draw fades the panels out for a frame, which walks the whole tree for what is seen, and a line that
// came into view in that walk was queued with its parent alone, so nothing painted it till it had been scrolled away
// and back (`WAKES` in src/ui/kit/panel.ts). The walk of clicks missed it: it makes every picture first and never
// scrolls. So the pictures are forgotten before each page, its wheel is turned as they come, and at each end of the
// page, once it stands still, every text it shows must hold a slot of the atlas (`textsUnpainted`). Pictures must
// have been made while it was scrolled, or nothing was measured. Its canary, `unqueued`, queues such a line as it
// was.
import type { Lab, PagePoint } from './lab';
import * as portraits from '../../../src/ui/guide/portraits';
import { textsUnpainted } from '../../../src/ui/kit/panel';
import { drawnAt } from '../../../src/ui/kit/press';
import { stillMaking } from '../../../src/ui/kit/drawn';

/** how far a turn of the wheel goes (css px), the turns each way and the frames between two */
const TURN_PX = 100;
const TURNS = 8;
/** the times a page is turned down and back, at most, till a picture comes meanwhile: on a busy PC the first of a hero,
 *  his large one, took longer than one */
const ROUNDS = 4;
const BETWEEN = 5;
/** the frames a page has to show itself before its first turn: a player turns the wheel before it's made whole */
const BEFORE = 2;
/** the frames a page stands still before its words are read, and the most it's waited for till it's made whole */
const STILL = 40;
const MADE_WITHIN = 400;

/** What was wheeled: a hero's card, or a page of the tips. */
export interface WheeledPage {
  name: string;
  /** the guide's pictures made while it was scrolled */
  pictures: number;
  /** its texts shown with no words drawn, standing at the end of its turns down, and back up */
  blankDown: string[];
  blankUp: string[];
}

/** The middle of what scrolls on the page, where the kit draws it: the hero's card, or the whole page of words. */
function scrolledMiddle(): PagePoint {
  const scrolled = document.querySelector('#guide .gh-told') ?? document.querySelector('#guide .gd-page');
  const box = scrolled && drawnAt(scrolled);
  if (!box) throw new Error('lab: guidewalk: the guide draws nothing to scroll');
  return { x: box.x + box.w / 2, y: box.y + box.h / 2 };
}

/** The page under `at` turned `TURNS` times by `px` and left standing: its blank texts then. */
async function turned(lab: Lab, at: PagePoint, px: number, frame: () => Promise<unknown>): Promise<string[]> {
  for (let turn = 0; turn < TURNS; turn++) {
    await lab.wheel(at, px);
    for (let i = 0; i < BETWEEN; i++) await frame();
  }
  for (let i = 0; i < MADE_WITHIN && stillMaking(); i++) await frame();
  for (let i = 0; i < STILL; i++) await frame();
  return textsUnpainted();
}

/** The entries of a section, by their names in the list. */
const entriesOf = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('#guide [data-ge]')].map((entry) => entry.dataset.ge!);

const clicked = (lab: Lab, selector: string): Promise<unknown> =>
  lab.clickOn(document.querySelector<HTMLElement>(`#guide ${selector}`)!);

/** How many of the guide's pictures are still to be made: the lists' small ones and the shown hero's large one. */
function picturesLeft(): number {
  const shown = document.querySelector<HTMLElement>('#guide .gh-hero')?.dataset.foe as portraits.Who | undefined;
  const large = shown && !portraits.portraitMade(shown) ? 1 : 0;
  return portraits.portraitsLeft().length + large;
}

/** Every hero's How to play and every page of the tips opened and wheeled down and back, `frame` a frame of the
 *  game's. */
export async function wheelPages(lab: Lab, frame: () => Promise<unknown>): Promise<WheeledPage[]> {
  const pages: WheeledPage[] = [];
  for (const section of ['heroes', 'tips']) {
    await clicked(lab, `[data-gs="${section}"]`);
    await frame();
    for (const entry of entriesOf()) {
      portraits.forgetPortraits();
      await clicked(lab, `[data-ge="${entry}"]`);
      if (section === 'heroes') await clicked(lab, '[data-gp="play"]');
      for (let i = 0; i < BEFORE; i++) await frame();
      const at = scrolledMiddle();
      const left = picturesLeft();
      const blankDown: string[] = [];
      const blankUp: string[] = [];
      for (let round = 0; round < ROUNDS && (!round || picturesLeft() >= left); round++) {
        blankDown.push(...await turned(lab, at, TURN_PX, frame));
        blankUp.push(...await turned(lab, at, -TURN_PX, frame));
      }
      pages.push({ name: entry, pictures: left - picturesLeft(), blankDown, blankUp });
    }
  }
  return pages;
}

/** A page's line. */
export function wheeledLine(page: WheeledPage): string {
  return `${page.name}'s page wheeled down and back, ${page.pictures} pictures made meanwhile: `
    + `${page.blankDown.length} texts blank at its foot, ${page.blankUp.length} back at its top`;
}

/** What's wrong with a page wheeled. */
export function wheeledProblems(page: WheeledPage): string[] {
  const blank = [...page.blankDown, ...page.blankUp];
  const words = blank.slice(0, 3).map((text) => JSON.stringify(text.slice(0, 40))).join(', ');
  return [
    ...(page.pictures > 0 ? [] : [`${page.name}: no picture was made while its page was scrolled: nothing measured`]),
    ...(blank.length ? [`${page.name}: ${blank.length} texts left with no words once scrolled: ${words}`] : []),
  ];
}
