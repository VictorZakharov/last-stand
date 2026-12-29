// The hero built in Node as the lab's page boots him: a first visit's profile, its gear rolled from the lab's seed
// (`node/seededRandom.mjs`, which `page.mjs` puts in place), and the class's `Player` made from it, in the scene, his
// lights with him. The stage steps him each frame as `main.ts`'s frame does (`Player.update`). His heads are made on
// this thread, where the game makes them in its workers (`preloadHeads`): some 9 s of a build here.
import { readFile } from 'node:fs/promises';

/** A level floor, where no place is built: the floor's own has a dais in the middle, where he stood with his feet on it
 *  and his hips at the floor's height, in a crouch every fit was made to. */
const LEVEL = { half: 1, cell: 1, n: 3, heights: new Float32Array(9), dais: false };

/** The engine's own cloth, legs and arms (`rustCalls`), its module loaded from disk: without it his coat was never
 *  draped here and hung straight out over his knees, sat. */
export async function engineCalls(load) {
  const { rustCalls, rustCallsReady } = await load('/src/engine/rustCalls.ts');
  if (rustCalls()) return;
  const bulwark = await load('/src/engine/pkg/bulwark.js');
  const built = await readFile(new URL('../../../src/engine/pkg/bulwark_bg.wasm', import.meta.url));
  const { memory } = await bulwark.default({ module_or_path: built });
  rustCallsReady(bulwark, memory);
}

/**
 * Class `classId`'s hero built and made the game's own (`G.player`, `G.players`), standing at the room's middle.
 * @param {(id: string) => Promise<any>} load the module runner's import
 * @param {string} classId the class (`ranger`, as the lab boots by default)
 * @param {object} [profile] a hero before him's, to be dressed as he was (a first visit's gear is rolled)
 */
export async function buildHero(load, classId, profile) {
  await engineCalls(load);
  const { G } = await load('/src/state.ts');
  const { setRelief } = await load('/src/world/ground.ts');
  const { loadProfile } = await load('/src/loot/profile.ts');
  const { Player } = await load('/src/entities/player.ts');
  G.profile = profile ?? loadProfile(classId);
  const hero = new Player(classId, G.profile.equipped);
  // (`Player.update` sets it each frame: a model posed with no update stood a tenth too big, and what was fitted to it
  // missed by a hand in play. A class that stands at the size it's built at is left at it, as in play: set to 1, the
  // Warrior was read a tenth too small, and by the others' numbers at a chair)
  if (!hero.cls.builtSize) hero.model.root.scale.setScalar(1);
  if (!G.arena) setRelief(LEVEL);
  G.player = hero;
  G.players = [hero];
  return hero;
}

/** What a hero's profile has him wear, a line: each slot's item. @param {{ equipped: object }} profile */
export function gearLine(profile) {
  const worn = Object.entries(profile.equipped).filter(([, item]) => item);
  return worn.map(([slot, item]) => `${slot} ${item.name}`).join(', ');
}
