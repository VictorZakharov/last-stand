// `lab decor`'s Auto-place, the curios' pictures and their names (the curios menu `src/ui/screens/curios/`, its layout
// `autoPlaced` in `src/loot/decor.ts`, the names `src/ui/trophyCard.ts`). With every curio owned, at the curios
// lectern: a curio's card pointed at in the menu shows its picture beside it, drawn and inside the window, and a
// marker in its room its spot's name and the curio on it; the heading's All tick takes every tick off (Auto-place
// then held off) and puts them back; one curio unticked, Auto-place lays out the rest: as many as its spots, the
// unticked one left out, each on one of its spots, no two side by side on one piece of furniture, saved, shown in the
// room, the menu's size held; then out of the menu, a curio on the mantel pointed at from above shows its name alone.
// Each is pictured. `--canary` points at an empty marker for the picture and for the filled marker's card, puts a
// curio by another after Auto-place and points at bare wall for the name, which it must catch.
import { Box3, Vec3, boundsOf } from './sceneApi.ts';
import { boxOf, revealOf, type Lab } from './lab';
import { G } from '../../../src/state';
import { AUTO_PLACE, DECOR, DECOR_IDS, DISPLAY_SPOTS, type DecorId, type SpotId } from '../../../src/data/decor';
import { arrangementOf, keepArrangement, slotCopies, slotDecor } from '../../../src/loot/decor';
import { loadProfile } from '../../../src/loot/profile';
import { villageObject } from '../../../src/game/village';
import { homeDecor, showHomeDecor } from '../../../src/world/homeDecor';
import { portraitMade } from '../../../src/ui/guide/portraits';
import { curioNameShown, trophyCardShown } from '../../../src/ui/trophyCard';
import { SETTLE, standAt, type Findings } from './decorStand';
import { furniturePictured } from './decorRecords';
import { answerReplace } from './decorReplace';

/** the curio left unticked, and the one whose picture is asked for */
const UNTICKED: DecorId = 'signetRing';
const PICTURED: DecorId = 'handMirror';
/** the most frames a picture is waited for (its model built and drawn behind the lobby, a piece a frame) */
const PICTURE_FRAMES = 900;
/** two spots on one piece of furniture nearer than this (m, across) and at about one height (m) are side by side */
const CROWDED = { across: 0.6, high: 0.2 };
/** where the hero stands to point at the mantel's curios from above (the room's frame), toward the mantel, and the
 *  mantel spot pointed at */
const NAME_STAND = { at: [2.7, 0.2] as [number, number], toward: [3.79, 0.25] as [number, number] };
const NAMED_SPOT: SpotId = 'mantel-2';
/** the canary's point: this far over the piece (m), on the wall above the mantel */
const CANARY_UP = 0.6;

const menu = (): HTMLElement => document.getElementById('curios')!;
const menuShown = (): boolean => !menu().classList.contains('hidden');
/** the frames the kit takes to lay out again what changed (a scroll, a button moved) */
const LAID_OUT = 3;
const said = (): string => menu().querySelector('.cu-said')?.textContent ?? '';
const tooltip = (): HTMLElement => document.getElementById('tooltip')!;
/** the picture's card, a blank one where the menu has made none yet */
const peekCard = (): HTMLElement => menu().querySelector<HTMLElement>('.cu-peek') ?? document.createElement('div');
/** The box of the menu's element `sel` as drawn. */
const boxAt = (sel: string): DOMRect => boxOf(menu().querySelector(sel)!);

/** The line of curio `id` in the menu's list (its tick and its row). */
function lineOf(id: DecorId): HTMLElement {
  const line = menu().querySelector<HTMLElement>(`.cu-line[data-curio="${id}"]`);
  if (!line) throw new Error(`lab: decor: the menu lists no ${id}`);
  return line;
}

/** Whether `r` lies within the window. */
const inWindow = (r: DOMRect): boolean =>
  r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;

/** How much of a picture is drawn (a share of its pixels not clear). */
function drawnShare(pic: HTMLCanvasElement): number {
  const data = pic.getContext('2d')!.getImageData(0, 0, pic.width, pic.height).data;
  let drawn = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i] > 16) drawn++;
  return drawn / (data.length / 4);
}

