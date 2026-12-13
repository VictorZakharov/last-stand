import type { VillageObject } from '../data/village';

// Regular players use the chess worker's search, with a fixed strength and their own set.
export const PLAYERS = {
  bertram: { name: 'Bertram', speaker: 'keeper', home: 'tavern', level: 'wisp', difficulty: 'Easy' },
  hollis: { name: 'Brother Hollis', speaker: 'scholar', home: 'library', level: 'wraith', difficulty: 'Hard' },
  odo: { name: 'Odo', speaker: 'shopCounter', home: 'merchant', level: 'shade', difficulty: 'Medium' },
} as const;
export type Villager = keyof typeof PLAYERS;
export type Venue = typeof PLAYERS[Villager]['home'] | 'home';

// Black faces along the local +z axis. Keep the approach clear of both chairs.
export const TABLES = {
  library: { x: 3.73, z: 2.93, yaw: -Math.PI / 2, stand: [3.02, 1.96], name: 'Hollis’s glass board' },
  merchant: { x: 1.04, z: 0.92, yaw: -Math.PI / 2, stand: [0.36, 1.78], name: 'Odo’s sapphire board' },
  home: { x: 1.58, z: 1.19, yaw: 0, stand: [0.65, 1.84], name: 'Practice with the Wisp' },
} as const;
export function boardObject(room: keyof typeof TABLES): Omit<VillageObject, 'room'> {
  const { x, z, stand, name } = TABLES[room];
  return { id: room + 'Chess', use: 'chess', at: [x, z], reach: 1.55, stand: [...stand],
    label: 1.05, tall: 1.0, floor: 0, name, verb: room === 'home' ? 'Practice chess' : 'Play chess' };
}
export const villagerFor = (speaker: string) =>
  (Object.keys(PLAYERS) as Villager[]).find((id) => PLAYERS[id].speaker === speaker);

// Shared by the three rooms so their work stops for the entire visit, including the walk.
let away: Villager | null = null;
export function setAway(id: Villager | null): void { away = id; }
export const offDuty = (id: Villager): boolean => away === id;
