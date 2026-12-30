// Construct the reusable parts of a hero in Bulwark. The playable copy needs
// its own animation closures and materials, and uses the same fitted surfaces.
import { RigBuild, waitForRig, type RigParts } from '../engine/pkg/bulwark.js';
import { reducedMotion } from '../core/reducedMotion';
import { reliefNow } from '../world/ground';
import { POSE_APART, wornBy } from './poseApart';
import { drapeRoundsNow, heroDetail } from './models/armor';
import { headFor, headOfPreset, packHeadShapes, specKey } from './models/head';
import { handInputs, keepFists } from './models/hands';
import { keepWraps } from './models/shapes';
import { heroCuts } from './models/heroCuts';
import { layPose, nodeNames, poseFits, poseParts } from './models/poseMirror';
import type { LegIK } from './models/ik';
import type { ApartState } from './models/poseApartKit';
import type { HeroRecipe, HeroPieces, HeroSetup, RestFrame } from './models/heroBuildKit';
import type { Player } from './player';

type Job = RigBuild<HeroRecipe, HeroPieces, HeroSetup, RestFrame>;
type Steps<T> = Generator<void | Promise<void>, T, undefined>;
// At most one recent set of cuts per class. A changed look or detail replaces it.
const spares = new Map<string, { key: string; parts: RigParts }>();

/** What actually finished, so a failed worker and a silent local fallback show up in the lab. */
export const heroWork = { requests: 0, builds: 0, reused: 0, cuts: 0, poses: 0, missed: 0, reason: '',
  startupMs: 0, buildMs: 0 };

/** A single, disposable worker owns the display's model through its final pose. */
export function* buildOffstage(id: string, model: string, preset: string, playable: boolean,
    steps: Generator<void, Player, undefined>): Steps<{ player: Player; job?: Job }> {
  if (!POSE_APART.on || POSE_APART.check || typeof Worker === 'undefined') return { player: yield* steps };
  const spec = headOfPreset(model, preset) ?? headFor(model);
  const detail = heroDetail(), head = specKey(spec), key = `${model}/${detail}/${head}`;
  const kept = spares.get(id);
  if (playable && kept?.key === key) {
    heroWork.reused++;
    return { player: yield* heroCuts.assemble(kept.parts, steps) };
  }
  heroWork.requests++;
  const job = new RigBuild<HeroRecipe, HeroPieces, HeroSetup, RestFrame>(
    () => new Worker(new URL('./models/pose.worker.ts', import.meta.url), { type: 'module', name: 'offstage' }),
    { classId: id, model, detail, head, shapes: packHeadShapes(spec).packed, hands: handInputs(model === 'warrior') },
  );
  const made = yield* waitForRig(job.ready);
  heroWork.startupMs = Math.max(heroWork.startupMs, job.startupMs);
  heroWork.buildMs = Math.max(heroWork.buildMs, job.buildMs);
  if (!made || heroDetail() !== detail) {
    job.dispose();
    heroWork.missed++;
    heroWork.reason = id + ' ' + (job.failure || 'detail changed');
    return { player: yield* steps };
  }
  heroWork.builds++;
  heroWork.cuts += made.parts.size;
  if (playable) job.dispose();
  keepFists(made.fists);
  keepWraps(made.wraps);
  spares.set(id, { key, parts: made.parts });
  yield;
  const player = yield* heroCuts.assemble(made.parts, steps);
  return { player, job: playable ? undefined : job };
}

/** Capture the game's ordinary placement and state updates. An interrupted worker
 * never leaves a half-posed model visible. The original stepped path can finish it. */
export function* standOffstage(player: Player, job: Job | undefined,
    rest: () => Generator<void, void, undefined>, meshes: Steps<void>): Steps<void> {
  if (job) {
    const inputs: ApartState[] = [];
    const steps = player.farDetail.poseOffstage(rest());
    let done = false;
    while (!done) {
      player.captureRest(inputs, () => { done = !!steps.next().done; });
      yield;
    }
    const model = player.model, parts = poseParts(model.root);
    const setup: HeroSetup = {
      names: nodeNames(parts, model.joints), gear: JSON.parse(JSON.stringify(wornBy(model) ?? player.gear)),
      relief: reliefNow(), drapeRounds: drapeRoundsNow(), reducedMotion: reducedMotion(),
    };
    // The first two frames each begin with place(), which resets the rig.
    const pending = job.settle(setup, inputs.map((state, i) => ({ state, reset: i < 2 })));
    // Neither the detail pass nor the uploader needs the posed joints.
    yield* meshes;
    const pose = yield* waitForRig(pending);
    if (pose && poseFits(parts, pose)) {
      layPose(parts, pose);
      player.obj.updateMatrixWorld(true);
      (model.joints?.root.userData.legs as LegIK | undefined)?.resume(player.phase);
      heroWork.poses += inputs.length;
      return;
    }
    heroWork.missed++;
    heroWork.reason = player.cls.id + ' ' + (job.failure || 'pose mismatch');
  } else yield* meshes;
  yield* player.farDetail.poseOffstage(rest());
}
