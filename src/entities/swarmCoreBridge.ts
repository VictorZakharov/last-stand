// The swarm's slots kept in Bulwark between frames (`SwarmKept`, the engine's swarm/kept): columns a foe, one call a
// frame that moves, spaces, culls and packs them, and each kind's instances read straight from the engine's memory.
// The game's own numbers (its clips, plinth, slow, the step's tuning) are handed over as `SwarmKept` is made.
import { ARENA } from '../data/balance';
import { tunable } from '../core/tuning';
import { BIOMES } from '../data/biomes';
import type { Frustum } from '../engine/api/index.ts';
import { simulates } from '../net/role';
import { G } from '../state';
import { state as propState, TRAMPLES_FROM, trampleProps } from '../world/destructible';
import { trackFoeGridStep } from '../world/foeGrid';
import { GROUND_EDGES, GROUND_LEVELS, reliefNow, reliefStamp } from '../world/ground';
import { swarmField } from '../world/navigation';
import type { Enemy } from './enemy';
import type { SwarmKept } from '../engine/pkg/bulwark';
import { rustCalls, rustMemory } from '../engine/rustCalls';
import { SWARM_CLIPS } from './models/swarmClips';
import { crowdMembers } from '../engine/outlined';

// Must match the flags in Bulwark's swarm/kept/mod.rs
export const SC_FLAG_MOVES = 1 << 1;
export const SC_FLAG_STANDS = 1 << 2;
export const SC_FLAG_FROZEN = 1 << 3;
export const SC_FLAG_ROOTED = 1 << 4;
export const SC_FLAG_TRAMPLES = 1 << 5;
export const SC_FLAG_CHILL = 1 << 6;
export const SC_FLAG_FLOW_STEER = 1 << 7;
export const SC_FLAG_INTEGRATE = 1 << 8;
export const SC_FLAG_ELIGIBLE_FEATURED = 1 << 10;
export const SC_FLAG_PACK_SWARM = 1 << 11;
export const SC_FLAG_DAMP_GROUND_Y = 1 << 12;
export const SC_FLAG_PARTICIPATE_SEP = 1 << 13;
/** where a foe's outline style (one more than it, 0 none) sits in its flags: Bulwark's `swarm::kept::OUTLINE_SHIFT` */
const SC_OUTLINE_SHIFT = 16;

/** The flags that ask the kept crowd to outline `e` as it packs it, in the style the page named it in. */
function outlineFlags(e: Enemy): number {
  const style = crowdMembers.get(e.id);
  return style === undefined ? 0 : (style + 1) << SC_OUTLINE_SHIFT;
}

export const SC_OUT_IN_VIEW = 1 << 0;
export const SC_OUT_FEATURED = 1 << 1;
export const SC_OUT_PACKED = 1 << 2;
/** packed playing its walk clip (the pose bank's choice, held until it slows under `swarmWalk.idleUnder`) */
export const SC_OUT_WALKS = 1 << 3;

const OBS_BROKEN = 1 << 0;
const OBS_PROP = 1 << 1;

interface CoreViews {
  buf: ArrayBuffer;
  cap: number;
  enemyId: Uint32Array;
  kindId: Uint32Array;
  posX: Float32Array;
  posZ: Float32Array;
  swarmY: Float32Array;
  velX: Float32Array;
  velZ: Float32Array;
  desX: Float32Array;
  desZ: Float32Array;
  knockX: Float32Array;
  knockZ: Float32Array;
  yaw: Float32Array;
  targetYaw: Float32Array;
  phase: Float32Array;
  speed: Float32Array;
  radius: Float32Array;
  mass: Float32Array;
  gait: Float32Array;
  turnRate: Float32Array;
  scale: Float32Array;
  height: Float32Array;
  cullR: Float32Array;
  fieldId: Uint32Array;
  flags: Uint32Array;
  looks: Float32Array;
  clip: Uint8Array;
  clipT: Float32Array;
  heldAt: Float32Array;
  outFlags: Uint8Array;
}

