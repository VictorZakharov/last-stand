// Who of the village's folk has a head grown for him, and the room he's met in: on its own, so the men's models import
// nothing of how it's grown (growing.ts brings the engine and the renderer with it: loaded in Node by the keeper's own
// checks, they were 68 s of modules and a port of theirs that kept the run from ever ending).

/** Whose: each from a file of his own numbers (`people/<who>.person.bin`). */
export type Who = 'hollis' | 'bertram' | 'odo';
/** The heroes' looks (data/heroLooks.ts), each with a head grown for it, on the body the game builds him (heroHead.ts). */
const HERO_WHO = [
  'warrior', 'warrior-veteran', 'warrior-northman', 'warrior-elder', 'mage', 'mage-wanderer', 'mage-sage',
  'ranger', 'ranger-tracker', 'ranger-elder',
] as const;
export type HeroWho = typeof HERO_WHO[number];
export type HeroModel = 'warrior' | 'mage' | 'ranger';
export const isHeroWho = (id: string): id is HeroWho => (HERO_WHO as readonly string[]).includes(id);
/** Whose of the three classes look `who` is. */
export const modelOf = (who: HeroWho): HeroModel => who.split('-')[0] as HeroModel;
/** The heroes who come with a body in its clothes too, cut from their class's settings (`people/<model>.outfit.bin`). */
export const DRESSED_HEROES: ReadonlySet<HeroModel> = new Set<HeroModel>(['ranger']);
export const isDressed = (who: HeroWho): boolean => DRESSED_HEROES.has(modelOf(who));
/** Whoever's head is grown. */
export type Grows = Who | HeroWho;
/** Bulwark's shader groups: a grown head's 1 skin, 4 hair, 7 eye, mouth + spectacles frame, 10 clear lens, and a
 *  body's 2 clothes and shoes, 9 hands. */
export type LookGroup = 1 | 2 | 4 | 7 | 9 | 10;
/** Each as he's said in a room's marks, the room he's met in, and which shader groups his head draws with. */
export const MET: Record<Who, { said: string; room: 'library' | 'tavern' | 'merchant'; groups: readonly LookGroup[] }> = {
  hollis: { said: 'Hollis', room: 'library', groups: [1, 4, 7, 10] },
  bertram: { said: 'Bertram', room: 'tavern', groups: [1, 4, 7] },
  odo: { said: 'Odo', room: 'merchant', groups: [1, 4, 7] },
};
