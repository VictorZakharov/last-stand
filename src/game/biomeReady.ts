// A fight's biome readied as a run first needs it: built (world/arena.ts `buildBiome`) and its programs warmed
// (game/warmup.ts `warmBiome`) under the fight's loading bar, so the boot builds none of the battlegrounds the
// village never shows (on a phone their builds and seals were tasks of 2 to 5 s each before the lobby showed, traces
// S307-J274, HHKG-FKD9). A run in it waits for it (`beginRun` in main.ts), a co-op guest's too before it joins.
import { G } from '../state';
import { BIOME_IDS, type BiomeId } from '../data/biomes';
import { PORTAL_AT, VILLAGE_OBJECTS } from '../data/village';
import { readyStep } from './readyingSteps';
import { buildingWard } from './roomsAhead';
import { SAYS } from './readyingWords';
import { biomeWarm, fightFoesBuilt, handBiomeOver, warmBiome } from './warmup';
import { isWarm, needShare, readyingWhile, want, warmed, type Progress } from './warm';
import { AHEAD } from '../engine/pipelinesAside';
import { ARENA_SIZES } from '../ui/minimapArena';
import { readyBiomeMinimapArena, readyBiomeMinimapFloor } from '../ui/hud';

/** the next frame (the fight's warm-up's share read once a frame meanwhile) */
const nextFrame = (): Promise<void> => new Promise((resolve) => { requestAnimationFrame(() => resolve()); });
/** a task after the next frame paints so biome steps never stack inside `frameLoop.ts`'s rAF callback */
const afterFrame = (): Promise<void> => new Promise((resolve) => {
  const fallback = setTimeout(resolve, 64);
  requestAnimationFrame(() => { clearTimeout(fallback); setTimeout(resolve, 0); });
});
import { READYING } from '../ui/readying';

/** how much of the bar the fight's own warm-up takes beside the biome's build, where it's cold as the run's biome is
 *  first needed (a first visit's Start): one bar from the press to the run, where the fight's filled and then the
 *  biome's began again */
const FIGHT_SHARE = 0.6;
/** how far along the bar the two take a readying (0 to 1): the biome's pipelines still compiling after them the rest */
const READIED_SHARE = 0.9;

/** Whether a run can begin in biome `id` with nothing of it to build or warm. */
export const biomeReady = (id: BiomeId): boolean => G.arena.biomeBuilt(id) && biomeWarm(id);

/** the readyings under way, by biome */
const readying = new Map<BiomeId, Promise<void>>();

const PORTALS = VILLAGE_OBJECTS.filter((object) => object.use === 'portal');
/** Whether the hero stands at a portal, a fight about to be asked for (none stands anywhere yet as the game loads). */
function atPortal(): boolean {
  const pos = (G.player as typeof G.player | undefined)?.pos;
  return !!pos && PORTALS.some(({ at: [x, z] }) => Math.hypot(pos.x - x, pos.z - z) < PORTAL_AT);
}
// (no fight draws the village: left out of the engine's walk of the scene as one is readied, and through it, and as he
// comes to a portal: a house's layers asked for as he stood there were compiling at the press, 1.7 s of a return's bar)
// Late village wall pipelines otherwise join the ward's wait just before it opens.
AHEAD.passedOver = () => (readying.size || G.mode === 'run' || buildingWard() || atPortal() ? G.arena.villagePlaces : null);

/**
 * Biome `id` built, its pipelines asked for, and the fight's warm-up with it where it's still cold, `progress` told how
 * far the two have got (0 to 1). The battleground is built while the fight's pipelines compile, off the page: built
 * after them, and its own asked for only then, the page stood idle through both waits (a cold portal's bar on the
 * 4070 Ti 9.3 s, `npm run stalls -- --scenario boot --cold-return`).
 */
async function fightAndGround(id: BiomeId, seed: number | undefined, progress: Progress): Promise<void> {
  const fight = isWarm('fight') ? 0 : FIGHT_SHARE;
  let built = 0, glide = 0, done = false;
  const tell = (): void => progress(fight * needShare('fight') + (1 - fight) * built, glide);
  const ground = async (): Promise<void> => {
    await Promise.race([fightFoesBuilt, warmed('fight')]);
    await readyStep(`${id} built`, () => G.arena.buildBiome(id, (share, glideMs = 0) => {
      built = share;
      glide = glideMs;
      tell();
    }, seed), SAYS.ground(id));
    if (seed !== undefined) {
      await afterFrame();
      await readyStep(`${id} props rolled`, () => G.arena.rollProps(seed));
    }
    await afterFrame();
    await readyStep(`${id} handed over`, () => handBiomeOver(id));
    await afterFrame();
    await readyStep(`${id} map`, async () => {
      for (const px of ARENA_SIZES) {
        readyBiomeMinimapFloor(id, px);
        await afterFrame();
        readyBiomeMinimapArena(id, px);
        await afterFrame();
      }
    }, SAYS.map);
    built = 1;
    glide = 0;
  };
  if (fight) want('fight');
  const both = Promise.all([warmed('fight'), ground()]).finally(() => { done = true; });
  while (!done) {
    tell();
    await nextFrame();
  }
  await both;
}

/** Biome `id` built and warmed, under the fight's loading bar ("Readying the Crypt"). When `seed` is given (the
 *  upcoming run's `nextSeed`), its run-shaped props are rolled under the bar before `warmBiome` and `readyBiomeMinimap`
 *  so frame 0 of the fight doesn't rebuild columns, re-upload meshes, or re-rasterize the 1536 px minimap. */
export function readyBiome(id: BiomeId, seed?: number): Promise<void> {
  if (biomeReady(id)) return Promise.resolve();
  let ready = readying.get(id);
  if (!ready) {
    ready = readyingWhile(READYING.biome(id), async (progress) => {
      await fightAndGround(id, seed, (share, glideMs) => progress(READIED_SHARE * share, glideMs));
      await readyStep(`${id} pipelines`, () =>
        warmBiome(id, (share) => progress(READIED_SHARE + (1 - READIED_SHARE) * share)));
    }).finally(() => readying.delete(id));
    readying.set(id, ready);
  }
  return ready;
}

/** `act` done once biome `id` is ready: at once if it is, else after `readyBiome`. */
export function afterBiome(id: BiomeId, act: () => void): void {
  if (biomeReady(id)) act();
  else void readyBiome(id).then(act);
}

/** Every biome built and warmed, one after another (the lab's boot, which readies everything at once). */
export async function readyEveryBiome(): Promise<void> {
  for (const id of BIOME_IDS) await readyBiome(id);
}

/** Whether every biome is ready (the lab's boot waits for it with every need). */
export const everyBiomeReady = (): boolean => BIOME_IDS.every(biomeReady);
