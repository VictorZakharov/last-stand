// tools/lab foelook's copies: what a foe's copies in a crowd are drawn from. Past the nearest 16 a foe is drawn as a
// copy of its kind (entities/models/swarmBank.ts), each material's triangles thinned on its own, near and far. A
// sculpt's own count says nothing of them: the Barkhide Hulk's bark was thinned to 11,200 triangles where 1,400 were
// asked for, and a thousand Hulks drew twice main's, seen only by `lab perf --coming` on a lent PC.
import * as swarmBank from '../../../src/entities/models/swarmBank';
import type { EnemyId } from '../../../src/data/enemies';
import type { Lab } from './lab';
import type { Mesh } from './sceneApi.ts';

/** the most triangles a copy may be drawn from, near and far (main's heaviest before the foes were sculpted anew: 5,559
 *  near, the Mossback's, and 1,592 far, the Barkhide Hulk's, which keeps 2,581 now: its trunk, its
 *  antlers and its vine give up few, docs/agents/foe-models.md) */
export const COPY_MOST = { near: 6000, far: 2700 };
/** how long the thinning is waited for (browser ms: it's done in the game's worker), and the frames between looks */
const THINNED_MOST = 20_000;
const LOOK_FRAMES = 5;
/** the looks an older commit is given to thin its copies, which it can't say it has */
const UNTOLD_LOOKS = 40;

/** A copy's triangles, a row a material, and both sums. */
export interface Copies {
  rows: { material: string; whole: number; near: number; far: number }[];
  near: number;
  far: number;
}

/** The copies of foe `id` on a commit that can't say them by material (`copiesDrawn`): its two meshes' own counts. */
async function copiesUntold(lab: Lab, id: EnemyId): Promise<Copies> {
  for (let look = 0; look < UNTOLD_LOOKS; look++) {
    await lab.step(LOOK_FRAMES);
    await window.__labClock.realFrame();
  }
  const [near, far] = swarmBank.swarmWarmMeshes(id).map((mesh) => ((mesh as Mesh).geometry.index?.count ?? 0) / 3);
  return { rows: [], near, far };
}

/** What foe `id`'s copies are drawn from, one of it already stood in the fight. */
export async function copiesOf(lab: Lab, id: EnemyId): Promise<Copies> {
  if (!('copiesDrawn' in swarmBank)) return copiesUntold(lab, id);
  const until = window.__labClock.realNow() + THINNED_MOST;
  let rows = swarmBank.copiesDrawn(id);
  while (!rows) {
    if (window.__labClock.realNow() > until) throw new Error(`lab: foelook: ${id}'s copies were never thinned`);
    await lab.step(LOOK_FRAMES);
    await window.__labClock.realFrame();
    rows = swarmBank.copiesDrawn(id);
  }
  const sum = (tier: 'near' | 'far'): number => rows!.reduce((total, row) => total + row[tier], 0);
  return { rows, near: sum('near'), far: sum('far') };
}

/** `copies` in lines, its materials the heaviest near first. */
export function copiesLines(id: string, copies: Copies): string[] {
  const count = (triangles: number): string => Math.round(triangles).toLocaleString('en');
  const rows = [...copies.rows].sort((one, other) => other.near - one.near)
    .map((row) => {
      return `    ${row.material}: ${count(row.whole)} whole, ${count(row.near)} near, ${count(row.far)} far`;
    });
  return [`${id}, a copy in a crowd: ${count(copies.near)} triangles near, ${count(copies.far)} far`, ...rows];
}

/** What is wrong with `copies` against the most they may be. */
export function copiesProblems(id: string, copies: Copies, most = COPY_MOST): string[] {
  return (['near', 'far'] as const).filter((tier) => copies[tier] > most[tier])
    .map((tier) => `${id}: a copy ${tier} is drawn from ${Math.round(copies[tier])} triangles, past ${most[tier]}`);
}
