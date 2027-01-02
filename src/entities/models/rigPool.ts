// Fixed per-kind presentation RigPool for ECS Swarm Enemies:
// Decouples Enemy simulation state from 80-node OOP scene subtrees, cloned LitMaterials, Skeletons, and bodyAsOne
// meshes. Spawning 2,000 normal foes creates ZERO Models/Nodes; only the ~24 featured close-up foes (or foes needing
// an outline/ragdoll/toss) borrow a pre-built rig from the pool in O(1) and return it without ever calling dispose().
import { type Color, type Mesh, Node, type SkinnedMesh } from '../../engine/api/index.ts';
import { G } from '../../state';
import { refillPool } from '../../engine/crowd';
import { perfClock } from '../../core/perfClock';
import { modelSteps } from './index';
import { built, OpenBuild } from './steps';
import { readyHulls, reachOf, type Reach } from './hulls';
import { applyShadowDetail } from '../../core/quality';
import { prepareAsOne } from './bodyAsOne';
import { mergeAhead, type CrowdBody } from './crowd';
import { legLength, type LegIK } from './ik';
import { SWARM_AHEAD } from './swarmAhead';
import { ensureSwarmKind, MAX_LIVE_RIGS } from './swarmBank';
import type { CrowdBody as EngineCrowdBody } from '../../engine/crowd';
import type { EnemyId } from '../../data/enemies';
import type { Model } from '../../types';

const MAX_RIGS_PER_KIND = 48;
/** Pace lazy `createRig()` allocations (1/frame for live promotion, 2/frame for urgent death borrows) so heavy
 *  procedural models like Mossback never burst 20+ synchronous builds & GPU uploads onto a single frame. */
const MAX_CREATES_PER_FRAME = 1;
const MAX_URGENT_CREATES_PER_FRAME = 2;
let createsThisFrame = 0;

/** A spare keeps the next live promotion off the synchronous build path. Don't
 *  offer it for a new death until it's been used for a live promotion. */
const reserves: { type: EnemyId; modelId: string; list: PooledRig[] }[] = [];
let demand = new Uint32Array();
const spares = new Map<EnemyId, PooledRig[]>();
let buildingSpare: Generator<void, PooledRig, undefined> | undefined;
let spareFor = -1;

export function beginRigPoolFrame(falling = 0): void {
  createsThisFrame = 0;
  if (import.meta.env?.FIGHT_SERVER || falling || G.enemies.length < 60 || !reserves.length) return;
  let total = 0, inactive: PooledRig[] | undefined;
  for (let i = 0; i < reserves.length; i++) {
    const { type, list } = reserves[i], queue = spares.get(type)!;
    total += queue.length;
    let used = 0;
    for (const rig of list) if (rig.inUse) used++;
    if (!used && queue.length) inactive = queue;
    demand[i * 4] = used;
    demand[i * 4 + 1] = used ? list.length - used + queue.length : 0;
    demand[i * 4 + 2] = MAX_RIGS_PER_KIND - list.length - queue.length;
    demand[i * 4 + 3] = Number(i === spareFor);
  }
  const next = refillPool(demand, MAX_LIVE_RIGS, MAX_LIVE_RIGS) - 1;
  if (next < 0) return;
  // Different waves may use different kinds. Keep just one reserve across them all.
  if (!buildingSpare && total >= MAX_LIVE_RIGS) {
    if (!inactive) return;
    inactive.pop();
  }
  const { type, modelId } = reserves[next];
  spareFor = next;
  buildingSpare ??= rigSteps(type, modelId);
  const start = perfClock.now();
  do {
    const step = buildingSpare.next();
    if (step.done) {
      spares.get(type)!.push(step.value);
      buildingSpare = undefined;
      spareFor = -1;
      break;
    }
  } while (perfClock.now() - start < 0.35);
}

interface RestTransform {
  readonly node: Node;
  readonly px: number;
  readonly py: number;
  readonly pz: number;
  readonly qx: number;
  readonly qy: number;
  readonly qz: number;
  readonly qw: number;
}

export interface PooledRig {
  attach?: () => void;
  readonly type: EnemyId;
  readonly model: Model;
  readonly obj: Node;
  readonly baseScale: number;
  readonly baseEdge: Color;
  readonly restTransforms: readonly RestTransform[];
  readonly shadowMeshes: readonly Mesh[];
  readonly skinnedMeshes: readonly { mesh: SkinnedMesh; culled: boolean }[];
  readonly crowdBody: CrowdBody & { casts: boolean };
  posedBy: EngineCrowdBody | null | undefined;
  inUse: boolean;
}

