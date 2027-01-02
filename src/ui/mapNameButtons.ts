// The names on a large map (ui/villageMap.ts), each a button that sends him where it says: the village's, and those a place's own map
// gives (`PlaceSheet.names`). Where each stands clear of the others is villageMapNames.ts's.
import { HOUSES, HOUSE_OBJECTS, type RoomId } from '../data/houses';
import { COTTAGES, VILLAGE_OBJECTS, YARD, yardToWorld } from '../data/village';
import type { PlaceSheet, SheetGoes, SheetName } from '../world/placeMap';
import { onSheet, type SheetView } from './mapSheetArt';
import { VIEW } from './villageMapPlan';

/** the objects named beside their places (to the east), not over them: the rack's, which over it stood in one row with
 *  the Sparring Shade's and the campfire's, the three pushed into strips across a phone's sheet */
const NAMED_BESIDE = new Set(['rack']);
/** where in the training yard its name points: a share of the way from its middle to its back */
const YARD_NAMED_AT = 0.45;

/** a name gone into: its line naming the partners inside, and what that last said (ui/houseMarks.ts) */
export interface HouseName { rooms: readonly RoomId[]; button: HTMLElement; inside: HTMLElement; says: string }
/** A map's names, and those of them that are houses gone into. */
export interface MapNames { all: HTMLElement[]; houses: HouseName[] }
/** What a name picked does. */
type Pick = (goes: SheetGoes) => void;

/** A house, a door in it (inline SVG, in the name's colour): a house to go into. */
const HOUSE_ICON = '<svg class="vm-house" viewBox="0 0 16 16" aria-hidden="true">'
  + '<path d="M1.5 8 8 2l6.5 6h-2v6h-9V8z" fill="currentColor"/>'
  + '<path d="M6.5 14v-4h3v4z" fill="#f0e2c4"/></svg>';

/** `button` made a house's, a house drawn before its name `text`, for the partners inside `rooms` to be named under it. */
function asHouse(button: HTMLElement, text: string, rooms: readonly RoomId[]): HouseName {
  button.innerHTML = `${HOUSE_ICON}<span></span><small class="vm-inside" hidden></small>`;
  button.querySelector('span')!.textContent = text;
  return { rooms, button, inside: button.querySelector<HTMLElement>('.vm-inside')!, says: '' };
}

/** A name on `view`'s sheet over (x, z), `goes` where it sends him. */
function nameAt(view: SheetView, [x, z]: readonly [number, number], goes: SheetGoes, pick: Pick): HTMLButtonElement {
  const button = document.createElement('button');
  button.className = 'vm-name';
  const [u, v] = onSheet(view, x, z);
  button.style.left = `${u * 100}%`;
  button.style.top = `${v * 100}%`;
  button.addEventListener('click', () => pick(goes));
  return button;
}

/** The village's names: its objects', its houses' and the training yard's. */
export function villageNames(pick: Pick): MapNames {
  const houses: HouseName[] = [];
  const objects = VILLAGE_OBJECTS.filter((o) => !o.unmapped).map((o) => {
    const button = nameAt(VIEW, o.at, { use: o.id }, pick);
    button.dataset.use = o.use;
    button.classList.toggle('beside', NAMED_BESIDE.has(o.id));
    if (o.biome) button.dataset.biome = o.biome;
    button.textContent = o.name;
    return button;
  });
  // (the houses walked into, a house drawn before each name: from play, "something that indicates that you can go in
  // it"; its tail on the house's middle, a click walking him to its door and in)
  const doors = HOUSE_OBJECTS.flatMap((o) => {
    if (o.room || !o.into) return [];
    const { x, z } = COTTAGES[HOUSES[o.into].cottage!], button = nameAt(VIEW, [x, z], { use: o.id }, pick);
    button.dataset.use = o.use;
    houses.push(asHouse(button, o.name, [o.into]));
    button.setAttribute('aria-label', `${o.name}: go in`);
    return [button];
  });
  // (the training yard has nothing to use, but is a place to go: from play, "why I cannot click training yard ?"; its name
  // points into its back half, where nothing else is named: at its middle the name stood in one row with the Weapons
  // Rack's, beside it at the fence, and on a 1920x1080 screen the two were pushed apart, the rack's 83 px off its swords
  // and still on the yard's)
  const [x, z] = yardToWorld(0, 0);
  const yard = nameAt(VIEW, yardToWorld(0, YARD_NAMED_AT * YARD.halfZ), { walk: { room: null, x, z, floor: 0 } }, pick);
  yard.dataset.use = 'yard';
  yard.textContent = 'Training Yard';
  return { all: [...objects, ...doors, yard], houses };
}

/** `text`'s words as the one line or the two they're lettered in (`layNames`), parted nearest its middle. */
function wordsOf(text: string): HTMLElement[] {
  const spaces = [...text].flatMap((letter, nth) => (letter === ' ' ? [nth] : []));
  const off = (nth: number): number => Math.abs(nth - text.length / 2);
  const parted = spaces.sort((one, other) => off(one) - off(other))[0] ?? text.length;
  return [text.slice(0, parted), text.slice(parted + 1)].filter(Boolean).map((words) => {
    const line = document.createElement('span');
    line.textContent = words;
    return line;
  });
}

/** `button` made a room's, `text` lettered to keep in it on `view`'s sheet, and the number that stands for it where it can't. */
function asRoom(button: HTMLElement, text: string, room: NonNullable<SheetName['room']>, view: SheetView): void {
  const across = view.x1 - view.x0;
  button.classList.add('room');
  button.dataset.wide = String(room.wide / across);
  button.dataset.deep = String(room.deep / across);
  button.dataset.rim = String((room.rim ?? 0) / across);
  button.setAttribute('aria-label', text);
  const number = document.createElement('span');
  number.className = 'vm-number';
  number.hidden = true;
  button.replaceChildren(...wordsOf(text), number);
}

/** `names` of `place`'s own map. */
export function placeNames({ view }: PlaceSheet, names: readonly SheetName[], pick: Pick): MapNames {
  const houses: HouseName[] = [];
  const all = names.map(({ text, at, goes, room, into }) => {
    const button = nameAt(view, at, goes, pick);
    if (into) {
      button.dataset.use = 'enter';
      houses.push(asHouse(button, text, into));
    } else if (room) asRoom(button, text, room, view);
    else button.textContent = text;
    return button;
  });
  return { all, houses };
}