/** Spot pairs side by side among `spots`: on one piece of furniture, about one height and nearer than `CROWDED`. */
function crowdedPairs(spots: readonly SpotId[]): string[] {
  const pairs: string[] = [];
  for (let i = 0; i < spots.length; i++) {
    for (let j = i + 1; j < spots.length; j++) {
      const a = DISPLAY_SPOTS[spots[i]], b = DISPLAY_SPOTS[spots[j]];
      if (a.on !== b.on || Math.abs(a.at[1] - b.at[1]) > CROWDED.high) continue;
      if (Math.hypot(a.at[0] - b.at[0], a.at[2] - b.at[2]) < CROWDED.across) pairs.push(`${spots[i]} by ${spots[j]}`);
    }
  }
  return pairs;
}

/** The menu opened at the curios lectern. */
async function openMenu(lab: Lab): Promise<boolean> {
  const o = villageObject('homeCurios')!;
  await standAt(lab, o.stand[0], o.stand[1], Math.atan2(o.at[0] - o.stand[0], o.at[1] - o.stand[1]), 'third');
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(SETTLE);
  await lab.clickOn(document.querySelector('#homeBook [data-page=curios]')!);
  await lab.step(SETTLE);
  return menuShown();
}

/** A curio's card pointed at: its picture beside it, drawn, in the window. The canary points at an empty marker. */
async function pictureRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  revealOf(lineOf(PICTURED));
  // (its scroll let come first: the list's scroll puts the picture away, so pointed at before it the picture went as
  // the screen was pictured)
  await lab.step(LAID_OUT);
  const row = canary ? menu().querySelector<HTMLElement>('.cu-marker:not(.filled)')!
    : lineOf(PICTURED).querySelector<HTMLElement>('.cu-item')!;
  const r = boxOf(row);
  await lab.mouseTo({ x: r.left + r.width * 0.4, y: r.top + r.height / 2 });
  let frames = 0;
  const img = (): HTMLImageElement | null => menu().querySelector(`.cu-peek img[data-curio="${PICTURED}"]`);
  for (; frames < PICTURE_FRAMES && !(img()?.src && img()!.complete); frames++) await lab.step(1);
  const shown = !peekCard().classList.contains('hidden') && !!img();
  const pic = portraitMade(`curio:${PICTURED}`);
  const share = pic ? drawnShare(pic) : 0;
  const box = boxOf(peekCard());
  f.lines.push(
    `the ${PICTURED} pointed at in the list: its picture ${shown ? 'shown' : 'not shown'} after ${frames} frames, ` +
      `${Math.round(share * 100)}% of it drawn, ${box && inWindow(box) ? 'inside' : 'outside'} the window`
  );
  if (!shown || !img()?.src) f.problems.push(`no picture by the ${PICTURED} pointed at in the curios menu`);
  else if (share < 0.05) f.problems.push(`the ${PICTURED}'s picture is ${Math.round(share * 100)}% drawn`);
  if (shown && box && !inWindow(box)) f.problems.push('the curio\'s picture leaves the window');
  await lab.step(2);
  f.moments.push(
    await lab.screen('decor-menu-picture', [`the ${DECOR[PICTURED].name} pointed at: its picture beside it`])
  );
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.step(2);
  if (!peekCard().classList.contains('hidden')) {
    f.problems.push('the curio\'s picture stayed up with the pointer gone');
  }
  await spotCardRead(lab, f, canary);
}

/** A marker with a curio on it pointed at: its card names the spot and the curio there, its picture shown, inside the
 *  window (from Kenneth's round 16: "hover/tap on a marker shows its name ... and what's on it"). The canary points at
 *  an empty marker and reads it as the filled one's. */
