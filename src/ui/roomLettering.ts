// How the name of a room is lettered on a place's large map (ui/villageMapNames.ts): on a line or on two, closer where the room
// is narrow, so it stays between its walls. Over a building's outer wall it may run, which hides nothing of its rooms. A name
// that finds no room so is told by its number (ui/roomKey.ts): over the wall to the next room, it named that one.
import { uiScales } from './scale';

/** the ways a room's name is lettered, the first that fits it taken: their classes, and their size (px of the reference
 *  layout: _villageMap.scss) */
const WAYS = [
  { as: ['larger'], size: 10 }, { as: ['larger', 'two'], size: 10 }, { as: [], size: 8.5 }, { as: ['two'], size: 8.5 },
  { as: ['tight'], size: 7.8 }, { as: ['tight', 'two'], size: 7.8 },
];
const EVERY = ['two', 'tight', 'larger'];
/** the least a name is read at (css px): a way smaller on this screen isn't taken, but the largest, which always is */
const READABLE = 7;
/** how much wider and taller than its room a name may be: onto the walls, not over them */
const ONTO = 1.1;

/** What a name's room leaves it on a sheet `across` px wide: how wide and deep, and how far past it to the west and the east. */
export function roomLeft(el: HTMLElement, across: number): { wide: number; deep: number; west: number; east: number } {
  const rim = Number(el.dataset.rim) * across;
  return {
    wide: Number(el.dataset.wide) * across * ONTO, deep: Number(el.dataset.deep) * across * ONTO,
    west: Math.max(0, -rim), east: Math.max(0, rim),
  };
}

/** `rooms`' names lettered to keep in their rooms on a sheet `across` px wide: those that can't be, and with them any that would only
 *  by small letters run out over a wall (beside its neighbours' numbers it was one word squeezed in and hard to read). Each way is put on all
 *  that's left and they're read together: name by name, the page was laid out over again for each. */
export function letterRooms(rooms: readonly HTMLElement[], across: number): Set<HTMLElement> {
  const ways = WAYS.filter(({ size }) => size === WAYS[0].size || size * uiScales.ui >= READABLE);
  let left = [...rooms];
  const squeezed: HTMLElement[] = [];
  for (const [past, tried] of [[0, ways], [1, [...ways].reverse()]] as const) {
    for (const { as } of tried) {
      for (const el of left) for (const name of EVERY) el.classList.toggle(name, as.includes(name));
      left = left.filter((el) => {
        const { wide, deep, west, east } = roomLeft(el, across);
        const out = el.offsetWidth > wide + past * (west + east) || el.offsetHeight > deep;
        if (!out && past && !as.includes('larger')) squeezed.push(el);
        return out;
      });
      if (!left.length) return new Set();
    }
  }
  // (told by their numbers, at the size of the larger)
  left.push(...squeezed);
  for (const el of left) for (const name of EVERY) el.classList.toggle(name, WAYS[0].as.includes(name));
  return new Set(left);
}
