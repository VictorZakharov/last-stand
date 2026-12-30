import type { VillageObject } from '../data/village';

// Regular players use the chess worker's search, with a fixed strength and their own set.
export const PLAYERS = {
  bertram: { name: 'Bertram', speaker: 'keeper', home: 'tavern', level: 'wisp', difficulty: 'Easy', prize: 'epic' },
  hollis: { name: 'Brother Hollis', speaker: 'scholar', home: 'library', level: 'wraith', difficulty: 'Hard', prize: 'ascendant' },
  odo: { name: 'Odo', speaker: 'shopCounter', home: 'merchant', level: 'shade', difficulty: 'Medium', prize: 'legendary' },
} as const;
export type Villager = keyof typeof PLAYERS;
export type Venue = typeof PLAYERS[Villager]['home'] | 'home' | 'castleKeep';

// Only the walk to an accepted game. Keep the chair routine and return at their usual pace.
export const CHESS_WALK_PACE = 1.2;

// Black faces along the local +z axis. Keep the approach clear of both chairs.
export const TABLES = {
  castleKeep: { x: -14.15, z: -5.2, yaw: Math.PI / 2, stand: [-14.15, -6.34], name: 'The riders’ chess board' },
  library: { x: 2.05, z: 2.45, yaw: -Math.PI / 2, stand: [0.95, 1.75], name: 'Hollis’s glass board' },
  merchant: { x: -2.89, z: 3.1, yaw: Math.PI / 2, stand: [-2.89, 2.05], name: 'Odo’s sapphire board' },
  home: { x: -1.55, z: -3.04, yaw: Math.PI / 2, stand: [-2.31, -2.13], name: 'Homestead chess board' },
} as const;
export function boardObject(room: keyof typeof TABLES): Omit<VillageObject, 'room'> {
  const { x, z, stand, name } = TABLES[room];
  return { id: room + 'Chess', use: 'chess', at: [x, z], reach: 1.55, stand: [...stand],
    label: 1.05, tall: 1.0, floor: 0, name, verb: 'Play chess' };
}
export const villagerFor = (speaker: string) =>
  (Object.keys(PLAYERS) as Villager[]).find((id) => PLAYERS[id].speaker === speaker);

// Shared by the three rooms so their work stops for the entire visit, including the walk: a visit to this game's
// hero, or to a partner's (net/chessVisitors.ts).
const away = new Set<Villager>();
export function setAway(id: Villager, gone: boolean): void { if (gone) away.add(id); else away.delete(id); }
export const offDuty = (id: Villager): boolean => away.has(id);

/** out of his house on an errand (Odo fetching his swords: game/swordPickup.ts), or busy with it at home: the line said
 *  to whoever comes to him, or null */
const errands: Partial<Record<Villager, string>> = {};
export function setErrand(id: Villager, line: string | null): void { if (line) errands[id] = line; else delete errands[id]; }
export const onErrand = (id: Villager): string | null => errands[id] ?? null;

/** out of his house leading this game's hero somewhere (Odo to the Hall's ladder: game/odoLead.ts): no errand of his begins */
const guides = new Set<Villager>();
export function setGuiding(id: Villager, on: boolean): void { if (on) guides.add(id); else guides.delete(id); }
export const guiding = (id: Villager): boolean => guides.has(id);
