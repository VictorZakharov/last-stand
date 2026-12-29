// Inventory and stash share a preference. Store the change from the fitted
// layout so turning a tablet keeps its wide grid and the same zoom steps.
import { readCookie, writeCookie } from '../core/cookies';
import { SHORT_OR_UPRIGHT } from './controlsSheet';
import { along, easeInOut, now, reducedMotion } from './kit/motion';
import { drawnFor, standsForAt } from './kit/press';
import { onZoomWheel, scrollTo } from './kit/scroll';
import { scrollToTop } from './kit/drawn';
import { runsOnTheClock } from './kit/sheetDirty';
import { uiScales } from './scale';
import type { PanelStyle } from '../engine/ui';

const PREF = 'last-stand-store-zoom';
const MIN = -2, MAX = 4;
const GAP = 4;
const TIME = 0.24;
let extra = 0;
let refresh: () => void = () => {};
export const columns = () => (SHORT_OR_UPRIGHT() ? 10 : 5) + extra;
export const CELL_GAP = GAP;
/** a grid's padding (px) */
export const STORE_PAD = 9;

interface Start { x: number; y: number; side: number; index: number }
let starts = new WeakMap<Element, Start>();
let began = -Infinity;
/** both grids' heights as a sort at the chest began (px on the screen), theirs while its items travel */
let heights: [number, number] | null = null;
/** whether they are held (the lab's canary lets them go, which its check must find) */
export const STORE_GLIDE = { held: true };

type StoreGrid = 'inventory' | 'stash';
const gridOf = (id: StoreGrid): HTMLElement => document.getElementById(id)!;

/** `change` resizes the cells or puts them in another order, each then travelling from where it's drawn now to its
 *  new place, in its own grid or from the other. `toTop`: the grids shown from their first row (a sort's best). */
export function glideCells(change: () => void, toTop: StoreGrid[] = []): void {
  const shown = (['inventory', 'stash'] as const).map(gridOf).filter((grid) => drawnFor(grid)?.seen);
  // Read all the positions together before writing anything. A second notch
  // during the glide starts from the boxes on screen, including wrapping rows.
  const from = new Map<Element, { x: number; y: number; w: number }>();
  if (!reducedMotion()) for (const grid of shown) for (const cell of grid.children) {
    const box = drawnFor(cell)?.rect();
    if (box?.w) from.set(cell, box);
  }
  heights = toTop.length === 2 && shown.length === 2
    ? [drawnFor(shown[0])!.rect()!.h, drawnFor(shown[1])!.rect()!.h] : null;
  change();
  for (const id of toTop) {
    const panel = drawnFor(gridOf(id));
    if (!panel?.seen) continue;
    scrollTo(panel, 0);
    scrollToTop(gridOf(id));
  }
  starts = new WeakMap();
  const k = uiScales.ui;
  if (from.size) for (const grid of shown) {
    const panel = drawnFor(grid);
    const box = panel?.rect();
    if (!panel || !box) continue;
    // (where its first cell stands: the starts are measured from it, as the grid lays its cells)
    const left = box.x + STORE_PAD * k, top = box.y + (STORE_PAD - panel.scrolled) * k;
    [...grid.children].forEach((cell, index) => {
      const start = from.get(cell);
      if (start) starts.set(cell, { x: (start.x - left) / k, y: (start.y - top) / k, side: start.w / k, index });
    });
  }
  began = now();
  refresh();
}

/** The height each grid keeps while a sort's items travel between them (px on the screen), or null. The engine shares
 *  the room by what each grid holds and by its first row, both measured where the items stand: on their way from one
 *  grid to the other they pushed the stash's title 78 px up for six frames, and on an upright tablet, whose panel is
 *  as tall as what's in it, 101 px down. */
export const heldHeights = (): [number, number] | null => (heights && STORE_GLIDE.held && !reducedMotion()
  && along(began, TIME) < 1 ? heights : null);

/** A grid's box over the sheet's while its height is held: no taller than it was. */
export function storeHeld(grid: Element): PanelStyle {
  const held = heldHeights();
  if (!held) return {};
  runsOnTheClock();
  return { maxHeight: held[grid.id === 'stash' ? 1 : 0] / uiScales.ui };
}

/** Reserve the destination pitch in flex immediately. The cell itself grows
 *  inside that space, travelling from its old row to its new one. */
export function storeCell(cell: Element, side: number): PanelStyle {
  const end: PanelStyle = { width: side, height: side, border: 0, shrink: 0 };
  const start = starts.get(cell);
  if (!start) return end;
  const left = 1 - easeInOut(along(began, TIME));
  if (left <= 0 || reducedMotion()) {
    starts.delete(cell);
    return end;
  }
  runsOnTheClock();
  const x = start.index % columns() * (side + GAP);
  const y = Math.floor(start.index / columns()) * (side + GAP);
  const size = side + (start.side - side) * left;
  return { ...end, width: size, height: size, margin: [0, side - size, side - size, 0],
    inset: [(start.y - y) * left, 'auto', 'auto', (start.x - x) * left] };
}

export function initStoreZoom(redraw: () => void): void {
  refresh = redraw;
  const smaller = document.querySelector<HTMLButtonElement>('#store-smaller')!;
  const larger = document.querySelector<HTMLButtonElement>('#store-larger')!;
  const stores = [gridOf('inventory'), gridOf('stash')];
  const saved = Number(readCookie(PREF));
  if (Number.isInteger(saved) && saved >= MIN && saved <= MAX) extra = saved;
  function sync() {
    smaller.disabled = extra === MAX;
    larger.disabled = extra === MIN;
  }
  function change(by: number) {
    const next = Math.max(MIN, Math.min(MAX, extra + by));
    if (next === extra) return;
    glideCells(() => {
      extra = next;
      sync();
    });
    writeCookie(PREF, String(extra));
  }
  smaller.onclick = () => change(1);
  larger.onclick = () => change(-1);
  sync();
  onZoomWheel(e => {
    if (!e.deltaY) return false;
    const over = standsForAt(e.clientX, e.clientY);
    if (over && !over.closest('#menu .store, #menu .menu-right, #menu .tab-page')) return false;
    for (const grid of stores) {
      const panel = drawnFor(grid);
      const b = panel?.seen && panel.rect();
      if (!b || e.clientX < b.x || e.clientX >= b.x + b.w || e.clientY < b.y || e.clientY >= b.y + b.h) continue;
      change(Math.sign(e.deltaY));
      return true;
    }
    return false;
  });
}
