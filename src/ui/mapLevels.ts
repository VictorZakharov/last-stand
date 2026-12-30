// The levels of the building on a large map (ui/villageMap.ts): which one it shows is said over the building, between two buttons that
// show the one over it and the one under it, from its cellars to its roof (from the owner: "it should also be possible for
// multilevel maps to select a level on a map, maybe add arrows up/down for that building"). It opens on his own. Another one is
// only looked at: he stays where he is till a spot of it is picked, and it's his own again the next time. The map goes over to it once
// it's painted, its picture, its names and what a click means together: till then the switch alone names it, dimmed.
import { sfx } from '../core/audio';
import type { PlaceSheet, SheetLevel } from '../world/placeMap';

/** A sheet with one of its place's floors on it. */
export interface OnSheet { place: PlaceSheet; floor: number }

/** the level he's on, the one picked in its place, and the one the map shows: the last till the one picked is painted */
let his: OnSheet | null = null, picked: SheetLevel | null = null, shown: OnSheet | null = null;

/** Whether two are one level: a place out of doors is one, whatever of it he's on. */
export const isLevel = (one: OnSheet, other: OnSheet): boolean =>
  one.place.id === other.place.id && (!one.place.indoors || one.floor === other.floor);

/** The level asked for that isn't his own, if any. */
export const levelPicked = (): SheetLevel | null => picked;
/** Whether the map shows a level he isn't on. */
export const looksElsewhere = (): boolean => !!shown && !!his && !isLevel(shown, his);

/** The map opened, or put away: his own again. */
export const dropLevel = (): void => { picked = null; };

/** What the map shows with him on `now`: the level picked once `isDrawn`, unless he's come to it. */
export function levelShown(now: OnSheet, isDrawn: (on: OnSheet) => boolean): OnSheet {
  his = now;
  if (picked && (isLevel(picked, now) || picked.place.view !== now.place.view)) picked = null;
  if (!picked) shown = now;
  else if (isDrawn(picked) || shown?.place.view !== now.place.view) shown = picked;
  return shown!;
}

/** The levels next to `on`: over it, and under it. */
export function levelsBeside(on: OnSheet): SheetLevel[] {
  return [levelFrom(on, -1), levelFrom(on, 1)].filter((level) => !!level);
}

/** The level `step` further down than `on` (less than 0: up), if there is one. */
function levelFrom(on: OnSheet, step: number): SheetLevel | undefined {
  const all = on.place.levels?.all() ?? [], nth = all.findIndex((level) => isLevel(level, on));
  return nth < 0 ? undefined : all[nth + step];
}

/** An arrowhead up or down (inline SVG, in its button's colour). */
const arrow = (up: boolean): string => '<svg class="vm-level-arrow" viewBox="0 0 16 16" aria-hidden="true">'
  + `<path d="${up ? 'M8 3.5 14.5 12.5H1.5z' : 'M8 12.5 1.5 3.5h13z'}" fill="currentColor"/></svg>`;

/** One of the two buttons: the level `step` further down shown. */
function buttonFor(step: number): HTMLButtonElement {
  const button = document.createElement('button');
  button.className = 'vm-level';
  button.innerHTML = arrow(step < 0);
  button.addEventListener('click', () => {
    const from = picked ?? his, level = from && levelFrom(from, step);
    if (!level) return;
    sfx.click();
    picked = isLevel(level, his!) ? null : level;
    nameLevel(level);
  });
  return button;
}

/** what's said over the building, made once: a button pressed again and again stays under the pointer */
interface Said { holder: HTMLElement; name: HTMLElement; up: HTMLButtonElement; down: HTMLButtonElement }
let said: Said | null = null;
function make(): Said {
  const holder = document.createElement('div'), name = document.createElement('span');
  holder.className = 'vm-name floor levels';
  name.className = 'vm-level-name';
  name.setAttribute('aria-live', 'polite');
  const [up, down] = [buttonFor(-1), buttonFor(1)];
  holder.append(up, name, down);
  return { holder, name, up, down };
}

/** `button` for `level`, or for none. */
function pointAt(button: HTMLButtonElement, level: SheetLevel | undefined): void {
  button.disabled = !level;
  button.setAttribute('aria-label', level ? `Show the ${level.name}` : 'No level further');
}

/** `level` named, its two buttons pointed at the ones next to it; dimmed while the map still shows another. */
function nameLevel(level: SheetLevel): HTMLElement {
  const { holder, name, up, down } = said ??= make();
  name.textContent = level.name;
  name.classList.toggle('coming', !!shown && !isLevel(level, shown));
  pointAt(up, levelFrom(level, -1));
  pointAt(down, levelFrom(level, 1));
  return holder;
}

/** What says which level of the building the map shows, with its two buttons; null where there's no such building. */
export function levelSwitch(): HTMLElement | null {
  const on = picked ?? his, level = on && levelFrom(on, 0);
  return level ? nameLevel(level) : null;
}
