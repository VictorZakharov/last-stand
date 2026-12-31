// `lab insights`'s E Read and its put back (#964; from the owner's play: "reading a book should be an (E) Read and not
// automatic", "it should be possible to interrupt reading and put it back", "we need to display study progress while
// reading a book"). A study's first book walked to by the game's own walk and stood at with nothing pressed: never
// taken up, its marker saying E Read and the tracker's button Read. Then E, as the player presses it: the book taken
// up and read, the tracker's bar rising as he reads and its button saying Interrupt. E again: the book put back
// unread, the study still on that book, lit again, the bar back where it was. Last the tracker's Read pressed, a
// finger's way with no E: the book taken up, and read through (`insightsReadThrough.ts`). Its canaries
// (`studyPlant.readsItself`, `putIgnored`): the book taken up as he comes
// to it, and E with a book up doing nothing.
import { elementUnder, middleOf, type Lab, type Pictured } from './lab';
import {
  beginStudy, leaveStudy, studyAction, studyMarkerSaid, studyShare, studying,
} from '../../../src/game/study';
import { standWorld } from '../../../src/game/studyBooks';
import { goTo } from '../../../src/game/village';
import { study } from '../../../src/world/studyBooks';
import { readsThrough } from './insightsReadThrough';
import { FOE, WALK_MOST, whereHe } from './insightsWalk';

/** frames he stands at his book with nothing pressed (a book that takes itself up is up long before) */
const LINGER = 90;
/** frames read between the bar's two readings */
const READ_FRAMES = 40;
/** the most frames a book's take, or its put back once E cut its read short, may take (Hollis's beats) */
const BEATS_MOST = 60 * 20;
/** frames for the tracker's Read to take the book up */
const PRESS_MOST = 120;
/** how far the bar may stand past where it was once the book is put back (a share) */
const SHARE_SLACK = 0.001;

/** The tracker's action button as it shows: its words, or none while it's hidden. */
function actionSaid(): string {
  const button = document.querySelector<HTMLElement>('#study-track .st-act');
  if (!button || button.classList.contains('hidden')) return 'none';
  return button.querySelector('.st-act-say')?.textContent ?? '';
}

/** A share as a percentage. */
const percent = (share: number): string => `${(share * 100).toFixed(1)}%`;

/** Whether `done` comes true within `frames`, stepping the game. */
async function reached(lab: Lab, done: () => boolean, frames: number): Promise<boolean> {
  try {
    await lab.until(done, frames, 'never');
    return true;
  } catch {
    return false;
  }
}

/** E pressed for a frame, as the player presses it. */
async function pressE(lab: Lab): Promise<void> {
  await lab.step(1, () => ({ keys: ['e'] }));
}

/** He walks to his book's stand by the game's own walk until Read is offered there, or the book is taken up. */
async function walkToHisBook(lab: Lab): Promise<boolean> {
  const at = standWorld(studying()!.src);
  goTo(at.x, at.z);
  return reached(lab, () => studyAction() === 'read' || studying()?.phase !== 'walk', WALK_MOST);
}

/** At his book with nothing pressed: not taken up, E Read over it and Read in the tracker. Whether it waited. */
async function waitsForE(lab: Lab, lines: string[], problems: string[]): Promise<boolean> {
  await lab.step(LINGER);
  const phase = studying()?.phase ?? 'no study';
  lines.push(`at his book with nothing pressed for ${LINGER} frames: ${phase === 'walk' ? 'not taken up' : phase}, `
    + `its marker "${studyMarkerSaid()}", the tracker's button "${actionSaid()}"`);
  if (phase !== 'walk') {
    problems.push(`his book was taken up with no E pressed (${phase})`);
    return false;
  }
  if (studyMarkerSaid() !== 'E Read') problems.push(`at his book the marker says "${studyMarkerSaid()}", not E Read`);
  if (actionSaid() !== 'Read') problems.push(`at his book the tracker's button says "${actionSaid()}", not Read`);
  return true;
}

/** E at the book (unless it was taken up by itself): it's taken up and read, the bar rising as he reads and the
 *  tracker's button saying Interrupt. */
