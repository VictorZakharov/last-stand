// `lab insights`'s reads of the scroll shelf's list (#964; ui/screens/study/): the whole box inside the window, its
// foes as cards two across on a wide screen, each card's words inside it, the whole list shown without a scroll on a
// desktop, and a foe's card beside it as a row is hovered or held by a finger: the right foe's, inside the window,
// clear of the row and gone as the pointer leaves. From Kenneth's play: the list ran off the window's right ("…and you
// s", "3 books, ~3", Leave past its edge), and "a hover card" with the foe; from Victor's: "display the list as
// cards... then we might not need scroll at all, on desktop anyway".
import { realWait, type Lab, type Pictured, boxOf, revealOf, scrollMoreOf } from './lab';
import { wordsCut } from '../../../src/ui/kit/press';
import { followAll } from '../../../src/ui/kit/sheetDirty';
import { Vec3 } from './sceneApi.ts';
import { HOUSES } from '../../../src/data/houses';
import { cardPlant, foeCardShown } from '../../../src/ui/screens/study/foeCard';
import { studyListPlant } from '../../../src/ui/screens/study/studySheet';
import { builtRoom } from './roomFrame';

/** how far past the window's edge a box may be measured and still be in it (css px: the browser's rounding) */
const EDGE = 1;
/** how long a finger is held on a row for its card (ms: past the card's own hold) */
const HELD_MS = 600;
/** time for a lifted finger's click to come (ms of the browser's) */
const CLICK_MS = 80;
/** the row of the foe picked in the list, if any */
const pickedRow = (): HTMLElement | null => document.querySelector<HTMLElement>('#study .sd-foe.picked');
/** a desktop's window, where the whole list is shown without a scroll (css px: wider than a narrow screen's one
 *  card across, taller than a short screen) */
const DESKTOP = { wide: 900, tall: 700 };
/** the list's scroll past what it shows that still counts as none (css px: the browser's rounding) */
const NO_SCROLL = 2;
/** the least width a card's words may be drawn in (css px): less, they're drawn nowhere */
const WORDS_LEAST = 8;
/** frames for the kit to lay the list out again (a plant, and the list as it was after) */
const LAID = 2;

const el = (s: string): HTMLElement => document.querySelector<HTMLElement>(s)!;

/** Whether `r` lies inside the window. */
const inWindow = (r: DOMRect): boolean =>
  r.left >= -EDGE && r.top >= -EDGE && r.right <= innerWidth + EDGE && r.bottom <= innerHeight + EDGE;

/** Whether two boxes share any area. */
const overlap = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right - EDGE && b.left < a.right - EDGE && a.top < b.bottom - EDGE && b.top < a.bottom - EDGE;

/** The list's box, its buttons and every card's words inside the window, the cards two across on a wide screen
 *  and the whole list shown without a scroll on a desktop. */
export async function listFits(lab: Lab, lines: string[], problems: string[], canary = false): Promise<void> {
  // (the canaries: the box 94vw though zoomed by --ui, its words let overrun, and the cards one across as the rows
  // were, which a desktop's list must scroll for)
  const old = canary ? document.head.appendChild(document.createElement('style')) : null;
  if (old) {
    old.textContent = '#study .sd-box { min-width: calc(94vw * 1.3) !important; max-width: none !important; }'
      + ' #study .sd-line > span { overflow: visible !important; text-overflow: clip !important; }';
  }
  studyListPlant.oneAcross = canary;
  studyListPlant.linesShrunk = canary;
  followAll();
  // (read as the kit draws it after the plant: read in the same frame, the list's layout was the frame before's)
  await lab.step(LAID);
  try {
    readFit(lines, problems);
  } finally {
    studyListPlant.oneAcross = false;
    studyListPlant.linesShrunk = false;
    followAll();
    await lab.step(LAID);
    // (the kit follows its screens' own elements, not a style put in the page's head and taken out again: left so,
    // it drew the list as wide as the plant made it, and the card's hover after aimed at a row 339 px off the window)
    if (old) {
      old.remove();
      followAll();
    }
  }
}

