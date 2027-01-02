// Enemy entity: movement, status effects, actions, damage, death.
// Decision-making lives in enemyAI; visuals come from models/.
import { Frustum, Mat4, Material, Mesh, Node, SkinnedMesh, Sphere, UnlitMaterial, Vec3 } from '../engine/api/index.ts';
import { challengeRules, customTerms, trialOf } from '../game/warTable';
import { TRIAL } from '../data/trials';
import { mistCentre, mistReach } from '../core/mist';
import * as shapes from '../engine/api/shapes/index.ts';
import { gaitRate, legLength, type LegIK } from './models/ik';
import { G } from '../state';
import { CLOAK_FADE, REVEAL_SECONDS } from '../data/challenges';
import { BIG_FOE_REELS, Recoil, type Impact } from './impact';
import { Stumble } from './stumble';
import { BOSS_AI, ENEMIES, HERO, SCALING, type EnemyId } from '../data/enemies';
import { SENTINEL } from '../data/foes/sentinel';
import { buildModel } from './models/index';
import { reachOf, readyHulls, type Reach } from './models/hulls';
import { groundHeight } from '../world/ground';
import { resolveWorld } from '../world/collision';
import { beginFoeGridBatch, clearFoeGrid, endFoeGridBatch, markFoeGridDirty, trackFoeGridRemove, trackFoeGridStep } from '../world/foeGrid';
import { TRAMPLES_FROM, trampleProps } from '../world/destructible';
import { AI, enemyIndex, fx, lured } from './enemyAI';
import { drive, possessed } from './possessed';
import { swallowDone, swallowStep, type Swallowed } from './swallow';
import { carrying, flown, HAND_OFF, hoistOf, placeBefore, throwOf, tipOf, tossOf, type Carry, type Toss } from './carry';
import { cancelSlams } from '../combat/dangers';
import { lures, type Lure } from '../combat/lures';
import { anchorLabel, removeLabel } from '../ui/floaters';
import { ORDER, type Label } from '../ui/overlay/layer';
import { createBarParts, FOE_BAR, FOE_NAME, GUARD_BAR, HERO_FOE_BAR, updateBarShare, type ComposedBar } from '../ui/overlay/bars';
import { DamageMeter } from '../ui/damageMeter';
import { inVillageYard } from '../game/yardBounds';
import { burst, debris, smokePuff, col, particles } from '../fx/particles';
import { flash } from '../fx/lights';
import { dazedStars } from '../fx/dazed';
import { FALL, ownShare, sprawlOf } from './models/fallPose';
import { burnFlames } from '../combat/burn';
import { additive } from '../core/materials';
import { HALO_AT, haloMap } from '../fx/effects';
import { sfx } from '../core/audio';
import { emit } from '../events';
import { angleDamp, clamp, damp, hitFlash, pick, rand, smooth } from '../util';
import { applyShadowDetail, qualityLevel } from '../core/quality';
import { Corpse } from './corpse';
import { BLINK_FORM, copyBack, duckDepth, duckLooks, EVADE_HOW, formLooks, vanishLooks } from './evade';
import { flingOf, type Blow, type Fling } from '../combat/fling';
import { QUALITY } from '../data/quality';
import { tunable } from '../core/tuning';
import { CARRY } from '../data/balance';
import type { AnimState, DamageType, EnemyDef, Model, XZ } from '../types';
import type { Player } from './player';

const _lookFrom = new Vec3(), _lookAt = new Vec3();
/** whether a foe's body is posed each frame (1), or held as it stands (0, a boss still posed): what posing costs a
 *  crowd, read beside it (`lab perf --wave 36 --crowd 10 --tune foePoses.on=0`, Bulwark's docs/limits/foes.md) */
export const FOE_POSES = tunable('foePoses', { on: 1 });
/** Staggered 30 Hz pose cadence for non-boss foes beyond `near` m when live foe count >= `from` (halves both JS pose
 *  input/glow work and Rust `pose_crowd()` in dense crowds while keeping positions/rotations at full refresh rate). */
export const CROWD_POSE_BUDGET = tunable('crowdPoseBudget', { on: 1, from: 60, near: 10, hz: 30 });
const ROOM_FOES = import.meta.env?.SSR && import.meta.env.PATCH_ROOM;

// the view's frustum, taken once a frame: an enemy out of it skips the leg IK
const _frustum = new Frustum(), _pm = new Mat4(), _sph = new Sphere();
let _frustumAt = -1;
/** The view's frustum taken again at its next use, as a run starts (its stamp is the game's clock: `forgetFields`). */
export function forgetFrustum(): void { _frustumAt = -1; }
/** the foes made so far: each one's turn to be posed (`Enemy.poseTurn`) */
let poseTurns = 0;
let swarmBarsThisFrame = 0;
let swarmFrameNum = 0;
let liveCorpses = 0;
let deathBurstsThisFrame = 0;
/** how long after a blow that knocks it round a foe starts to turn, and how long it is about it (s) */
/** a knock's speed goes by so much of itself a second: it carries a foe its speed over this (m) */
const KNOCK_FADES = 6;
/** how fast one thrown comes round to fly back first (1/s) */
const TURNS_ALOFT = 9;
const TWIST = { after: 0.05, over: 0.2, /** a turn further than this (rad) takes longer by as much: right round in the same time, it snapped */ far: 1.5,
  /** how near the host's reports must have a copy to where its own game turned it to take over (rad) */ met: 0.35 };
const MAX_LIVE_CORPSES = 24;
/** Ballistic fallback corpse timing — matches `entities/corpse.ts` (`LIE`, `LONGEST`, `FADE`, `SHATTER_*`, `CHAR_IN`). */
const BALLISTIC_GRAVITY = 15;
const BALLISTIC_DRAG = 0.12;
const BALLISTIC_GRIP = 0.8;
const BALLISTIC_ROLL = 1.5;
const BALLISTIC_BOUNCE = 0.22;
const BALLISTIC_FLING_SCALE = 0.78;
const BALLISTIC_STILL_SPEED = 0.15;
const BALLISTIC_LIE = 1.0; // STILL_FOR (0.3) + LIE (0.7)
const BALLISTIC_LONGEST = 5.0;
const BALLISTIC_FADE = 1.1;
const BALLISTIC_SHATTER_AT = 3.5;
const BALLISTIC_SHATTER_LYING = 0.45; // STILL_FOR (0.3) + SHATTER_LYING (0.15)
const BALLISTIC_SHATTER_LATEST = 1.6;
const BALLISTIC_SHATTER_FADE = 0.3;
const BALLISTIC_CHAR_IN = 0.8;
const MAX_DISPOSE_PER_FRAME = 10;
const pendingDispose: Enemy[] = [];

interface BallisticCorpse {
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  still: number;
  fadeAt: number;
  fadeDur: number;
  shattered: boolean;
  style: Fling['style'];
}
function inView(x: number, y: number, z: number, r: number): boolean {
  if (ROOM_FOES) return false;
  if (_frustumAt !== G.time) {
    _frustumAt = G.time;
    _frustum.setFromProjectionMatrix(_pm.multiplyMatrices(G.camera.projectionMatrix, G.camera.matrixWorldInverse));
  }
  return _frustum.intersectsSphere(_sph.set(_sph.center.set(x, y, z), r));
}
import { nearestPlayer } from '../net/role';
import { LookAt } from './models/ik';
import { joinCrowd as joinPoseCrowd } from './models/pose/crowd';
import { writeLookInputs, writePoseInputs } from './models/pose/inputs';
import type { CrowdBody } from '../engine/crowd';
import { crowdFar, joinCrowd, leaveCrowd } from './models/crowd';
import {
  beginRigPoolFrame, borrowRig, ensureKindTemplate, releaseAllRigs, releaseRig, type PooledRig, type RigBorrowMode,
} from './models/rigPool';
import {
  beginSwarmFrame, canSwarmKind, clearSwarm, endSwarmFrame, isFeaturedLive,
  pushSwarmAura, pushSwarmFoe, selectFeaturedLive, setFeaturedLiveIds, swarmFocusParams,
} from './models/swarmBank';
import { isSwarmWasmActive, markWasmSeparated, stepSwarmWasm, wasmFlowMatches } from './swarmWasm';
import {
  chooseCoreFlow, clearSwarmCore, isSwarmCoreActive, isSwarmCoreFrameActive, releaseSwarmCoreSlot, SC_OUT_IN_VIEW, SC_OUT_PACKED,
  setSwarmCoreFrameActive, stepAndPackSwarmCore,
} from './swarmCoreBridge';
import { bossFrame, bossLook, checkPhase, shareHit, telegraphShare, weakLooks } from './bossKit';
import { trialFoe } from '../game/trialState';

/** a co-op guest's copy's own evade and the host's word of it, coming back, come within this (s) */
const OWN_EVADE_ECHO = 1.5;

/** how long being broken off shows on its face (s): startled, then a scowl */
const STARTLED = 1.5;

const auraGeo = shapes.ring(0.7, 1, 48).rotateX(-Math.PI / 2);
/** an encounter's bosses' aura: a soft halo on a flat quad (fx/effects.ts `haloMap`), no ring's hard edges; and the
 *  middle of the ring's band, where the halo's peak is put */
const haloGeo = shapes.plane(2, 2).rotateX(-Math.PI / 2);
const AURA_BAND = 0.85;

/** how long a spawned foe takes to rise out of the floor (s), invulnerable and still */
export const RISE_TIME = 0.9;

/** A timed action (attack, slam, ...) with events fired at fractions of its duration. */
export interface EnemyAction {
  name: string;
  dur: number;
  t: number;
  /** Once per ranged action, even when frozen during recovery. */
  shotRevealed?: boolean;
  events: { at: number; fn: () => void; done: boolean }[];
  cleanup: (() => void) | null;
}

export interface DamageInfo {
  type?: DamageType;
  crit?: boolean;
  knock?: number;
  from?: XZ;
  /** Horizontal projectile velocity at contact. */
  flight?: XZ;
  chill?: number;
  freeze?: number;
  /** the player whose hit it is (the kill, and the loot, go to them) */
  by?: Player;
  /** how the blow drives what it kills (combat/fling.ts) */
  blow?: Blow;
  /** the throw a kill gives, worked out already (a co-op guest's kill, as its game threw the body) */
  fling?: Fling;
}

/** A co-op guest's copy: where the host's reports have it at the moment shown (net/timeline), the way it goes and faces. */
export interface EnemyNet { x: number; z: number; vx: number; vz: number; f: number }

export interface EnemyOpts {
  wave?: number;
  hero?: boolean;
  /** harmless projection, including a developer-spawned foe outside a training run */
  training?: boolean;
  pos: Vec3;
  /** co-op: extra life for a party (host), or the host's own numbers for a guest's copy */
  lifeMult?: number;
  id?: number;
  name?: string;
  maxLife?: number;
  /** a boss come as another's guard (data/biomes.ts `BossRung.guards`): its `EnemyDef.asGuard` life and damage */
  guard?: boolean;
  /** a body that stands in for something else (a duel's rival for a hero, entities/rival.ts): its own definition and
   *  a body to be met by, drawn by nothing and in no crowd */
  standIn?: { def: EnemyDef; model: Model; reach: Reach };
  /** the way it faces as it stands (rad about y: 0 faces +z), else toward the arena's middle */
  facing?: number;
}

let nextId = 1;
/** The foes made from now on take ids past `id` (a co-op host taking on the fight server's foes, which keep theirs:
 *  net/fightTakeover.ts). */
export function idsAfter(id: number): void { nextId = Math.max(nextId, id + 1); }

/** An angle turned towards `to` by at most `most` (rad), the short way round. */
function turnAtMost(from: number, to: number, most: number): number {
  const off = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-most, Math.min(most, off));
}

/** Whether a training foe shows as a shade (`Enemy.ghostly`): decided where the fight is simulated, read on
 *  every game (a guest's copies read its own run's options, told with the start). */
export const ghostlyTraining = (): boolean => !G.run?.training || (G.run.topts?.ghosts ?? true);

/** a limping foe's pace, how unevenly it goes (a share either way), and how far it dips and leans onto its good leg as the
 *  hurt one bears it (a share of its height, rad); and the pace of one struck in the shoulder or the body */
const LIMP = { pace: 0.5, uneven: 0.45, dips: 0.045, leans: 0.16 }, WINDED_PACE = 0.65;
/** a daze of more than this is a stun, with its stars (s) */
const STARRED = 0.5;
/** a struck body's flash: how strong (a share of a full one), and how long it takes to fade (s). (A quarter second of it
 *  made a Brute a grey ghost that hid where the blade went in) */
const STRUCK_FLASH = { full: 0.15, fades: 0.11, /** a foe wider than this (m) flashes less: over so much of the view it's a grey ghost */ big: 0.6 };

/** a thrown foe is laid out flat this many times sooner than it lands */
const FLAT_BY = 1.9;

export class Enemy {
  readonly type: EnemyId;
  readonly def: EnemyDef;
  readonly hero: boolean;
  readonly training: boolean;
  /** shown as a shade: training foes are, unless the ghost's card says they fight in their own skins (to test high
   *  waves as the player sees them, for performance); outside a training round always (the tutorial's sparring
   *  shade, a developer's spawn) */
  readonly ghostly: boolean;
  /** Invisible Threat's cloak. */
  readonly unseen: boolean;
  private readonly sight: number | undefined;
  get inMist(): boolean {
    if (this.sight === undefined) return false;
    const centre = mistCentre();
    const dx = this.pos.x - centre.x, dz = this.pos.z - centre.z;
    return Math.hypot(dx, dz) > mistReach(this.sight, dx, dz);
  }
  private aiming = false;
  private afterShot = 0;
  private damageRevealUntil = -1;
  private revealProgress = 0;
  get revealedShooter(): boolean { return this.alive && (this.aiming || this.afterShot > 0); }
  get concealed(): boolean { return this.unseen ? this.revealProgress === 0 : this.inMist && !this.revealedShooter; }