let core: SwarmKept | null = null;
let memory: WebAssembly.Memory | null = null;
let views: CoreViews | null = null;
let activeThisFrame = false;

/** A chilled foe's pace (`Enemy.chill`); a foe's height follows the ground at 12 a second; a featured foe counted at
 *  0.72 of its distance squared; under 0.15 of its pace it idles, its idle 2.5 s; the obstacles' grid 36 m either way,
 *  padded by the largest foe that isn't a boss (1.6 m). */
const TUNING = [0.6, 12, 0.72, 0.15, 2.5, 36, 1.6] as const;
/** The crowd's spacing (Bulwark's `Tuning`): the share of a pair's overlap taken away in a pass, the most a foe is
 *  pushed a second (m), and the share of its speed into its push let go. */
const SWARM_SPACE = tunable('swarmSpace', { share: 0.3, most: 0, damp: 0.5 });
/** A packed foe walking plays its walk clip until it slows under this share of its pace (from standing, past 0.15). */
const SWARM_WALK = tunable('swarmWalk', { idleUnder: 0.05 });
/** the spacing's tuning the kept swarm was last handed */
let spaceTuned = '';

/** The kept swarm tuned again if the spacing's tuning changed since. */
function tuneSpace(): void {
  const key = `${SWARM_SPACE.share},${SWARM_SPACE.most},${SWARM_SPACE.damp},${SWARM_WALK.idleUnder}`;
  if (!core || key === spaceTuned) return;
  core.tune(...TUNING, SWARM_SPACE.share, SWARM_SPACE.most, SWARM_SPACE.damp, SWARM_WALK.idleUnder);
  spaceTuned = key;
}

/** Maps persistent slot index -> Enemy reference (maintained O(1) across swap-remove). */
const slotToEnemy: Enemy[] = [];
/** Maps foe type string -> registered kind_id in SwarmCore. */
const kindIds = new Map<string, number>();

let lastObsRef: unknown = null;
let lastObsRev = -1;
/** the arena's wall the kept swarm was last handed */
let lastWall: unknown = null;
let lastReliefStamp = -1;
// A dense field id per target, clearance and obstacle policy. Each field is sent once
// per revision, before taking the step's typed views (ensure_field may grow memory).
const byField = new Map<number, { id: number; dx: Float32Array; t: number; cell: number; frame: number }>();
let flowFrame = 0;

export function chooseCoreFlow(e: Enemy): boolean {
  const p = e.target;
  if (!p?.active) return false;
  const f = swarmField(e.radius, p, e.pos.x, e.pos.z);
  if (!f) return false;
  let sent = byField.get(f.key);
  if (!sent) {
    sent = { id: byField.size, dx: f.dirX, t: -1, cell: -1, frame: -1 };
    byField.set(f.key, sent);
  }
  const id = sent.id;
  if (sent.dx !== f.dirX || sent.t !== f.t || sent.cell !== f.cell) {
    const { n, step, half } = f.grid;
    core!.ensure_field(id, n, step, half);
    const buf = memory!.buffer;
    new Float32Array(buf, core!.field_dx(id), n * n).set(f.dirX);
    new Float32Array(buf, core!.field_dz(id), n * n).set(f.dirZ);
    sent.dx = f.dirX;
    sent.t = f.t;
    sent.cell = f.cell;
    sent.frame = -1;
  }
  if (sent.frame !== flowFrame) {
    core!.field_target(id, p.pos.x, p.pos.z);
    sent.frame = flowFrame;
  }
  e.swarmField = id;
  return true;
}

/** The engine's kept swarm, made once its module has loaded, with the game's clips and tuning. */
function bootSwarmCore(): void {
  const calls = rustCalls();
  memory = rustMemory();
  if (!calls || !memory) return;
  core = new calls.SwarmKept();
  spaceTuned = '';
  tuneSpace();
  SWARM_CLIPS.forEach((clip, index) => core!.set_clip(index, clip.start, clip.frames));
}