export interface KindTemplate {
  readonly type: EnemyId;
  readonly height: number;
  readonly baseScale: number;
  readonly legLen: number;
  readonly reach: Reach;
  readonly model: Model;
  readonly swarmReady: boolean;
}

const pools = new Map<EnemyId, PooledRig[]>();
const templates = new Map<EnemyId, KindTemplate>();

const createRig = (type: EnemyId, modelId: string): PooledRig => built(rigSteps(type, modelId));

/** A rig of `type` built, a piece a step (steps.ts): only a kind's first has more than a few. */
function* rigSteps(type: EnemyId, modelId: string): Generator<void, PooledRig, undefined> {
  const model = yield* modelSteps(modelId);
  yield;
  const baseScale = model.root.scale.x || 1;
  const obj = new Node();
  obj.name = `${type}:pool`;
  obj.add(model.root);
  applyShadowDetail(obj);

  const baseEdge = model.kit.u.uEdge.value.clone();
  const restTransforms: RestTransform[] = [];
  const shadowMeshes: Mesh[] = [];
  const skinnedMeshes: { mesh: SkinnedMesh; culled: boolean }[] = [];
  model.root.traverse((o) => {
    if (o !== model.root) {
      restTransforms.push({
        node: o,
        px: o.position.x, py: o.position.y, pz: o.position.z,
        qx: o.quaternion.x, qy: o.quaternion.y, qz: o.quaternion.z, qw: o.quaternion.w,
      });
    }
    if ((o as Mesh).isMesh && o.castShadow) shadowMeshes.push(o as Mesh);
    if ((o as SkinnedMesh).isSkinnedMesh) skinnedMeshes.push({ mesh: o as SkinnedMesh, culled: o.frustumCulled });
  });

  const crowdBody: CrowdBody & { casts: boolean } = {
    model,
    casts: true,
    get castsShadow() { return this.casts; },
  };
  yield;
  yield* mergeAhead(crowdBody);
  yield;
  const attach = prepareAsOne(crowdBody);
  readyHulls(model.root);
  return {
    type, model, obj, baseScale, baseEdge, restTransforms, shadowMeshes, skinnedMeshes, attach,
    crowdBody, posedBy: undefined, inUse: false,
  };
}

/** Crowd slots live outside obj. Registering a spare would draw it even with obj hidden. */
function registerRig(rig: PooledRig): void {
  rig.attach?.();
  rig.attach = undefined;
  rig.model.root.visible = false;
  rig.obj.visible = false;
  G.scene.add(rig.obj);
}

function resetRigState(rig: PooledRig): void {
  const rest = rig.restTransforms;
  for (let i = 0; i < rest.length; i++) {
    const r = rest[i];
    r.node.position.set(r.px, r.py, r.pz);
    r.node.quaternion.set(r.qx, r.qy, r.qz, r.qw);
  }
  for (let i = 0; i < rig.shadowMeshes.length; i++) rig.shadowMeshes[i].castShadow = true;
  for (let i = 0; i < rig.skinnedMeshes.length; i++) {
    const s = rig.skinnedMeshes[i];
    s.mesh.frustumCulled = s.culled;
  }
  const legs = rig.model.joints?.root.userData.legs as LegIK | undefined;
  legs?.reset();
  const u = rig.model.kit.u;
  u.uDissolve.value = 0;
  u.uFrozen.value = 0;
  u.uChar.value = 0;
  u.uHit.value = 0;
  u.uEdge.value.copy(rig.baseEdge);
  u.uWound.value.set(0, 0, 0, 0);
}

/** the kinds' first builds under way, each stepped ahead of its need (`kindAhead`) */
const building = new Map<EnemyId, OpenBuild<KindTemplate>>();

/** A kind's template built (its first rig, its pose bank), a piece a step. */
function* templateSteps(type: EnemyId, modelId: string): Generator<void, KindTemplate, undefined> {
  const first = yield* rigSteps(type, modelId);
  registerRig(first);
  yield;
  if (SWARM_AHEAD.steps) yield* SWARM_AHEAD.steps(type, first.crowdBody);
  const swarmReady = ensureSwarmKind(type, first.crowdBody);
  yield;
  const tpl: KindTemplate = {
    type,
    height: first.model.height,
    baseScale: first.baseScale,
    legLen: legLength(first.model),
    reach: reachOf(first.model.root),
    model: first.model,
    swarmReady,
  };
  templates.set(type, tpl);
  const list = [first];
  pools.set(type, list);
  reserves.push({ type, modelId, list });
  spares.set(type, []);
  demand = new Uint32Array(reserves.length * 4);
  building.delete(type);
  return tpl;
}