  /** Each tick of damage in either direction renews the cloak break, even between hit flashes. */
  revealOnDamage(): void {
    if (!this.unseen || !this.alive) return;
    this.damageRevealUntil = G.time + REVEAL_SECONDS;
  }

  // Both the host and copies see the action clock. Count from release, not the end of recovery.
  // An interrupted windup has no lingering reveal. A late snapshot may already be in recovery.
  private updateShotReveal(dt: number): void {
    this.afterShot = Math.max(0, this.afterShot - dt);
    this.aiming = false;
    const a = this.action;
    if (!a || a.shotRevealed) return;
    const name = a.name;
    if (!(name === 'attack' && this.def.ai === 'ranged') && name !== 'throw' && name !== 'cast'
      && name !== 'volley' && name !== 'bomb' && name !== 'poison') return;
    const since = a.t - a.dur * (name === 'cast' ? BOSS_AI.lastVolleyShare : this.hitShare(name));
    if (since < 0) this.aiming = true;
    else {
      a.shotRevealed = true;
      this.afterShot = Math.max(this.afterShot, REVEAL_SECONDS - since);
    }
  }
  /** stands in for a hero in a duel (entities/rival.ts): no foe of the fight's, never reported as one */
  readonly standIn: boolean;
  readonly boss: boolean;
  /** come as an encounter's guard (`EnemyOpts.guard`) */
  readonly guard: boolean;
  readonly name: string;
  readonly maxLife: number;
  // Let V8 see mutable life and timers with double precision before it optimizes the
  // crowd loops. Otherwise a first fractional hit or death can change the layout for
  // every foe. The constructor sets all spawn values before exposing the enemy.
  life = Number.NaN;
  readonly damage: number;
  readonly speed: number;
  /** the share of a blow it takes and the protection against light hits */
  readonly blowShare: number;
  readonly armour: { block: number; cap: number } | undefined;
  readonly radius: number;
  readonly mass: number;
  readonly score: number;

  readonly pos: Vec3;
  readonly vel = new Vec3();
  readonly knock = new Vec3();
  /** desired velocity, set by the AI each frame */
  readonly desired = new Vec3();
  facing: number;
  targetFacing: number;
  alive = false;
  spawning = RISE_TIME;
  invulnerable = true;
  /** wholly under the floor (the Rootmother's burrow, entities/rootBurrow.ts): no body above it for a foe or a hero to
   *  be pushed off (`separateEnemies`) */
  buried = false;
  /** attack cooldown */
  cd = rand(0.3, 1.2);
  action: EnemyAction | null = null;
  frozen = 0;
  frozenAt = 0;
  chill = 0;
  /** how much its limp shows (0..1) */
  private limping = 0;
  /** how far its limp has it dipped now (m) */
  private dipped = 0;
  /** seconds left dazed (`daze`): standing, thinking of nothing, stars circling over its head */
  dazed = 0;
  /** whether the daze it's in has stars over it (`stunned`) */
  private starred = false;
  /** the way it is being knocked round to, while dazed */
  private twisted?: { from: number; by: number; t: number };
  /** off its feet (`fell`): how long since it was knocked down (s), and onto its back (1) or its face (-1) */
  felled: { t: number; way: 1 | -1 } | null = null;
  /** when it last got up (game time): a co-op copy isn't put down again by reports that come as late as they do */
  private roseAt = -Infinity;
  /** thrown off its balance, walking it off while dazed (`stumble`) */
  private stumbles?: Stumble;
  /** seconds left alight, flames rising off it (combat/burn.ts: the burn's damage is its lighter's game's) */
  burning = 0;
  /** seconds left rooted by vines (`root`: the ranger's Snarebloom Arrow): it can't walk or be shoved, but it turns and
   *  strikes what's in its reach, and takes `ROOTED.taken` more from every hit (combat/damage.ts) */
  rooted = 0;
  hitT = Number.NaN;
  private interrupted: AnimState['action'] = null;
  private interruptionAt = -Infinity;
  private response?: Recoil;
  private warnedUntil = -Infinity;
  private brace = 0;

  /** when a melee blow last met it (`G.time`) */
  struckAt = -Infinity;

  /** Its flash as drawn. A melee blow flashes it alike every time, faintly enough to read its body giving under it:
   *  by the hits' own (`hitFlash`: full at most every 0.7 s) a chain's cuts turned it white and hardly lit it by turns. */
  private get shownHit(): number {
    const since = G.time - this.struckAt;
    // (past its fade too: held through a hit stop, the hit's own was still lit as this one ended)
    return since < STRUCK_FLASH.fades * 2 ? STRUCK_FLASH.full * (this.radius > STRUCK_FLASH.big ? 0.4 : 1) * Math.max(0, 1 - since / STRUCK_FLASH.fades) : this.hitT;
  }

  /** Only a visible threat may draw a brace. The warning expires on
   *  its own if the attacker switches targets or loses the swing. */
  anticipate(x: number, z: number, hold = 0.04): void {
    if (this.alive && !this.boss && !this.dazed && !this.frozen && !this.tossed && this.inFront(x, z, 1.35)) {
      this.warnedUntil = Math.max(this.warnedUntil, G.time + hold);
    }
  }

  /** The pre-baked crowd walk has no reaction joints. Reserve a live
   *  rig for the short recovery, respecting the per-frame pool budget. */
  reel(weight: number, direction: XZ, impact: Impact, stopped: EnemyAction | null, elapsed = G.dt): void {
    if (this.pooled) this.ensureRig();
    // A swept contact part way through a frame only owns its remainder.
    (this.response ??= new Recoil((this.def.heft ?? 1) > 1 ? BIG_FOE_REELS : 1)).add(impact, weight, direction.x, direction.z, this.dazed > 0, Math.min(elapsed, 1 / 60));
    // Retain the pose, never the events. Fade its contribution in place
    // so a cancelled downswing doesn't play backwards on the way out.
    if (stopped && (stopped.name === 'slam' || stopped.name === 'attack')) {
      this.interrupted = { name: stopped.name, t: stopped.t / stopped.dur, hit: this.hitShare(stopped.name) };
      this.interruptionAt = impact.at;
    }
    this.warnedUntil = -Infinity;
  }
  flashAt = Number.NaN;
  deadT = Number.NaN;
  phase = Math.random() * 10;
  /** scratch space for the AI */
  brain: Record<string, number> = {};
  /** the same enemy in every co-op game (its own for life, but where a guest gives it up to its server's foe of that
   *  number: `fightTakenUp` in net/sync.ts) */
  id: number;
  /** the player it goes for (the nearest in the fight, kept a while) */
  target: Player | null = null;
  /** the last player to hit it */
  killer: Player | null = null;
  /** drawn off its target by a lure (combat/lures.ts) until the lure's time is up: it goes for that instead */
  lure: Lure | null = null;
  /** the marks on it (a ranger's Quarry Mark): each the extra share of damage it takes from the players' hits, the largest counting */
  readonly marks: number[] = [];
  /** a co-op guest's copy: driven by the host's reports, not by its own AI */
  net: EnemyNet | null = null;
  /** co-op: the extra life a party's foes get (a boss's summons get it too) */
  readonly lifeMult: number;
  /** extra callbacks when this foe is dazed or interrupted */
  get onDazed(): (() => void)[] { return this.dazeHooks ??= []; }
  private dazeHooks?: (() => void)[];
  /** extra callbacks when this foe dies */
  get onDeath(): (() => void)[] { return this.deathHooks ??= []; }
  private deathHooks?: (() => void)[];
  /** carried before a hero's charge, or thrown through the air off it (entities/carry.ts) */
  carried: Carry | null = null;
  /** how far that has bent it back, off its feet (rad) */
  private driven = 0;
  /** how far into its fall a charge that drives it on has folded it (s; 0 none) */
  private folded = 0;
  /** which side of what drives it on it rides, and how far out (-1 to 1) */
  private aside = 0;
  tossed: Toss | null = null;
  /** a co-op guest's copy its own hero's charge swept up: how long its own game has placed it since its carry ended
   *  (s; -1: it doesn't), and whether it has just let go of it, its shown place eased from there onto the host's
   *  reports (net/sync) */
  ownFor = -1;
  handOff = false;
  /** ducked into the ground out of a shot's way (entities/evade.ts): seconds left down, of how long it went down for */
  ducked = 0;
  private duckFor = 1;
  /** how far down into the ground it's drawn as it ducks (m) */
  sunk = 0;
  /** Ducked, how high what's left of it stands as hits have it (m, world): down from the moment it ducks, its drawn
   *  body following over `DUCK.down` (a Lancewood Shot crosses 7 m in five frames, and met the body half down);
   *  null while it isn't. */
  get duckedTop(): number | null {
    return this.ducked > 0 ? this.worldY + this.sunk + (this.def.evade?.top ?? this.height) : null;
  }
  /** blinked: seconds left forming again where it went (its body's dissolve running back) */
  forming = 0;
  /** a co-op guest's copy that blinked on its own game: where it went, and how long it's been gone (s; 0: it isn't),
   *  untouchable meanwhile, until the host's reports have it there */
  private goneTo: XZ | null = null;
  gone = 0;
  /** a co-op guest's copy: when its own game last had it evade, and how (the host's word of it, coming back, is passed over) */
  private ownEvade = { at: -Infinity, how: 0 };
  /** how its kill threw it, and its body from then (entities/corpse.ts) */
  fling: Fling | null = null;
  corpse: Corpse | null = null;
  /** A scripted boss collapse can take over the body after the normal kill bookkeeping. */
  deathMotion?: (dt: number, elapsed: number) => boolean;
  /** caught by a Hollow Star: its death is its fall into the hole, no body left (entities/swallow.ts) */
  swallowed: Swallowed | null = null;
  /** a boss with a fight in phases (`EnemyDef.bossKit`, entities/bossKit.ts): its phase (0 the first), and the
   *  seconds left of its weak-spot window */
  bossPhase = 0;
  weak = 0;
  /** an encounter's main boss warded by its guards (`BossKitDef.ward`, told by enemyAI's `bossWard` fx) */
  warded = false;

  /** Owned permanent model for bespoke entities (bosses, guards, dummies, training, standIns); null for pooled wave foes. */
  private readonly ownModel: Model | null;
  private readonly ownObj: Node | null;
  /** Template model fallback for metadata reads on pooled foes. */
  private readonly tplModel: Model | null;
  /** Live presentation rig borrowed from `RigPool` while featured/outlined/tossed/ragdolling. */
  private rig: PooledRig | null = null;
  /** Lightweight detached node returned by `obj` while rendered in the GPU swarm batch (never added to `G.scene`). */
  private stubObj?: Node;
  /** True for wave foes whose presentation uses `RigPool` + `SwarmBank` instead of owning a per-foe scene subtree. */
  readonly pooled: boolean;
  private readonly unitSize: number;
  private readonly unitScale: number;
  private readonly unitLegLen: number = 0;
  /** Precomputed stride gait multiplier (`gaitRate(speed, legLen) * def.gait / 2.3`), avoiding per-frame recomputation. */
  readonly baseGait: number = 0;
  private fxFrozen = 0;
  private fxDissolve = 0;
  private fxChar = 0;
  /** True when Bulwark's Rust WASM SoA step should steer this foe directly from the flow field this tick. */
  wasmFlowSteer = false;
  swarmField = 0;
  /** Persistent slot index inside sidecar Rust `SwarmCore` SoA (-1 when unassigned). */
  swarmSlot = -1;
  /** True when this distant swarming foe took the zero-timer/zero-AI flow-field fast path this tick. */
  swarmFastPath = false;
  /** Per-frame visibility/featured/packed output bitmask written by `SwarmCore`. */
  swarmOutFlags = 0;
  /** Frame stamp matching `swarmFrameNum` when this foe should be integrated by `SwarmCore` (replaces per-frame `Set`). */
  swarmIntegStamp = 0;
  /** True when the WASM slot's 6 FX/action fields are already zeroed, avoiding redundant writes on healthy fast-path foes. */
  swarmFxClean = true;
  /** True once removed from `G.enemies` or disposed (O(1) arena membership check for burns/effects). */
  removed = false;

  get swarmScale(): number { return this.unitScale; }
  markInSwarm(): void { this.inSwarm = true; }
  syncSwarmYFromWasm(y: number): void { this.swarmY = y; }
  /** This foe's looks (dissolve, frozen, char, hit: the swarm look's) and its action's clip into its kept slot. */
  writeSwarmFxToSlot(looks: Float32Array, clipArr: Uint8Array, clipTArr: Float32Array, slot: number): void {
    looks[slot * 4] = this.fxDissolve;
    looks[slot * 4 + 1] = this.fxFrozen;
    looks[slot * 4 + 2] = this.fxChar;
    looks[slot * 4 + 3] = this.shownHit;
    const a = this.action;
    if (a) {
      const ak = a.name === 'attack' ? 1 : a.name === 'slam' ? 2 : a.name === 'throw' ? 3 : 0;
      clipArr[slot] = ak;
      clipTArr[slot] = ak > 0 ? Math.min(1, a.t / Math.max(0.01, a.dur)) : -1;
    } else {
      clipArr[slot] = 0;
      clipTArr[slot] = -1;
    }
  }

  get legLen(): number { return this.unitLegLen; }
  get hasRig(): boolean { return this.ownModel !== null || this.rig !== null; }
  /** The body the player sees of it, which an outline goes round: its own (a rival's is his hero's, rival.ts). */
  get shownBody(): Node { return this.obj; }
  get worldY(): number {
    if (this.inSwarm) return this.swarmY;
    if (this.ownObj) return this.ownObj.position.y;
    if (this.rig) return this.rig.obj.position.y;
    return this.swarmY;
  }
  get crowdMember(): { readonly model: Model; readonly castsShadow: boolean } { return this.rig ? this.rig.crowdBody : this; }
  get model(): Model { return this.ownModel ?? this.rig?.model ?? this.tplModel!; }
  get obj(): Node {
    if (this.ownObj) return this.ownObj;
    if (this.rig) return this.rig.obj;
    const stub = this.stubObj ??= new Node();
    stub.position.set(this.pos.x, this.swarmY, this.pos.z);
    return stub;
  }