/** True when the engine's kept swarm is loaded and eligible for the active run. */
/** `--tune swarmKept.on=0` steps the crowd as before the kept swarm (Bulwark's `SwarmSimulation`), to compare */
const SWARM_KEPT = tunable('swarmKept', { on: 1 });

export function isSwarmCoreActive(): boolean {
  if (!SWARM_KEPT.on) return false;
  if (!core) bootSwarmCore();
  if (!core || !memory) return false;
  if (!G.run || G.arena?.room || !simulates()) return false;
  return true;
}

/** True if `SwarmCore` owns the GPU instance buffers for the current frame. */
export function isSwarmCoreFrameActive(): boolean {
  return activeThisFrame && core !== null && memory !== null;
}

export function setSwarmCoreFrameActive(on: boolean): void {
  activeThisFrame = on;
  if (on && core) { flowFrame++; core.kind_reset_counts(); }
}

function getViews(): CoreViews {
  const c = core!;
  const buf = memory!.buffer;
  const cap = c.capacity();
  if (views && views.buf === buf && views.cap === cap) return views;
  views = {
    buf,
    cap,
    enemyId: new Uint32Array(buf, c.ptr_ids(), cap),
    kindId: new Uint32Array(buf, c.ptr_kind(), cap),
    posX: new Float32Array(buf, c.ptr_pos_x(), cap),
    posZ: new Float32Array(buf, c.ptr_pos_z(), cap),
    swarmY: new Float32Array(buf, c.ptr_pos_y(), cap),
    velX: new Float32Array(buf, c.ptr_vel_x(), cap),
    velZ: new Float32Array(buf, c.ptr_vel_z(), cap),
    desX: new Float32Array(buf, c.ptr_des_x(), cap),
    desZ: new Float32Array(buf, c.ptr_des_z(), cap),
    knockX: new Float32Array(buf, c.ptr_knock_x(), cap),
    knockZ: new Float32Array(buf, c.ptr_knock_z(), cap),
    yaw: new Float32Array(buf, c.ptr_yaw(), cap),
    targetYaw: new Float32Array(buf, c.ptr_target_yaw(), cap),
    phase: new Float32Array(buf, c.ptr_phase(), cap),
    speed: new Float32Array(buf, c.ptr_speed(), cap),
    radius: new Float32Array(buf, c.ptr_radius(), cap),
    mass: new Float32Array(buf, c.ptr_mass(), cap),
    gait: new Float32Array(buf, c.ptr_gait(), cap),
    turnRate: new Float32Array(buf, c.ptr_turn_rate(), cap),
    scale: new Float32Array(buf, c.ptr_scale(), cap),
    height: new Float32Array(buf, c.ptr_height(), cap),
    cullR: new Float32Array(buf, c.ptr_cull_r(), cap),
    fieldId: new Uint32Array(buf, c.ptr_field_id(), cap),
    flags: new Uint32Array(buf, c.ptr_flags(), cap),
    looks: new Float32Array(buf, c.ptr_looks(), cap * 4),
    clip: new Uint8Array(buf, c.ptr_clip(), cap),
    clipT: new Float32Array(buf, c.ptr_clip_t(), cap),
    heldAt: new Float32Array(buf, c.ptr_held_at(), cap),
    outFlags: new Uint8Array(buf, c.ptr_out(), cap),
  };
  return views;
}

/** Registers a baked `SwarmBank` kind into `SwarmCore` linear memory (copies pose bank header once). */
export function registerSwarmCoreKind(type: string, bankData: Float32Array, farEnabled: boolean): number {
  if (!core || !memory) return -1;
  const existing = kindIds.get(type);
  if (existing !== undefined) {
    core.kind_set_far_enabled(existing, farEnabled);
    return existing;
  }
  const id = core.register_kind(bankData.length);
  core.kind_set_far_enabled(id, farEnabled);
  const buf = memory.buffer;
  new Float32Array(buf, core.kind_mid_ptr(id), bankData.length).set(bankData);
  new Float32Array(buf, core.kind_far_ptr(id), bankData.length).set(bankData);
  kindIds.set(type, id);
  return id;
}