async function readsByE(lab: Lab, press: boolean, before: number, lines: string[], problems: string[]):
  Promise<boolean> {
  if (press) await pressE(lab);
  if (!(await reached(lab, () => studying()?.phase === 'read', BEATS_MOST))) {
    problems.push(`E at his book took it up to no read (${studying()?.phase ?? 'no study'})`);
    return false;
  }
  const early = studyShare();
  await lab.step(READ_FRAMES);
  const later = studyShare();
  lines.push(`E pressed: he reads, the study's bar ${percent(before)} at the book, ${percent(early)} as he begins, `
    + `${percent(later)} ${READ_FRAMES} frames on; the tracker's button "${actionSaid()}"`);
  if (!(later > early)) problems.push('the study\'s bar stood still as he read');
  if (actionSaid() !== 'Interrupt') problems.push(`while he reads the tracker's button says "${actionSaid()}"`);
  return true;
}

/** E with the book up: put back unread, the study still on that book, lit again, the bar back where it was. */
async function putsBackByE(lab: Lab, before: number, lines: string[], problems: string[]): Promise<void> {
  const done = studying()!.done;
  await pressE(lab);
  const back = await reached(lab, () => studying()?.phase === 'walk' || !studying(), BEATS_MOST);
  const s = studying();
  const lit = study.closed.filter((book) => book.visible).length;
  lines.push(`E pressed again: ${s ? `${s.phase}, ${s.done} of ${s.books} read (${done} before)` : 'no study'}, `
    + `${lit} book(s) lit, the bar ${percent(studyShare())}`);
  if (!back || !s) {
    problems.push('E with a book up never put it back');
    return;
  }
  if (s.done !== done) problems.push('E with a book up let him read it to its end: the book put back counted read');
  if (lit !== 1) problems.push(`${lit} books lit once his book was put back unread, not one`);
  if (studyShare() > before + SHARE_SLACK) problems.push('the study\'s bar kept the book put back unread');
}

/** The tracker's Read pressed where it's drawn, with no E: the book taken up. */
async function readsByButton(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  if (!(await walkToHisBook(lab)) || studyAction() !== 'read') {
    problems.push(`back at his book no Read was offered: ${whereHe(standWorld(studying()!.src))}`);
    return;
  }
  const act = document.querySelector<HTMLElement>('#study-track .st-act')!;
  const middle = middleOf(act);
  const under = elementUnder(middle.x, middle.y);
  await lab.clickOn(act);
  const took = await reached(lab, () => studying()?.phase !== 'walk', PRESS_MOST);
  lines.push(`the tracker's Read pressed: ${took ? `taken up (${studying()?.phase})` : 'nothing'}`);
  // (what lay there is said: the slow game's prompt once came over the tracker and took the press)
  const got = under && !act.contains(under) ? `: ${under.id || under.className} lay over it` : '';
  if (!took) problems.push(`the tracker's Read took no book up${got}`);
}

/** A study's first book read by E and put back by E, then read by the tracker's button (the module's header). */
export async function readKeyAndPutBack(lab: Lab, lines: string[], problems: string[]): Promise<Pictured[]> {
  const moments: Pictured[] = [];
  if (!beginStudy(FOE)) {
    problems.push('no study could be begun for E Read');
    return moments;
  }
  try {
    if (!(await walkToHisBook(lab))) {
      problems.push(`E Read: his book never reached: ${whereHe(standWorld(studying()!.src))}`);
      return moments;
    }
    // (a book taken up by itself is a problem, and the rest still read: the canary's E that does nothing too)
    const waited = await waitsForE(lab, lines, problems);
    if (waited) {
      moments.push(await lab.screen('insights-read-prompt', ['at his book: E Read over it, Read in the tracker']));
    }
    const before = waited ? studyShare() : 0;
    if (!(await readsByE(lab, waited, before, lines, problems))) return moments;
    moments.push(await lab.screen('insights-read-progress', ['reading by E: the study\'s bar under the tracker\'s '
      + 'head, Interrupt beside Stop']));
    await putsBackByE(lab, before, lines, problems);
    if (studying()?.phase !== 'walk') return moments;
    await readsByButton(lab, lines, problems);
    moments.push(...(await readsThrough(lab, lines, problems)));
  } finally {
    leaveStudy();
    await lab.step(2);
  }
  return moments;
}