  /** Borrows a live pooled rig on demand (for featured close-up LegIK, Quarry Mark outline, ping, toss, or ragdoll). */
  ensureRig(mode: RigBorrowMode = 'paced'): boolean {
    if (this.ownModel || this.rig) return true;
    const borrowed = borrowRig(this.type, this.def.model, this.unitSize, this.pos.x, this.swarmY, this.pos.z, this.facing, mode);
    if (!borrowed) return false;
    this.rig = borrowed;
    this.inSwarm = false;
    const u = borrowed.model.kit.u;
    u.uFrozen.value = this.fxFrozen;
    u.uDissolve.value = this.fxDissolve;
    u.uChar.value = this.fxChar;
    u.uHit.value = this.shownHit;
    return true;
  }

  /** Updates vertical placement on both ECS swarm state (`swarmY`) and any active scene rig. */
  setWorldY(y: number): void {
    this.swarmY = y;
    if (this.ownObj) this.ownObj.position.y = y;
    else if (this.rig) this.rig.obj.position.y = y;
    if (this.stubObj) this.stubObj.position.y = y;
  }

  /** Updates full world placement on both ECS swarm state (`swarmY`) and any active scene rig. */
  setWorldPos(x: number, y: number, z: number): void {
    this.swarmY = y;
    if (this.ownObj) this.ownObj.position.set(x, y, z);
    else if (this.rig) this.rig.obj.position.set(x, y, z);
    this.stubObj?.position.set(x, y, z);
  }

  /** Returns any borrowed rig back to `RigPool` in O(1) without disposing nodes or materials. */
  private dropRig(): void {
    if (!this.rig) return;
    releaseRig(this.rig);
    this.rig = null;
    this.look = null;
  }

  /** the head turning to its target (models/ik.ts) */
  private look: LookAt | null = null;
  /** in view and within the leg IK's range, as last posed (`animate`) */
  private seenNear = true;
  /** the time since it was last posed, and its turn to be (Very low's `poseEvery`): every foe's its own */
  private poseOwed = 0;
  /** its body in the engine's crowd, which poses it (`models/pose/crowd.ts`): none where it's posed in script, and
   *  not yet asked while undefined */
  private posedBy: CrowdBody | null | undefined = undefined;
  private poseTurn = poseTurns++;
  /** Staggered cadence accumulator for dense-crowd 30 Hz posing (`CROWD_POSE_BUDGET`). */
  private poseCadence = (this.poseTurn & 1) * (0.5 / 30);
  /** Whether this foe is currently rendered via the GPU pose-banked swarm batch (`swarmBank.ts`). */
  private inSwarm = false;
  private swarmY = 0;
  /** Lightweight 1-point ballistic corpse used ONLY for off-screen kills or overflow past `MAX_LIVE_CORPSES`. */
  private swarmCorpse: BallisticCorpse | null = null;
  private barSuppressed = false;
  readonly height: number;
  /** how far its body reaches, drawn (models/hulls.ts): where the aim looks for it */
  readonly reach: Reach;
  /** how high over its feet what's shown over its head goes (m): over its crown (a boss's stands 1.8 times its
   *  height, and a mark over its height was inside it, hidden by its body) */
  get overHead(): number { return Math.max(this.height, this.reach.crown); }
  aura: Mesh | null = null;
  auraMat: UnlitMaterial | null = null;
  /** its aura's material is every elite's of its colour (`sharedAura`), never disposed with it */
  auraShared = false;
  auraColor: number | null = null;
  bar: Label | null = null;
  /** composed bar parts updated in place as life changes (zero canvas repaints) */
  private barComposed: ComposedBar | null = null;
  private barPaintedLife = -1;
  /** training dummies meter damage instead of losing life */
  meter: DamageMeter | null = null;
  /** a boss sharing its life with another (`EnemyDef.shares`): what of the pair's life hits on it took (the host's) */
  taken = 0;
  /** felled with its partner by the blow that killed it: it pays no spoils (the pair pays once) */
  noSpoils = false;

  constructor(typeId: EnemyId, { wave = 1, hero = false, training = !!G.run?.training, pos, lifeMult = 1, id, name, maxLife, guard = false, standIn, facing }: EnemyOpts) {
    const def = standIn?.def ?? ENEMIES[typeId];
    this.standIn = !!standIn;
    this.type = typeId;
    this.def = def;
    this.hero = hero;
    this.training = training;
    this.ghostly = training && ghostlyTraining();
    this.boss = !!def.boss;
    this.guard = guard && !!def.asGuard;
    const asGuard = this.guard ? def.asGuard! : { life: 1, damage: 1, size: 1 };
    // (a challenge's foes as it makes them: bigger, tougher, quicker, data/challenges.ts)
    const rules = training ? challengeRules() : null;
    this.blowShare = rules?.taken ?? 1;
    this.armour = rules?.armour;
    this.unseen = this.ghostly && !!rules?.unseen;
    this.sight = rules?.sight;
    // (a guard is a lesser body of its kind, scaled down whole: its crowd draws its joints' matrices as placed)
    const size = (hero ? HERO.scale : 1) * asGuard.size * (rules?.size ?? 1);
    this.id = id ?? nextId++;
    this.lifeMult = lifeMult;
    this.name = name ?? (hero ? `${pick(HERO.prefixes)} ${def.name}` : this.guard ? def.asGuard!.name ?? def.name : def.name);
    // (a custom battle's foes as strong as the war table set them, game/warTable.ts; a training foe's blows its own in
    // a live round alone, Foe damage on: off, or the tutorial's sparring shade, they land nothing)
    const might = training ? customTerms() : null;
    const damage = training && trialOf() ? TRIAL.wave.damage : might?.damage ?? 1;
    const live = !!G.run?.training && (G.run.topts?.harm ?? true);
    this.maxLife = maxLife ?? def.life * SCALING.life(wave) * (hero ? HERO.lifeMult : 1) * lifeMult * asGuard.life * (might?.life ?? 1) * (rules?.life ?? 1);
    this.life = this.maxLife;
    this.alive = true;
    this.hitT = 0;
    this.flashAt = -1;
    this.deadT = -1;
    this.damage = training && !live ? 0
      : def.damage * SCALING.damage(wave) * (hero ? HERO.damageMult : 1) * asGuard.damage * damage;
    this.speed = def.speed * SCALING.speed(wave) * rand(0.92, 1.08) * (rules?.speed ?? 1);
    this.radius = def.radius * size;
    this.mass = this.radius * this.radius * (this.boss ? 10 : 1);
    this.score = def.score + (hero ? HERO.score : 0);

    this.pos = pos.clone();
    this.facing = this.targetFacing = facing ?? Math.atan2(-pos.x, -pos.z);
    this.unitSize = size;

    // Unified presentation for all normal + elite wave foes: simulation data only; live rigs come from RigPool,
    // distant/crowd rendering comes from SwarmBank on the page.
    const wantsPooled = !import.meta.env?.FIGHT_SERVER && !standIn && !this.boss && !this.guard && !def.dummy && !this.ghostly && !this.sight && !def.ownsBody;
    const tpl = wantsPooled ? ensureKindTemplate(typeId, def.model) : null;
    if (tpl && tpl.swarmReady) {
      // Patch specializes all rig reads to an owned body (server/patch/roles.ts).
      if (ROOM_FOES) throw Error('Unexpected pooled body in Patch');
      this.pooled = true;
      this.ownModel = null;
      this.ownObj = null;
      this.tplModel = tpl.model;
      this.unitScale = tpl.baseScale * size;
      this.unitLegLen = tpl.legLen * size;
      this.baseGait = gaitRate(this.speed, this.unitLegLen) * (def.gait ?? 2.3) / 2.3;
      this.height = tpl.height * size;
      this.reach = size === 1 ? tpl.reach : {
        top: tpl.reach.top * size,
        out: tpl.reach.out * size,
        crown: tpl.reach.crown * size,
      };
      this.inSwarm = true;
      this.swarmY = -this.height;
      if (hero) {
        this.auraColor = pick(HERO.auraColors);
        this.createBar();
      }
      return;
    }

    this.pooled = false;
    this.tplModel = null;
    const model = standIn?.model ?? buildModel(def.model);
    this.ownModel = model;
    const obj = new Node();
    this.ownObj = obj;
    this.unitScale = (model.root.scale.x || 1) * size;
    if (!import.meta.env?.FIGHT_SERVER) {
      this.unitLegLen = legLength(model) * size;
      this.baseGait = gaitRate(this.speed, this.unitLegLen) * (def.gait ?? 2.3) / 2.3;
    }
    // The rising branch skips updateLooks: set the projection before its first crowd row or draw.
    if (this.ghostly && !def.dummy) {
      this.applyProjection(0);
      model.kit.u.uFrozen.value = this.unseen ? 0 : 0.35;
    }
    this.height = model.height * size;
    obj.name = typeId;   // names show up in the perf report
    obj.add(model.root);
    if (size !== 1) model.root.scale.multiplyScalar(size);
    this.reach = standIn?.reach ?? reachOf(model.root);
    if (!import.meta.env?.FIGHT_SERVER && !standIn) {
      applyShadowDetail(obj);
      joinCrowd(this);
      readyHulls(model.root);
    }
    if (!import.meta.env?.FIGHT_SERVER && (hero || this.boss) && !this.unseen) {
      const c = this.boss ? def.accent ?? 0x9a40ff : pick(HERO.auraColors);
      // (a guard's ring fainter and tighter: the encounter's boss is its main one)
      // (an encounter's bosses, the warded one and its guards: a soft halo, its peak where the ring's band lies, where
      // the ring's hard edges read as geometry: from Victor on #684, "Too much geometry in effects")
      const halo = this.guard || !!def.bossKit?.ward;
      this.auraShared = !this.boss && !this.guard && !halo;
      this.auraMat = this.auraShared ? sharedAura(c) : additive(c, this.guard ? 0.9 : 1.6, 0.8);
      if (halo) this.auraMat.map = haloMap();
      this.aura = new Mesh(halo ? haloGeo : auraGeo, this.auraMat);
      this.aura.userData.reach = halo ? AURA_BAND / HALO_AT : 1;
      this.aura.scale.setScalar(this.radius * (this.guard ? 1.25 : 1.6) * this.aura.userData.reach);
      this.aura.position.y = 0.05;
      obj.add(this.aura);
      this.auraColor = c;
    }
    obj.position.copy(this.pos);
    obj.position.y = -this.height;
    model.root.rotation.y = this.facing;
    G.scene.add(obj);

    // (in the village a dummy's readout shows while the hero is in the training yard alone: from play, "training dummy
    // labels only should be visible when player enters the training area"), never in a room shown over the yard's ground
    // (the stone chamber's cavern: #1130's round 9)
    if (def.dummy) {
      this.meter = new DamageMeter(def.name, () => ({ x: this.pos.x, y: obj.position.y + this.height + 0.3, z: this.pos.z }),
        () => G.mode === 'run' || inVillageYard(G.player.pos.x, G.player.pos.z));
    } else if (!import.meta.env?.FIGHT_SERVER && (!this.boss || this.guard)) this.createBar();
  }

  createBar(): void {
    // (an encounter's guard's bar shows from its rise, its name over it, and isn't hidden behind props: from play,
    // "Bells need a health bar", to see from the main boss how close each is to falling)
    this.bar = anchorLabel(ORDER.bar, () => (this.alive && !this.spawning && !this.barSuppressed && !this.concealed && (this.hero || this.guard || this.life < this.maxLife)
      ? { x: this.pos.x, y: this.worldY + this.height + 0.35, z: this.pos.z } : null), false, !this.guard);
    this.barComposed = null;
  }

  /** The bar's fill updated in place when life changes (static track + scaled fill quad, zero repaints). */
  protected paintBar(): void {
    if (!this.bar) return;
    // Cap simultaneous non-boss swarm HP bar overlay updates during massive AoEs (e.g. Glacial Nova on 500+ foes).
    if (this.inSwarm && !this.boss && !this.hero && !this.guard) {
      if (this.life >= this.maxLife) {
        this.barSuppressed = true;
        return;
      }
      if (swarmBarsThisFrame >= 32) {
        this.barSuppressed = true;
        return;
      }
      this.barSuppressed = false;
      swarmBarsThisFrame++;
    } else {
      this.barSuppressed = false;
    }
    const share = this.life / this.maxLife;
    this.barPaintedLife = this.life;
    if (!this.barComposed) {
      const look = this.guard ? { ...GUARD_BAR, name: this.name, nameStyle: FOE_NAME }
        : this.hero ? { ...HERO_FOE_BAR, name: this.name, nameStyle: FOE_NAME } : FOE_BAR;
      this.barComposed = createBarParts(look, share);
      this.bar.showParts(this.barComposed.parts);
      return;
    }
    updateBarShare(this.barComposed, share);
  }

  // --- actions ---------------------------------------------------------------
  /** Start a timed action; `events` are [fraction of duration, callback]. */
  startAction(name: string, dur: number, events: [number, () => void][] = [], cleanup: (() => void) | null = null): void {
    this.action = { name, dur, t: 0, events: events.map(([at, fn]) => ({ at: at * dur, fn, done: false })), cleanup };
  }

  cancelAction(): void {
    this.action?.cleanup?.();
    this.action = null;
  }

