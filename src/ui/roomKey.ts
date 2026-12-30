// The key to a place's large map (ui/villageMap.ts): on a small screen a few of its rooms are smaller than their names
// (ui/roomLettering.ts), and left unnamed nobody could tell what they were. Each is numbered on the sheet instead, and the key beside it says which
// is which, a press on either walking him there. Brought closer the names fit, and it goes.
import { uiScales } from './scale';

/** rooms whose middles stand within this much of one another down the sheet are numbered as one row (%) */
const A_ROW = 4;
/** the gap between the sheet and its key, and the least left to the window's edge (px of the reference layout) */
const GAP = 8, EDGE = 4;

/** the rooms the key lists, in its order */
let listed: readonly HTMLElement[] = [];

/** `room`'s name shown as its number, or in words. */
function showAs(room: HTMLElement, numbered: boolean): void {
  room.classList.toggle('keyed', numbered);
  for (const part of room.children) (part as HTMLElement).hidden = part.classList.contains('vm-number') !== numbered;
}

/** `rooms` named in words again, for them to be fitted to their rooms. */
export function nameInWords(rooms: readonly HTMLElement[]): void {
  for (const room of rooms) if (room.classList.contains('keyed')) showAs(room, false);
}

/** `rooms` shown by their numbers, from the top of the sheet down: numbered `afresh`, or as they were (brought closer, more of them
 *  are named, and those left keep the numbers he has read). */
export function numberRooms(rooms: readonly HTMLElement[], afresh: boolean): HTMLElement[] {
  const [down, across] = (['top', 'left'] as const).map((side) => (room: HTMLElement) => parseFloat(room.style[side]));
  const row = (room: HTMLElement): number => Math.round(down(room) / A_ROW);
  const inOrder = [...rooms].sort((one, other) => row(one) - row(other) || across(one) - across(other));
  const again = afresh || inOrder.some((room) => !room.dataset.key);
  for (const [nth, room] of inOrder.entries()) {
    if (again) room.dataset.key = String(nth + 1);
    const number = room.querySelector<HTMLElement>('.vm-number')!;
    if (number.textContent !== room.dataset.key) number.textContent = room.dataset.key!;
    showAs(room, true);
  }
  return inOrder;
}

/** A line of the key: a room's number and its name, pressed as the room itself is. */
function lineOf(room: HTMLElement): HTMLElement {
  const line = document.createElement('button');
  line.className = 'vm-key-room';
  const [number, name] = [document.createElement('b'), document.createElement('span')];
  number.className = 'vm-key-number';
  number.textContent = room.dataset.key!;
  name.textContent = room.getAttribute('aria-label');
  line.append(number, name);
  line.addEventListener('click', () => room.click());
  return line;
}

/** The key `holder` lists `rooms`, beside the sheet's `frame` or under it, wherever the window leaves more room. */
export function layRoomKey(holder: HTMLElement, rooms: readonly HTMLElement[], frame: HTMLElement): void {
  if (rooms.length !== listed.length || rooms.some((room, nth) => room !== listed[nth])) {
    listed = rooms;
    holder.replaceChildren(...rooms.map(lineOf));
  }
  holder.hidden = !rooms.length;
  if (!rooms.length) return;
  const [wide, tall] = [frame.clientWidth, frame.clientHeight];
  const [aside, below] = [(innerWidth - wide) / 2, (innerHeight - tall) / 2];
  const under = below > aside;
  holder.classList.toggle('under', under);
  const gap = GAP * uiScales.ui, edge = EDGE * uiScales.ui;
  const [w, h] = [holder.offsetWidth, holder.offsetHeight];
  // (a window near the sheet's own shape leaves it neither: over the sheet's side then, as far out as the window goes)
  const left = under ? (wide - w) / 2 : wide + Math.min(gap, aside - edge - w);
  const top = under ? tall + Math.min(gap, below - edge - h) : (tall - h) / 2;
  holder.style.left = `${Math.round(left)}px`;
  holder.style.top = `${Math.round(top)}px`;
}

/** The room he's in, titled `title`, lit in the key: his mark stands on its number. */
export function lightHisRoom(holder: HTMLElement, title: string | null): void {
  if (holder.hidden) return;
  for (const [nth, room] of listed.entries()) {
    const line = holder.children[nth], his = !!title?.endsWith(room.getAttribute('aria-label')!);
    if (line.classList.contains('here') !== his) line.classList.toggle('here', his);
  }
}
