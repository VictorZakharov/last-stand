// What each step of a readying says it does, in the line under the loading bar (`ui/readying.ts`): plain words for a
// player, all in one place, so the lab lays each out on its screen (`lab ui --states readyingHeroes`).
import { BIOMES, BIOME_IDS, type BiomeId } from '../data/biomes';
import { WAITED } from '../engine/pipelinesAside';

/** the shaders, as a player would call them: "Compiling shaders" is a maker's word (a review's, and the game is for
 *  children too) */
const GRAPHICS = 'Preparing the graphics';

/** `done` of `of`, as a step's words count what they're through. */
const counted = (what: string, done: number, of: number): string => `${what}: ${done} of ${of}`;

export const SAYS = {
  skills: 'Preparing the skills',
  foes: (done: number, of: number): string => counted('Building the foes', done, of),
  heroes: (done: number, of: number): string => counted('Dressing the heroes', done, of),
  hall: 'Setting the hall of heroes',
  boss: 'Building the boss',
  ground: (id: BiomeId): string => `Building the ${BIOMES[id].title}`,
  map: 'Drawing the map',
  room: 'Building the room',
  folk: 'Seating the villagers',
  /** the shaders the bar waits for, counted as they're compiled */
  shaders: (): string => (WAITED.of ? counted(GRAPHICS, WAITED.done, WAITED.of) : GRAPHICS),
};

/** Every step's words at their longest (the lab's). */
export const everyStepSays = (): string[] => [
  SAYS.skills, SAYS.foes(10, 10), SAYS.heroes(3, 3), SAYS.hall, SAYS.boss, ...BIOME_IDS.map(SAYS.ground), SAYS.map,
  SAYS.room, SAYS.folk, counted(GRAPHICS, 188, 188),
];