  /** A guest sees only the pose clock. Where the fight runs, check the actual releases still to come. */
  get windingUp(): boolean {
    const a = this.action;
    if (!a) return false;
    if (!this.net) return a.events.some(event => !event.done);
    // The Sentinel's sweep and throw have their own clocks. Waking and ripening are not attacks.
    if (this.def.ai === 'sentinel' && a.name === 'slash') return a.t < SENTINEL.slash.warn;
    if (this.def.ai === 'sentinel' && a.name === 'hurl') return a.t < SENTINEL.hurl.windup;
    return (a.name === 'attack' || a.name === 'throw' || a.name === 'slam') && a.t < a.dur * this.hitShare(a.name);
  }

  /** Dazed for `s` seconds (less for a foe that resists freezing, a boss): it drops what it was doing and stands there,
   *  thinking of nothing, until it comes to. A player's skill dazes through `dazeEnemy` (combat/damage), as it hits. */
  /** Whether its daze is long enough to be a stun, and stars go round over it: checked by a blow for a fifth of a second,
   *  every foe of a pack threw up three at each cut. */
  private stunned(): boolean {
    if (this.dazed > STARRED) this.starred = true;
    else if (this.dazed <= 0) this.starred = false;
    return this.starred;
  }

  private interruptWarnings(hooks?: (() => void)[]): void {
    cancelSlams(this.id);
    if (hooks?.length) for (const drop of hooks.splice(0)) drop();
  }

  daze(s: number, _by?: Player): void {
    if (!this.alive || this.spawning > 0 || this.def.dummy) return;
    this.dazed = Math.max(this.dazed, s * (1 - (this.def.freezeResist || 0)));
    if (!this.net) this.cancelAction();
    this.interruptWarnings(this.dazeHooks);
  }

  /** What it was doing broken off, with no stun (a boss under a Pounce): not one changing its phase, which nothing touches. */
  breakOff(): void {
    if (!this.alive || this.spawning > 0 || this.def.dummy || this.invulnerable) return;
    if (this.action) this.startledAt = G.time;
    if (!this.net && this.action) {
      this.cancelAction();
      // (a moment before the next: one begun on the very next frame, nothing had been broken off)
      this.cd = Math.max(this.cd, 0.8);
    }
    this.interruptWarnings(this.dazeHooks);
  }

  /** when what it was doing was last broken off (`G.time`): its face shows it for `STARTLED` s (models/foeFace.ts) */
  private startledAt = -Infinity;

  /** Knocked round by `angle` (rad) while it is dazed, its back opened to who struck it (the Sword's held side cuts). */
  twist(angle: number): void {
    if (this.dazed > 0) this.twisted = { from: this.facing, by: angle, t: 0 };
  }

  /** Sent `metres` along `way` (its length 1) by a blow, on its feet: a small foe, dazed, walks it off in a few steps, a big one
   *  is shoved that far. */
  stumble(way: XZ, metres: number): void {
    if (!this.alive || this.boss || this.spawning > 0 || this.rooted > 0 || this.frozen > 0 || this.tossed || this.carried) return;
    if ((this.def.heft ?? 1) > 1) {
      this.knock.x += way.x * metres * KNOCK_FADES;
      this.knock.z += way.z * metres * KNOCK_FADES;
    } else if (this.dazed > 0) this.stumbles = new Stumble({ x: way.x, z: way.z }, metres);
  }

  /** Whether a blow can take it off its feet: none too big for it, nothing that isn't a body on two of them. */
  get falls(): boolean {
    return this.alive && !this.boss && !this.guard && !this.standIn && !this.def.dummy && !this.def.ownsBody && this.spawning <= 0;
  }

  /** Knocked flat by a blow going `way` (from the owner: "drop enemies on the ground, and they will get back up"): onto its
   *  back, or its face where the blow came from behind, thinking of nothing till it has got up again. */
  fell(way: XZ): boolean {
    if (!this.falls || this.felled || this.frozen > 0 || this.tossed || this.carried) return false;
    this.stumbles = this.twisted = undefined;
    this.felled = { t: 0, way: way.x * Math.sin(this.facing) + way.z * Math.cos(this.facing) > 0.3 ? -1 : 1 };
    this.lieFor(FALL.stands);
    return true;
  }

  /** A copy its host says is down: put down here too, unless its own game has just seen it get up. */
  fellToo(way: 1 | -1): void {
    if (!this.felled && this.falls && !this.tossed && !this.carried && G.time - this.roseAt > 1) this.felled = { t: 0, way };
  }

  /** Kept from acting for `seconds` as it lies, whatever it resists: up on its feet it's free again. */
  private lieFor(seconds: number): void {
    this.dazed = Math.max(this.dazed, seconds);
    if (!this.net) this.cancelAction();
    this.interruptWarnings(this.dazeHooks);
  }

  /** Its fall and its getting up moved on: in the air as far as its flight has gone, then down with a thud. */
  private stepFelled(dt: number): void {
    const f = this.felled;
    if (!f) return;
    const was = f.t;
    // (laid out by the top of its flight: its fall spread over the whole of it, it sat in the air)
    f.t = this.tossed ? FALL.lands * 0.96 * Math.min(1, FLAT_BY * this.tossed.t / this.tossed.flight) : f.t + dt;
    if (was < FALL.lands && f.t >= FALL.lands) {
      smokePuff({ x: this.pos.x, y: groundHeight(this.pos.x, this.pos.z) + 0.1, z: this.pos.z },
        { count: 4, color: 0x5a5248, alpha: 0.35, size: 0.5, sizeEnd: 1.5, life: 0.7, speed: 1.3 });
    }
    if (f.t < FALL.stands) return;
    this.felled = null;
    this.roseAt = G.time;
  }

  /** seconds left limping on a leg a shot struck, and which (1 its left, -1 its right); and slowed by a shot in the
   *  shoulder or the body (combat/stopping.ts) */
  limp = 0;
  limpSide = 1;
  winded = 0;

  /** Slowed by where a shot struck it. */
  hobble(how: { limp?: number; winded?: number; side?: number }): void {
    if (!this.alive || this.boss || this.spawning > 0 || this.def.dummy) return;
    if (how.limp) { this.limp = Math.max(this.limp, how.limp); this.limpSide = how.side || 1; }
    if (how.winded) this.winded = Math.max(this.winded, how.winded);
  }

  /** How much of its pace is left it: a limp's stride quick over the hurt leg and slow on the good one. */
  private get hobbled(): number {
    if (this.limp > 0) return LIMP.pace * (1 + LIMP.uneven * Math.sin(this.phase) * this.limpSide);
    return this.winded > 0 ? WINDED_PACE : 1;
  }

  /** Rooted by vines for `s` seconds (a player's skill roots through `rootEnemy`, combat/damage): it stands where
   *  it is, still fighting what it can reach. Returns whether it took. */
  root(s: number): boolean {
    if (!this.alive || this.spawning > 0 || this.buried || s <= 0) return false;
    this.rooted = Math.max(this.rooted, s);
    this.vel.set(0, 0, 0);
    this.knock.set(0, 0, 0);
    return true;
  }

  /**
   * It gets out of an attack (entities/evade.ts, the `evade` fx): ducked where it stands (`how` 1), or blinked to
   * (`x`, `z`) (2). A co-op guest's copy blinks from its own game (`own`: as its screen shows the shot) and stays gone
   * until the host's reports have it where it went; the host's word of the same evade, coming back, is passed over.
   */
  evade(how: number, x: number, z: number, own = false): void {
    if (!this.alive) return;
    if (own) this.ownEvade = { at: G.time, how };
    else if (this.net && this.ownEvade.how === how && G.time - this.ownEvade.at < OWN_EVADE_ECHO) return;
    if (how === EVADE_HOW.duck) {
      this.ducked = this.duckFor = this.def.evade?.down ?? 1;
      if (!this.net) this.cancelAction();
      duckLooks(this);
      return;
    }
    vanishLooks(this, this.pos.x, this.pos.z);
    if (this.net) {
      this.goneTo = { x, z };
      this.gone = G.dt;
      this.invulnerable = true;
      return;
    }
    this.cancelAction();
    this.pos.set(x, this.pos.y, z);
    markFoeGridDirty();
    this.vel.set(0, 0, 0);
    this.knock.set(0, 0, 0);
    this.formAgain();
  }

  private formAgain(): void {
    this.forming = BLINK_FORM;
    this.obj.position.x = this.pos.x;
    this.obj.position.z = this.pos.z;
    formLooks(this);
  }

  /** A guest's copy gone in a blink comes back once the host's reports have it where it went. */
  private comeBack(dt: number): void {
    if (!this.goneTo) return;
    this.gone += dt;
    if (!copyBack(this, this.goneTo, this.gone)) return;
    this.goneTo = null;
    this.gone = 0;
    this.invulnerable = false;
    this.formAgain();
  }

  /** Carried before `by`'s charge along `way` (its length 1) for `seconds`, dazed meanwhile (combat/damage
   *  `carryEnemy`), then let go as the charge stops: thrown on ahead, or, an elite or a boss, shoved on. A training
   *  dummy stands its ground. */
  carry(by: Player, way: XZ, seconds: number, move?: Carry['move']): void {
    if (!this.alive || this.def.dummy) return;
    this.felled = null;
    if (move && (this.hero || this.guard || this.boss || this.standIn || (this.def.heft ?? 1) > 1)) return;
    this.carried = { by, way: { x: way.x, z: way.z }, until: G.time + seconds, dash: move ? null : by.dash, move, since: G.time,
      grip: move === 'grip' ? { from: this.pos.clone(), start: G.time, lift: 0 } : undefined };
    this.tossed = null;
    this.knock.set(0, 0, 0);
    this.daze(seconds);
  }

  /** Thrown through the air at `vx`, `vz` and `vy` (m/s), and dazed where it lands (enemyAI's `toss`, played on every
   *  game: a co-op guest's copy rises and falls as the host's reports carry it on). */
  toss(vx: number, vz: number, vy: number, height = 0): void {
    // (a copy its own game carried throws itself as the host does: the host's throw of it comes after)
    if (!this.alive || (this.net && (this.carried || this.ownFor >= 0))) return;
    this.carried = null;
    this.tossed = tossOf(vx, vz, vy, height);
    this.felled = this.falls ? { t: 0, way: 1 } : null;
    this.cancelAction();
  }

  /** Carried before a charge or flying off it: placed by it alone, thinking of nothing. */
  private updateCarried(dt: number, t: number, frozen: boolean): boolean {
    const c = this.carried;
    if (c && !carrying(c)) this.letGo(c);
    else if (c) {
      placeBefore(this.pos, this.radius, c);
      this.keepInWorld();
      this.facing = Math.atan2(c.by.pos.x - this.pos.x, c.by.pos.z - this.pos.z);
    }
    if (this.tossed) this.fly(dt, true);
    this.vel.set(0, 0, 0);
    this.stepPhase(dt);
    this.updateBody(dt, t, 0);
    return this.updateLooks(dt, t, frozen);
  }

  /**
   * A copy its own hero's charge swept up, placed by its own game as it shows the hit (the host's reports come as
   * late as they do: by them it rode the charge inside him): carried, thrown on as the host throws it (an elite or a
   * boss held where it was let go), and held where it landed until the reports have it there too, then eased onto
   * them (`handOff`, `HAND_OFF`). Whether it placed it this frame.
   */
  private placedOwn(dt: number): boolean {
    const c = this.carried;
    if (c && carrying(c)) {
      placeBefore(this.pos, this.radius, c);
      return true;
    }
    if (c) {
      this.carried = null;
      this.ownFor = 0;
      const { vx, vz, vy } = throwOf(this.pos, this.radius, c, this.id);
      if (!this.hero && !this.boss) {
        this.tossed = tossOf(vx, vz, vy, this.hoist(c));
        this.felled = this.falls ? { t: 0, way: 1 } : null;
      }
    }
    if (this.ownFor < 0) return false;
    this.ownFor += dt;
    if (this.tossed) {
      this.fly(dt, true);
      return true;
    }
    const n = this.net!;
    if (Math.hypot(n.x - this.pos.x, n.z - this.pos.z) > HAND_OFF.near && this.ownFor < HAND_OFF.longest) return true;
    this.ownFor = -1;
    this.handOff = true;
    return true;
  }

  /** Let go of as its charge stops: thrown on ahead (on every game), or, an elite or a boss, shoved on and dazed. */
  private letGo(c: Carry): void {
    this.carried = null;
    if (this.hero || this.boss) {
      this.knock.set(c.way.x * CARRY.shove, 0, c.way.z * CARRY.shove);
      this.daze(CARRY.daze);
      return;
    }
    const { vx, vz, vy } = throwOf(this.pos, this.radius, c, this.id);
    fx('toss', this.id, vx, vz, vy, this.hoist(c));
  }

  /** How high what carries it has it off the ground (m): one too heavy or too stiff to be scooped up is driven along it. */
  private hoist(c: Carry): number {
    return c.grip || (this.falls && !this.hero && (this.def.heft ?? 1) <= 1) ? hoistOf(this.pos, this.radius, c, this.id) : 0;
  }

  /** On through the air by `dt` (along the ground too where it `moves`: a guest's copy is carried on by the host's
   *  reports), and as it lands, dazed and skidding on. */
  private fly(dt: number, moves: boolean): void {
    const f = this.tossed!;
    if (moves) {
      this.pos.x += f.vx * dt;
      this.pos.z += f.vz * dt;
      this.keepInWorld();
      // (it falls on its back, so its back comes round to the way it flies: struck aside, one went left with its head to the right
      // and looked thrown the other way)
      if (this.felled) this.facing = angleDamp(this.facing, Math.atan2(-f.vx, -f.vz), TURNS_ALOFT, dt);
    }
    if (!flown(f, dt)) return;
    this.tossed = null;
    if (!moves) return;
    this.knock.set(f.vx * CARRY.skid, 0, f.vz * CARRY.skid);
    if (this.felled) this.lieFor(FALL.stands - this.felled.t);
    else this.daze(CARRY.daze);
  }