async function spotCardRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  const [spot, id] = [...arrangementOf(G.profile)][0];
  const pointed = canary ? menu().querySelector<HTMLElement>('.cu-marker:not(.filled)')!
    : menu().querySelector<HTMLElement>(`.cu-marker[data-spot="${spot}"]`)!;
  revealOf(pointed);
  await lab.step(LAID_OUT);
  const r = boxOf(pointed);
  await lab.mouseTo({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  const pictured = (): boolean => !!menu().querySelector(`.cu-peek img[data-curio="${id}"]`)?.getAttribute('src');
  for (let frames = 0; !canary && frames < PICTURE_FRAMES && !pictured(); frames++) await lab.step(1);
  const head = peekCard().querySelector('.cu-peek-head')?.textContent ?? '';
  const named = peekCard().querySelector('.cu-peek-name')?.textContent ?? '';
  const shown = !peekCard().classList.contains('hidden');
  f.lines.push(`the ${spot} marker pointed at: ${shown ? `its card says "${head}", "${named}"` : 'no card'}`);
  if (!shown || head !== DISPLAY_SPOTS[spot].name || named !== DECOR[id].name) {
    f.problems.push(`a marker pointed at didn't name its spot and the ${id} on it ("${head}", "${named}")`);
  }
  if (shown && !inWindow(boxOf(peekCard()))) f.problems.push('a marker\'s card leaves the window');
  f.moments.push(await lab.screen('decor-menu-spot-card', [`the ${DISPLAY_SPOTS[spot].name} pointed at: its card`]));
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.step(2);
}

/** Whether rects `a` and `b` share any area (px). */
const overlap = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

/**
 * Auto-place's place: at the menu's top left, beside the title (from play, Kenneth's: "top of page left"), inside the
 * window and the menu's box, over the lists and covering neither them nor the title, out of the row of Put away and
 * Done. Its canary moves it into the lists.
 */
async function autoButtonRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  const auto = menu().querySelector<HTMLButtonElement>('.cu-auto')!;
  const home = auto.parentElement!;
  if (canary) menu().querySelector('.cu-cols')!.prepend(auto);
  if (canary) await lab.step(LAID_OUT);
  const button = boxAt('.cu-auto');
  const box = boxAt('.cu-box');
  const title = boxAt('.sm-title');
  const lists = boxAt('.cu-cols');
  const inWindow =
    button.left >= 0 && button.top >= 0 && button.right <= innerWidth && button.bottom <= innerHeight;
  const inBox =
    button.left >= box.left && button.right <= box.right && button.top >= box.top && button.bottom <= box.bottom;
  const leftSide = button.right <= box.left + box.width / 2 && button.right <= title.left;
  const inRow = auto.closest('.cu-row') !== null;
  f.lines.push(
    `Auto-place at ${Math.round(button.left - box.left)},${Math.round(button.top - box.top)} in the menu, ` +
      `${Math.round(button.width)} by ${Math.round(button.height)} px (the title from ` +
      `${Math.round(title.left - box.left)}, ` +
      `the lists from ${Math.round(lists.top - box.top)} down)`
  );
  if (!inWindow || !inBox) f.problems.push('Auto-place stands outside the window or the menu');
  if (!leftSide || button.bottom > lists.top) f.problems.push('Auto-place isn\'t at the menu\'s top left');
  if (overlap(button, title) || overlap(button, lists)) f.problems.push('Auto-place covers the title or the lists');
  if (inRow) f.problems.push('Auto-place is still in the row of Put away and Done');
  if (canary) home.prepend(auto);
  if (canary) await lab.step(LAID_OUT);
}

