// `lab insights`'s reads of the scroll shelf's list (#964; ui/screens/study/): the whole box inside the window, each
// of its columns' heads over its rows' cells, and a foe's card beside it as a row is hovered or held by a finger: the
// right foe's, inside the window, clear of the row and gone as the pointer leaves. From Kenneth's play: the list ran
// off the window's right ("…and you s", "3 books, ~3", Leave past its edge), and "a hover card" with the foe.
import { realWait, type Lab, type Pictured } from './lab';
import * as THREE from 'three';
import { G } from '../../../src/state';
import { HOUSES } from '../../../src/data/houses';
import { cardPlant, foeCardShown } from '../../../src/ui/screens/study/foeCard';

/** how far past the window's edge a box may be measured and still be in it (css px: the browser's rounding) */
const EDGE = 1;
/** how long a finger is held on a row for its card (ms: past the card's own hold) */
const HELD_MS = 600;
/** how far a column's head may stand off its cells' start (css px) */
const COLUMN_SLACK = 2;

const el = (s: string): HTMLElement => document.querySelector<HTMLElement>(s)!;

/** Whether `r` lies inside the window. */
const inWindow = (r: DOMRect): boolean =>
  r.left >= -EDGE && r.top >= -EDGE && r.right <= innerWidth + EDGE && r.bottom <= innerHeight + EDGE;

/** Whether two boxes share any area. */
const overlap = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right - EDGE && b.left < a.right - EDGE && a.top < b.bottom - EDGE && b.top < a.bottom - EDGE;

/** The list's box, its buttons and every row's cells inside the window, and its columns' heads over their cells. */
export function listFits(lines: string[], problems: string[], canary = false): void {
  // (the canary: the list's old styles, its box 94vw though zoomed by --ui and its columns as wide as their words)
  const old = canary ? document.head.appendChild(document.createElement('style')) : null;
  if (old) {
    old.textContent = '#study .sd-box { min-width: calc(94vw * 1.3) !important; max-width: none !important; }'
      + ' #study .sd-foe { grid-template-columns: minmax(0, 2.2fr) 1.2fr .9fr 1.3fr 1.3fr !important; }'
      + ' #study .sd-foe > span { overflow: visible !important; text-overflow: clip !important; }';
  }
  try {
    readFit(lines, problems);
  } finally {
    old?.remove();
  }
}

