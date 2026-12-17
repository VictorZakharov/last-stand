// The four extra stools are furniture for the deal only. Do not register empty
// invisible seats with the village's click, path or interaction lists.
import type { Node } from '../engine/api/index.ts';
import { TABLES as venues } from '../data/tavern';
import { STEP_TURN, type Placement } from '../data/furniture';
import type { Seat } from './seats';

const tavernStools: { seat: Seat; root: Node }[] = [];
let stools = tavernStools;
const homeStools: typeof stools = [];
let home = { x: 0, z: 0, top: 0, turn: 0, stored: true };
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

// Only a committed move changes seat positions. An incoming house snapshot
// with an unchanged layout must not interrupt a deal.
export function placeHomeWatch(p: Placement, floor: number, seats: Set<Seat>): void {
  for (const { seat } of homeStools) {
    if (seat.wordwatch === undefined) continue;
    if (p.stored) seats.delete(seat);
    else seats.add(seat);
  }
  const top = floor + venues.partyTable.top;
  if (home.x === p.x && home.z === p.z && home.turn === p.turn && home.top === top && home.stored === !!p.stored) return;
  home = { x: p.x, z: p.z, turn: p.turn, top, stored: !!p.stored };
  homeStools.forEach(({ seat }, i) => {
    const a = stoolAngle(i) - p.turn * STEP_TURN, dx = Math.cos(a), dz = Math.sin(a);
    const x = p.x + dx * 1.09, z = p.z + dz * 1.09;
    seat.ax = seat.bx = seat.circles[0].x = x;
    seat.az = seat.bz = seat.circles[0].z = z;
    seat.faces = { x: -dx, z: -dz };
    seat.entry = { x: x - dz * .25, z: z + dx * .25 };
    seat.floor = floor;
  });
}
export const stoolAngle = (i: number) => (i < 4 ? Math.PI / 4 : 0) - i * Math.PI / 2;
export function selectWatch(atHome: boolean): boolean {
  stools = atHome ? homeStools : tavernStools;
  selected = atHome ? home : undefined;
  return !selected?.stored;
}
export const watchRoom = () => selected ? 'home' : 'tavern';
export const watchTable = () => selected ?? venues.partyTable;
export const watchMoved = () => selected && selected !== home;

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
export function fillStools(players: readonly { chair: number }[]): void {
  stools.forEach(({ root }, i) => { root.visible = i < 4 || players.some(p => p.chair === i); });
}
