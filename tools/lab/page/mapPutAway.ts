// The large map put away while it's closer, and opened again, for `uiMapZoom.ts`: a name picked puts it away and sends
// him there; it's folded from where it lies whole and lets go what it held of the GPU (`mapMemory.ts`); and next opened
// it comes as close again, his mark in the middle or as near it as the sheet's edges leave it. (From the owner: "map
// should keep its zoom level between openings... but center the player's location".)
import { G } from '../../../src/state';
import { setVillageMap, villageMapOpen } from '../../../src/ui/villageMap';
import { forgetMapZoom, mapView } from '../../../src/ui/villageMapGestures';
import { leavesShown } from '../../../src/ui/villageMapLeaves';
import { boxOf, middleOf, type Lab, type PagePoint } from './lab';
import { keepNow, type Finds } from './mapFinds';
import { readHeldShut, type HeldBefore } from './mapMemory';
import { atItsPace } from './mapSharp';

/** the frames the map is given to unfold, to come to rest, and to fold away */
export const OPEN_FRAMES = 120, REST_FRAMES = 70, FOLD_FRAMES = 90;
/** how far off the middle his mark may be, and the sheet's edge off its place's, once it's opened again (css px) */
const MIDDLE_MOST = 3;

/** What of the map `selector` names. */
export const part = (selector: string): Element => document.querySelector(`#vmap ${selector}`)!;
/** How far one place is from another. */
export const apart = (one: PagePoint, other: PagePoint): number => Math.hypot(one.x - other.x, one.y - other.y);

/** A finger put down at `at` and lifted. Chrome gives no click for a tap within half a second of a flick (it ends the
 *  flick's fling), and `lab.tap` waits for one: the map is pressed as the finger lifts, click or none
 *  (`kit/forward.ts`). */
export async function tapOn(lab: Lab, at: PagePoint): Promise<void> {
  await lab.touchDown(at);
  await lab.touchUp();
}

/** A name of the map in the window, the furthest from his mark: one he's walked to. Of a building's rooms, where he's
 *  in one: the places outside are reached by its door, and he may stand at it. */
function nameFarFromHim(): HTMLElement {
  const him = middleOf(part('.vm-you'));
  const inWindow = (name: Element): boolean => {
    const { left, right, top, bottom } = boxOf(name);
    return left > 0 && right < innerWidth && top > innerHeight * 0.2 && bottom < innerHeight;
  };
  const names = [...document.querySelectorAll<HTMLElement>('#vmap button.vm-name:not([hidden]):not(.keyed)')]
    .filter(inWindow);
  const rooms = names.filter((name) => name.classList.contains('room'));
  return (rooms.length ? rooms : names)
    .sort((one, other) => apart(middleOf(other), him) - apart(middleOf(one), him))[0];
}

/** How far his mark is off the middle of the sheet's place one way (`side` the start, `length` the size), where the
 *  sheet's own edge doesn't keep it off: 0 where it does. */
function offMiddle(side: 'left' | 'top', length: 'width' | 'height'): number {
  const [sheet, frame, mark] = ['.vm-sheet', '.vm-frame', '.vm-you'].map((selector) => boxOf(part(selector)));
  const off = mark[side] + mark[length] / 2 - (frame[side] + frame[length] / 2);
  // (moved further it would leave its place bare: its near edge, or its far one, is on its place's)
  const [near, far] = [sheet[side] - frame[side], sheet[side] + sheet[length] - frame[side] - frame[length]];
  const kept = off < 0 ? Math.abs(near) : Math.abs(far);
  return kept <= MIDDLE_MOST ? 0 : off;
}

/** Opened again after it was put away `closer` times its size: as close, and he's in the middle. */
function readReopened({ lines, problems }: Finds, name: string, closer: number): void {
  const now = mapView().zoom;
  const [across, down] = [offMiddle('left', 'width'), offMiddle('top', 'height')];
  lines.push(`  ${name}: opened again ${now.toFixed(2)} times closer, from ${closer.toFixed(2)} as it was put away; `
    + `his mark ${across.toFixed(1)} and ${down.toFixed(1)} px off as near the middle as it comes`);
  if (Math.abs(now - closer) > 0.01) {
    problems.push(`mapZoom: ${name}: opened again ${now.toFixed(2)} times closer, not as close as it was`);
  }
  if (Math.hypot(across, down) > MIDDLE_MOST) {
    const off = `${across.toFixed(0)} and ${down.toFixed(0)} px`;
    problems.push(`mapZoom: ${name}: opened again with him ${off} off the middle`);
  }
}

/** How it's put away: by a finger, what was held before it was opened, and the canary's: how close it was forgotten
 *  meanwhile. */
interface PutAway { touch: boolean; before: HeldBefore; plant: boolean }

/** A name picked while it's closer, which puts it away: he's sent there. How far in it was as it began to fold, what it
 *  leaves held, and how it's next opened. */
export async function readPutAway(
  lab: Lab, finds: Finds, name: string, { touch, before, plant }: PutAway,
): Promise<void> {
  const { lines, problems } = finds;
  const picked = nameFarFromHim();
  const closer = mapView().zoom;
  await (touch ? tapOn(lab, middleOf(picked)) : lab.clickOn(picked));
  await lab.step(1);
  if (villageMapOpen()) problems.push(`mapZoom: ${name}: "${picked.textContent}" picked, the map stays open`);
  if (!G.player.walkTo) problems.push(`mapZoom: ${name}: "${picked.textContent}" picked, he goes nowhere`);
  G.player.walkTo = null;
  setVillageMap(false);
  let folds = 0;
  while (!leavesShown().length && folds < FOLD_FRAMES) {
    await lab.step(1);
    folds++;
  }
  const foldedAt = mapView().zoom;
  await lab.step(FOLD_FRAMES);
  if (plant) forgetMapZoom();
  readHeldShut(finds, name, before);
  lines.push(`  ${name}: put away, folded ${folds} frames later from ${foldedAt.toFixed(2)} of its size`);
  if (foldedAt > 1.01) problems.push(`mapZoom: ${name}: folded away ${foldedAt.toFixed(2)} times closer`);
  setVillageMap(true);
  await atItsPace(lab, OPEN_FRAMES + REST_FRAMES);
  // (drawn once more to be read: the canvas is empty once the browser has had its frame)
  await lab.step(1);
  readReopened(finds, name, closer);
  keepNow(finds, `${name}, opened again with him in the middle`);
  setVillageMap(false);
  await lab.step(FOLD_FRAMES);
  forgetMapZoom();
}