/** The list's fit read (`listFits`). */
function readFit(lines: string[], problems: string[]): void {
  const parts = ['.sd-box', '.sd-go', '.sd-close', '.sd-sub', '.sd-list'].map((s) => el(`#study ${s}`));
  // (the cells of the rows the list shows: those scrolled out of it lie past its foot, under the window's edge)
  const shows = el('#study .sd-list').getBoundingClientRect();
  const cells = [...document.querySelectorAll<HTMLElement>('#study .sd-foe > span')].filter((c) => {
    const r = c.getBoundingClientRect();
    return c.offsetParent && r.bottom > shows.top && r.top < shows.bottom;
  });
  const shown = [...parts.filter((part) => part.offsetParent), ...cells];
  const outside = shown.filter((part) => !inWindow(part.getBoundingClientRect()));
  // (a cell whose words overrun it, cut by nothing: the old columns pushed the box wider than the window)
  const cut = (c: HTMLElement) => getComputedStyle(c).textOverflow === 'ellipsis';
  const overrun = cells.filter((c) => c.scrollWidth > c.clientWidth + 1 && !cut(c));
  const heads = [...document.querySelectorAll<HTMLElement>('#study .sd-cols > span')].filter((h) => h.offsetParent);
  const row = document.querySelector<HTMLElement>('#study .sd-foe');
  const rowCells = row ? [...row.children].filter((c) => (c as HTMLElement).offsetParent) as HTMLElement[] : [];
  const apart = heads.filter((h, i) => {
    const cell = rowCells[i];
    if (!cell) return false;
    const [hr, cr] = [h.getBoundingClientRect(), cell.getBoundingClientRect()];
    // (the last column's head stands at its right, as its cells do)
    return i === heads.length - 1 ? Math.abs(hr.right - cr.right) > 14 : Math.abs(hr.left - cr.left) > COLUMN_SLACK;
  });
  const box = parts[0].getBoundingClientRect();
  lines.push(`the list at ${innerWidth}x${innerHeight}: its box ${Math.round(box.width)} css px wide at `
    + `${Math.round(box.left)}..${Math.round(box.right)}, ${outside.length} parts outside the window, `
    + `${overrun.length} `
    + `cells overrun, ${apart.length} column heads off their cells`);
  if (outside.length) problems.push(`${outside.length} parts of the scroll shelf's list lie outside the window`);
  if (overrun.length) problems.push(`${overrun.length} of the list's cells overrun their columns`);
  if (apart.length) problems.push(`${apart.length} of the list's column heads stand off their cells`);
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
  const rows = [...document.querySelectorAll<HTMLButtonElement>('#study .sd-foe')];
  const tried = [rows[0], rows[Math.floor(rows.length / 2)], rows[rows.length - 1]].filter(Boolean);
  const said: string[] = [];
  const moments: Pictured[] = [];
  try {
    for (const row of tried) {
      row.scrollIntoView({ block: 'nearest' });
      const r = row.getBoundingClientRect();
      await lab.mouseTo({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
      await lab.step(2);
      const card = el('#study-card'), c = card.getBoundingClientRect();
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
    held.scrollIntoView({ block: 'nearest' });
    const hr = held.getBoundingClientRect();
    await lab.touchDown({ x: hr.left + hr.width / 2, y: hr.top + hr.height / 2 });
    await realWait(HELD_MS);
    await lab.step(1);
    const byFinger = foeCardShown();
    await lab.touchUp();
    await lab.step(1);
    said.push(`held by a finger: ${byFinger ?? 'none'}, lifted: ${foeCardShown() ?? 'none'}`);
    if (byFinger !== held.dataset.id) {
      problems.push(`a finger held on ${held.dataset.id}'s row showed ${byFinger ?? 'no'} card`);
    }
    if (foeCardShown()) problems.push('the card stays up after the finger lifted');
  } finally {
    cardPlant.nextFoe = false;
  }
  lines.push(`the card as each row is hovered: ${said.join(', ')}`);
  return moments;
}

/** how far off the west wall's face the plate's picture may hang (m: its frame's depth and a hair), and how far from
 *  facing straight into the room it may turn (its normal's dot with the wall's) */
const HANG = { near: 0.03, far: 0.08, square: 0.99 };

/** The study corner's plate hung flat on the west wall: its picture just proud of the wall's face, facing the room.
 *  The canary moves it 0.3 m off the wall for the reading and back. */
export function plateHangs(lines: string[], problems: string[], canary: boolean): void {
  const room = G.arena.rooms.library.group;
  const plate = room.getObjectByName('foe plate');
  if (!plate) { problems.push('no plate over the scroll shelf'); return; }
  // (a room's still parts make no matrix of their own each frame: made here, as moved)
  if (canary) plate.position.z += 0.3;
  plate.updateMatrix();
  plate.updateWorldMatrix(true, false);
  const at = room.worldToLocal(plate.getWorldPosition(new THREE.Vector3()));
  const facing = new THREE.Vector3(0, 0, 1).transformDirection(plate.matrixWorld);
  if (canary) {
    plate.position.z -= 0.3;
    plate.updateMatrix();
    plate.updateWorldMatrix(true, false);
  }
  const off = at.x + HOUSES.library.half[0];
  lines.push(`the plate over the scroll shelf: ${(off * 100).toFixed(1)} cm off the west wall's face, facing the `
    + `room ${facing.x.toFixed(3)}`);
  if (off < HANG.near || off > HANG.far) problems.push(`the plate hangs ${(off * 100).toFixed(1)} cm off its wall`);
  if (facing.x < HANG.square) problems.push('the plate does not face straight into the room');
}