/** The ticks and Auto-place: none ticked holds it off; all but one, it lays them out, spread. */
async function autoRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  const size = boxAt('.cu-box');
  const all = menu().querySelector<HTMLInputElement>('.cu-all input')!;
  const auto = menu().querySelector<HTMLButtonElement>('.cu-auto')!;
  if (all.checked) await lab.clickOn(all);
  await lab.step(2);
  const none = [...menu().querySelectorAll<HTMLInputElement>('.cu-tick input')].every(box => !box.checked);
  f.lines.push(
    `the heading's All untick: every curio unticked ${none ? 'yes' : 'no'}, Auto-place ` +
    `${auto.disabled ? 'held off' : 'open'}`
  );
  if (!none) f.problems.push('the All tick left curios ticked');
  if (!auto.disabled) f.problems.push('Auto-place is open with no curio ticked');
  await lab.clickOn(all);
  await lab.step(2);
  revealOf(lineOf(UNTICKED));
  await lab.step(LAID_OUT);
  await lab.clickOn(lineOf(UNTICKED).querySelector('input')!);
  await lab.step(2);
  await lab.clickOn(auto);
  await lab.step(SETTLE);
  // (over pieces set out it asks once first: answered Auto-place, as the player would; decorReplace.ts reads it)
  await answerReplace(lab, true);
  if (canary) {
    // (a stored curio put on the spot by the first the mantel holds)
    const now = arrangementOf(G.profile);
    const stored = DECOR_IDS.find((id) => ![...now.values()].includes(id) && id !== UNTICKED)!;
    const by = (['mantel-1', 'mantel-3'] as SpotId[]).find((s) => !now.has(s))!;
    keepArrangement(G.profile, new Map([...now, [by, stored]]));
    showHomeDecor(arrangementOf(G.profile));
  }
  const placed = arrangementOf(loadProfile(G.profile.classId));
  const spots = [...placed.keys()];
  const ticked = DECOR_IDS.filter((id) => slotDecor(G.profile).has(id) && id !== UNTICKED).length;
  // (a curio owned twice is two to set out: the shop's buy before this owns a second copy of one)
  const copies = slotCopies(G.profile);
  const tickedCopies = DECOR_IDS.filter((id) => id !== UNTICKED).reduce((sum, id) => sum + (copies.get(id) ?? 0), 0);
  const want = Math.min(tickedCopies, AUTO_PLACE.spots.length);
  const crowded = crowdedPairs(spots);
  const off = spots.filter(s => !AUTO_PLACE.spots.includes(s));
  const unshown = [...placed]
    .filter(([spot, id]) => {
      const p = homeDecor().find(piece => piece.id === id);
      return !p || p.spot !== spot || !p.piece.visible;
    })
    .map(([, id]) => id);
  const on = (kind: string): number => spots.filter(s => DISPLAY_SPOTS[s].on === kind).length;
  f.lines.push(
    `Auto-place with ${ticked} ticked (the ${UNTICKED} not): ${placed.size} set out (${
      on('bookcase')
    } on the bookcases, ` +
      `${on('caseShelf')} among their books, ` +
      `${on('table')} on the table, ${on('mantel')} over the fire, ${on('shelf')} on the shelf, ${
        on('desk')
      } on the desk, ` +
      `${on('stack')} on the ledgers), side by side: ${crowded.join(', ') || 'none'}; said "${said()}"`
  );
  f.lines.push(`  ${[...placed].map(([spot, id]) => `${id} on ${spot}`).join(', ')}`);
  if (placed.size !== want) f.problems.push(`Auto-place set out ${placed.size} curios, not ${want}`);
  if ([...placed.values()].includes(UNTICKED)) f.problems.push(`Auto-place set out the ${UNTICKED} left unticked`);
  // (the ticked ones it had no room for said as such: "16 in storage" read as its ticks ignored)
  const unfit = `${tickedCopies - want} ticked didn't fit`;
  if (tickedCopies > want && !said().includes(unfit)) f.problems.push(`Auto-place didn't say "${unfit}"`);
  if (crowded.length) f.problems.push(`Auto-place set curios side by side: ${crowded.join(', ')}`);
  if (off.length) f.problems.push(`Auto-place used spots not its own: ${off.join(', ')}`);
  if (unshown.length) f.problems.push(`curios Auto-placed aren't shown on their spots: ${unshown.join(', ')}`);
  if (!on('bookcase') || !on('table') || on('mantel') < 2)
    f.problems.push('Auto-place left the bookcases, the table or the mantel bare');
  if (!on('caseShelf')) f.problems.push("Auto-place set nothing among the bookcases' books");
  const moved = boxAt('.cu-box');
  if (Math.abs(moved.width - size.width) > 1 || Math.abs(moved.height - size.height) > 1) {
    f.problems.push('the curios menu changed its size with Auto-place');
  }
  f.moments.push(
    await lab.screen('decor-menu-auto', ['the menu after Auto-place, the signet ring unticked'], '#curios .cu-box')
  );
}

