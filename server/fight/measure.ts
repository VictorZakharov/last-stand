// Read by the build and its tests, never uploaded: the foes' models as the native fight builds them, how far each
// reaches, and where every joint stands through a fixed run of poses.
import '../../src/headless/page';
import { Mesh, type Node } from '../../src/engine/api/index.ts';
import { poseActionNames } from '../../src/entities/models/pose/inputs';
import type { CompiledPose } from '../../src/entities/models/pose/script';
import { CLASS_IDS } from '../../src/data/classes';
import { buildModel, MODELS } from '../../src/entities/models/index';
import { type Reach, reachOf } from '../../src/entities/models/hulls';
import type { Model } from '../../src/types';

// (a boss's module registers its bodies as it loads)
import.meta.glob('../../src/entities/bosses/*.ts', { eager: true });
// (some models ask for it as they load and wait for nothing: still on its way as the build is done measuring, it failed
// the build now and then)
await import('meshoptimizer/simplifier');

/** the actions a model is posed through: every name one compares its action with (gameBodies.ts reads their sources) */
declare const __POSED_ACTIONS__: string[];
const actions = __POSED_ACTIONS__;

/** the foes (the Patch build's AI heroes are registered beside them: heroes.test.mjs) */
export const models = Object.keys(MODELS).filter((id) => !CLASS_IDS.includes(id));

export { poseActionNames };

/** A scripted foe has no hand-written animator to close over its builder. Measure the
 *  skeleton once, in the same order as the pose and ragdoll read it. */
export function skeleton(model: Model) {
  const { root, joints: rig, pose, tip, height } = model;
  if (!pose || !rig) throw Error('Expected a scripted body');
  const all = joints(root);
  function index(node: Node) {
    const i = all.indexOf(node);
    if (i < 0) throw Error('A pose depends on a surface');
    return i;
  }
  const bones = all.map(({ parent, position: p, rotation: r, scale: s }) =>
    [parent ? index(parent) : -1, p.x, p.y, p.z, r.x, r.y, r.z, r.order, s.x, s.y, s.z] as const);
  const names: Record<string, number> = {};
  for (const [key, node] of Object.entries(rig)) {
    if (key !== 'P' && key !== 'chestMesh') names[key] = index(node);
  }
  return { height, bones, names, proportions: rig.P, tip: tip ? index(tip) : -1, parts: pose.nodes.map(index), legs: !!pose.legs };
}

export type Skeleton = ReturnType<typeof skeleton>;

export function reaches(programs?: Record<string, CompiledPose>, rigs?: Record<string, Skeleton>): Record<string, Reach & { scale: number }> {
  return Object.fromEntries(models.map((id) => {
    const model = buildModel(id), { root, pose } = model;
    if (rigs && pose) rigs[id] = skeleton(model);
    if (programs && pose) programs[id] = pose.compiled;
    return [id, { ...reachOf(root), scale: root.scale.x }];
  }));
}

/** Every joint of a body: its nodes that are no mesh, and the meshes a joint or a flying part hangs from. */
function joints(root: Node): Node[] {
  const out: Node[] = [];
  root.traverse((node) => { if (!(node instanceof Mesh)) out.push(node); });
  return out;
}

/** What a model's own fields and its parts' user data name, as places among its joints. */
function named(model: Model, all: Node[]): string[] {
  const out: string[] = [];
  const look = (value: unknown, path: string, depth: number): void => {
    if (all.includes(value as Node)) out.push(`${path}=${all.indexOf(value as Node)}`);
    else if (depth && value && typeof value === 'object' && !('isNode' in value)) {
      // (the leg IK holds the joints for itself: legs.ts has none to hold)
      for (const [key, inner] of Object.entries(value)) if (key !== 'legs') look(inner, `${path}.${key}`, depth - 1);
    }
  };
  for (const key of ['tip', 'head', 'joints'] as const) look(model[key as keyof Model], key, 2);
  all.forEach((node, i) => look(node.userData, `${i}.userData`, 3));
  return out;
}

/** Each joint's place in the world through walks, every action, blows and a fall, and what names them. */
export function poses(id: string): { count: number; named: string[]; places: number[] } {
  const model = buildModel(id), all = joints(model.root), places: number[] = [];
  const legs = model.joints?.root.userData.legs as { active: boolean } | undefined;
  const pose = (step: number, state: object): void => {
    if (legs) legs.active = false;
    model.root.position.set(step * 0.05, 0, step * 0.02);
    model.animate({ t: step / 30, dt: 1 / 30, phase: step * 0.21, move: step % 40 < 25 ? 1 : 0, action: null, hit: 0, dead: -1, ...state });
    model.root.updateMatrixWorld(true);
    if (step % 5) return;
    for (const node of all) for (const n of node.matrixWorld.elements) places.push(Math.fround(n));
  };
  let step = 0;
  for (; step < 60; step++) pose(step, { hit: step % 20 < 4 ? 0.5 : 0 });
  for (const name of actions) for (let i = 0; i <= 20; i++) pose(step++, { action: { name, t: i / 20, hit: 0.5 } });
  for (let i = 0; i <= 30; i++) pose(step++, { dead: i / 30 });
  return { count: all.length, named: named(model, all), places };
}