export function setSwarmCoreKindFarEnabled(kindId: number, enabled: boolean): void {
  if (core && kindId >= 0) core.kind_set_far_enabled(kindId, enabled);
}

export function swarmCoreKindId(type: string): number {
  return kindIds.get(type) ?? 0xffffffff;
}

export function swarmCoreMidCount(kindId: number): number {
  return core && kindId >= 0 ? core.kind_mid_count(kindId) : 0;
}

export function swarmCoreFarCount(kindId: number): number {
  return core && kindId >= 0 ? core.kind_far_count(kindId) : 0;
}

/** The instances of kind `kindId`'s near or far draw the kept crowd outlined as it packed them (six numbers each),
 *  or null; a view of the engine's memory, read before the next call into it. */
export function swarmCoreOutlined(kindId: number, far: boolean): Float32Array | null {
  if (!core || !memory) return null;
  const length = core.kind_outlined_len(kindId, far);
  return length ? new Float32Array(memory.buffer, core.kind_outlined_ptr(kindId, far), length) : null;
}

export function swarmCoreMidView(kindId: number, bankFloats: number): Float32Array | null {
  if (!core || !memory || kindId < 0) return null;
  const count = core.kind_mid_count(kindId);
  return new Float32Array(memory.buffer, core.kind_mid_ptr(kindId), bankFloats + count * 16);
}

export function swarmCoreFarView(kindId: number, bankFloats: number): Float32Array | null {
  if (!core || !memory || kindId < 0) return null;
  const count = core.kind_far_count(kindId);
  return new Float32Array(memory.buffer, core.kind_far_ptr(kindId), bankFloats + count * 16);
}

export function pushSwarmCoreInstance(
  kindId: number,
  useFar: boolean,
  x: number,
  y: number,
  z: number,
  yaw: number,
  scale: number,
  rowA: number,
  rowB: number,
  blendW: number,
  dissolve: number,
  frozen: number,
  charV: number,
  hit: number,
  slopeX: number,
  slopeZ: number,
): void {
  if (!core || kindId < 0) return;
  core.push_kind_instance(kindId, useFar, x, y, z, yaw, scale, rowA, rowB, blendW, dissolve, frozen, charV, hit, slopeX, slopeZ);
}

/** O(1) swap-remove of a disposed enemy's persistent WASM slot. */
export function releaseSwarmCoreSlot(e: Enemy): void {
  const slot = e.swarmSlot;
  if (slot < 0) return;
  e.swarmSlot = -1;
  if (!core) return;
  const last = slotToEnemy.length - 1;
  if (slot > last) return;
  core.free_slot(slot);
  if (slot !== last) {
    const moved = slotToEnemy[last];
    slotToEnemy[slot] = moved;
    moved.swarmSlot = slot;
  }
  slotToEnemy.pop();
}

export function clearSwarmCore(): void {
  for (let i = 0; i < slotToEnemy.length; i++) slotToEnemy[i].swarmSlot = -1;
  slotToEnemy.length = 0;
  byField.clear();
  if (core) core.clear();
  activeThisFrame = false;
}

function allocSlotFor(e: Enemy): number {
  const slot = core!.alloc_slot();
  e.swarmSlot = slot;
  slotToEnemy[slot] = e;
  const v = getViews();
  // Write static / spawn-time attributes ONCE (never re-packed per frame).
  v.enemyId[slot] = e.id;
  v.kindId[slot] = swarmCoreKindId(e.type);
  v.speed[slot] = e.speed;
  v.radius[slot] = e.radius;
  v.mass[slot] = e.mass;
  v.gait[slot] = e.baseGait;
  v.scale[slot] = e.swarmScale;
  v.height[slot] = e.height;
  v.cullR[slot] = Math.max(e.height, e.hero ? e.radius * 1.7 : 0);
  // Seed initial persistent state.
  v.posX[slot] = e.pos.x;
  v.posZ[slot] = e.pos.z;
  v.swarmY[slot] = e.worldY;
  v.velX[slot] = e.vel.x;
  v.velZ[slot] = e.vel.z;
  v.knockX[slot] = e.knock.x;
  v.knockZ[slot] = e.knock.z;
  v.yaw[slot] = e.facing;
  v.targetYaw[slot] = e.targetFacing;
  v.phase[slot] = e.phase;
  v.turnRate[slot] = e.def.turn || -9;
  v.heldAt[slot] = G.time;
  e.swarmFxClean = true;
  return slot;
}

