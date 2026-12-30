// Measure completed work separately from polling a worker or taking its fallback.
import { G } from '../../../src/state';
import { CLASS_IDS, CLASSES } from '../../../src/data/classes/index';
import { Player } from '../../../src/entities/player';
import { loadProfile } from '../../../src/loot/profile';
import { profileLook, readyLook } from '../../../src/game/looks';
import * as hall from '../../../src/game/hall';
import { builtInSlices } from '../../../src/entities/models/steps';
import { packPose, poseApartBy, poseParts } from '../../../src/entities/models/poseMirror';
import { POSE_APART } from '../../../src/entities/poseApart';

// The same harness runs on revisions before offstage rigs.
const offstage = Object.values(import.meta.glob<typeof import('../../../src/entities/heroBuild')>(
  '../../../src/entities/heroBuild.ts', { eager: true },
))[0];

/** A cold hall must actually build and settle a rig. Spins can end before the row finishes. */
export function reportHeroWork(report: { text: string; problems: string[] }, requireRow: boolean): void {
  if (!offstage || !POSE_APART.on || POSE_APART.check) return;
  const { heroWork } = offstage;
  const { requests, builds, reused, cuts, poses, missed } = heroWork;
  const line = `offstage workers: ${builds}/${requests} built, ${cuts} cuts, ${reused} reused, ${poses} poses, `
    + `${missed} missed${missed ? ` (${heroWork.reason})` : ''}`;
  report.text += '\n' + line;
  if (heroWork.startupMs) {
    report.text += `\n  worker peaks: startup ${heroWork.startupMs.toFixed(0)} ms, build `
      + `${heroWork.buildMs.toFixed(0)} ms`;
  }
  if (missed || (requireRow && (!builds || !cuts || !poses))) report.problems.push(line);
}

/** After the timed exit, compare two fresh displays at the same fixed time and floor.
 * Hold every node and writable stream to the ordinary local builder, including cloth. */
export async function checkRest(report: { text: string; problems: string[] }, canary: boolean): Promise<void> {
  if (!offstage || !POSE_APART.on || POSE_APART.check) return;
  const { buildOffstage, standOffstage, heroWork } = offstage;
  const pause = async () => {};
  const at = G.player.pos.clone();
  for (const id of CLASS_IDS) {
    const profile = loadProfile(id), look = profileLook(profile);
    await readyLook(id, look);
    const build = () => Player.inSteps(id, profile.equipped, false, look, true);
    const steps = buildOffstage(id, CLASSES[id].model, look.preset, false, build());
    const { player, job } = await builtInSlices(steps, pause);
    const local = await builtInSlices(build(), pause);
    try {
      player.readyFeet();
      local.readyFeet();
      const a = poseParts(player.model.root), b = poseParts(local.model.root);
      const before = heroWork.poses;
      const stand = (hero: Player) => hall.restingSteps(hero, at, 0.25);
      await builtInSlices(standOffstage(player, job, () => stand(player), empty()), pause);
      await builtInSlices(local.farDetail.poseOffstage(stand(local)), pause);
      const sent = packPose(a), expected = packPose(b);
      if (canary) sent.nodes[0] += 0.01;
      const { most, where } = poseApartBy(a, sent, expected);
      const count = heroWork.poses - before;
      const line = `${id} settled: ${count} worker poses, ${a.nodes.length} nodes, `
        + `worst difference ${most} ${where}`.trim() + (count ? '' : ` (${heroWork.reason})`);
      report.text += '\n' + line;
      if (!job || count !== 11 || sent.written.length !== expected.written.length || (most === 0) === canary) {
        report.problems.push(line);
      }
    } finally {
      player.dispose();
      local.dispose();
    }
  }
}

function* empty(): Generator<void, void, undefined> {}
