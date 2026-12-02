// A foe's name as the scroll shelf's menu shows it (#964): the Twins as a pair. Its own module, so both tabs take it
// without one importing the other.
import { ENEMIES, type EnemyId } from '../../../data/enemies';

/** a foe's name as the menu shows it (the Twins as a pair) */
export const foeName = (id: EnemyId): string => ENEMIES[id].pair ?? ENEMIES[id].name;