function syncArenaToCore(): void {
  const c = core!;
  // 1. Obstacles -> static 32x32 uniform spatial grid (rebuilt only on biome change or prop break)
  const obstacles = G.arena.obstacles;
  if (obstacles !== lastObsRef || propState.rev !== lastObsRev) {
    lastObsRef = obstacles;
    lastObsRev = propState.rev;
    const n = obstacles.length;
    c.ensure_obstacles(n);
    const buf = memory!.buffer;
    const ox = new Float32Array(buf, c.ptr_obs_x(), n);
    const oz = new Float32Array(buf, c.ptr_obs_z(), n);
    const or = new Float32Array(buf, c.ptr_obs_r(), n);
    const of = new Uint32Array(buf, c.ptr_obs_flags(), n);
    for (let i = 0; i < n; i++) {
      const o = obstacles[i];
      ox[i] = o.x;
      oz[i] = o.z;
      or[i] = o.r;
      of[i] = (o.prop ? OBS_PROP : 0) | (o.prop?.broken ? OBS_BROKEN : 0);
    }
    c.rebuild_obstacle_grid();
  }

  // (its wall as it bounds the floor: an octagon at its furthest corner let foes 1.6 m into the stone)
  const { wall } = G.arena;
  if (wall && wall !== lastWall) {
    lastWall = wall;
    c.ensure_wall(wall.reaches.length);
    new Float32Array(memory!.buffer, c.ptr_wall_reach(), wall.reaches.length).set(wall.reaches);
    c.wall_written();
  }

  // 2. Arena static relief (heights + prebaked slopes uploaded once per biome load)
  const rs = reliefStamp();
  if (rs !== lastReliefStamp) {
    lastReliefStamp = rs;
    const r = reliefNow();
    if (r && r.slopeX && r.slopeZ) {
      c.configure_relief(
        r.n,
        r.half,
        r.cell,
        r.dais !== false,
        ARENA.daisHalf,
        ARENA.daisHeight,
        GROUND_EDGES[1],
        GROUND_LEVELS[1],
      );
      const buf = memory!.buffer;
      const len = r.n * r.n;
      new Float32Array(buf, c.ptr_relief_heights(), len).set(r.heights);
      new Float32Array(buf, c.ptr_relief_slope_x(), len).set(r.slopeX);
      new Float32Array(buf, c.ptr_relief_slope_z(), len).set(r.slopeZ);
    } else {
      c.configure_relief(0, 0, 1, r?.dais !== false, ARENA.daisHalf, ARENA.daisHeight, GROUND_EDGES[1], GROUND_LEVELS[1]);
    }
  }
}

export interface SwarmCoreStepResult {
  featuredIds: Uint32Array;
  postList: readonly Enemy[];
}

const corePostList: Enemy[] = [];

/**
 * Fused Phase 3 WASM step:
 * Updates minimal dynamic per-slot state in persistent SoA memory, runs flow steering + integration +
 * O(1) gridded obstacles/wall + CSR pairwise separation + terrain Y damp + 6-plane frustum cull +
 * top-K featured rig selection + direct zero-copy 16-float GPU instance packing in ONE Rust call.
 */
