// What a hero's keys hold, for the AI heroes the server plays: his class's own for the weapon in his hand. A player's
// changes to his are in his browser, and saving them there would touch his cloud save.
import type * as Saved from '../../src/loot/loadout';
import { defaultLoadout } from '../../src/loot/loadoutFit';

export * from '../../src/loot/loadoutFit';
export const loadLoadout: typeof Saved.loadLoadout = (cls, gear) => defaultLoadout(cls, gear);
export const saveLoadout: typeof Saved.saveLoadout = () => undefined;