function buildOf(type: EnemyId, modelId: string): OpenBuild<KindTemplate> {
  let build = building.get(type);
  if (!build) building.set(type, build = new OpenBuild(templateSteps(type, modelId)));
  return build;
}

/** Kind `type`'s template made ahead of its first foe, a piece a step (none once it's made): a foe spawned meanwhile
 *  has what's left of it made at once (`ensureKindTemplate`). */
export function* kindAhead(type: EnemyId, modelId: string): Generator<void, void, undefined> {
  if (!templates.has(type)) yield* buildOf(type, modelId).ahead();
}

/** Ensures a foe kind's template metadata & GPU pose bank are baked once (builds 1 reusable pooled rig). */
export function ensureKindTemplate(type: EnemyId, modelId: string): KindTemplate {
  const existing = templates.get(type);
  if (existing) {
    // Re-attach pool nodes if scene was rebuilt/cleared.
    const list = pools.get(type);
    if (list) {
      for (let i = 0; i < list.length; i++) {
        if (list[i].obj.parent !== G.scene) G.scene.add(list[i].obj);
      }
    }
    return existing;
  }

  return buildOf(type, modelId).finish();
}

export type RigBorrowMode = 'paced' | 'urgent' | 'unbounded' | 'idle';

/** Borrows an idle live rig for `type` in O(1); paces new `createRig()` allocations per frame to prevent frame stalls. */
export function borrowRig(
  type: EnemyId,
  modelId: string,
  size: number,
  x: number,
  y: number,
  z: number,
  facing: number,
  mode: RigBorrowMode = 'paced',
): PooledRig | null {
  let list = pools.get(type);
  if (!list) {
    if (mode === 'idle') return null;
    ensureKindTemplate(type, modelId);
    list = pools.get(type)!;
  }
  let rig: PooledRig | null = null;
  for (let i = 0; i < list.length; i++) {
    if (!list[i].inUse) {
      rig = list[i];
      break;
    }
  }
  if (!rig) {
    if (mode === 'idle' || list.length >= MAX_RIGS_PER_KIND) return null;
    if (mode !== 'unbounded') {
      const budget = mode === 'urgent' ? MAX_URGENT_CREATES_PER_FRAME : MAX_CREATES_PER_FRAME;
      if (createsThisFrame >= budget) return null;
      createsThisFrame++;
    }
    // Preserve the order and rate of live promotions, including which rigs
    // a simultaneous death can borrow. Only construction happens early.
    rig = spares.get(type)!.shift() ?? null;
    if (!rig && buildingSpare && reserves[spareFor].list === list) {
      rig = built(buildingSpare);
      buildingSpare = undefined;
      spareFor = -1;
    }
    rig ??= createRig(type, modelId);
    registerRig(rig);
    list.push(rig);
  }
  if (rig.obj.parent !== G.scene) G.scene.add(rig.obj);
  rig.inUse = true;
  rig.crowdBody.casts = true;
  resetRigState(rig);
  rig.model.root.scale.setScalar(rig.baseScale * size);
  rig.obj.position.set(x, y, z);
  rig.model.root.rotation.set(0, facing, 0, 'YXZ');
  rig.model.animate({ t: 0, dt: 0, phase: 0, move: 0, action: null, hit: 0, dead: -1 });
  rig.model.root.visible = true;
  rig.obj.visible = true;
  return rig;
}

/** Returns a borrowed rig to the pool in O(1) without disposing its scene nodes, skeleton, or materials. */
export function releaseRig(rig: PooledRig): void {
  if (!rig.inUse) return;
  rig.inUse = false;
  rig.crowdBody.casts = false;
  rig.model.root.visible = false;
  rig.obj.visible = false;
  rig.posedBy?.drop();
  rig.posedBy = undefined;
  resetRigState(rig);
}

/** Releases every borrowed rig back to idle (keeps pooled rigs warm across waves/runs). */
export function releaseAllRigs(): void {
  for (const list of pools.values()) {
    for (let i = 0; i < list.length; i++) {
      const rig = list[i];
      if (rig.inUse) releaseRig(rig);
      else if (rig.obj.parent !== G.scene) G.scene.add(rig.obj);
    }
  }
}
