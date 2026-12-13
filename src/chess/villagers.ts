// Regular players use the chess worker's search, with a fixed strength and their own set.
export const PLAYERS = {
  bertram: { name: 'Bertram', speaker: 'keeper', home: 'tavern', level: 'wisp', difficulty: 'Easy' },
  hollis: { name: 'Brother Hollis', speaker: 'scholar', home: 'library', level: 'wraith', difficulty: 'Hard' },
  odo: { name: 'Odo', speaker: 'shopCounter', home: 'merchant', level: 'shade', difficulty: 'Medium' },
} as const;
export type Villager = keyof typeof PLAYERS;
export type Venue = typeof PLAYERS[Villager]['home'];
export const villagerFor = (speaker: string) =>
  (Object.keys(PLAYERS) as Villager[]).find((id) => PLAYERS[id].speaker === speaker);

// Shared by the three rooms so their work stops for the entire visit, including the walk.
let away: Villager | null = null;
export function setAway(id: Villager | null): void { away = id; }
export const offDuty = (id: Villager): boolean => away === id;