export function stepAndPackSwarmCore(
  list: readonly Enemy[],
  integStamp: number,
  dt: number,
  frustum: Frustum,
  focusX: number,
  focusZ: number,
  targetLive: number,
  farStart: number,
  farEnd: number,
): SwarmCoreStepResult | null {
  if (!core || !memory || G.arena?.room) return null;
  tuneSpace();
  syncArenaToCore();

  const n = list.length;
  core.ensure_cap(n);
  let v = getViews();

  for (let i = 0; i < n; i++) {
    const e = list[i];
    let slot = e.swarmSlot;
    if (slot < 0) {
      slot = allocSlotFor(e);
      v = getViews();
    } else if (v.kindId[slot] === 0xffffffff && e.pooled) {
      // Kind may have been baked after initial spawn; latch it once.
      const kid = swarmCoreKindId(e.type);
      if (kid !== 0xffffffff) v.kindId[slot] = kid;
    }

    const alive = e.alive;
    const dead = e.deadT >= 0;
    const sepEligible = alive && e.spawning <= 0 && !e.tossed && !e.buried && !e.standIn && !e.carried;
    const integ = sepEligible && e.swarmIntegStamp === integStamp && !e.net;

    if (integ && e.wasmFlowSteer) v.fieldId[slot] = e.swarmField;
    // Fast path for distant flow-steered swarming foes: zero des/yaw/fx/action writes!
    if (integ && e.swarmFastPath) {
      // Sync external knockback mutations (e.g. Maelstrom pull) only if non-zero.
      if (e.knock.x !== 0 || e.knock.z !== 0) {
        v.knockX[slot] = e.knock.x;
        v.knockZ[slot] = e.knock.z;
      }
      // Sync pos if an external system (blink, knockback teleport, etc.) moved e.pos off WASM.
      if (e.pos.x !== v.posX[slot] || e.pos.z !== v.posZ[slot]) {
        v.posX[slot] = e.pos.x;
        v.posZ[slot] = e.pos.z;
      }
      const f = SC_FLAG_MOVES | SC_FLAG_INTEGRATE | SC_FLAG_FLOW_STEER | SC_FLAG_PARTICIPATE_SEP | SC_FLAG_DAMP_GROUND_Y;
      const flags = f
        | (e.radius >= TRAMPLES_FROM ? SC_FLAG_TRAMPLES : 0)
        | (e.pooled && !e.boss && !e.guard ? SC_FLAG_ELIGIBLE_FEATURED : 0)
        | (e.pooled && !e.hasRig && !e.corpse && e.spawning <= 0 && !e.tossed ? SC_FLAG_PACK_SWARM : 0);
      v.flags[slot] = flags | outlineFlags(e);
      if (!e.swarmFxClean) {
        v.looks.fill(0, slot * 4, slot * 4 + 4);
        v.clip[slot] = 0;
        v.clipT[slot] = -1;
        e.swarmFxClean = true;
      }
      continue;
    }

    // Standard dynamic sync (bosses, live-rigged foes, close-range melee/ranged foes, afflicted foes, dying foes)
    v.posX[slot] = e.pos.x;
    v.posZ[slot] = e.pos.z;
    v.swarmY[slot] = e.worldY;
    v.velX[slot] = e.vel.x;
    v.velZ[slot] = e.vel.z;
    v.knockX[slot] = e.knock.x;
    v.knockZ[slot] = e.knock.z;
    v.yaw[slot] = e.facing;
    v.phase[slot] = e.phase;

    let f = 0;
    if (sepEligible) {
      f |= SC_FLAG_PARTICIPATE_SEP;
      if (!e.net) f |= SC_FLAG_MOVES;
      if (e.def.dummy || e.rooted > 0 || (e.guard && !!e.def.asGuard?.stands)) f |= SC_FLAG_STANDS;
      if (e.radius >= TRAMPLES_FROM) f |= SC_FLAG_TRAMPLES;
    }
    if (integ) {
      f |= SC_FLAG_INTEGRATE;
      v.desX[slot] = e.desired.x;
      v.desZ[slot] = e.desired.z;
      v.targetYaw[slot] = e.targetFacing;
      v.turnRate[slot] = e.def.turn || (e.action ? -6 : -9);
      if (e.frozen > 0) f |= SC_FLAG_FROZEN;
      if (e.rooted > 0) f |= SC_FLAG_ROOTED;
      if (e.chill > 0) f |= SC_FLAG_CHILL;
      if (e.wasmFlowSteer) f |= SC_FLAG_FLOW_STEER;
    }

    const canPack = e.pooled && !e.hasRig && !e.corpse && alive && !dead
      && e.spawning <= 0 && !e.tossed && e.gone <= 0 && e.forming <= 0 && e.ducked <= 0;
    if (e.pooled && !e.hasRig && !e.spawning && !e.tossed && !dead) {
      f |= SC_FLAG_DAMP_GROUND_Y;
    }
    if (alive && !dead && e.pooled && !e.boss && !e.guard) {
      f |= SC_FLAG_ELIGIBLE_FEATURED;
    }
    if (canPack) {
      f |= SC_FLAG_PACK_SWARM;
      e.writeSwarmFxToSlot(v.looks, v.clip, v.clipT, slot);
      e.swarmFxClean = false;
    }
    v.flags[slot] = f | outlineFlags(e);
  }

  // Copy camera frustum planes (6 * 4 = 24 floats)
  const fp = new Float32Array(memory.buffer, core.ptr_frustum(), 24);
  const planes = frustum.planes;
  for (let p = 0; p < 6; p++) {
    const pl = planes[p];
    const o = p * 4;
    fp[o] = pl.normal.x;
    fp[o + 1] = pl.normal.y;
    fp[o + 2] = pl.normal.z;
    fp[o + 3] = pl.constant;
  }

  const wallSides = BIOMES[G.arena.biome]?.minimap.wall === 'circle' ? 0 : 8;
  const wallRadius = G.arena.wall?.most ?? 29;
  const sepPasses = n >= 240 ? 1 : 2;
  const maxNeighbors = n >= 300 ? 16 : 24;

  let maxDrift: number;
  try {
    maxDrift = core.step_and_pack(
      dt,
      G.time,
      wallRadius,
      wallSides,
      sepPasses,
      maxNeighbors,
      10,
      6,
      focusX,
      focusZ,
      targetLive,
      farStart,
      farEnd,
      0, 0, false, // each field supplies its own target
    );
  } catch (err) {
    console.warn('[swarm-kept] runtime trap, falling back to Bulwark SwarmSimulation:', err);
    clearSwarmCore();
    core = null;
    memory = null;
    views = null;
    return null;
  }

  // Re-fetch views in case WASM linear memory grew while growing a kind's instance buffer.
  const out = getViews();
  const len = core.len();
  corePostList.length = 0;
  for (let s = len - 1; s >= 0; s--) {
    const e = slotToEnemy[s];
    if (!e) continue;
    const f = out.flags[s];
    const of = out.outFlags[s];
    e.swarmOutFlags = of;
    if ((f & SC_FLAG_PARTICIPATE_SEP) !== 0) {
      e.pos.x = out.posX[s];
      e.pos.z = out.posZ[s];
    }
    if ((f & SC_FLAG_INTEGRATE) !== 0) {
      e.vel.x = out.velX[s];
      e.vel.z = out.velZ[s];
      e.knock.x = out.knockX[s];
      e.knock.z = out.knockZ[s];
      e.facing = out.yaw[s];
      e.phase = out.phase[s];
    }
    if ((f & SC_FLAG_DAMP_GROUND_Y) !== 0) {
      e.syncSwarmYFromWasm(out.swarmY[s]);
    }
    if (e.swarmIntegStamp === integStamp) {
      // Inline the fast-path post-step so healthy distant packed/culled foes skip updatePostWasm entirely.
      if (e.swarmFastPath && !e.hero && e.life === e.maxLife && ((of & SC_OUT_PACKED) !== 0 || (of & SC_OUT_IN_VIEW) === 0)) {
        e.markInSwarm();
        if (e.radius >= TRAMPLES_FROM) trampleProps(e.pos.x, e.pos.z, e.radius);
      } else {
        corePostList.push(e);
      }
    }
  }

  if (maxDrift > 0) trackFoeGridStep(0, 0, maxDrift, 0, list);

  const fCount = core.featured_count();
  const featuredIds = new Uint32Array(memory.buffer, core.ptr_featured_ids(), fCount);
  return { featuredIds, postList: corePostList };
}
