// `lab shownwhole --back`: a run left for the village, in each biome. The village is let go as a run starts and shown
// again as it's left, its places' own materials among what's drawn first: a picture taken there once came out with
// the road black. Each way back is watched from the press that leaves the run until the lobby has stood a while, its
// draws left out and its pipelines first asked for in play counted, none of either allowed.
import { PIPELINES } from '../../../src/engine/pipelinesAside';
import { BIOME_IDS, type BiomeId } from '../../../src/data/biomes';
import { toLobby } from './hallMoves';
import type { Lab } from './lab';
import { standAt } from './draws';

/** the frames the run is played before it's left, and the lobby watched after */
const PLAYED = 60;
const LOBBY_WATCHED = 90;

/** One way back: what its frames left out, and what they first asked for. */
export interface WayBack { line: string; problems: string[] }

/** A run in `biome` left for the village from its pause menu, watched. */
async function leftFrom(lab: Lab, biome: BiomeId): Promise<WayBack> {
  await standAt(lab, { biome, view: 'top', village: false });
  await lab.step(PLAYED);
  PIPELINES.unready = 0;
  const late = PIPELINES.late;
  await toLobby(lab);
  for (let frame = 0; frame < LOBBY_WATCHED; frame++) {
    await window.__labClock.realFrame();
    await lab.step(1);
  }
  const leftOut = PIPELINES.unready;
  const asked = PIPELINES.late - late;
  const line = `the ${biome} left for the village: ${leftOut} draws left out, ${asked} pipelines first asked for`;
  return { line, problems: leftOut > 0 || asked > 0 ? [`${line}: the village came back in pieces`] : [] };
}

/** Each biome's run left in turn. */
export async function waysBack(lab: Lab): Promise<WayBack[]> {
  const ways: WayBack[] = [];
  for (const biome of BIOME_IDS) ways.push(await leftFrom(lab, biome));
  return ways;
}
