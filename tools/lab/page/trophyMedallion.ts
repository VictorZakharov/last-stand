// The Marshal's Medallion on its easel in the Hall of Records, for `lab trophies`: once Hollis has given it, it stands
// there with a rim stone lit for each challenge cleared, and its ruby glows brighter with each. The room is built in a
// worker, so the page lights the copy that came back from it (`adoptMedallion` in `src/world/trophies/medallion.ts`):
// a page that lit its own instead left every stone here as it was built.
import { Mesh, Vec3, type Material, type Node } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { CHALLENGE_IDS } from '../../../src/data/challenges';
import { TRIAL } from '../../../src/data/trials';
import { recordTrial } from '../../../src/game/trials';
import { medallionPlaced } from '../../../src/world/trophies/medallion';

/** the clears it's read at, in the order they're earned */
const CLEARS = [1, CHALLENGE_IDS.length];
/** the frames a clear takes to show: the boards are read again after half a second (`KEPT_FOR`, challengeReward.ts) */
const SHOWS = 45;
/** a cleared challenge's score and its time or damage on the board: any that counts */
const SCORE = 100;
const RESULT = 20;
/** how close it's pictured, and how far over its foot its middle is (m) */
const CLOSE = 1.1;
const MIDDLE = 0.12;

/** its rim's stones lit, and how brightly its ruby glows */
interface Lights { lit: number; ruby: number }

/** What of `medallion` is lit, read off the meshes that are drawn. */
function lightsOf(medallion: Node): Lights {
  const lights: Lights = { lit: 0, ruby: 0 };
  medallion.traverse((part) => {
    if (!(part instanceof Mesh)) return;
    const material = part.material as Material & { emissiveIntensity: number };
    if (material.name === 'medallion ruby') lights.ruby = material.emissiveIntensity;
    if (material.name !== 'medallion rim') return;
    const { index, attributes, drawRange } = part.geometry;
    const whole = (index ?? attributes.position).count;
    lights.lit = Math.round(Math.min(drawRange.count, whole) / whole * CHALLENGE_IDS.length);
  });
  return lights;
}

/** The medallion shown once it's given, its stones lit as challenges are cleared, and pictured with all of them.
 *  `canary` puts its rim out as it's read, which must be seen. */
export async function medallionLit(lab: Lab, stand: () => Promise<void>, moments: Pictured[],
  canary: boolean): Promise<{ lines: string[]; problems: string[] }> {
  const lines: string[] = [];
  const problems: string[] = [];
  G.profile.questChallenges = { done: true };
  let before = 0;
  for (const clears of CLEARS) {
    for (const id of CHALLENGE_IDS.slice(0, clears)) {
      recordTrial(id, 'crypt', SCORE, true, TRIAL.gauntlet.waves, RESULT);
    }
    await stand();
    await lab.step(SHOWS);
    const medallion = medallionPlaced();
    if (!medallion) return { lines, problems: [`medallion: given, with ${clears} cleared, it isn't on its easel`] };
    if (canary) {
      medallion.traverse(part => {
        if (part instanceof Mesh && (part.material as Material).name === 'medallion rim')
          part.geometry.setDrawRange(0, 0);
      });
    }
    const { lit, ruby } = lightsOf(medallion);
    lines.push(`the medallion on its easel, ${clears} cleared: ${lit} stones lit, its ruby at ${ruby.toFixed(2)}`);
    if (lit !== clears) problems.push(`medallion: ${lit} stones lit with ${clears} cleared`);
    if (ruby <= before) problems.push(`medallion: its ruby no brighter with ${clears} cleared`);
    before = ruby;
    const at = medallion.getWorldPosition(new Vec3());
    at.y += MIDDLE;
    // (pictured from before it: the pictures' front is the hero's)
    const out = medallion.getWorldDirection(new Vec3());
    lab.player.facing = Math.atan2(out.x, out.z);
    moments.push(lab.picture(`trophies-medallion-${clears}`, ['front'], [], { at, distance: CLOSE }));
  }
  return { lines, problems };
}
