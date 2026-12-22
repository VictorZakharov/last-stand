// The four extra stools are furniture for the deal only. Do not register empty
// invisible seats with the village's click, path or interaction lists.
import type { Node } from '../engine/api/index.ts';
import { TABLES as venues } from '../data/tavern';
import { HOME_WORDWATCH } from '../data/houses/home';
import type { Seat } from './seats';
import { TABLES } from '../data/tavern';

const tavernStools: { seat: Seat; root: Node }[] = [];
let stools = tavernStools;
const homeStools: typeof stools = [];
const home = { ...HOME_WORDWATCH, top: venues.partyTable.top };
let selected: typeof home | undefined;
let backs: Node | undefined;
export const homeSetKept = () => ({ chairs: homeStools, backs });
export function keepHomeSet(set: ReturnType<typeof homeSetKept>): void {
  if (!set.backs) return;
  backs = set.backs;
  homeStools.splice(0, homeStools.length, ...set.chairs);
}
export function showHomeBacks(show: boolean): void { if (backs) backs.visible = show; }
export function registerHomeStool(index: number, seat: Seat, root: Node, idle: Node): void {
  if (index < 4) seat.wordwatch = index;
  root.visible = index < 4;
  homeStools[index] = { seat, root };
  backs = idle;
}

/** The home chairs set round the table's middle in the room's frame, the four always out among the room's seats. */
export function placeHomeWatch(seats: Seat[], x0 = HOME_WORDWATCH.x, z0 = HOME_WORDWATCH.z, yaw = 0): void {
  home.x = x0;
  home.z = z0;
  homeStools.forEach(({ seat }, i) => {
    const a = stoolAngle(i) - yaw, dx = Math.cos(a), dz = Math.sin(a);
    const x = home.x + dx * 1.09, z = home.z + dz * 1.09;
    seat.ax = seat.bx = seat.circles[0].x = x;
    seat.az = seat.bz = seat.circles[0].z = z;
    seat.faces = { x: -dx, z: -dz };
    seat.entry = { x: x - dz * .25, z: z + dx * .25 };
    if (seat.wordwatch !== undefined) seats.push(seat);
  });
}
export const stoolAngle = (i: number) => (i < 4 ? Math.PI / 4 : 0) - i * Math.PI / 2;
export function selectWatch(atHome: boolean): boolean {
  stools = atHome ? homeStools : tavernStools;
  selected = atHome ? home : undefined;
  return true;
}
export const watchRoom = () => selected ? 'home' : 'tavern';
export const watchTable = () => selected ?? venues.partyTable;

export function registerStool(index: number, seat: Seat, root: Node): void {
  if (index < 4) seat.wordwatch = index;
  root.visible = index < 4;
  tavernStools[index] = { seat, root };
}
/** The stools registered, by their index (a room's build's, carried to the page: roomPack/carriers.ts). */
export const stoolsKept = (): [number, { seat: Seat; root: Node }][] =>
  [...tavernStools.entries()].filter(([, stool]) => stool);
/** Stools registered elsewhere (a worker's build) kept as registered here. */
export function keepStools(kept: readonly [number, { seat: Seat; root: Node }][]): void {
  for (const [index, stool] of kept) tavernStools[index] = stool;
}
export const tableSeat = (chair: number) => stools[chair]?.seat;
const occupants = new Map<string, Seat>();
/** Also works for a remote player whose pose carries only the seat position. */
export function wordwatchTop(pos: { x: number; z: number }): number | undefined {
  for (const s of occupants.values()) {
    if (Math.hypot(pos.x - s.ax, pos.z - s.az) <= s.sit + .12) return TABLES.partyTable.top;
  }
}
export const occupiedSeat = (who: string) => occupants.get(who);
export function fillStools(players: readonly { chair: number; id: string }[]): void {
  occupants.clear();
  for (const p of players) {
    const seat = tableSeat(p.chair);
    if (seat) occupants.set(p.id === 'solo' ? 'me' : p.id, seat);
  }
  stools.forEach(({ root }, i) => { root.visible = i < 4 || players.some(p => p.chair === i); });
}
