// The hero built in Node as the lab's page boots him: a first visit's profile, its gear rolled from the lab's seed
// (`node/seededRandom.mjs`, which `page.mjs` puts in place), and the class's `Player` made from it, in the scene, his
// lights with him. The stage steps him each frame as `main.ts`'s frame does (`Player.update`). His heads are made on
// this thread, where the game makes them in its workers (`preloadHeads`): some 9 s of a build here.

/**
 * Class `classId`'s hero built and made the game's own (`G.player`, `G.players`), standing at the room's middle.
 * @param {(id: string) => Promise<any>} load the module runner's import
 * @param {string} classId the class (`ranger`, as the lab boots by default)
 */
export async function buildHero(load, classId) {
  const { G } = await load('/src/state.ts');
  const { loadProfile } = await load('/src/loot/profile.ts');
  const { Player } = await load('/src/entities/player.ts');
  G.profile = loadProfile(classId);
  const hero = new Player(classId, G.profile.equipped);
  G.player = hero;
  G.players = [hero];
  return hero;
}

/** What a hero's profile has him wear, a line: each slot's item. @param {{ equipped: object }} profile */
export function gearLine(profile) {
  const worn = Object.entries(profile.equipped).filter(([, item]) => item);
  return worn.map(([slot, item]) => `${slot} ${item.name}`).join(', ');
}