/** The list's fit read (`listFits`). */
function readFit(lines: string[], problems: string[]): void {
  const parts = ['.sd-box', '.sd-go', '.sd-close', '.sd-sub', '.sd-list'].map((s) => el(`#study ${s}`));
  // (the cells of the rows the list shows: those scrolled out of it lie past its foot, under the window's edge)
  const shows = boxOf(el('#study .sd-list'));
  const cells = [...document.querySelectorAll<HTMLElement>('#study .sd-foe .sd-line > span')].filter((c) => {
    const r = boxOf(c);
    return c.offsetParent && r.bottom > shows.top && r.top < shows.bottom;
  });
  const shown = [...parts.filter((part) => part.offsetParent), ...cells];
  const outside = shown.filter((part) => !inWindow(boxOf(part)));
  // (a cell whose words overrun it, cut by nothing: the old columns pushed the box wider than the window)
  const cut = (c: HTMLElement) => getComputedStyle(c).textOverflow === 'ellipsis';
  const overrun = cells.filter((c) => wordsCut(c) && !cut(c));
  // (words given no room are drawn nowhere: the cards' names once, an ellipsis excusing them as cut)
  const unseen = cells.filter((cell) => cell.textContent && boxOf(cell).width < WORDS_LEAST);
  const strays = cells.filter((cell) => !within(boxOf(cell), boxOf(cell.closest<HTMLElement>('.sd-foe')!)));
  const across = cardsAcross();
  const scroll = scrollMoreOf(el('#study .sd-list'));
  const box = boxOf(parts[0]);
  lines.push(`the list at ${innerWidth}x${innerHeight}: its box ${Math.round(box.width)} css px wide at `
    + `${Math.round(box.left)}..${Math.round(box.right)}, ${outside.length} parts outside the window, `
    + `${overrun.length} words overrun, ${unseen.length} given no room, ${strays.length} outside their cards, `
    + `${across} cards across, ${Math.round(scroll)} css px to scroll`);
  if (unseen.length) {
    const named = unseen.slice(0, 3).map((cell) => `"${cell.textContent}"`).join(', ');
    problems.push(`${unseen.length} of the list's words are given no room and drawn nowhere (${named})`);
  }
  if (outside.length) problems.push(`${outside.length} parts of the scroll shelf's list lie outside the window`);
  if (overrun.length) problems.push(`${overrun.length} of the list's words overrun their room`);
  if (strays.length) problems.push(`${strays.length} of the list's words lie outside their foe's card`);
  const desktop = innerWidth >= DESKTOP.wide && innerHeight >= DESKTOP.tall;
  if (innerWidth >= DESKTOP.wide && across < 2) {
    problems.push(`the list's cards stand ${across} across on a wide screen`);
  }
  if (desktop && scroll > NO_SCROLL) {
    problems.push(`a desktop's list scrolls ${Math.round(scroll)} css px: some foes are out of sight`);
  }
}

/** Whether box `inner` lies inside box `outer`. */
const within = (inner: DOMRect, outer: DOMRect): boolean =>
  inner.left >= outer.left - EDGE && inner.right <= outer.right + EDGE
  && inner.top >= outer.top - EDGE && inner.bottom <= outer.bottom + EDGE;

/** How many of the list's cards stand in its first row, as drawn. */
function cardsAcross(): number {
  const cards = [...document.querySelectorAll<HTMLElement>('#study .sd-foe')].map((card) => boxOf(card));
  if (!cards.length) return 0;
  const top = cards[0].top;
  return cards.filter((card) => Math.abs(card.top - top) <= EDGE).length;
}

/** how many frames the card's picture is waited for (the guide makes it behind the lobby, a piece a frame) */
const PICTURE_FRAMES = 900;

/** Whether the card's picture is drawn within `PICTURE_FRAMES`, the browser let go between frames (its pieces wait on
 *  the browser's own time). */
async function portraitDrawn(lab: Lab): Promise<boolean> {
  const pic = el('#study-card .sc-pic');
  for (let frame = 0; frame < PICTURE_FRAMES && pic.classList.contains('waiting'); frame += 3) {
    await lab.step(3);
    await realWait(4);
  }
  return !pic.classList.contains('waiting');
}

/** The card as the mouse hovers each of a few rows, and as a finger holds one: the right foe's, inside the window,
 *  clear of its row; gone as the pointer leaves. */
