// The stairs in the keep's corner turrets, that join its floors (data/castleRooms.ts, castleHigh.ts, castleCellars.ts): each
// come to by an arch across a room's corner, its winding steps seen through it, used as a door is. The south-west one is the
// household's, from the ale cellar through the kitchen and the linen up to the maids; the north-west the watch's, from the
// riders to the watch room and the roof; the north-east the castellan's below, from the cells up to the council, and the
// Marshal's own above, from the chapel to her guard. The south-east turret has the privies.
import { INSIDE } from './castleKeep.ts';

export type Corner = 'northwest' | 'northeast' | 'southwest' | 'southeast';
/** What's through a corner's arch: steps up, steps down, or a privy's shut door. */
export interface TurretDoor { corner: Corner; way: 'up' | 'down' | 'privy' }

/** How far along either wall a corner is cut (m), and its arch: half its width and its spring. */
export const CUT = 1.9;
export const ARCHWAY = { half: 0.6, spring: 1.8 } as const;
/** the turrets: how far their middles are from the keep's (x, z), and their stairs' room, their newel (m) */
export const TURRETS = { x: INSIDE.x + 1.4, z: INSIDE.z + 1.4, room: 2, newel: 0.2 } as const;

/** which way a corner is from the keep's middle */
export const signsOf = (corner: Corner): { sx: -1 | 1; sz: -1 | 1 } => ({ sx: corner.endsWith('west') ? -1 : 1, sz: corner.startsWith('north') ? -1 : 1 });
/** The middle of a corner's arch and the way it faces, into its room. */
export function archOf(corner: Corner): { x: number; z: number; turn: number } {
  const { sx, sz } = signsOf(corner);
  return { x: sx * (INSIDE.x - CUT / 2), z: sz * (INSIDE.z - CUT / 2), turn: Math.atan2(-sx, -sz) };
}
/** Where he stands `out` before it. */
export function beforeArch(corner: Corner, out: number): [number, number] {
  const { x, z, turn } = archOf(corner);
  return [x + Math.sin(turn) * out, z + Math.cos(turn) * out];
}

/** the arches of each floor */
export const ARCHES = {
  cellars: [{ corner: 'southwest', way: 'up' }, { corner: 'northeast', way: 'up' }],
  ground: [{ corner: 'southwest', way: 'down' }, { corner: 'northeast', way: 'down' }],
  first: [{ corner: 'southwest', way: 'up' }, { corner: 'northwest', way: 'up' }, { corner: 'northeast', way: 'up' }, { corner: 'southeast', way: 'privy' }],
  second: [{ corner: 'southwest', way: 'down' }, { corner: 'northwest', way: 'down' }, { corner: 'northeast', way: 'down' }, { corner: 'southeast', way: 'privy' }],
} as const satisfies Record<string, readonly TurretDoor[]>;
