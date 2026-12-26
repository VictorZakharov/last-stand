// Room ids are stable when a family moves to a different building. The order within a pair
// also identifies their beds. Keep this module free of scene and actor imports.
import type { RoomId } from './houses';
import type { Resident } from './neighbourTalk';

export const FARM_HOME = 'gardener';
type Pair = readonly [Resident, Resident];
type Families = Partial<Record<Exclude<RoomId, typeof FARM_HOME>, Pair>> &
  Record<typeof FARM_HOME, readonly [string, string]>;
export const HOUSEHOLDS = {
  apiary: ['fenn', 'ena'],
  dyehouse: ['mara', 'pip'],
  gardener: ['marketGardener', 'stockman'],
  orchard: ['orrin', 'lark'],
  pottery: ['nessa', 'bram'],
} as const satisfies Families;

// The farm has its own working day. Never schedule a second copy on the neighbours' rounds.
export const { [FARM_HOME]: WORKERS, ...HOMES } = HOUSEHOLDS;
export type Worker = typeof WORKERS[number];
export type Home = keyof typeof HOMES;
export const STREETS = Object.keys(HOMES) as Home[];
