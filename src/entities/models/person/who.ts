// Who of the village's folk has a head grown for him, and the room he's met in: on its own, so the men's models import
// nothing of how it's grown (growing.ts brings the engine and the renderer with it: loaded in Node by the keeper's own
// checks, they were 68 s of modules and a port of theirs that kept the run from ever ending).

/** Whose: each from a file of his own numbers (`people/<who>.person.bin`). */
export type Who = 'hollis' | 'bertram' | 'odo';
/** Bulwark's shader groups: a grown head's 1 skin, 4 hair, 7 eye, mouth + spectacles frame, 10 clear lens, and a
 *  body's 2 clothes and shoes, 9 hands. */
export type LookGroup = 1 | 2 | 4 | 7 | 9 | 10;
/** Each as he's said in a room's marks, the room he's met in, and which shader groups his head draws with. */
export const MET: Record<Who, { said: string; room: 'library' | 'tavern' | 'merchant'; groups: readonly LookGroup[] }> = {
  hollis: { said: 'Hollis', room: 'library', groups: [1, 4, 7, 10] },
  bertram: { said: 'Bertram', room: 'tavern', groups: [1, 4, 7] },
  odo: { said: 'Odo', room: 'merchant', groups: [1, 4, 7] },
};