/** Out of the menu, a curio on the mantel pointed at from above: its name
 * alone shows. The canary points at the wall. */
async function nameRead(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  const id = arrangementOf(G.profile).get(NAMED_SPOT);
  const piece = homeDecor().find((p) => p.id === id)?.piece;
  if (!id || !piece) {
    f.problems.push(`nothing on the ${NAMED_SPOT} to point at for its name`);
    return;
  }
  const [x, z] = NAME_STAND.at;
  await standAt(lab, x, z, Math.atan2(NAME_STAND.toward[0] - x, NAME_STAND.toward[1] - z), 'top');
  await lab.step(SETTLE);
  // (the lab's step writes its own aim into the game's mouse, so the aim is the point pointed at: `trophyLabels.ts`)
  const world = boundsOf(piece, new Box3(), true).getCenter(new Vec3());
  if (canary) world.y += CANARY_UP;
  const mid = world.clone().project(G.camera);
  const at = { x: (mid.x + 1) / 2 * innerWidth, y: (1 - mid.y) / 2 * innerHeight };
  await lab.mouseTo({ x: at.x + 1, y: at.y + 1 });
  await lab.mouseTo(at);
  // (held as the lab's own aim while the screen is pictured, whose frames are stepped with it)
  const was = lab.aim.clone();
  lab.aim.copy(world);
  await lab.step(4);
  const named = curioNameShown();
  const words = tooltip().textContent ?? '';
  const card = tooltip().firstElementChild;
  const box = card ? boxOf(card) : undefined;
  f.lines.push(`the ${id} on the ${NAMED_SPOT} pointed at from above: ${named ? `"${words}"` : 'no name'}`
    + (box ? `, ${Math.round(box.width)} by ${Math.round(box.height)} px` : '') + ` (${trophyCardShown().said})`);
  if (named !== id) f.problems.push(`pointed at, the ${id} showed no name`);
  else if (words !== DECOR[id].name)
    f.problems.push(`pointed at, the ${id}'s card says "${words}", not its name alone`);
  f.moments.push(await lab.screen('decor-world-name', [`the ${DECOR[id].name} pointed at: its name`]));
  lab.aim.copy(was);
  await lab.mouseTo({ x: 2, y: 2 });
  await lab.step(2);
}

/** Auto-place, the pictures and the names, with every curio owned (`inTheRecords`). */
export async function autoAndNames(lab: Lab, f: Findings, canary: boolean): Promise<void> {
  if (!await openMenu(lab)) {
    f.problems.push('E at the curios lectern opened no menu (for Auto-place)');
    return;
  }
  await pictureRead(lab, f, canary);
  await autoButtonRead(lab, f, canary);
  await autoRead(lab, f, canary);
  await lab.clickOn(menu().querySelector<HTMLElement>('.cu-close')!);
  await lab.step(SETTLE);
  furniturePictured(lab, f, 'auto-placed');
  await nameRead(lab, f, canary);
  // (back where the menu is used, as the room's read after expects: from above the west wall is cut away, and the
  // rays down onto its bookcases met nothing)
  const o = villageObject('homeCurios')!;
  await standAt(lab, o.stand[0], o.stand[1], Math.atan2(o.at[0] - o.stand[0], o.at[1] - o.stand[1]), 'third');
}

/** Whether each planted fault was caught. */
export function autoCanaries(f: Findings): Record<string, boolean> {
  return {
    'an empty marker pointed at for a picture': f.problems.some((p) => p.includes('no picture by the')),
    'an empty marker read as a filled one': f.problems.some((p) => p.includes('didn\'t name its spot')),
    'a curio put by another': f.problems.some((p) => p.includes('side by side')),
    'Auto-place stood over the lists': f.problems.some((p) => p.includes('Auto-place covers')),
    'the wall pointed at for a name': f.problems.some((p) => p.includes('showed no name')),
  };
}
