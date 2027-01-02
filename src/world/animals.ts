// The village's animals as the game walks them (game/villageAnimals.ts): each kind sculpted once a coat, and one of it
// stood on its bones. What each is made of is its file's in beasts/: the cats, the dog and the goats on four legs
// (`Quadruped`), the hens and the roosters on two (`Fowl`), the rabbit in hops (`Rabbit`).
import { Material, Node } from '../engine/api/index.ts';
import type { AnimalKind } from '../data/villageAnimals';
import { distant } from './beasts/bodies';
import { CAT, catSkin } from './beasts/cat';
import { COW, cowSkin } from './beasts/cow';
import { DOG, dogSkin } from './beasts/dog';
import { GOAT, goatSkin } from './beasts/goat';
import { Fowl, HEN, henSkin } from './beasts/hen';
import { Rabbit, rabbitSkin } from './beasts/rabbit';
import { Rooster, roosterSkin } from './beasts/rooster';
import { SHEEP, sheepSkin } from './beasts/sheep';
import type { Footfalls, Going } from './beasts/footfalls';
import { Quadruped, type Skin } from './beasts/quadruped';

/** What a beast is doing this frame: how far through a walk's round it is (0..1) and how much of a walk (0..1), how far
 *  its head is down to feed, its body back to sit and it down to lie (0..1), where its head turns to (rad), how fast its
 *  tail goes, and how far it is into washing, stretching and (a hen) scratching about, and how it leans on a leg it rubs by (`rubs`: 1 to its right, -1 to its left). `going`, its feet are set down on the
 *  ground it goes over (beasts/footfalls.ts), and `round` isn't read; without it, it's held still at `round`. A
 *  rooster's: his hackles raised (`ruff`), his neck stretched low at another, off the ground, his feet thrown at him, how
 *  hard his wings beat, and his crow (0..1 each; how high he is, his root's). */
export interface Pose {
  lie: number; round: number; walk: number; feed: number; sit: number; look: number; wag: number; t: number;
  /** A hand on the head: how much the animal leans into it and where the hand is along the coat. */
  bite?: number;
  fetch?: number;
  eager?: number;
  stroke?: { touch: number; along: number; flatPalm?: boolean };
  /** how far it is into chewing the cud, how hard it listens at what it has looked up at, and how far it shakes itself
   *  (a sheep's, a cow's: 0..1 each) */
  chew?: number; hark?: number; shake?: number;
  wash?: number; stretch?: number; dig?: number; rubs?: number; going?: Going;
  /** How far the rabbit has ducked under the earthen arch. */
  tuck?: number;
  ruff?: number; low?: number; air?: number; kick?: number; flap?: number; crow?: number; beat?: number;
}

/** An animal as it's walked about, whichever way it's made. */
export interface Creature { readonly root: Node; readonly pieces: { readonly stride: number }; seenFrom(metres: number): void; pose(now: Pose): void; readonly steps: Footfalls }

const SKINS: Record<AnimalKind, (coat: number) => Generator<void, Skin, undefined>> = { cat: catSkin, cow: cowSkin, dog: dogSkin, goat: goatSkin, hen: henSkin, rabbit: rabbitSkin, rooster: roosterSkin, sheep: sheepSkin };
const FOURS = { cat: CAT, cow: COW, dog: DOG, goat: GOAT, sheep: SHEEP };
/** how big a hen is over the frame she's sculpted in, and a rooster of each coat */
const HENS = 1.08, ROOSTERS = [1.27, 1.17];

/** One of `kind` and `coat` in the skin `beastSkins` made of it; a sheep or a cow in a coat for each of its levels
 *  (beasts/herdCoat.ts). */
export function creature(kind: AnimalKind, coat: number, skin: Skin, coats: Material | readonly Material[]): Creature {
  const material = coats instanceof Material ? coats : coats[0];
  if (kind === 'hen') return new Fowl(HEN, skin, material, HENS);
  if (kind === 'rabbit') return new Rabbit(skin, material);
  if (kind === 'rooster') return new Rooster(skin, material, ROOSTERS[coat]);
  return new Quadruped(FOURS[kind], skin, coats);
}

/** Every kind and coat asked for, sculpted once each, by `<kind> <coat>`. */
export function* beastSkins(wanted: readonly { kind: AnimalKind; coat: number }[]): Generator<void, Map<string, Skin>, undefined> {
  const made = new Map<string, Skin>();
  for (const { kind, coat } of wanted) {
    const key = `${kind} ${coat}`;
    if (made.has(key)) continue;
    const skin = yield* SKINS[kind](coat);
    made.set(key, skin);
    yield;
    distant(skin);
  }
  return made;
}
