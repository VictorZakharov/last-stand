// The stores' grids at the chest as a player drags in them, for the lab's commands of the inventory and the
// stash (`storecells`, `wearswaps`): the grids as drawn, the chest's panels opened, a mouse drag held in steps,
// a cell scrolled into sight, the panels' close-up.
import * as menus from '../../../src/ui/menus';
import { showPanels, panelsBack } from './lobbyPanels';
import { boxOf, seenOf, type Clip, type Lab, type PagePoint } from './lab';

/** Storage grid involved in a drag at the chest. */
export type StoreName = 'inventory' | 'stash';
/** a grid as drawn: each cell's item id, or null (empty) */
export type Grid = (string | null)[];

/** frames run after a press or a move, for the page and the kit to follow it */
export const FOLLOW_FRAMES = 3;
/** the steps a drag is moved in (a browser's drag starts past 4 px) */
export const DRAG_STEPS = 6;

/** `store`'s grid as drawn. */
export function gridOf(store: StoreName): Grid {
  const cells = [...document.querySelectorAll<HTMLElement>(`#${store} .sitem`)];
  return cells.map((cell) => cell.dataset.item ?? null);
}

/** Both grids as drawn, the panels drawn again first. */
export async function gridsNow(lab: Lab): Promise<Record<StoreName, Grid>> {
  menus.renderMenu(false);
  await lab.step(FOLLOW_FRAMES);
  return { inventory: gridOf('inventory'), stash: gridOf('stash') };
}

/** The mouse pressed at `from`, moved in steps to `to` with the frames between, and let go there. */
export async function dragTo(lab: Lab, from: PagePoint, to: PagePoint, whileHeld?: () => Promise<void>): Promise<void> {
  await lab.mouseDown(from);
  await lab.step(1);
  for (let step = 1; step <= DRAG_STEPS; step++) {
    const share = step / DRAG_STEPS;
    await lab.mouseTo({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });
    await lab.step(1);
  }
  await whileHeld?.();
  await lab.mouseUp(to);
  await lab.step(FOLLOW_FRAMES);
}

/** `store`'s `at`th cell, scrolled into sight in its grid. */
export async function cellShown(lab: Lab, store: StoreName, at: number): Promise<HTMLElement> {
  const cell = document.querySelectorAll<HTMLElement>(`#${store} .sitem`)[at];
  if (!cell) throw new Error(`stores: the ${store} has no cell ${at}`);
  if (!seenOf(cell)) {
    cell.scrollIntoView({ block: 'nearest' });
    await lab.step(FOLLOW_FRAMES);
  }
  if (!seenOf(cell)) {
    const grid = document.getElementById(store)!;
    const box = boxOf(cell);
    throw new Error(`stores: the ${store}'s cell ${at} is out of sight (its grid seen: ${seenOf(grid)}, `
      + `the panels: ${menus.panelsOpen()}, drawn at ${Math.round(box.x)},${Math.round(box.y)} `
      + `${Math.round(box.width)}x${Math.round(box.height)})`);
  }
  return cell;
}

/** The chest's panels shown, the lobby's rail turned to the gear where a short screen shows one panel at a time;
 *  whether it was turned. */
export async function openChest(lab: Lab): Promise<boolean> {
  await showPanels(lab, 'chest');
  const inventory = document.getElementById('inventory');
  const turned = !inventory || !seenOf(inventory);
  const gearTab = document.querySelector<HTMLElement>('#lobby-rail [data-lt="gear"]');
  if (turned && gearTab) await lab.clickOn(gearTab);
  await lab.step(FOLLOW_FRAMES);
  return turned;
}

/** The rail turned back to the hero where `openChest` turned it, and the panels as they were. */
export function closeChest(turned: boolean): void {
  if (turned) document.querySelector<HTMLElement>('#lobby-rail [data-lt="hero"]')?.click();
  panelsBack();
}

/** how many times its pixels the panels are pictured, so the lit grids read at a glance */
export const PANELS_MAGNIFY = 2;

/** The two grids and the equipment over them, as the kit draws them, pictured close up. */
export function panelsClip(): Clip {
  const inventory = boxOf(document.getElementById('inventory')!);
  const stash = boxOf(document.getElementById('stash')!);
  const top = Math.max(0, inventory.y - 220);
  const bottom = Math.max(inventory.bottom, stash.bottom) + 12;
  const left = Math.min(inventory.x, stash.x) - 12;
  const width = Math.max(inventory.right, stash.right) + 12 - left;
  return { x: left, y: top, width, height: bottom - top, magnify: PANELS_MAGNIFY };
}