  tickAction(dt: number): void {
    const a = this.action;
    if (!a) return;
    a.t += dt;
    for (const ev of a.events) if (!ev.done && a.t >= ev.at) { ev.done = true; ev.fn(); if (!this.alive) return; }
    if (this.action === a && a.t >= a.dur) this.action = null;
  }

  // --- helpers used by AI ----------------------------------------------------------
  /** Where the target is, from here (the AI only runs while it has one). */
  toPlayer(): { dx: number; dz: number; dist: number } {
    const p = this.target?.pos ?? this.pos;
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
    return { dx, dz, dist: Math.hypot(dx, dz) };
  }

  /** Whether `by`'s shot (none: no hero's known) strikes it: any does a foe (a rival, only the other side's). */
  struckBy(_by?: Player): boolean { return true; }

  /** A deliberate target for this attacker. A partner can be caught in friendly
   *  fire without being one, and practice opponents have their own side. */
  foeOf(_by?: Player): boolean { return !this.ally; }

  /** Whether it stands in for a partner in a co-op run (friendly fire, game/friendlyFire.ts): his own hero's skills
   *  meet it, but nothing counts it, aims at it or goes round it as a foe */
  get ally(): boolean { return false; }

  faceTo(x: number, z: number): void { this.targetFacing = Math.atan2(x - this.pos.x, z - this.pos.z); }

