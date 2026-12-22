// The player's profile, for the fight with nothing drawn: the server is no one's hero, so it banks and saves nothing
// (each hero's game banks its own spoils, as in co-op now).
import type * as Real from '../../../loot/profile';

export const saveProfile: typeof Real.saveProfile = () => true;
export const keepUnstored: typeof Real.keepUnstored = () => '';
export const bankItems: typeof Real.bankItems = () => ({ inventory: 0, stash: 0, discarded: 0 });
/** (the war table's boards read every hero's save: the server has none) */
export const peekProfile: typeof Real.peekProfile = () => null;
