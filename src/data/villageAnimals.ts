// The village's animals: what kinds there are, where each keeps to and how it goes about (game/villageAnimals.ts walks
// them, world/animals.ts makes them). From Kenneth: "add animals walking around".

export type AnimalKind = 'cat' | 'dog' | 'goat' | 'hen' | 'rooster';

/** What an animal does where it stops. */
export type Rest = 'feed' | 'lie' | 'look' | 'sit' | 'stretch' | 'wash';

/** How a kind goes about: its walk (m/s) and how quickly it turns (rad/s), its body's radius (m), how long it stops for
 *  (s, from and to), what it does stopped, and how it takes the hero coming near: `flees` runs off from within so many
 *  m, `trot` how fast it goes where it has some way to go (m/s), `greets` turns to look at him from within so many, `comes` walks up to him there and sits by him. */
export interface Habits {
  walk: number; turn: number; body: number; stops: readonly [number, number];
  rests: readonly Rest[]; flees?: number; greets?: number; comes?: number; trot?: number;
}
export const HABITS: Record<AnimalKind, Habits> = {
  cat: { walk: 0.46, turn: 1.9, body: 0.2, stops: [4, 11], rests: ['sit', 'wash', 'lie', 'stretch', 'look', 'sit'], greets: 4 },
  dog: { walk: 1.0, trot: 1.9, turn: 2.1, body: 0.35, stops: [3, 8], rests: ['look', 'sit', 'lie', 'feed', 'stretch'], greets: 7, comes: 6 },
  goat: { walk: 0.7, turn: 1.8, body: 0.42, stops: [5, 13], rests: ['feed', 'feed', 'look', 'lie'], greets: 3 },
  hen: { walk: 0.36, turn: 3.4, body: 0.16, stops: [1.5, 5], rests: ['feed', 'feed', 'look'], flees: 1.7 },
  rooster: { walk: 0.42, turn: 3.1, body: 0.2, stops: [2, 6], rests: ['look', 'feed', 'look'], flees: 1.3 },
};

/** The ground they've worn: its middle, its radius (m) and how much of the grass is left there (0 to 1): in it knee
 *  high, a hen or a cat was lost to its comb. */
export const WORN: readonly { x: number; z: number; r: number; left: number }[] = [
  { x: -48.8, z: -30.5, r: 3.5, left: 0.12 }, { x: -40.6, z: -30.6, r: 3.2, left: 0.3 }, { x: 12.6, z: 5.4, r: 2.4, left: 0.3 },
  { x: -10, z: -4.6, r: 2.6, left: 0.25 }, { x: -27.4, z: 7.4, r: 2.6, left: 0.25 },
  // (round the trough, and round the well)
  { x: -44.2, z: -33.6, r: 1.5, left: 0.05 },
  { x: 13.6, z: -13.4, r: 1.7, left: 0.2 },
];

/** Each animal: its kind, its coat (which of its kind's), and the middle and radius of the ground it keeps to (m). */
export interface Animal { kind: AnimalKind; coat: number; x: number; z: number; range: number }
export const ANIMALS: readonly Animal[] = [
  { kind: 'hen', coat: 0, x: -48.8, z: -30.4, range: 3 },
  { kind: 'hen', coat: 1, x: -48, z: -31, range: 3 },
  { kind: 'hen', coat: 0, x: -49.6, z: -29.6, range: 3 },
  { kind: 'rooster', coat: 0, x: -49, z: -31.6, range: 3 },
  { kind: 'rooster', coat: 1, x: -48.2, z: -29.4, range: 3 },
  { kind: 'goat', coat: 0, x: -39.4, z: -31, range: 4 },
  { kind: 'goat', coat: 1, x: -41.8, z: -30.8, range: 4 },
  { kind: 'dog', coat: 0, x: 12, z: 4.2, range: 6 },
  { kind: 'cat', coat: 0, x: -10, z: -4.6, range: 4 },
  { kind: 'cat', coat: 1, x: -27.4, z: 7.4, range: 4 },
];
