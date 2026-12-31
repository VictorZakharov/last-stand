// Read by the build and its tests, never uploaded: the foes' models as the native fight builds them, how far each
// reaches, and where every joint stands through a fixed run of poses.
import '../../src/headless/page';
import { Mesh, type Node, Vec3 } from '../../src/engine/api/index.ts';
import type { Contacts, Point } from '../../src/headless/contacts';
import { ENEMIES } from '../../src/data/enemies';
import { STAG } from '../../src/data/foes/stag';
import { CLASS_IDS } from '../../src/data/classes';
import { buildModel, MODELS } from '../../src/entities/models/index';
import { type Reach, reachOf } from '../../src/entities/models/hulls';
import { limbHeights } from '../../src/entities/models/limbHeights';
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
export { buildModel };
export const models = Object.keys(MODELS).filter((id) => !CLASS_IDS.includes(id));

/** Read each attack's point in a size-one root, before the room exists. In particular
 *  a low head is not the top of a hump, and each kind of missile has its own origin. */
function contacts(id: string, model: Model): Contacts {
  const { root, height, joints } = model, data = root.userData;
  const points: Contacts = { height, scale: root.scale.x };
  const limbs = limbHeights(model);
  if (limbs) points.limbs = limbs.map(share => Math.round(share * 1000) / 1000) as typeof limbs;
  function sample(name?: string, hit = 0.5, t = hit) {
    model.animate({ t: 0, dt: 1 / 30, phase: 0, move: 0, action: name ? { name, t, hit } : null, hit: 0, dead: -1 });
    root.updateMatrixWorld(true);
  }
  function point(node: Node): Point {
    const { x, y, z } = root.worldToLocal(node.getWorldPosition(new Vec3()));
    if (![x, y, z].every(Number.isFinite)) throw Error('Bad combat contact for ' + id);
    return [x, y, z];
  }
  const def = Object.values(ENEMIES).find(foe => foe.model === id);
  const head = joints?.head ?? model.head;
  if (head) { sample(); points.head = point(head); }
  if (model.tip && def?.projectile) {
    sample('attack', def.windup / (def.windup + def.recover));
    points.tip = point(model.tip);
  }
  if (def?.throws && joints?.handR) {
    const { windup, recover } = def.throws;
    sample('throw', windup / (windup + recover));
    points.release = point(joints.handR);
  }
  if (data.throwHand) { sample('bomb', 0.6); points.throwHand = point(data.throwHand as Node); }
  if (data.stone) { sample('hurl'); points.stone = point(data.stone as Node); }
  if (id === 'stag') {
    points.stakes = (data.stakes as Node[]).length;
    const attacks = ENEMIES.stag.bossKit!.attacks!;
    const feet = (key: string) => (data[key] as Node[]).map(point);
    for (const name of ['stamp', 'strike', 'kick', 'toss', 'gore'] as const) {
      const { warn, recover } = attacks[name];
      const hit = warn / (warn + recover);
      sample(name, hit);
      if (name === 'gore') {
        // A sweep of contact volumes over the damage window, sampled at 30 Hz.
        points.gore = Array.from({ length: Math.ceil(STAG.gore.window * 30) + 1 }, (_, i) => {
          sample(name, hit, hit + Math.min(i / 30, STAG.gore.window) / (warn + recover));
          return feet('antlerTips');
        });
      } else if (name === 'toss') points.tines = point(data.tines as Node);
      else points[name] = feet(name === 'kick' ? 'hindHooves' : 'foreHooves');
    }
  }
  return points;
}

export function reaches(): Record<string, Reach & Contacts> {
  return Object.fromEntries(models.map(id => {
    const model = buildModel(id);
    return [id, { ...reachOf(model.root), ...contacts(id, model) }];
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
