// The village's animals: what kinds there are, where each keeps to and how it goes about (game/villageAnimals.ts walks
// them, world/animals.ts makes them). From Kenneth: "add animals walking around".

export type AnimalKind = 'cat' | 'dog' | 'goat' | 'hen' | 'rabbit' | 'rooster';

/** What an animal does where it stops. */
export type Rest = 'drink' | 'feed' | 'lie' | 'look' | 'sit' | 'stretch' | 'wash';

/** How a kind goes about: its walk (m/s) and how quickly it turns (rad/s), its body's radius (m), how long it stops for
 *  (s, from and to), what it does stopped, and how it takes a hero (from Kenneth: "animals should not let you step on
 *  them, they should move away... if standing for a bit, they should approach, dog wag tail, maybe run around you like
 *  playing, cat should rub itself against leg"; then: "significantly less scared, they only move away when you are
 *  literally trying to physically step on them"): each stays as it is till he's all but on it; `trot` how fast it goes where it has some way to go and `runs` at its fastest (m/s), `greets` turns
 *  to look at him from within so many, `comes` goes up to him from within so many where he has stood still, as near as
 *  `by` (m from him). */
export interface Habits {
  walk: number; runs: number; turn: number; body: number; stops: readonly [number, number];
  rests: readonly Rest[]; greets?: number; comes: number; by: number; trot?: number;
}
export const HABITS: Record<AnimalKind, Habits> = {
  cat: { walk: 0.46, runs: 2.1, turn: 1.9, body: 0.2, stops: [4, 11], rests: ['sit', 'wash', 'lie', 'stretch', 'look', 'sit'], greets: 4, comes: 6, by: 0.62 },
  dog: { walk: 1.0, trot: 1.9, runs: 3.3, turn: 2.1, body: 0.35, stops: [3, 8], rests: ['look', 'sit', 'lie', 'feed', 'stretch'], greets: 7, comes: 10, by: 0.92 },
  goat: { walk: 0.7, runs: 2.3, turn: 1.8, body: 0.42, stops: [5, 13], rests: ['feed', 'feed', 'look', 'lie'], greets: 3, comes: 5, by: 1.15 },
  hen: { walk: 0.36, runs: 1.95, turn: 3.7, body: 0.16, stops: [1.5, 5], rests: ['feed', 'feed', 'look'], comes: 3.6, by: 1.22 },
  // (never up to anyone: it bolts to its burrow, `BURROW`)
  rabbit: { walk: 0.8, runs: 4.3, turn: 5, body: 0.15, stops: [2.5, 8], rests: ['feed', 'feed', 'sit', 'look', 'wash', 'feed'], greets: 8, comes: 0, by: 1 },
  rooster: { walk: 0.42, runs: 1.85, turn: 3.4, body: 0.2, stops: [2, 6], rests: ['look', 'feed', 'look'], comes: 0, by: 1 },
};

/** Each hero's lower leg as a cat by it finds it: his boot's shaft at its flank's height, and the boot's foot across its
 *  ball, half as wide as they are (m). */
export const BOOTS: Readonly<Record<string, { shin: number; foot: number }>> = {
  mage: { shin: 0.062, foot: 0.065 }, ranger: { shin: 0.062, foot: 0.065 }, warrior: { shin: 0.082, foot: 0.066 },
};

/** The ground they've worn: its middle, its radius (m) and how much of the grass is left there (0 to 1): in it knee
 *  high, a hen or a cat was lost to its comb. */
export const WORN: readonly { x: number; z: number; r: number; left: number }[] = [
  { x: -48.8, z: -30.5, r: 3.5, left: 0.12 }, { x: -40.6, z: -30.6, r: 3.2, left: 0.3 }, { x: 12.6, z: 5.4, r: 2.4, left: 0.3 },
  { x: -10, z: -4.6, r: 2.6, left: 0.25 }, { x: -27.4, z: 7.4, r: 2.6, left: 0.25 },
  // (round the trough, and round the well)
  { x: -44.2, z: -33.6, r: 1.5, left: 0.05 },
  { x: 13.6, z: -13.4, r: 1.7, left: 0.2 },
  // (the wood's clearing, cropped by the rabbit, and the earth thrown out before its burrow)
  { x: 24, z: 28.3, r: 2.9, left: 0.3 }, { x: 24.1, z: 30.2, r: 1, left: 0.05 },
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
  { kind: 'cat', coat: 0, x: -5.65, z: -3.85, range: 4 },
  { kind: 'cat', coat: 1, x: -27.4, z: 7.4, range: 4 },
  { kind: 'rabbit', coat: 0, x: 24, z: 28.4, range: 4 },
];

/** The rabbit's burrow in the little wood (world/places/burrow.ts; from Kenneth: "add a bunny and burrow, that lives in
 *  forest"): the middle of its mound, under a tree by the clearing, and the way its mouth faces. `shy`: how near a hero
 *  who walks or runs, and one who stands, may come before the rabbit's off from him, and
 *  `pressed` before it makes for home; `keeps`: how far he's to be from the
 *  mouth before it comes out again (m); `hides`: how long it stays in (s, from and to). */
export const BURROW = { x: 24.1, z: 31.02, faces: Math.PI + 0.12, shy: [5.4, 2.4], pressed: 2.9, keeps: 5.5, hides: [9, 20] } as const;
/** The place `out` m out of the burrow's middle through its mouth (m). */
export const burrowed = (out: number): [number, number] => [BURROW.x + Math.sin(BURROW.faces) * out, BURROW.z + Math.cos(BURROW.faces) * out];

/** The worn runway in the earth. The mound and the rabbit use the same rise in metres. */
export function burrowFloor(out: number): number {
  const at = Math.min(1, Math.max(0, (out - 0.88) / 0.74));
  return 0.036 * (1 - at * at * (3 - 2 * at));
}

/** Each animal's way down to the river to drink (from Kenneth: "animals can go drink from river too"), by its place in
 *  `ANIMALS`, from where it keeps to, and which way it faces at the water's edge; the roosters have theirs from the
 *  trough, the rabbit from the dew. Where something new stands across one, it stays home. */
export const DRINKS: readonly ({ way: readonly (readonly [number, number])[]; faces: number } | null)[] = [
  { way: [[-49, -30.5], [-39.5, -31.5], [-37.74, -31.86]], faces: 1.75 },
  { way: [[-48, -31], [-39.5, -32.5], [-37.85, -33.43]], faces: 1.77 },
  { way: [[-49.5, -29.5], [-39, -30], [-37.18, -30.39]], faces: 1.73 },
  null,
  null,
  { way: [[-39.5, -31], [-38.5, -28.5], [-37.4, -27.25]], faces: 1.69 },
  { way: [[-42, -31], [-38.5, -27], [-37.17, -25.71]], faces: 1.67 },
  { way: [[12, 4], [-11, 7], [-20, 16], [-20.5, 16.5], [-22.3, 16.98]], faces: -1.13 },
  { way: [[-10, -4.5], [-14.5, 5], [-23, 13.5], [-24.4, 14.55]], faces: -0.78 },
  { way: [[-27.5, 7.5], [-28, 8], [-29.65, 8.9]], faces: -0.88 },
  null,
];