  inFront(x: number, z: number, arc = 1.2): boolean {
    const a = Math.atan2(x - this.pos.x, z - this.pos.z);
    const d = Math.abs(((a - this.facing + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI);
    return d < arc;
  }

  /** Kept in the world's walls and off its props: never while the hero is in a house's room, whose walls and furniture
   *  they are then while the lobby's foes stand in the village's frame (kept in them, the yard's dummies were shoved
   *  into the room's corner, by the fountain, and left there: `lab houses`). */
  private keepInWorld(): void {
    // (but the trial's foes, which stand in the stone chamber's own walls: game/trialFight.ts)
    if (G.arena.room && !trialFoe(this)) return;
    // (a big one breaks the breakable props it walks into, before it's kept off them: from the owner, "Big enemies
    // should break it by simply walking over it")
    trampleProps(this.pos.x, this.pos.z, this.radius);
    resolveWorld(this.pos, this.radius);
  }

  /** Shared status-timer and AI steering tick used by both Bulwark WASM and fallback JS integration. */
  private tickTimers(dt: number): { frozen: boolean; dazed: boolean; rooted: boolean } {
    this.hitT = Math.max(0, this.hitT - dt * 4);
    this.chill = Math.max(0, this.chill - dt);
    this.burning = Math.max(0, this.burning - dt);
    const frozen = this.frozen > 0, dazed = this.dazed > 0, rooted = this.rooted > 0;
    if (frozen) this.frozen = Math.max(0, this.frozen - dt);
    if (dazed) this.dazed = Math.max(0, this.dazed - dt);
    if (rooted) this.rooted = Math.max(0, this.rooted - dt);
    this.ducked = Math.max(0, this.ducked - dt);
    this.forming = Math.max(0, this.forming - dt);
    this.weak = Math.max(0, this.weak - dt);
    this.limp = Math.max(0, this.limp - dt);
    this.winded = Math.max(0, this.winded - dt);
    if (!frozen) this.stepFelled(dt);
    else if (this.felled && !this.net) this.dazed = Math.max(this.dazed, FALL.stands - this.felled.t);
    this.desired.set(0, 0, 0);
    if (!dazed || frozen || rooted) this.stumbles = undefined;
    const stumbles = this.stumbles;
    if (stumbles) {
      this.desired.set(stumbles.way.x * stumbles.speed, 0, stumbles.way.z * stumbles.speed);
      stumbles.step(dt);
      if (stumbles.over) this.stumbles = undefined;
    }
    if (!dazed) this.twisted = undefined;
    const twisted = this.twisted;
    // (it staggers off the blow first and comes round over it: turned at once, it flipped in five frames)
    if (twisted) twisted.t += dt;
    this.targetFacing = twisted ? twisted.from + twisted.by * smooth(clamp((twisted.t - TWIST.after) / (TWIST.over * Math.max(1, Math.abs(twisted.by) / TWIST.far)), 0, 1)) : this.facing;
    return { frozen, dazed, rooted };
  }

  private tickAi(dt: number, t: number, frozen: boolean, dazed: boolean, allowWasmFlow: boolean): void {
    if (this.lure && (this.lure.until <= t || !lures.includes(this.lure))) this.lure = null;
    if (frozen || dazed || this.ducked > 0) return;
    // (a Versus mob player's foe: driven by his controls, its own AI's attacks as he holds attack, entities/possessed.ts)
    if (drive(this, dt)) { this.tickAction(dt); this.cd -= dt; return; }
    if (!this.pickTarget()) return;
    if (allowWasmFlow && this.pooled && !this.action && !this.lure && this.target !== null) {
      const ai = this.def.ai;
      if (ai === 'melee' || ai === 'slam') {
        // Respect throw range (Cinder Brute 7-16 m, Barkhide Hulk 6-15 m) so slam throwers always run full AI in range.
        // In dense swarms (>=120 foes), melee AI skips JS flanking anyway and purely calls chase(), so let Rust
        // SwarmCore steer all foes outside melee engagement reach (~3.2 m) instead of falling back to JS navTarget.
        const dense = G.enemies.length >= 120;
        const meleeReach = this.def.range + this.target.radius + (dense ? 1.0 : 2.0);
        const minRange = (this.def.throws && (!dense || this.cd <= dt))
          ? Math.max(16.5, meleeReach)
          : dense ? meleeReach : Math.max(12.0, meleeReach);
        const dx = this.target.pos.x - this.pos.x;
        const dz = this.target.pos.z - this.pos.z;
        if (dx * dx + dz * dz > minRange * minRange && (isSwarmCoreFrameActive() ? chooseCoreFlow(this) : wasmFlowMatches(this))) {
          // Let Rust WASM steer directly from the matching O(1) flow field when outside engagement / throw reach.
          this.wasmFlowSteer = true;
          this.desired.copy(this.vel);
          this.faceTo(this.target.pos.x, this.target.pos.z);
          this.tickAction(dt);
          this.cd -= dt;
          return;
        }
      }
    }
    if (this.lure && !this.def.ignoresLures) {
      lured(this, this.lure);
    } else {
      AI[this.def.ai](this, dt);
    }
    this.tickAction(dt);
    this.cd -= dt;
  }

  /** Phase 1 of the Rust WASM SoA tick: timers + AI decisions only (movement/collision/separation runs in WASM).
   *  Returns `'wasm'` if this foe should be finished after the WASM step, `'done'` if already finished, or `'remove'` if dead. */
  updatePreWasm(
    dt: number,
    coreFast = false,
  ): 'wasm' | 'done' | 'remove' {
    const t = G.time;
    this.wasmFlowSteer = false;
    this.swarmFastPath = false;
    if (this.deadT >= 0) return this.updateDeath(dt) ? 'done' : 'remove';
    if (this.standIn || this.boss || this.guard || this.spawning > 0 || this.net || this.carried || this.tossed || possessed(this)) {
      return this.update(dt) ? 'done' : 'remove';
    }
    // Zero-overhead fast path for healthy distant flow-steered swarming foes: Rust handles flow steering, target yaw,
    // integration, separation, ground-Y damp, frustum culling, and direct GPU instance packing in one pass.
    if (
      coreFast && this.pooled && !this.rig && !this.action && !this.lure && !this.def.evade
      && this.hitT === 0 && this.chill === 0 && this.burning === 0 && this.frozen === 0
      && this.dazed === 0 && this.rooted === 0 && this.ducked === 0 && this.forming === 0
      && this.weak === 0 && this.limp === 0 && this.winded === 0 && this.fxFrozen < 0.001 && this.fxChar === 0 && this.fxDissolve === 0
      && (this.def.ai === 'melee' || this.def.ai === 'slam')
    ) {
      const target = (this.target && this.target.active && G.players.length <= 1) ? this.target : this.pickTarget();
      if (target) {
        const dense = G.enemies.length >= 120;
        const meleeRange = this.def.range + target.radius + (dense ? 1.0 : 2.0);
        // Keep 12 m for `melee` AI on small waves so JS flanking seek stays identical; past 120 foes `CORE_AI.melee`
        // skips flanking and purely calls chase(), so dense swarms stay on SwarmCore down to melee engagement reach.
        const minRange = (this.def.throws && this.cd <= dt)
          ? Math.max(16.5, meleeRange)
          : dense ? meleeRange : (this.def.ai === 'melee' ? Math.max(12.0, meleeRange) : Math.max(8.0, meleeRange));
        const dx = target.pos.x - this.pos.x;
        const dz = target.pos.z - this.pos.z;
        if (dx * dx + dz * dz > minRange * minRange && chooseCoreFlow(this)) {
          this.wasmFlowSteer = true;
          this.swarmFastPath = true;
          this.cd -= dt;
          return 'wasm';
        }
      }
    }
    const { frozen, dazed } = this.tickTimers(dt);
    const pace = this.hobbled;
    this.tickAi(dt, t, frozen, dazed, pace === 1);
    // (the core slows a chilled one itself, to 0.6)
    if (pace !== 1) this.desired.multiplyScalar(this.chill > 0 ? Math.min(1, pace / 0.6) : pace);
    return 'wasm';
  }

  /** Phase 3 of the Rust WASM SoA tick: animate/pack GPU swarm instance + updateLooks after WASM moved & separated. */
  updatePostWasm(dt: number, coreActive = false): void {
    const t = G.time;
    const of = this.swarmOutFlags;
    if (coreActive && this.pooled && !this.rig && !this.corpse && this.alive && this.deadT < 0 && this.spawning <= 0 && !this.tossed) {
      const packed = (of & SC_OUT_PACKED) !== 0;
      const inFrustum = (of & SC_OUT_IN_VIEW) !== 0;
      if (packed || !inFrustum) {
        this.inSwarm = true;
        if (this.radius >= TRAMPLES_FROM && !G.arena.room) trampleProps(this.pos.x, this.pos.z, this.radius);
        if (inFrustum && this.hero && this.auraColor !== null) {
          pushSwarmAura(this.pos.x, this.swarmY, this.pos.z, this.radius, t + this.phase, this.auraColor, 0.5 + Math.sin(t * 4) * 0.2);
        }
        if (!this.swarmFastPath || this.hero || this.life < this.maxLife) {
          const frozen = this.frozen > 0;
          if (!frozen) this.frozenAt = t;
          this.updateLooks(dt, t, frozen);
        }
        return;
      }
    }
    const frozen = this.frozen > 0;
    if (this.radius >= TRAMPLES_FROM && !G.arena.room) {
      trampleProps(this.pos.x, this.pos.z, this.radius);
    }
    this.updateBody(frozen && !this.meter ? 0 : dt, frozen ? this.frozenAt : t);
    if (!frozen) this.frozenAt = t;
    this.updateLooks(dt, t, frozen);
  }

  // --- update ------------------------------------------------------------------
  /** Fallback JS simulation step (used for bespoke non-WASM states, co-op guests, training/rooms, and headless Node). */
  update(dt: number): boolean {
    const t = G.time;
    if (this.deadT >= 0) return this.updateDeath(dt);

    if (this.spawning > 0) {
      this.spawning = Math.max(0, this.spawning - dt);
      const k = 1 - this.spawning / RISE_TIME;
      const riseY = -this.height * (1 - k) ** 2;
      if (this.pooled && !this.rig) {
        this.swarmY = riseY;
      } else {
        this.obj.position.y = riseY;
      }
      if (!import.meta.env?.FIGHT_SERVER && G.enemies.length < 150 && Math.random() < 0.6) particles.glow.spawn({
        x: this.pos.x + rand(-0.6, 0.6), y: 0.1, z: this.pos.z + rand(-0.6, 0.6), vy: rand(1, 3),
        life: 0.6, size: 0.4, sizeEnd: 0.05, color: col(0xb050ff, 2.5), colorEnd: col(0x400080, 0.5),
      });
      if (this.spawning === 0) this.invulnerable = false;
      this.updateBody(dt, t, 0);
      return true;
    }

    const { frozen, dazed, rooted } = this.tickTimers(dt);
    if (this.net) return this.updateCopy(dt, t, frozen);
    if (this.carried || this.tossed) return this.updateCarried(dt, t, frozen);
    this.tickAi(dt, t, frozen, dazed, false);

    const slow = Math.min(this.chill > 0 ? 0.6 : 1, this.hobbled);
    const accel = frozen ? 0 : 10;
    this.vel.x = damp(this.vel.x, this.desired.x * slow, accel, dt);
    this.vel.z = damp(this.vel.z, this.desired.z * slow, accel, dt);
    if (frozen) this.vel.set(0, 0, 0);
    // (vines hold its feet: nothing it does and no blow moves it)
    if (rooted) { this.vel.set(0, 0, 0); this.knock.set(0, 0, 0); }
    this.pos.x += (this.vel.x + this.knock.x) * dt;
    this.pos.z += (this.vel.z + this.knock.z) * dt;
    this.knock.multiplyScalar(Math.exp(-dt * KNOCK_FADES));
    this.keepInWorld();

    if (!frozen) this.facing = this.def.turn ? turnAtMost(this.facing, this.targetFacing, this.def.turn * dt) : angleDamp(this.facing, this.targetFacing, this.action ? 6 : 9, dt);
    this.stepPhase(dt);
    // Frozen enemies hold their pose. A practice dummy's mechanical spring still moves.
    this.updateBody(frozen && !this.meter ? 0 : dt, frozen ? this.frozenAt : t);
    if (!frozen) this.frozenAt = t;
    return this.updateLooks(dt, t, frozen);
  }

  /** Go for the nearest player in the fight, switching only to one clearly nearer (no dithering between two). */
  private pickTarget(): Player | null {
    const t = this.target, near = nearestPlayer(this.pos.x, this.pos.z);
    const d = (p: Player) => Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z);
    if (!t || !t.active || (near && near !== t && d(near) < d(t) * 0.7)) this.target = near;
    return this.target;
  }

  /**
   * A co-op guest's copy: it is where the host's reports have it at the moment shown (read between
   * them, net/timeline), plays the action the host reports, and never thinks for itself.
   */
  private updateCopy(dt: number, t: number, frozen: boolean): boolean {
    const n = this.net!;
    if (!this.placedOwn(dt)) {
      this.pos.x = n.x;
      this.pos.z = n.z;
    }
    this.comeBack(dt);
    // (thrown by the host, as its `toss` tells every game: risen and fallen here, carried on by its reports)
    if (this.tossed && this.ownFor < 0) this.fly(dt, false);
    this.vel.set(n.vx, 0, n.vz);
    // (one its own hero threw flies turned as this game has it, till the reports have it there too)
    if (this.ownFor < 0) this.facing = this.twistedOwn(n.f);
    const a = this.action;
    if (a) { a.t += dt; if (a.t >= a.dur) this.action = null; }
    this.stepPhase(dt);
    this.updateBody(frozen ? 0 : dt, frozen ? this.frozenAt : t);
    if (!frozen) this.frozenAt = t;
    return this.updateLooks(dt, t, frozen);
  }

  /** A copy's facing, `told` by the host: one its own hero has turned (`twist`) comes round at once, and is held there till the
   *  host's reports have it so too. (By the reports alone it turned half a second late, his hand long off it: `lab coop --scenarios turnabout`.) */
  private twistedOwn(told: number): number {
    const own = this.twisted;
    if (!own) return told;
    const off = told - own.from - own.by;
    if (Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > TWIST.met) return this.targetFacing;
    this.twisted = undefined;
    return told;
  }

  /** Projection uniforms are shared by the initial spawn and the later combat updates. */
  private applyProjection(dt: number): void {
    const u = this.model.kit.u;
    if (this.unseen) {
      // Reverse from the current coverage if another hit lands mid-fade. Keep dissolve free for blinks and death.
      const reveal = !this.alive || this.revealedShooter || G.time < this.damageRevealUntil;
      this.revealProgress = reveal ? Math.min(1, this.revealProgress + dt / CLOAK_FADE.appear)
        : Math.max(0, this.revealProgress - dt / CLOAK_FADE.vanish);
      const shown = smooth(this.revealProgress);
      u.uShine.value = shown - 1;
      if (this.bar) this.bar.alpha = shown;
      return;
    }
    u.uDissolve.value = Math.max(0.28, u.uDissolve.value);
    u.uEdge.value.set(0x67edff).multiplyScalar(0.18);
  }

  private updateLooks(dt: number, t: number, frozen: boolean): boolean {
    if (this.unseen || this.sight !== undefined) this.updateShotReveal(dt);
    if (import.meta.env?.FIGHT_SERVER) {
      // Concealment affects targeting, and a boss may still advance an attack.
      if (this.unseen) this.applyProjection(dt);
      if (this.def.bossKit && dt > 0) bossFrame(this, dt);
      return true;
    }
    if (this.pooled && !this.rig) {
      // Pure data-only ECS swarm looks: zero kit.u uniform writes, lazy HP bar only when damaged inside 32-bar cap.
      if (this.def.evade) this.fxDissolve = this.goneTo ? 1 : this.forming / BLINK_FORM;
      this.fxFrozen = damp(this.fxFrozen, frozen ? 1 : this.chill > 0 ? 0.35 : 0, 10, dt);
      if (this.burning > 0 && dt > 0) {
        this.fxChar = Math.min(1, this.fxChar + dt * 0.8);
        burnFlames(this, dt, t, G.enemies.length >= 150);
      }
      if (!this.felled && this.stunned() && G.enemies.length < 150) dazedStars(this.pos.x, this.swarmY + this.overHead + 0.25, this.pos.z, t, this.dazed);
      if (this.hero) {
        if (!this.bar) this.createBar();
        if (this.bar && (!this.barComposed || this.life !== this.barPaintedLife)) this.paintBar();
      } else if (this.life < this.maxLife) {
        if (!this.bar && swarmBarsThisFrame < 32) this.createBar();
        if (this.bar) this.paintBar();
      }
      return true;
    }
    const projection = this.ghostly && this.type !== 'dummy';
    if (this.def.evade) this.model.kit.u.uDissolve.value = this.goneTo ? 1 : this.forming / BLINK_FORM;
    if (projection) this.applyProjection(dt);
    this.model.kit.u.uFrozen.value = damp(this.model.kit.u.uFrozen.value, frozen ? 1 : projection ? (this.unseen ? 0 : 0.35) : this.chill > 0 ? 0.35 : 0, 10, dt);
    this.model.kit.u.uHit.value = this.shownHit;
    this.fxFrozen = this.model.kit.u.uFrozen.value;
    this.fxDissolve = this.model.kit.u.uDissolve.value;
    this.fxChar = this.model.kit.u.uChar.value;
    if (this.burning > 0 && dt > 0) burnFlames(this, dt, t);
    if (!this.felled && this.stunned()) dazedStars(this.pos.x, this.obj.position.y + this.overHead + 0.25, this.pos.z, t, this.dazed);
    // Pooled foes skip createBar() at spawn; create it lazily if promoted to a live rig before taking damage.
    if (!this.bar && !this.def.dummy && (!this.boss || this.guard) && (this.hero || this.guard || this.life < this.maxLife)) {
      this.createBar();
    }
    this.paintBar();
    this.meter?.update();
    if (this.aura && this.auraMat) { this.aura.rotation.y += dt; this.auraMat.opacity = (0.5 + Math.sin(t * 4) * 0.2) * (this.guard ? 0.45 : 1); }
    weakLooks(this);
    if (this.def.bossKit && dt > 0) bossFrame(this, dt);
    return true;
  }

  /** The walk cycle moved on by the frame (setting off from standing, it starts with the first stride: `LegIK.setOff`). */
  private stepPhase(dt: number): void {
    if (import.meta.env?.FIGHT_SERVER) return;
    const speedSq = this.vel.x * this.vel.x + this.vel.z * this.vel.z;
    if (speedSq < 1e-8) return;
    const speed = Math.sqrt(speedSq);
    const legs = this.inSwarm || !this.hasRig ? undefined
      : this.crowdBodyRef() ?? (this.model.joints?.root.userData.legs as LegIK | undefined);
    // A human rig can jog at a pace where the other foes still walk. Time its stride by the same changeover as its feet.
    const change = legs && 'runner' in legs ? legs.runner : undefined;
    const gait = speed * gaitRate(speed, this.unitLegLen, change) * (this.def.gait ?? 2.3) / 2.3;
    this.phase = (legs?.setOff(this.phase) ?? this.phase) + dt * gait * (legs?.cadence ?? 1);
  }

  private crowdBodyRef(): CrowdBody | null | undefined {
    return this.rig ? this.rig.posedBy : this.posedBy;
  }

  /** Height changes are gameplay. Throws, lifts and ducking change the target even without a skeleton. */
  private placeBody(ground: number, dip = 0): void {
    let py = this.obj.position.y;
    if (this.tossed) py = ground + this.tossed.y;
    else if (this.carried) py = ground + this.hoist(this.carried);
    else if (!this.spawning) {
      // (ducked, drawn down into the ground but for its top: entities/evade.ts)
      py = damp(py + this.sunk + this.dipped, ground, 12, G.dt);
      this.sunk = duckDepth(this.ducked, this.duckFor) * Math.max(0, this.height - (this.def.evade?.top ?? this.height));
      this.dipped = dip;
      py -= this.sunk + dip;
    }
    // Single .set() write triggers one dirtyWorld traversal on the rig subtree instead of three/four.
    this.obj.position.set(this.pos.x, py, this.pos.z);
  }

  private updateBody(dt: number, t: number, move?: number): void {
    if (import.meta.env?.FIGHT_SERVER) {
      this.placeBody(groundHeight(this.pos.x, this.pos.z));
      this.model.root.rotation.y = this.facing;
      return;
    }
    this.animate(dt, t, move ?? Math.min(1, Math.hypot(this.vel.x, this.vel.z) / Math.max(this.speed, 1e-3)));
  }

  animate(dt: number, t: number, move: number): void {
    if (import.meta.env?.FIGHT_SERVER) throw Error('Enemy animation in a fight worker');
    const cam = G.camera.position;
    const ground = groundHeight(this.pos.x, this.pos.z);
    const curY = this.inSwarm || !this.hasRig ? this.swarmY : this.obj.position.y;
    const camDist = Math.hypot(cam.x - this.pos.x, cam.y - curY, cam.z - this.pos.z);

    if (this.pooled) {
      const wantsLive = this.corpse !== null || (!this.spawning && this.alive && this.deadT < 0 && (
        isFeaturedLive(this.id) || G.time < this.warnedUntil + 0.14 || (this.response && G.time < this.response.until)
        || !!this.carried || !!this.tossed || !!this.felled || !!this.goneTo || this.forming > 0 || this.ducked > 0 || this.limp > 0
      ));
      if (!wantsLive || !this.ensureRig()) {
        if (this.rig) {
          this.swarmY = this.rig.obj.position.y;
          this.dropRig();
        }
        this.inSwarm = true;
        if (!this.spawning) {
          this.swarmY = damp(this.swarmY, ground, 12, G.dt);
        }
        if (!inView(this.pos.x, this.swarmY + this.height * 0.5, this.pos.z, Math.max(this.height, this.hero ? this.radius * 1.7 : 0))) return;
        const actionKind = this.action
          ? (this.action.name === 'attack' ? 1 : this.action.name === 'slam' ? 2 : this.action.name === 'throw' ? 3 : 0)
          : 0;
        const attackT = actionKind > 0 && this.action
          ? Math.min(1, this.action.t / Math.max(0.01, this.action.dur))
          : -1;
        pushSwarmFoe(
          this.type,
          this.pos.x,
          this.swarmY,
          this.pos.z,
          this.facing,
          this.unitScale,
          this.phase,
          move,
          attackT,
          t,
          this.fxDissolve,
          this.fxFrozen,
          this.fxChar,
          this.shownHit,
          actionKind,
          this.id,
        );
        if (this.hero && this.auraColor !== null && this.alive) {
          pushSwarmAura(this.pos.x, this.swarmY, this.pos.z, this.radius, t + this.phase, this.auraColor, 0.5 + Math.sin(t * 4) * 0.2);
        }
        return;
      }
      // Borrowed live pooled rig: fall through to standard live LegIK + pose_crowd path.
    }

    // (limping, it drops as the hurt leg bears it: eased, so it comes on and goes off without a jump)
    this.limping = damp(this.limping, this.limp > 0 && !this.felled ? Math.min(1, move * 2) : 0, 8, dt);
    this.placeBody(ground, this.limping * Math.max(0, Math.sin(this.phase) * this.limpSide) * LIMP.dips * this.height);
    if (this.rig) {
      this.swarmY = this.rig.obj.position.y;
      if (this.pooled && this.hero && this.auraColor !== null && this.alive
        && inView(this.pos.x, this.swarmY + 0.05, this.pos.z, this.radius * 1.7)) {
        pushSwarmAura(this.pos.x, this.swarmY, this.pos.z, this.radius, t + this.phase, this.auraColor, 0.5 + Math.sin(t * 4) * 0.2);
      }
    }
    // (thrown, tipped back about its own side as it flies: turned first, then tipped)
    const age = G.time - this.interruptionAt;
    const giving = this.response && G.time < this.response.until && !this.tossed && !this.felled && !this.frozen && this.alive
      ? this.response.sample(G.time, this.facing) : undefined;
    const recoil = giving?.recoil ?? 0;
    const warned = G.time < this.warnedUntil && !this.dazed && !this.frozen && this.alive;
    this.brace = damp(this.brace, warned ? (this.action ? 0.48 : 1) : 0, warned ? 19 : 27, dt);
    const twist = giving?.twist ?? 0, crush = giving?.crush ?? 0, back = giving?.back ?? 0;
    const load = giving?.load ?? 0, trail = giving?.trail ?? 0, catchStep = giving?.catchStep ?? 0;
    const lean = this.stumbles?.lean ?? 0, sin = Math.sin(this.facing), cos = Math.cos(this.facing);
    const leanOn = lean && lean * (this.stumbles!.way.x * sin + this.stumbles!.way.z * cos);
    const leanAside = lean && lean * (this.stumbles!.way.x * cos - this.stumbles!.way.z * sin);
    // (each carried its own way round: three square to him with their arms out were a chorus line)
    const fold = Math.min(1, this.folded / CARRY.folded), sprawl = this.felled && sprawlOf(this.id, this.felled.t, this.tossed ? this.tossed.t / this.tossed.flight : 0);
    // (and jolted by his strides, each on its own beat: held in one pose all the way they were statues on a cart)
    const jolt = this.carried && !this.carried.move ? Math.sin(G.time * CARRY.beat + this.id * 2.4) * CARRY.jolts : 0;
    const foldTurn = fold && (CARRY.turns * ownShare(this.id, 3) + CARRY.faces * this.aside + jolt) * fold;
    // (bent in over him from the side it rides on: rolled either way, one hung out clear of him as if towed)
    const foldRoll = fold && (CARRY.rolls * ownShare(this.id, 4) - CARRY.bends * this.aside + jolt * 0.6) * fold;
    // (driven before a charge it's bent back off its feet: they stood upright round him, as if he jogged among them. Thrown on from
    // there it flies as it was bent: its throw's own tip starts at none, and it stood bolt upright as the charge struck home)
    // (one that can fall is folded over what drives it, as it is in the first moment of a fall, and falls on from there)
    const rammed = !!this.carried && (!this.carried.move || this.carried.move === 'blast') && this.alive, folds = rammed && this.falls;
    if (rammed) {
      const { by, way } = this.carried!, across = (this.pos.x - by.pos.x) * way.z - (this.pos.z - by.pos.z) * way.x;
      this.aside = Math.max(-1, Math.min(1, across / (by.radius + this.radius)));
    }
    if (folds) this.folded = Math.min(CARRY.folded + CARRY.uneven * ownShare(this.id, 2), this.folded + dt * 3.2);
    else if (!this.felled || this.felled.t > this.folded) this.folded = Math.max(0, this.folded - dt * 1.1);
    this.driven = damp(this.driven, rammed ? -(folds ? CARRY.leans : CARRY.driven) : 0, this.tossed ? 7 : 18, dt);
    const model = this.model;
    model.root.rotation.set(this.tossed && !this.felled ? Math.max(-CARRY.tilt, tipOf(this.tossed) + this.driven) : -0.095 * back + 0.18 * crush + leanOn + this.driven,
      this.facing + (sprawl?.turn ?? 0) + foldTurn, 0.105 * twist + this.limping * this.limpSide * LIMP.leans * (Math.max(0, Math.sin(this.phase) * this.limpSide) - 0.35) - leanAside + (sprawl?.roll ?? 0) + foldRoll, 'YXZ');
    // (from afar its body drawn from fewer triangles, as a hero's: models/farDetail.ts)
    crowdFar(this.rig ? this.rig.crowdBody : this, camDist);
    // the leg IK only where its feet are seen: in view and (on Low) near the player
    const legs = model.joints?.root.userData.legs as LegIK | undefined;
    const q = QUALITY[qualityLevel()];
    if (legs || q.poseEvery > 1) {
      const h = this.height, me = G.player, range = q.ikRange;
      this.seenNear = inView(this.pos.x, this.obj.position.y + h * 0.5, this.pos.z, h)
        && (range === Infinity || !me || (me.pos.x - this.pos.x) ** 2 + (me.pos.z - this.pos.z) ** 2 < range * range);
      if (legs) legs.active = this.seenNear;
    }
    // (Very low: a living foe out of view or past the IK's range posed one frame in `poseEvery`, the time between given
    // to that one; its place and facing above every frame. Its turn counted from its own, so the foes take turns)
    this.poseOwed += dt;
    if (q.poseEvery > 1 && this.alive && !this.tossed && !this.spawning && !this.seenNear && ++this.poseTurn % q.poseEvery) return;
    if (!FOE_POSES.on && !this.boss && this.alive) return;
    if (CROWD_POSE_BUDGET.on && G.enemies.length >= CROWD_POSE_BUDGET.from && this.alive && !this.boss
      && !this.tossed && !this.spawning && this.deadT < 0 && camDist > CROWD_POSE_BUDGET.near && this.posedBy) {
      const step = 1 / CROWD_POSE_BUDGET.hz;
      this.poseCadence += dt;
      if (this.poseCadence < step) return;
      this.poseCadence = Math.min(this.poseCadence - step, step);
    } else {
      this.poseCadence = 1 / CROWD_POSE_BUDGET.hz;
    }
    dt = this.poseOwed;
    this.poseOwed = 0;
    const st: AnimState = {
      t, dt, phase: this.phase, move,
      // (from the data, so a co-op guest's copy has it too)
      action: this.action ? { name: this.action.name, t: Math.min(1, this.action.t / this.action.dur), hit: this.hitShare(this.action.name) }
        : this.interrupted && recoil && age < 0.18 ? this.interrupted : null,
      attackWeight: !this.action && this.interrupted && age < 0.18 ? 1 - smooth(age / 0.18) : 1,
      hit: giving ? 0 : this.hitT, recoil, twist, crush, back, brace: this.brace, load, trail, catchStep,
      felled: this.folded && (!this.felled || this.felled.way > 0) ? Math.max(this.felled?.t ?? 0, this.folded) : this.felled?.t ?? -1,
      felledWay: this.felled && this.felled.way < 0 ? -1 : 1 + fold,
      dead: this.deadT >= 0 ? Math.min(1, this.deadT / 0.8) : -1, boss: bossLook(this),
      kindle: this.brain.kindle,
      shock: Math.max(0, 1 - (t - this.startledAt) / STARTLED), stunned: Math.min(1, this.dazed / 0.25),
    };
    const body = ROOM_FOES ? null : this.crowdBody();
    if (body) {
      // (its look at its target is its program's last lines: `lookAt` in models/pose/humanoid.ts)
      const inputs = body.inputs;
      writePoseInputs(st, inputs);
      const target = this.model.joints && !this.def.dummy ? this.lookTarget() : null;
      writeLookInputs(inputs, this.model.root.scale.x, _lookFrom, this.facing, target);
      body.pose(this.seenNear);
      this.model.look!(st, body.outputs);
      return;
    }
    model.animate(st);
    this.lookAtTarget(dt, model);
  }

  /** Its body in the engine's crowd, joined as it's first posed in the engine (none: posed in script). */
  private crowdBody(): CrowdBody | null {
    if (this.rig) {
      if (this.rig.posedBy !== undefined) return this.rig.posedBy;
      const joined = joinPoseCrowd(this.rig.model, this.type);
      if (joined === 'later') return null;
      this.rig.posedBy = joined;
      return joined;
    }
    if (this.posedBy !== undefined) return this.posedBy;
    const joined = joinPoseCrowd(this.model, this.type);
    if (joined === 'later') return null;
    this.posedBy = joined;
    return joined;
  }

  /** Its body let go by the engine's crowd: posed in script from here (its ragdoll's, its last pose as it stands). */
  private leavePoseCrowd(): void {
    if (this.rig) {
      this.rig.posedBy?.drop();
      this.rig.posedBy = null;
      return;
    }
    if (this.pooled) return;
    this.posedBy?.drop();
    this.posedBy = null;
  }

  /** the head follows its target (the players in the fight, for a co-op guest's copy too) */
  /** the share of action `name` its blow lands at: a throw's own windup (`EnemyDef.throws`), else the data's */
  private hitShare(name: string): number {
    // (a boss's telegraphed attack: its warning's share, entities/bossKit.ts)
    const told = telegraphShare(this, name);
    if (told !== null) return told;
    const w = name === 'throw' && this.def.throws ? this.def.throws : this.def;
    return w.windup / Math.max(0.01, w.windup + w.recover);
  }

  private lookAtTarget(dt: number, model: Model): void {
    const j = model.joints;
    if (!j || this.def.dummy) return;
    const look = this.look ??= new LookAt(j);
    const target = this.lookTarget();
    look.update(dt, _lookFrom, this.facing, target);
  }

  /** Where it looks from (`_lookFrom`, set) and at: its lure where it has one, else its target or the nearest
   *  player; none while it rises or lies dead. */
  private lookTarget(): Vec3 | null {
    const p = this.deadT >= 0 || this.spawning ? null : this.target ?? nearestPlayer(this.pos.x, this.pos.z), l = this.lure;
    _lookFrom.set(this.pos.x, this.obj.position.y, this.pos.z);
    if (l && p) _lookAt.set(l.pos.x, groundHeight(l.pos.x, l.pos.z) + 1.5, l.pos.z);
    else if (p) _lookAt.set(p.pos.x, p.obj.position.y + 1.5, p.pos.z);
    return p ? _lookAt : null;
  }

  takeDamage(amount: number, info: DamageInfo = {}): number {
    if (!this.alive) return 0;
    const before = this.life;
    // (a foe that falls in so many hits, whatever each deals: each takes its share of its most life)
    if (this.def.hits && amount > 0) amount = this.maxLife / this.def.hits + 1e-6;
    else if (amount > 0) {
      amount *= this.blowShare;
      if (this.armour) amount -= Math.min(this.armour.block, amount * this.armour.cap);
    }
    if (!this.meter) this.life -= amount;
    if (amount > 0) this.revealOnDamage();
    // (a boss sharing its life: its partner's follows it, entities/bossKit.ts)
    if (this.def.shares && !this.meter) shareHit(this, amount);
    hitFlash(this, G.time);
    if (info.by) this.killer = info.by;
    if (info.chill) this.chill = Math.max(this.chill, info.chill);
    if (info.freeze) this.frozen = Math.max(this.frozen, info.freeze * (1 - (this.def.freezeResist || 0)));
    // (a killing blow throws the body by its fling alone: its knock on top threw a charge's kills twice as far)
    if (info.knock && info.from && (this.life > 0 || this.meter)) {
      const k = info.knock * (1 - (this.def.knockbackResist || 0));
      const dx = this.pos.x - info.from.x, dz = this.pos.z - info.from.z, d = Math.hypot(dx, dz) || 1;
      this.knock.x += (dx / d) * k; this.knock.z += (dz / d) * k;
    }
    if (this.meter) {
      if (!import.meta.env?.FIGHT_SERVER && amount > 0) {
        const source = info.from ?? info.by?.pos ?? this.pos;
        const way = info.flight ?? info.blow?.rocks ?? info.blow?.dir;
        this.model.impact?.(way?.x ?? this.pos.x - source.x, way?.z ?? this.pos.z - source.z, info.knock);
      }
      this.meter.record(amount);
      emit('dummyHit');
      debris({ x: this.pos.x, y: this.height * 0.6, z: this.pos.z }, { count: 3, color: 0xc9a54e, speed: 3, size: 0.07, life: 0.7 });
    } else if (this.life <= 0) {
      this.die(info.fling ?? flingOf(this, amount - before, info.type ?? 'physical', this.frozen > 0, info.from ?? info.by?.pos, info.blow));
    } else if (this.def.bossKit && !this.net) {
      // (its phase follows its life: entities/bossKit.ts)
      checkPhase(this, amount);
    }
    return amount;
  }

  private endLife(): void {
    this.carried = null;
    this.tossed = null;
    this.ownFor = -1;
    this.cancelAction();
    this.interruptWarnings(this.deathHooks);

    removeLabel(this.bar);
    this.bar = null;
    this.barComposed = null;
  }

  /** Killed: its body thrown by `fling` (a co-op guest's copy told of a kill elsewhere has none: it drops). */
  die(fling: Fling = flingOf(this, 0, 'physical', this.frozen > 0)): void {
    this.alive = false;
    this.life = 0;
    this.deadT = 0;
    // The server sends the impulse once. Only the receiving pages own a
    // falling body. Run the same cancellation and death hooks before the event.
    if (import.meta.env?.FIGHT_SERVER) {
      this.endLife();
      if (!this.swallowed && !this.deathMotion) this.fling = fling;
      emit('enemyKilled', this);
      return;
    }
    if (this.swallowed) { this.dieSwallowed(); return; }
    const curY = this.inSwarm || !this.hasRig ? this.swarmY : this.obj.position.y;
    const seen = inView(this.pos.x, curY + this.height * 0.5, this.pos.z, this.height);
    // Visible kills get a full 16-point Verlet Corpse ragdoll up to MAX_LIVE_CORPSES (bosses/guards always).
    // In dense swarms (>=60 foes), only borrow an already-idle pooled rig so mass AoE kills never stall the frame
    // constructing new procedural rigs synchronously inside die(); overflow kills use the ballistic swarm corpse.
    const wantsBallistic = this.pooled && canSwarmKind(this.type) && (!seen || liveCorpses >= MAX_LIVE_CORPSES);
    const hadRig = this.rig !== null;
    const useBallistic = wantsBallistic || (this.pooled && !this.ensureRig(G.enemies.length >= 60 ? 'idle' : 'urgent'));
    if (this.pooled) {
      if (useBallistic) {
        if (this.rig) {
          this.swarmY = this.rig.obj.position.y;
          this.dropRig();
        }
        this.inSwarm = true;
      } else {
        this.inSwarm = false;
        if (!hadRig && this.rig) {
          this.rig.obj.position.set(this.pos.x, this.swarmY, this.pos.z);
          this.rig.model.root.rotation.set(0, this.facing, 0, 'YXZ');
          const moveK = Math.min(1, Math.hypot(this.vel.x, this.vel.z) / Math.max(this.speed, 1e-3));
          this.rig.model.animate({
            t: G.time, dt: 0, phase: this.phase, move: moveK,
            action: this.action ? { name: this.action.name, t: Math.min(1, this.action.t / this.action.dur), hit: this.hitShare(this.action.name) } : null,
            hit: this.hitT, dead: -1,
          });
          this.rig.obj.updateMatrixWorld(true);
        }
      }
    }
    this.endLife();
    const c = this.auraColor ?? 0x7dffd0;
    const center = new Vec3(this.pos.x, this.height * 0.5, this.pos.z);
    if (this.deathMotion) {
      this.leavePoseCrowd();
      if (this.aura) this.aura.visible = false;
      emit('enemyKilled', this);
      return;
    }
    if (this.boss || G.enemies.length < 100 || deathBurstsThisFrame < 8) {
      deathBurstsThisFrame++;
      burst(center, { count: this.boss ? 120 : 26, color: c, speed: this.boss ? 9 : 5, up: 3, life: 0.9, size: 0.3 });
      smokePuff(this.pos, { count: this.boss ? 20 : 5, size: this.radius * 1.5, sizeEnd: this.radius * 3 });
      if (this.boss) flash({ color: this.def.accent ?? 0xb070ff, intensity: 80, distance: 20, life: 1.2, pos: center });
      sfx.enemyDie();
    }
    this.fling = fling;
    this.leavePoseCrowd();
    if (useBallistic) {
      // 1-point ballistic throw matching Ragdoll fling velocity, ground slide, lie duration, and dissolve timing.
      if (fling.style === 'frozen') this.fxFrozen = 1;
      const turn = Math.max(-7, Math.min(7, (fling.oz * fling.vx - fling.ox * fling.vz) * 0.6));
      this.swarmCorpse = {
        vx: (this.vel.x + this.knock.x + fling.vx) * BALLISTIC_FLING_SCALE,
        vy: Math.max(0, fling.vy * BALLISTIC_FLING_SCALE),
        vz: (this.vel.z + this.knock.z + fling.vz) * BALLISTIC_FLING_SCALE,
        spin: turn,
        still: 0,
        fadeAt: -1,
        fadeDur: BALLISTIC_FADE,
        shattered: false,
        style: fling.style,
      };
      emit('enemyKilled', this);
      return;
    }
    // (its ring fades as it lies: a material of its own from here)
    if (this.auraShared && this.auraMat && this.aura) {
      this.auraMat = this.auraMat.clone();
      this.aura.material = this.auraMat;
      this.auraShared = false;
    }
    this.corpse = new Corpse(this, fling);
    liveCorpses++;
    emit('enemyKilled', this);
  }

  /** Slain by a Hollow Star: no burst and no body, its fall into the hole posed in script (entities/swallow.ts),
   *  on a rig borrowed now where it can be (else drawn shrinking in its kind's crowd). */
  private dieSwallowed(): void {
    if (this.pooled && this.ensureRig('urgent') && this.rig) {
      this.rig.obj.position.set(this.pos.x, this.swarmY, this.pos.z);
      this.rig.obj.updateMatrixWorld(true);
    }
    this.inSwarm = !this.hasRig;
    this.endLife();
    this.leavePoseCrowd();
    emit('enemyKilled', this);
  }

  /** Its body falling, lying and dissolving (entities/corpse.ts); false once it's gone. */
  updateDeath(dt: number): boolean {
    this.deadT += dt;
    if (this.deathMotion && !this.swallowed) return this.deathMotion(dt, this.deadT);
    if (import.meta.env?.FIGHT_SERVER) return false;
    if (this.unseen && this.revealProgress < 1) this.applyProjection(dt);
    if (this.swallowed) {
      const shown = swallowStep(this, dt, this.hasRig ? this.obj : null);
      if (shown < 0) { swallowDone(this); return false; }
      if (!this.hasRig) pushSwarmFoe(this.type, this.pos.x, this.swarmY, this.pos.z, this.facing, this.unitScale * shown,
        this.phase, 0, 0, G.time, 0, 0, 0, 0, 4, this.id);
      return true;
    }
    const bc = ROOM_FOES ? null : this.swarmCorpse;
    if (bc) {
      const drag = Math.max(0, 1 - BALLISTIC_DRAG * dt);
      bc.vx *= drag;
      bc.vz *= drag;
      bc.vy = bc.vy * drag - BALLISTIC_GRAVITY * dt;
      const movedXZ = Math.abs(bc.vx) > 1e-4 || Math.abs(bc.vz) > 1e-4;
      if (movedXZ) {
        this.pos.x += bc.vx * dt;
        this.pos.z += bc.vz * dt;
        if (!G.arena.room) resolveWorld(this.pos, this.radius);
      }
      this.swarmY += bc.vy * dt;

      const g = groundHeight(this.pos.x, this.pos.z);
      let impact = 0;
      if (this.swarmY <= g) {
        this.swarmY = g;
        if (bc.vy < 0) impact = -bc.vy;
        if (bc.vy < -0.5) {
          bc.vy = -bc.vy * BALLISTIC_BOUNCE;
        } else {
          bc.vy = 0;
        }
        const sp = Math.hypot(bc.vx, bc.vz);
        if (sp > 1e-4) {
          const decel = (BALLISTIC_GRAVITY * BALLISTIC_GRIP + sp * BALLISTIC_ROLL) * dt;
          const keep = Math.max(0, 1 - decel / sp);
          bc.vx *= keep;
          bc.vz *= keep;
        } else {
          bc.vx = bc.vz = 0;
        }
        bc.spin *= Math.max(0, 1 - 6 * dt);
      }
      this.facing += bc.spin * dt;

      const onFloor = this.swarmY <= g + 0.02;
      if (onFloor && Math.hypot(bc.vx, bc.vz) < BALLISTIC_STILL_SPEED && Math.abs(bc.vy) < BALLISTIC_STILL_SPEED) {
        bc.still += dt;
      } else {
        bc.still = 0;
      }

      if (bc.style === 'burn') {
        this.fxChar = Math.min(1, this.deadT / BALLISTIC_CHAR_IN);
      }
      if (bc.style === 'frozen' && !bc.shattered
        && (impact >= BALLISTIC_SHATTER_AT || bc.still >= BALLISTIC_SHATTER_LYING || this.deadT >= BALLISTIC_SHATTER_LATEST)) {
        bc.shattered = true;
        bc.fadeAt = this.deadT;
        bc.fadeDur = BALLISTIC_SHATTER_FADE;
      }
      if (bc.fadeAt < 0 && (bc.still >= BALLISTIC_LIE || this.deadT >= BALLISTIC_LONGEST)) {
        bc.fadeAt = this.deadT;
        bc.fadeDur = BALLISTIC_FADE;
      }

      const dissolve = bc.fadeAt < 0 ? 0 : Math.min(1, (this.deadT - bc.fadeAt) / bc.fadeDur);
      if (dissolve >= 1) return false;

      if (inView(this.pos.x, this.swarmY + this.height * 0.5, this.pos.z, Math.max(this.height, this.hero ? this.radius * 1.7 : 0))) {
        const frozen = bc.style === 'frozen' ? 1 : this.fxFrozen;
        const char = this.fxChar;
        // Play the model's real baked deathFall animation (`actionKind = 4`) as it lands and lies on the floor.
        const fallT = Math.min(1, this.deadT / 0.65);
        pushSwarmFoe(
          this.type,
          this.pos.x,
          this.swarmY,
          this.pos.z,
          this.facing,
          this.unitScale,
          this.phase,
          0,
          fallT,
          G.time,
          dissolve,
          frozen,
          char,
          0,
          4,
          this.id,
        );
        if (this.hero && this.auraColor !== null) {
          const fade = Math.max(0, 0.6 - this.deadT);
          if (fade > 0.01) pushSwarmAura(this.pos.x, this.swarmY, this.pos.z, this.radius, G.time + this.phase, this.auraColor, fade);
        }
      }
      return true;
    }
    const keep = this.corpse!.update(dt);
    if (this.rig) this.rig.crowdBody.casts = !this.corpse!.fading;
    if (keep && this.pooled && this.hero && this.auraColor !== null) {
      const op = Math.max(0, 0.6 - this.corpse!.t);
      if (op > 0.01) pushSwarmAura(this.pos.x, this.worldY, this.pos.z, this.radius, G.time + this.phase, this.auraColor, op);
    }
    return keep;
  }

  /** whether its body casts a shadow (models/crowd.ts): not as it dissolves */
  get castsShadow(): boolean { return !this.ghostly && !this.corpse?.fading && !this.goneTo; }

  /** whether it's drawn from every triangle from afar too (models/crowd.ts): a boss, a guardian */
  get drawnWhole(): boolean { return !!(this.def.boss || this.def.ownsBody); }

  dispose(): void {
    enemyIndex.leave(this);
    this.removed = true;
    releaseSwarmCoreSlot(this);
    if (this.corpse) liveCorpses = Math.max(0, liveCorpses - 1);
    removeLabel(this.bar);
    this.bar = null;
    this.barComposed = null;
    if (this.swallowed) swallowDone(this);
    if (this.pooled) {
      // Pooled wave foe: detach any active Corpse ragdoll and return pooled rig in O(1).
      this.corpse?.dispose();
      this.dropRig();
      return;
    }
    leaveCrowd(this);
    this.leavePoseCrowd();
    this.corpse?.dispose();
    this.meter?.dispose();
    G.scene.remove(this.obj);
    if (import.meta.env?.FIGHT_SERVER) {
      this.model.dispose();
      return;
    }
    // model geometry is built per enemy; free it (the aura ring is shared)
    // shared geometry (models/shapes.ts Sculpt) belongs to every enemy of the kind
    this.obj.traverse((o) => { const g = (o as Mesh).geometry; if (g && g !== auraGeo && g !== haloGeo && !g.userData.shared) g.dispose(); });
    this.obj.traverse((o) => { const m = o as SkinnedMesh; if (m.isSkinnedMesh) { m.skeleton.dispose(); (m.material as Material).dispose(); } });   // (skinned meshes own a copy of their material)
    this.model.dispose();
    if (!this.auraShared) this.auraMat?.dispose();
  }
}

/**
 * An elite's aura ring's material, one a colour for every elite (`Enemy.auraShared`): each pulses to the game's clock
 * alike, and each its own, the crypt's 32 elites at wave 36 were 32 materials written again every frame. A boss's,
 * a guard's and a dying elite's are their own (their colour, scale and fade).
 */
const sharedAuras = new Map<number, UnlitMaterial>();
function sharedAura(color: number): UnlitMaterial {
  let material = sharedAuras.get(color);
  if (!material) {
    material = additive(color, 1.6, 0.8);
    sharedAuras.set(color, material);
  }
  return material;
}

const wasmPostList: Enemy[] = [];
const wasmIntegrateSet = new Set<Enemy>();

export function updateEnemies(dt: number): void {
  const list = G.enemies;
  swarmBarsThisFrame = 0;
  deathBurstsThisFrame = 0;
  swarmFrameNum++;
  beginFoeGridBatch(list);
  beginRigPoolFrame();
  beginSwarmFrame();
  // A room still creates the first template (including its rolls), but
  // only the page steps the GPU crowd or asks the camera whom to feature.
  const useCore = !ROOM_FOES && isSwarmCoreActive();
  setSwarmCoreFrameActive(useCore);
  if (!ROOM_FOES && !useCore) {
    selectFeaturedLive(list, (e) => {
      const f = e as Enemy;
      return f.pooled && inView(f.pos.x, f.worldY + f.height * 0.5, f.pos.z, f.height);
    });
  }
  try {
    if (useCore) {
      const stamp = swarmFrameNum;
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        const ox = e.pos.x, oz = e.pos.z;
        const res = e.updatePreWasm(dt, true);
        if (res === 'remove') {
          e.removed = true;
          releaseSwarmCoreSlot(e);
          if (import.meta.env?.FIGHT_SERVER || e.pooled) e.dispose();
          else pendingDispose.push(e);
          list[i] = list[list.length - 1];
          list.pop();
          trackFoeGridRemove(e.alive);
        } else if (res === 'wasm') {
          e.swarmIntegStamp = stamp;
        } else {
          trackFoeGridStep(ox, oz, e.pos.x, e.pos.z, list);
        }
      }
      if (_frustumAt !== G.time) {
        _frustumAt = G.time;
        _frustum.setFromProjectionMatrix(_pm.multiplyMatrices(G.camera.projectionMatrix, G.camera.matrixWorldInverse));
      }
      const { focusX, focusZ, targetLive, farStart, farEnd } = swarmFocusParams(list.length);
      const stepRes = stepAndPackSwarmCore(
        list, stamp, dt, _frustum, focusX, focusZ, targetLive, farStart, farEnd,
      );
      if (stepRes) {
        setFeaturedLiveIds(stepRes.featuredIds);
        markWasmSeparated();
        const post = stepRes.postList;
        for (let i = 0; i < post.length; i++) {
          post[i].updatePostWasm(dt, true);
        }
      } else {
        for (let i = 0; i < list.length; i++) {
          if (list[i].swarmIntegStamp === stamp) list[i].updatePostWasm(dt, false);
        }
      }
    } else if (!ROOM_FOES && isSwarmWasmActive()) {
      wasmPostList.length = 0;
      wasmIntegrateSet.clear();
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        const ox = e.pos.x, oz = e.pos.z;
        const res = e.updatePreWasm(dt, false);
        if (res === 'remove') {
          e.removed = true;
          releaseSwarmCoreSlot(e);
          if (import.meta.env?.FIGHT_SERVER || e.pooled) e.dispose();
          else pendingDispose.push(e);
          list[i] = list[list.length - 1];
          list.pop();
          trackFoeGridRemove(e.alive);
        } else if (res === 'wasm') {
          wasmPostList.push(e);
          wasmIntegrateSet.add(e);
        } else {
          trackFoeGridStep(ox, oz, e.pos.x, e.pos.z, list);
        }
      }
      // Single Bulwark WASM SoA call: flow steering + velocity integration + obstacle/wall resolve + spatial-hash separation.
      stepSwarmWasm(list, wasmIntegrateSet, dt);
      for (let i = 0; i < wasmPostList.length; i++) {
        wasmPostList[i].updatePostWasm(dt, false);
      }
      wasmPostList.length = 0;
      wasmIntegrateSet.clear();
    } else {
      for (let i = list.length - 1; i >= 0; i--) {
        const e = list[i];
        const ox = e.pos.x, oz = e.pos.z;
        if (!e.update(dt)) {
          e.removed = true;
          if (import.meta.env?.FIGHT_SERVER || e.pooled) e.dispose();
          else pendingDispose.push(e);
          list[i] = list[list.length - 1];
          list.pop();
          trackFoeGridRemove(e.alive);
        } else {
          trackFoeGridStep(ox, oz, e.pos.x, e.pos.z, list);
        }
      }
    }
  } finally {
    endSwarmFrame();
    endFoeGridBatch();
  }
  // Spread heavy scene/WASM teardowns across frames for owned-model enemies so mass AoE kills never freeze the main thread.
  for (let d = 0; d < MAX_DISPOSE_PER_FRAME && pendingDispose.length > 0; d++) {
    pendingDispose.pop()!.dispose();
  }
}

export function clearEnemies(): void {
  for (const e of G.enemies) e.dispose();
  G.enemies.length = 0;
  while (pendingDispose.length > 0) pendingDispose.pop()!.dispose();
  releaseAllRigs();
  liveCorpses = 0;
  clearFoeGrid();
  clearSwarm();
  clearSwarmCore();
}