export async function cardShows(lab: Lab, lines: string[], problems: string[], canary: boolean): Promise<Pictured[]> {
  cardPlant.nextFoe = canary;
  cardPlant.holdPicks = canary;
  const rows = [...document.querySelectorAll<HTMLButtonElement>('#study .sd-foe')];
  const tried = [rows[0], rows[Math.floor(rows.length / 2)], rows[rows.length - 1]].filter(Boolean);
  const said: string[] = [];
  const moments: Pictured[] = [];
  try {
    for (const row of tried) {
      await lab.step(2);
      revealOf(row);
      await lab.step(2);
      const r = boxOf(row);
      await lab.mouseTo({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      await lab.step(2);
      const card = el('#study-card'), c = boxOf(card);
      const id = row.dataset.id;
      said.push(`${id}: ${foeCardShown() ?? 'none'}`);
      if (foeCardShown() !== id) problems.push(`hovering ${id}'s row showed ${foeCardShown() ?? 'no'} card`);
      else if (!inWindow(c)) problems.push(`${id}'s card lies outside the window`);
      else if (overlap(c, r)) problems.push(`${id}'s card lies over its own row`);
      if (row === tried[1]) {
        const drawn = await portraitDrawn(lab);
        if (!drawn) problems.push(`${id}'s card never showed its picture`);
        moments.push(await lab.screen('insights-card', [`the card of ${id}, its row hovered`]));
      }
    }
    await lab.mouseTo({ x: 2, y: 2 });
    await lab.step(2);
    const left = foeCardShown();
    if (left) problems.push(`the card of ${left} stays up after the pointer left the list`);
    // (a finger held on a row, and lifted)
    const held = tried[0];
    revealOf(held);
    await lab.step(2);
    const hr = boxOf(held);
    await lab.touchDown({ x: hr.left + hr.width / 2, y: hr.top + hr.height / 2 });
    await realWait(HELD_MS);
    await lab.step(1);
    const byFinger = foeCardShown();
    await lab.touchUp();
    // (the browser's click comes in a task after the lift)
    await realWait(CLICK_MS);
    await lab.step(1);
    const picks = pickedRow();
    said.push(`held by a finger: ${byFinger ?? 'none'}, lifted: ${foeCardShown() ?? 'none'}, picked `
      + `${picks?.dataset.id ?? 'none'}`);
    if (picks) {
      problems.push(`a finger held on ${held.dataset.id}'s row to read its card picked it as it lifted`);
      await lab.clickOn(picks);
      await lab.step(2);
    }
    if (byFinger !== held.dataset.id) {
      problems.push(`a finger held on ${held.dataset.id}'s row showed ${byFinger ?? 'no'} card`);
    }
    if (foeCardShown()) problems.push('the card stays up after the finger lifted');
  } finally {
    cardPlant.nextFoe = false;
    cardPlant.holdPicks = false;
  }
  lines.push(`the card as each row is hovered: ${said.join(', ')}`);
  return moments;
}

/** how far off its wall's face the plate's picture may hang (m: its frame's depth and a hair), and how far from
 *  facing straight into the room it may turn (its normal's dot with the wall's) */
const HANG = { near: 0.03, far: 0.08, square: 0.99 };

/** The study corner's plate hung flat on its wall: its picture just proud of the wall's face, facing the room.
 *  The canary moves it 0.3 m off the wall for the reading and back. */
export function plateHangs(lines: string[], problems: string[], canary: boolean): void {
  const room = builtRoom('library').group;
  const plate = room.getObjectByName('foe plate');
  if (!plate) { problems.push('no plate over the scroll shelf');
    return; }
  // (a room's still parts make no matrix of their own each frame: made here, as moved)
  if (canary) plate.position.z += 0.3;
  plate.updateMatrix();
  plate.updateWorldMatrix(true, false);
  const at = room.worldToLocal(plate.getWorldPosition(new Vec3()));
  const facing = new Vec3(0, 0, 1).transformDirection(plate.matrixWorld);
  if (canary) {
    plate.position.z -= 0.3;
    plate.updateMatrix();
    plate.updateWorldMatrix(true, false);
  }
  // (hung on whichever side wall the study corner is on)
  const side = Math.sign(at.x);
  const off = HOUSES.library.half[0] - Math.abs(at.x);
  const square = -side * facing.x;
  lines.push(`the plate over the scroll shelf: ${(off * 100).toFixed(1)} cm off the ${side < 0 ? 'west'
    : 'east'} wall's face, `
    + `facing the room ${square.toFixed(3)}`);
  if (off < HANG.near || off > HANG.far) problems.push(`the plate hangs ${(off * 100).toFixed(1)} cm off its wall`);
  if (square < HANG.square) problems.push('the plate does not face straight into the room');
}
