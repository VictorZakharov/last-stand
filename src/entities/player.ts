// The player character: input -> movement/skills, resources, damage, animation.
import { tunable } from '../core/tuning';
import { countCast } from '../game/chronicle';
import { SwordReady } from '../combat/swordReady';
import { gripOn, openedBy } from '../combat/seized';
import { SWORD_CARRY } from '../data/sword';
import { aleDamageShare, aleLifeShare, aleSpeedShare } from '../game/aleBoost';
import { clickTaken } from '../game/keyTakers';
import { drinkChoice } from '../game/drinkChoice';
/** the share of his pace he walks at with a mug of the tavern's ale in his hand */
const ALE_CARRY_PACE = 0.55;
import { Material, Maths, Node, PointLight, SkinnedMesh, Vec3 } from '../engine/api/index.ts';
import { gaitRate, legLength, LookAt, type LegIK } from './models/ik';
import { paceAtSolid, paceToStop, QUICK, roomForSolid, slide, slowForProps, stairPace, stepVelocity, WEIGHTY, type Footing } from './movement';
import { stairsAhead, paceOnFlight, onFlight, type Flight } from './stairFlight';
import { PartnerChair } from './partnerChair';
import { foeNear, NO_HANDS, Sitting, turnedTo } from './sitting';
import { bedPose } from '../furniture/game/bedRest';
import { SEAT, seatNear, type SeatSpot } from '../world/seats';
import type { BakedMotion } from './bakedMotion';
import { SitMotion } from './sitMotion';
import { edgeOf, frontOf, motionFor, motionNamed, readyMotions } from './sitMotions';
import { wordwatchTop } from '../world/wordwatchSeats';
import { flippingGlass, glassPose } from '../game/hourglass';
import { drawingCup, stillPose } from '../furniture/game/copperStill';
import { recitalPose, puttingAway } from '../furniture/game/recital';
import { heroEmote } from './heroEmote';
import { heroHead, type HeroHead } from './models/person/heroHead';
import { heroReading } from './heroReading';
import type { DisplayMotion } from '../net/heroMotion';
import { POSE_APART, PoseApart, keepWorn, wornBy } from './poseApart';
import type { ApartState } from './models/poseApartKit';
import type { AnimState } from '../types';
import { handsEmptied, mapPoseOf } from './heldMap';
import { watchBody } from './models/anatomy';
import { G } from '../state';
import { challengeRules } from '../game/warTable';
import { CLASSES } from '../data/classes/index';
import { buildModel, modelSteps } from './models/index';
import { headFor, headOfPreset, presetOfHead } from './models/head';
import { hairColour, type HeroLook } from '../data/heroLooks';
import { SKILL_IMPLS } from '../combat/skills/index';
import type { ChannelSkill, SkillImpl } from '../combat/skills/types';
import { rangerShot, weightOf } from '../data/classes/ranger';
import { computeStats, gearOf } from '../loot/items';
import { hollisMoveBonus } from '../game/hollisQuest';
import { challengeEnergyBonus } from '../game/challengeReward';
import { combatAllowedAt, inVillageYard, yardBinds, yardDashLen } from '../game/yardBounds';
import { HELD_SOFT, heroLights, staffSoftness } from './heroLights';
export { heroLights };
import { BLOCK, CLEAVE_HURT, COOP, FIST_GUARD, FRENZY, FULL_DRAW, HERO_RADIUS, POISE, PVP } from '../data/balance';
import { Poise } from './impact';
import { tickFrenzy, unchained } from '../combat/frenzy';
import { aloftHaste, aloftSlow } from '../combat/aloft';
import { BOLT_SWAT, bareWarrior, tickFistGuard } from '../combat/boltSwat';
import { cooldownFor, cooldownLeftFor, costFor, frenzyFull, regenAt } from '../combat/frenzyRules';
import { ALE_DRINK, BREWS, type BrewId } from '../data/tavern';
import { recorder } from '../perf/recorder';
import { SCHOOLS } from '../data/schools';
import { skillLocked } from '../loot/earnedSkills';
import { SKILL_KEYS, loadLoadout, saveLoadout, defaultLoadout, usableWith, resolveFor, weaponStyle, forStyle, type Loadout } from '../loot/loadout';
import { cleaveBeat, type CleaveMove, type Finish } from '../combat/cleaveMotion';
import { powerReady } from '../combat/powerStrike';
import { bracing, gathered, peaking, paceOf, STRIKES, type Brace, type Pull, type Strike } from '../combat/heldStrikes';
import { groundHeight } from '../world/arena';
import { onStorey, standsAloft, upperFloor } from '../world/ground';
import type { FaceMet } from '../world/outline';
import { resolveProps, topsNear } from '../world/collision';
import { queryFoeRadius } from '../world/foeGrid';
import { cursorRay } from '../core/input';
import { PAGE_KEYS, type HeroKeys } from './heroKeys';
import { flashHurt, addShake, cameraYaw, lookFacing, viewMode, viewSettled, seenFromArms } from '../core/renderer';
import { dialogOpen } from '../ui/dialogs';
import { FLOAT_COLOR, floatText } from '../ui/floaters';
import { floatLimbs, openHands, PutAway, SCENE_STOW } from './floatPose';
import { LAND, landLimbs } from './landPose';
import { poseCalm, poseCurl, poseDrop, poseLimbs, type PoseNow } from './scenePose';
import { dazedStars } from '../fx/dazed';
import { warBurst } from '../fx/warriorLight';
import { particles, col } from '../fx/particles';
import { sfx, type Denial } from '../core/audio';
import { SHINE } from '../core/materials';
import { emit } from '../events';
import { angleDamp, damp, hitFlash, mulberry, rand, smooth } from '../util';
import { applyShadowDetail, qualityLevel } from '../core/quality';
import { QUALITY } from '../data/quality';
import { farDetail, type FarDetail } from './models/farDetail';
import { HeroAsOne } from './models/heroAsOne';
import { setDrapeAfar } from './models/armor';
import { posePace } from './posePace';
import { countDown, countHealed, countTaken } from '../game/stats';
import { ownColour } from '../net/heroColour';
import type { HeroColourId } from '../data/heroColours';
import type { ActionState, CastAnim, CastHands, ClassDef, DamageType, FightStats, Gear, HeldStyle, Model, Profile, SitHands, SitState, SkillDef, SkillKey, Struck } from '../types';
import type { Enemy } from './enemy';
import { walkPath } from '../world/walkPath';
import { lineClear } from '../world/navigation';
import { crowdLoad, dragOf, easeDrag } from './crowdDrag';
import { pushMost } from './parting';
import { endForm, formed, formPace, formSize, formTaken, slamAfter, unshaken, type ColossusForm } from '../combat/colossusState';
import { giantKey, giantMove } from '../combat/skills/colossusActions';

/** a stun's grace after it ends (s): no boss's stun takes him again within it */
const STUN = { grace: 1.5 };

/** How many times his speed he walks of himself to a spot (`?walkPace=3`: the stalls' `walks` crosses the village
 *  faster, its freezes the same in fewer seconds; 1 otherwise). */
const WALK_PACE = typeof location === 'undefined' ? 1
  : Math.min(8, Math.max(1, Number(/[?&]walkPace=([\d.]+)/.exec(location.search)?.[1] ?? 1)));

const _lookFrom = new Vec3(), _lookAt = new Vec3(), _neck = new Vec3(), _aura = new Vec3();
const _playerFoes: Enemy[] = [];
/** an overhead blow comes down on a foe whose near side is within this ahead (m: a two-hander's reach past the hands
 *  held before him), on the share of its height its top is taken at (the shoulders and the head) */
const STRUCK_REACH = 2.2, STRUCK_TOP = 0.85;
const _struck: Struck = { x: 0, z: 0, r: 0, top: 0 };

// Only the room uses the reduced hero body. Keep the full gait in tools that run the game in Node.
const ROOM_HERO = import.meta.env?.SSR && import.meta.env.PATCH_ROOM;

/** A skill the class knows: its tuning data + behavior. Keyed by `def.impl`. */
export interface KnownSkill { def: SkillDef; impl: SkillImpl }

/** Damage absorption shield (see the Iron Bellow skill). */
export interface Ward { amount: number; t: number; onHit?(absorbed: number): void; onEnd?(): void }
/** A heal coming in on a hero from one healer (`Player.healsIn`): what it gives a second, whether he took it (false at
 *  his most Health, all of it passed on or lost), the game time it last gave, and its skill. */
export interface HealIn { rate: number; took: boolean; at: number; def: SkillDef }

/** Absolute difference between two headings. */
/** after an attack or cast, the body stays on its aim this long (s) before turning to face the way it goes */
const AIM_HOLD = 0.45;
/** s: how long the hero must have been free of any action before the hotbar shows a consumable usable again */
const BUSY_HOLD = 0.15;
/** s: the least time between two denied sounds (`denied`): a key mashed on a cooling skill knocks at most this often */
const DENIED_EVERY = 0.3;
/** how near a point on his way to a spot the hero comes before heading for the next (m: about a stride), while he
 *  sees the next from where he is, his whole body clear (0.9 of it let him turn into a 0.8 m gap between the
 *  library's hearth and what stands by it, his body 0.9 m wide); and how near he comes before heading for it
 *  whatever stands between (m). Passed at a stride whatever stood between, he cut the corner round a table: a walk
 *  out from behind the library's back table turned onto the next point 0.6 m short of its corner and stood against
 *  the table (`lab insights`) */
/** how far his own arms are from his eyes, seen through them (m): held out before him, or his hands at his chest */
const ARMS_OFF_EYES = 0.35;
const ROUTE_PASSED = 0.6;
const ROUTE_REACHED = 0.15;
/** he's held up on his way once he's gone no faster than this (m/s) for this long (s): it's found again from there */
const STOPPED = { pace: 0.3, after: 0.3 };
/** a corner of his way with no room past it, a stair's head or a turret's door: under this far to the next (m) or not to be
 *  cut, how much of it he rounds off then (m), and the tightest he turns in (m). At a run he turns in 2.5 m: he went a
 *  stride past each, and turned back to it */
const CORNER = { short: 2.6, off: 0.32, tight: 0.22 };
/** s: a new aim given within this of his last step on his way is the button held, not a new order */
const AIM_HELD = 0.15;
/** a spot that moved on is taken to go on so for this many times what it last took to (`Player.walkAfter`) */
const MOVES_ON = 1.5;
const sameSpot = (one: [number, number], other: [number, number]): boolean => Math.hypot(one[0] - other[0], one[1] - other[1]) < 0.01;
/** (`HERO_RADIUS` is the balance's: the duel and a rival read it with nothing of the hero's to load) */
export { HERO_RADIUS };
/** steered back against a run, his legs brake it until he is this slow (m/s), and from there a heavy hero comes round
 *  onto the new way as he brakes the last of it (`pivots`): turned by his speed alone, he stopped facing the old way and
 *  whipped round with both feet in the air */
const TURNS_BACK = tunable('turnsBack', { till: 4.6, pivots: 1, most: 5.6 });
const NO_WAY = new Vec3();
/** how fast his height follows the floor under him (damp's rate), rising onto a step and settling down one */
const RISE_RATE = 32;
const SETTLE_RATE = 14;
/** how fast the body turns at most onto the way it goes (rad/s): eased alone, it swung half round in four frames at a
 *  reversal, 38 degrees in the first, and the pelvis and legs snapped round with it */
const TURN_MOST = 9;
/** a shot from the weapon's tip heads for its target, but never further off the body's line to it than a point this far
 *  along that line (m) */
const SHOT_NEAR = 5;
/** A nearby body's surfaces can move the bow sight sharply, especially when the ray falls through to the floor. */
const _bowHandoff = new Vec3();
const BOW_CONTACT = { range: 2, follow: 16, groundEase: 0.15, handoffSpeed: 8 };
/** where the glowing palm's light is held (m): under it, and out from the body beside it, so it pools on the ground
 *  and washes the coat, the hand itself a light's breadth away (at the palm the hand blew out white; under it alone,
 *  against the coat, it lit a hard spot on the skirt, a torch) */
const HAND_LIGHT = { below: 0.25, out: 0.2 };
const stillHands = typeof matchMedia !== 'undefined' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
/** how hard the wall holds a body pressed into it from sliding along it, a share of his speed into it: walked into it
 *  within 10° of square on, he stops (with none, he slid along a face he walked into square on without end; within
 *  31°, along the thicket he stopped at every rock and bush that turned its face 19° toward him) */
const WALL_GRIP = 0.18;
const _slide = new Vec3();
/** how hard he slows walking up to the wall (m/s²: a comfortable stop, not `BRAKE`'s hardest) */
const WALL_BRAKE = 10;
/** and never more than this share of what his feet can brake by: a heavy hero eased later ran into it */
const BRAKE_SHARE = 0.7;
/** how much of his girth a wall may be within and be beside him yet, not before him (m) */
const WALL_BESIDE = 0.03;
const FACE_AHEAD: FaceMet = { along: 0, off: 0, nx: 0, nz: 0 };
/** the most a body moves between two tests against the world (m): a dash covers 0.45 m a frame (Bloodrush at 26 m/s),
 *  and in one frame his middle passed the training yard's fence (a slab 0.12 m thick) and was pushed off it on its far
 *  side, out of the yard (#870: "Bloodrush going out of bounds in training grounds") */
const WORLD_STEP = 0.1;

/** the lab's canary for the steps (`lab village --only dashKeptInYard`): the world tested once a frame, as before */
let worldOnce = false;
export function holdWorldSteps(once: boolean): void { worldOnce = once; }
/** how far over the top of his model a stun's stars circle (m), as a dazed foe's do over its crown */
const STUN_STARS = 0.25;
const angleOff = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** a shot from a bow (posed as one, not channelled): it looses the arrow on the string */
const isBowShot = (s: KnownSkill): boolean => s.impl.anim === 'bow' && !s.impl.channel;
// Seeker keeps full movement speed while drawing, but the body still tracks the aim.
const facesAim = (s: KnownSkill): boolean => !s.def.freeMove || isBowShot(s);

/** `replay`: a remote player's cast, shown for its pose and charge; its owner says when it fires. A drawn shot
 *  (`SkillDef.draw`) has `drawT`, the time to full draw, and no end or firing time until it's loosed (`key` the key
 *  holding it, `power` how far it was drawn) */
interface CastState { skill: KnownSkill; t: number; dur: number; fireAt: number; fired: boolean; target: Vec3; replay?: boolean; key?: SkillKey; drawT?: number; power?: number;
  form?: number;
  turn?: number;
  motion?: CleaveMove;
  /** A strike held ready in its wind-up. */
  brace?: Brace;
  /** a pair's cut already drawn: pressed again in its wind-up, it's held there, not hidden (`undecided`) */
  begun?: boolean;
  /** the button that asked for it has been up since */
  tapped?: boolean;
  /** how far the mouse has been pulled since the press */
  pull?: Pull;
  /** pressed from above: where on the screen (px) the drag that picks the strike is read from (`trailed` after the cursor) */
  clicked?: { x: number; y: number };
  /** the foe a strike let go is meant for: he turns in to it off the way the view looks */
  foe?: Enemy;
  /** the way a Power Strike throws those it cuts, across from this (rad): settled as it meets the first */
  thrownFrom?: number;
  /** Approach before the final striking step, in seconds. */
  run?: number;
  /** a bow's shot with no arrow on the string: the seconds taking one from the quiver first (`ClassDef.quiver`), before the draw */
  nockT?: number;
  bowContact?: { foe: Enemy | null; touched: boolean; at: Vec3; foeAt: Vec3; handoff?: { from: Vec3; elapsed: number } };
}
/** `held`: seconds held, by its drain's own count (`t` is the pose's, which a dash leaves standing) */
interface ChannelState { skill: KnownSkill; key: SkillKey; state: unknown; t: number; held: number }
/** The hands `held` of a skill's `keys` cast it from: a key a hand, the first the left's, the next the right's and
 *  so on in turn; both once a key of each is held. */
function handsOf(keys: SkillKey[], held: SkillKey[]): CastHands {
  const sides = new Set(held.map((key) => (keys.indexOf(key) % 2 === 0 ? 'left' : 'right')));
  return sides.size > 1 ? 'both' : sides.has('right') ? 'right' : 'left';
}
/** How far a drawn shot is drawn (0 to 1): its time since its arrow was on the string, of its time to full draw. */
const drawShare = (c: CastState): number => Math.min(1, Math.max(0, c.t - (c.nockT ?? 0)) / (c.drawT ?? 1));
/** A movement skill's dash: a fixed velocity that input can't steer, with a per-frame hook; `lift`
 *  makes it a jump of that peak height, and `anim` is the pose it plays, over the rush and `hold`
 *  seconds more standing where it ended (a lunge's strikes follow through). */
/** A dash cast as an open one runs, riding on it (`Player.startDash`): its action, and its time so far and in all (s). */
interface Ride { anim: CastAnim; t: number; dur: number }
/** a foe whose back he has opened: how near it must be (m), and how far off the view he turns to it (rad) */
const KEEPS_OPENED = { within: 2.4, turns: 1.6 };
interface DashState { vx: number; vz: number; t: number; dur: number; hold: number; lift: number; anim: CastAnim; through: boolean; open: boolean; rips: boolean; parts?: boolean; grips?: Enemy; faces?: number; ride?: Ride; step?(): void; pace?(u: number): number }
/** `pace` (optional) is the share of the way covered by `u` (0..1 of `dur`), rising from 0 to 1: a dash that braces before it goes, or skids at its end, covering the same distance;
 *  `through`: it passes through the props on its way (a blink), where it ends clear of them; `open`: the hero casts
 *  his other skills as it runs and holds, all but another charge or blink (`SkillBase.dashes`; Bull Rush's charge: a
 *  strike landed as it runs, the skill posed over its legs, and a lunge riding on it) */
export interface DashOpts {
  lift?: number; anim?: CastAnim; hold?: number; through?: boolean; open?: boolean; step?(): void; pace?(u: number): number;
  /** it tears through the crowd (`SkillDef.ripsThrough`): the foes in its way don't slow it (`CROWD_DRAG`) */
  rips?: boolean;
  /** it goes through the foes' own bodies (Bloodrush): none is pushed on before him and none stops him, a boss neither */
  parts?: boolean;
  /** cast again over a dash of its own (`anim`) as it runs or holds, it starts afresh from where he is rather than
   *  riding on it (Bloodrush chained at a full Frenzy, `chainsOver`) */
  chains?: boolean;
  /** the foe his free hand has hold of through it (Turnabout) */
  grips?: Enemy;
  /** which way he faces as he goes (rad; none: the way he goes) */
  faces?: number;
}

const round2 = (v: number): number => Math.round(v * 100) / 100;

/** What the local player does that the other players' games replay (see net/session). */
export type PlayerAction =
  | { t: 'cast'; s: string; dur: number; x: number; z: number; form?: number; turn?: number; run?: number; motion?: CleaveMove; /** a drawn shot: `dur` is its time to full draw */ h?: 1; /** a bow's arrow taken from the quiver first: its seconds (`CastState.nockT`) */ n?: number }
  | { t: 'fire'; s: string; x: number; z: number; px: number; pz: number; f: number; form?: number; /** how far a drawn shot was drawn */ k?: number; /** how high the aim was on a prop */ y?: number }
  | { t: 'chs'; s: string; k: SkillKey; h?: CastHands }
  /** the hands a held channel is cast from changed (`Player.hands`) */
  | { t: 'chh'; h: CastHands }
  | { t: 'che' }
  /** a hit it took, as its own game judged it (shown on the others) */
  | { t: 'hurt'; r: HitResult }
  /** it was stunned for `d` s, as its own game judged it (a charge that rammed a crowd: `Player.stun`) */
  | { t: 'stun'; d: number }
  /** a cut stopped in its wind-up, this strike held ready; let go, it is cast again with its strike (`CleaveMove.strike`) */
  /** (`p`: it has become a Power Strike) */
  | { t: 'brace'; k: Strike; p?: 1 }
  /** the strike it held ready is dropped, never let go (a stun, a hold, a dash) */
  | { t: 'lower' }
  /** its dash stopped short where it was (a charge its load or a boss stopped: `Player.haltDash`) */
  | { t: 'halt' }
  /** it fell (the host's run rules take it from there) */
  | { t: 'died' }
  /** held by a rival's skill in a duel (`Player.hold`): for how long (s), frozen (1) or dazed (0) */
  | { t: 'held'; s: number; f: 0 | 1 };
let actionSink: ((a: PlayerAction) => void) | null = null;
/** Co-op: where the local player's casts are reported. */
export function setActionSink(fn: ((a: PlayerAction) => void) | null): void { actionSink = fn; }

/** How a hit on a player turned out. It's worked out by the player's own game and shown from this on
 *  every screen. */
interface Blow { angle: number; heavy: boolean }
export interface HitResult { taken: number; blocked: number; broke: boolean; absorbed: number; blow?: Blow }

/** A remote player as its owner's reports have it at the moment shown (position, velocity, facing, aim: net/timeline). */
export interface RemoteState {
  /** Only the beginning of a confirmed action, until replay takes over. */
  windup?: ActionState;
  /** Presentation only. No target, hit, movement or skill reads this point. */
  display?: DisplayMotion;
  upper?: boolean;
  x: number; z: number; vx: number; vz: number; f: number; ax: number; az: number; sit: SitState;
  /** how far he is into a chess chair as he draws it out and in (0..1, `Sitting.chairShare`); none: 0 */
  chair: number;
}

/** Out of a co-op run for the rest of it: banked, or dead for good. */
/** out of the run: banked, fallen, or watching one joined under way (net/watchJoin.ts) */
export type PlayerOut = 'banked' | 'dead' | 'watching' | null;

/** how fast a light lit only at full draw eases in, as its glint comes, and out (`damp`'s rates: in over a quarter
 *  second, the glint at full draw's first moments was lit less than main's) */
const AURA_EASE = { in: 60, out: 12 };
/** a model's hands with nothing to do as he sits */
/** sat, a weapon's tip low by the floor (between these heights over it, m) moves the aura's light to over his head (`over`, m
 *  over his feet): a blade's point set in the ground lit a hot disc round it, and over it, his hand on the pommel */
const AURA_LOW = { from: 0.5, to: 1.2, over: 2.9 };
/** as he strikes with it, how high over his feet a weapon's light is held (m) */
const AURA_STRIKES = 2.7;

/** how high his hips stand, which he's lain back about (`tilt`, m) */
const TILT_ABOUT = 1;

/** a foe this near and an armed hero stands in his guard (m) */
const ARMED_WARY = 9;
export class Player {
  readonly cls: ClassDef;
  readonly model: Model;
  /** A seated player's reach, before the model fits its sleeves and wrists. */
  chessPose?: (dt: number) => void;
  /** Whether a piece is in his hand at the board: he watches it then (`looksAbout`). */
  chessHolds?: () => boolean;
  /** Whether a chessboard is open before him, with a game on or not: his hand's light goes out (`chessQuiet`). */
  atBoard = false;
  /** the head turning to the nearest foe (models/ik.ts) */
  private look: LookAt | null = null;
  /** a bow's hero (`ClassDef.quiver`): how many arrows are on the string (one between shots, a fan's for it); put back in
   *  the quiver after a while without a shot, and what a shot lacks taken out before it (a fan begun with one on the
   *  string takes out the other four: taking none, the four appeared on the string) */
  nocked = 0;
  private sinceShot = Infinity;
  readonly obj = new Node();
  /** follows the cast point; every class has one, so switching class keeps the light count. A
   *  remote player has none: another light would change the count and recompile every shader */
  readonly staffLight: PointLight | null;
  /** at the off-hand, lit where it glows (`ClassDef.aura.hand`); every class has one too, unlit without it */
  readonly handLight: PointLight | null;
  /** his meshes drawn from fewer triangles seen from afar (`models/farDetail.ts`) */
  farDetail: FarDetail;
  /** his static rigid+skinned pieces merged per compatible look + unified shadow caster (`models/heroAsOne.ts`) */
  readonly heroAsOne: HeroAsOne;
  /** how lit a light lit only at full draw is (`ClassDef.aura.drawn`), eased in and out */
  private auraLit = 0;
  private palmDust = 0;
  // Keep cosmetic hand motes off the random stream used by the portals and combat.
  private readonly palmRandom = mulberry(557);
  private chessQuiet = 0;
  /** what his hand's light shines at, a chessboard's hush aside */
  private handLit = 0;
  /** played here (a co-op partner is remote: driven by what its own game reports) */
  readonly local: boolean;
  /** an AI hero's brain (Versus, game/aiHeroes.ts): driven on the game that runs the fight, as its own hero is */
  bot: { readonly keys: HeroKeys; readonly tell: (a: PlayerAction) => void } | null = null;
  /** played on this game: its own hero, or an AI hero it runs (`bot`); a partner's copy is neither */
  get driven(): boolean { return this.local || !!this.bot; }
  /** what drives his keys, his aim and his stick: the page's, or his brain's */
  get keys(): HeroKeys { return ROOM_HERO ? this.bot!.keys : this.bot?.keys ?? PAGE_KEYS; }
  /** An action of his for the other games to replay: the session's sink for the player's own, his brain's for an AI
   *  hero (which the game running him sends on his behalf). */
  private tell(a: PlayerAction): void {
    if (this.bot) this.bot.tell(a);
    else if (actionSink) actionSink(a);
  }
  /** co-op: the player's place in the party (0 = the host), and its spawn point */
  slot = 0;
  /** co-op: a partner's name tag, as its player chose it (net/nameTag; the local player's is `session.tag`) */
  tag = '';
  /** the colour the hero wears (data/heroColours.ts; null: his own): the player's pick, in co-op the one the host gave
   *  (net/heroColour.ts) */
  colour: HeroColourId | null = null;
  readonly spawn = new Vec3(0, 0, 3);
  /** a remote player: its latest reported state */
  /** the time since he was last posed, and the frames counted to his next (a partner's at Very low: `poseEvery`) */
  private poseOwed = 0;
  private strideRate = 0;
  private poseTurn = 0;
  /** his pose taken off the page while it is (`poseApart.ts`: a partner's in a worker, or the lab's twin check) */
  private apart: PoseApart | null = null;
  readonly remote: RemoteState = { x: 0, z: 3, vx: 0, vz: 0, f: Math.PI, ax: 0, az: 0, sit: { w: 0, hip: 0, foot: 0, before: 0, after: 0 }, chair: 0 };
  /** the chess chair he draws out, shown here (a partner's copy) */
  readonly chair = new PartnerChair();

  readonly pos = new Vec3(0, 0, 3);
  readonly vel = new Vec3();
  /** Whether he is running one way and steered back the other, still fast: his legs brake it as they brake a stop, a
   *  foot out ahead and his weight behind it, and only then set off the other way. */
  private turnsBack(): boolean {
    const speed = Math.hypot(this.vel.x, this.vel.z), goal = Math.hypot(this.goal.x, this.goal.z);
    if (speed < TURNS_BACK.till || goal < TURNS_BACK.till) return false;
    return this.vel.x * this.goal.x + this.vel.z * this.goal.z < -0.5 * speed * goal;
  }

  /** How hard his feet push and brake him: the Warrior has a big man's weight as he runs, and the quicker feet of a strike
   *  through one, whose steps are planned to where it lands (`stride`, combat/cleaveMotion.ts). */
  get footing(): Footing {
    // (his hands empty, he is light on his feet: "berserker build should run light... no momentum almost")
    return this.cls.id === 'warrior' && this.style !== 'bare' && !this.casting && !this.channel ? WEIGHTY : QUICK;
  }

  /** Whether a heavy hero sent back against his run is braking the last of it, or just off again: he comes round onto the
   *  way he's sent. */
  private pivoting(): boolean {
    const { vel, goal } = this;
    const speed = Math.hypot(vel.x, vel.z), sent = Math.hypot(goal.x, goal.z);
    if (!TURNS_BACK.pivots || this.footing !== WEIGHTY || !this.steered || sent < TURNS_BACK.till) return false;
    return speed < 0.5 || (speed < TURNS_BACK.till && vel.x * goal.x + vel.z * goal.z < -0.5 * speed * sent);
  }

  /** the velocity the input steers the body towards (`stepVelocity`), told to the legs (`LegIK.intend`), and whether
   *  it has been set yet */
  private readonly goal = new Vec3();
  /** Only ordinary locomotion follows the footwork predictor. */
  get walkingGoal(): Readonly<{ x: number; z: number }> | null {
    return this.active && this.steered && !this.dash && !this.casting && !this.channel && !this.staggered &&
      !this.sitting.placed && !this.flying && !this.lift && this.knock.lengthSq() < 0.01 ? this.goal : null;
  }
  private brakingForObstacle = false;
  private onStairs = false;
  private flight?: Flight;
  /** how far his weapon's light is over him, out of the way of the blow (0 to 1) */
  private struckLit = 0;
  /** The direction the player is steering, before an attack asks for a stride. */
  moveHeading?: number;
  private heldCourse?: { stick: number; heading: number; yaw: number };

  /** V changes where we watch from. Enter the eyes looking along the body
   * and keep a held direction across both that turn and the glide back to
   * the saved overhead view. A new direction uses the new camera as usual. */
  changeView(eyes: boolean, turnCamera: (radians: number) => void): void {
    // viewArms changes the render layers after animation. Pose the world
    // body on the first frame out, before the camera can reveal it.
    if (this.eyes && !eyes) this.model.firstPerson?.(false);
    if (eyes && !this.casting && !this.channel && !this.seized && !this.sitting.placed) {
      const delta = this.facing - Math.PI - cameraYaw();
      turnCamera(Math.atan2(Math.sin(delta), Math.cos(delta)));
      this.turnedIn = 0;
    }
    const { x, y } = this.keys.stick;
    this.heldCourse = this.moveHeading !== undefined && (x || y)
      ? { stick: Math.atan2(x, y), heading: this.moveHeading, yaw: cameraYaw() } : undefined;
  }

  private steeringYaw(x: number, z: number): number {
    const held = this.heldCourse;
    if (held && (x || z)) {
      const delta = Math.atan2(x, z) - held.stick;
      if (Math.cos(delta) > 0.999) {
        const look = viewMode() === 'top' ? 0 : cameraYaw() - held.yaw;
        return held.heading - held.stick + look;
      }
    }
    this.heldCourse = undefined;
    return cameraYaw();
  }
  private steered = false;
  readonly aim = new Vec3();
  /** the foe whose body the aim is on (the local hero's: the eye's ray met it, `input.foe`) */
  aimFoe: Enemy | null = null;
  /** The bow preview and release use the same contact while the body follows the camera aim. */
  get shotAim(): Vec3 {
    const cast = this.casting;
    if (cast && !cast.fired && cast.bowContact) return cast.bowContact.at;
    if (!this.driven) return this.aim;
    if (this.keys.foe) return this.keys.foe === this.aimFoe ? this.keys.foePoint : this.aim;
    return this.keys.shot;
  }
  /** A close foe or its floor handoff can keep clipping the bow's trace after the reticle leaves the body. */
  get bowAimHandoff(): boolean { return !!this.casting?.bowContact?.handoff; }
  get bowAtContact(): boolean { return !!this.casting?.bowContact?.touched && this.shotAim.distanceToSquared(this.pos) < 4; }
  readonly radius = HERO_RADIUS;
  /** how many times a hero's usual size he stands (`Sitter.size`) */
  get size(): number { return this.cls.builtSize ? this.colossus?.base ?? this.beforeShrink ?? this.model.root.scale.x : 1; }
  facing = Math.PI;
  /** how much longer the body stays on its aim after an attack or cast (s), see AIM_HOLD */
  private aimHold = 0;
  /** the facing follows the way the body goes (nothing aimed, cast or looked through the eyes): moving against it is
   *  only ever the moment before it has turned round */
  private facesWay = false;
  /** a drawn shot pressed for while busy (a tap during the last one's reload): it's drawn as soon as the hero is free, and
   *  forgotten when any other skill is pressed or cast; an aimed skill let go meanwhile, cast `at` where it was let go */
  private queued: { skill: KnownSkill; key: SkillKey; at?: Vec3 } | null = null;
  /** The key whose skill waits for the hero to be free (a brain's hold runs from its cast's start). */
  get queuedKey(): SkillKey | null { return this.queued?.key ?? null; }
  /** the keys whose hold has cast its skill once a press already (`SkillDef.onPress`), forgotten as each goes up */
  private readonly castThisHold = new Set<SkillKey>();
  /** an aimed skill (`SkillDef.aimed`) whose key is held: where it would land is shown, and it's cast as the key is
   *  let go */
  aiming: { skill: KnownSkill; key: SkillKey } | null = null;
  phase = 0;
  /** which way the walk cycle runs: 1, or -1 backpedalling (see `cycleOn`) */
  private phaseDir = 1;
  /** true in the lobby: free casting, no costs, no cooldowns */
  sandbox = false;
  /** the training cheats, picked on the ghost's card (training alone, never a real run): no skill cooldowns */
  get noCooldowns(): boolean { return !!G.run?.training && !!G.run.topts?.noCd; }
  /** the training cheats: infinite energy */
  get freeEnergy(): boolean { return !!G.run?.training && !!G.run.topts?.inf; }
  /** Whether the hero may cast at his current place, including during a room transition. */
  get armed(): boolean { return combatAllowedAt(this.pos.x, this.pos.z); }
  /** where he walks of himself, with no key or stick held (the village: an object clicked, walked to and used), or
   *  null; a key or the stick takes him back. Its y is the height of the floor the spot is on (0 but where the place
   *  has two floors: up in Homestead's loft) */
  walkTo: Vec3 | null = null;
  /** how much of his pace he walks there at: held while he turns his eyes to his way first (game/walkView.ts) */
  walkShare = 1;
  private pacedWalk?: { to: Vec3; speed: number };
  /** the way to `walkTo` (`world/walkPath.ts`): the points he heads for in turn, and the spot it was found for */
  private route: [number, number][] = [];
  private routeFor: Vec3 | null = null;
  /** the spot he's walking to, since when he hasn't got on toward it, and where he last found his way again */
  private readonly stopped: { to: Vec3 | null; since: number; at: [number, number] } = { to: null, since: 0, at: [NaN, NaN] };
  /** the last point of it he went by, and when he last walked it (`G.time`) */
  private routePassed: [number, number] = [NaN, NaN];
  private routeAt = -Infinity;
  /** when the way was last found (`G.time`) */
  private routeFound = -Infinity;
  /** a `walkTo` that moved on from the one before it, how fast (m/s), and till when it's taken to (`G.time`) */
  private readonly movesOn: { to: Vec3 | null; pace: number; till: number } = { to: null, pace: 0, till: -Infinity };
  /** the corner of it he's coming to, and how fast he can take it (m/s) */
  private readonly corner: { at: [number, number] | null; pace: number; off: number } = { at: null, pace: Infinity, off: 0 };

  /** all skills of the class, by id */
  readonly known = new Map<string, KnownSkill>();
  /** key -> skill id; any skill may be bound to any (or several) keys */
  loadout!: Loadout;
  /** whether his loadout was written under him (another save slot's, a cloud download's): read again as his gear is next
   *  worked out (`readKeysAgain`) */
  private keysStale = false;
  /** the weapon style the loadout belongs to */
  private style: HeldStyle | null = null;
  sword?: SwordReady;
  get travelSpeed(): number { return this.stats.moveSpeed * (this.sword?.walking ? SWORD_CARRY.walk : 1); }
  private tunedWeapon: string | null = null;
  private bowBase: string | null = null;
  /** his bare fists' guard (`guarding`): game time he last struck with them, and was last hurt */
  private fistT = -9;
  private hurtT = -9;
  /** the hands the channel held is cast from, for one cast with none full (`bare`): by its keys held here, as its
   *  own game reports them for a partner's copy */
  hands: CastHands = 'left';
  /** remaining cooldown per skill id (shared by every key bound to it) */
  readonly cooldowns = new Map<string, number>();
  /** each skill that costs more cast within its cooldown (`SkillDef.overCooldownCost`, Bloodrush): its casts one after
   *  another, none a whole cooldown after the one before, and the seconds left of the cooldown its last cast would
   *  have started, a full Frenzy's waiving it or not; gone once those have run */
  readonly costRuns = new Map<string, { casts: number; left: number }>();

  stats!: FightStats;
  /** what the character holds (from the equipped items) */
  gear: Gear = { weapon: null, twoHanded: false, shield: false, offWeapon: null, helm: false, chest: false, hands: false, rarity: {} };
  /** seconds until the shield can block again, and when it last did */
  blockCd = 0;
  /** game time until which a broken guard keeps the shield down and the character staggered:
   *  it can move but not attack, cast or raise the shield */
  guardBroken = -1;
  /** game time until which he's stunned (`stun`: a charge that rammed a crowd, #560), and how long that stun is (s):
   *  he can't move, attack or cast */
  stunnedUntil = -1;
  stunLong = 0;
  get stunned(): boolean { return this.stunnedUntil > G.time; }
  /** staggered: a broken guard (he can still move), a stun (he can't) or something holding him up, shown by the
   *  stagger's pose */
  get staggered(): boolean { return this.guardBroken > G.time || this.stunned || this.seized || this.interrupted; }
  private incoming: (Blow & { at: number }) | null = null;
  private readonly poise = new Poise();
  get interrupted(): boolean {
    return !!this.incoming?.heavy && G.time - this.incoming.at < CLEAVE_HURT.interrupt;
  }
  /** Scale both the approach and its swing clock, never the game's clock or input. */
  get hitPace(): number {
    const b = this.incoming;
    if (!b || b.heavy) return 1;
    return 1 - CLEAVE_HURT.lostPace * Math.max(0, 1 - (G.time - b.at) / CLEAVE_HURT.slow);
  }
  /** game time until which a vine holds his feet to the ground (`root`): he can't walk, but a dash tears him free */
  rootedUntil = -1;
  get rooted(): boolean { return this.rootedUntil > G.time || this.stunned || this.seized; }
  /** until when each vine that caught him holds (game time; `root`), all let go together (`letGo`, a dash) */
  private vineHolds: number[] = [];
  /** until when a partner's vines hold him (game time; `snare`), and the extra share of the foes' damage he takes
   *  while they do */
  snaredUntil = -1;
  snaredTaken = 0;
  /** the extra share of the foes' damage he takes now (a partner's vines: `snare`) */
  get snaredShare(): number { return this.snaredUntil > G.time && this.rooted ? this.snaredTaken : 0; }
  /** how many vines hold his feet now (the HUD's status row, ui/statusRow.ts) */
  get vines(): number {
    return this.rootedUntil > G.time ? this.vineHolds.reduce((n, until) => n + (until > G.time ? 1 : 0), 0) : 0;
  }
  /** held up off the ground by something that seized him (`seize`: a boss's grip): he neither walks nor acts
   *  while it lasts, what holds him placing him, and how far over the ground his body is lifted (m). (Not a duel's
   *  `held`, a rival's freeze or daze) */
  seizedUntil = -1;
  lift = 0;
  /** how far he's lain back in the air, his chest up (rad, about his hips: the Trial's rise, game/trialRise.ts) */
  tilt = 0;
  /** how far he's in his landing out of the Waking Stone (0 to 1: entities/landPose.ts), his hips dropped with it */
  land = 0;
  /** a cutscene's pose laid over his own (entities/scenePose.ts: the ruins' waking, game/ruinsWake.ts), none: his own */
  scenePose: PoseNow | null = null;
  returningFromStone = false;
  private readyAt = -1;
  private drawFor = 0;

  /** Let the returning camera clear the hero before easing into the class's own carry. */
  readyAfterScene(back: number): void {
    this.readyAt = G.time + back * 0.68;
    this.drawFor = 1.12;
  }
  /** a cutscene walking him while he's seized (m/s, the world's: game/chamberWake.ts walks him out of the tunnel on
   *  his own legs), none: he stands */
  sceneStep: Vec3 | null = null;
  /** Optional focus for a walking cutscene. The normal look solver follows it independently of the feet. */
  sceneLook: Vec3 | null = null;
  /** Live eye position of someone this hero chose to talk to. */
  neighbourLook: Vec3 | null = null;
  /** how far his body is shrunk (0 whole, 1 gone, about his feet) and carried off his place (m in x and z): drawn
   *  into the Waking Stone and thrown out of it (game/trialRise.ts) */
  shrink = 0;
  private beforeShrink?: number;
  readonly drift = { x: 0, z: 0 };
  /** how far he floats weightless (0 to 1: the Trial's rise; entities/floatPose.ts): his limbs hanging loose and
   *  swaying, what he carries put away and his hands open */
  float = 0;
  /** a cutscene holds him (the wakings, the Trial's rise and its way back): what he carries stays put away and his
   *  hands open for all of it, set as it seizes him and let go as it lets him go */
  inScene = false;
  private readonly putAway = new PutAway();
  /** what he carries, taken through the motion he sits by, and that motion (`putBy`) */
  private readonly sitMotions = new SitMotion();
  private sitsBy: BakedMotion | null = null;
  /** whether what he carries isn't drawn, as he sits in a high-backed chair (`SitState.hides`) */
  private gearHidden = false;
  /** his hands on their way to where he carries it, up from such a chair: it's drawn once they're there */
  private gearComing = false;
  /** whether his arms ease (`SitMotion.easeFrom`) out of a pose the worker made, and so there too */
  private easesApart = false;
  get seized(): boolean { return this.seizedUntil > G.time; }
  /** game time until which a boss's stun can't take him again (`stunAfterGrace`: `STUN.grace` past the last one's end) */
  private stunGraceUntil = -1;
  /** his shield raised (a block held): what a boss's blow breaks on */
  get shieldRaised(): boolean { return this.gear.shield && !!this.channel?.skill.def.block; }
  /** thrown through the air by a foe (the Stag of Ash's toss, entities/stag.ts): airborne, and no other hit lands on
   *  him till he's down (`hurtPlayer`) */
  flying = false;
  /** a dash or a leap under way (not its hold), or thrown through the air: what passes over the Ossuary Twins'
   *  charge (entities/twins.ts) and a ring on the floor */
  get airborne(): boolean { return this.flying || this.dashRunning(); }
  /** game time the hero was last busy with an action: casting, channelling, dashing or staggered */
  private busyAt = -Infinity;
  lastBlock = -99;
  life = 0;
  energy = 0;
  /** the share of his speed the foes in his way leave him (`CROWD_DRAG`, entities/crowdDrag.ts): 1 in the open */
  drag = 1;
  alive = true;
  deadT = -1;
  casting: CastState | null = null;
  private turnedIn = 0;
  /** Set by a connecting blow, spent as the next attack begins. */
  combo: { form: number; facing: number; until: number; finish?: Finish } | null = null;
  channel: ChannelState | null = null;
  dash: DashState | null = null;
  /** when his last dash through the foes' bodies ends, or ended (game time; `pushOff`) */
  private partedAt = -Infinity;
  ward: Ward | null = null;
  hitT = 0;
  flashAt = -1;
  lastLowEnergy = 0;
  /** the bag open in the lobby (main.ts sets it each frame): a skill pressed outside the yard then says why it does
   *  nothing (`unarmedPress`) */
  inBag = false;
  /** whether the skill book is open over the bag's key bar (main.ts): his keys are being changed and cast nothing */
  rebinding = false;
  private lastUnarmed = -Infinity;
  /** how many times a press outside the yard said so (`unarmedPress`; the lab's `practice` reads it) */
  unarmedSaid = 0;
  private lastNoTarget = -99;
  /** why the last cast tried was refused, as a press hears it (`denied`): cooling, short of energy, nothing to cast
   *  at; null when it cast, or was only held up by another action */
  refused: Denial | null = null;
  /** the game time the last denied sound played (the lab's `denied` canary sets it back to break the throttle) */
  deniedAt = -99;
  /** the warrior's Frenzy with both hands empty (combat/frenzy.ts): its stacks, when a hit of his last landed and the
   *  decay's time owed since its wait (s, game time); and until when Unchained runs (game time) */
  frenzy = 0;
  frenzyAt = -Infinity;
  /** the heals coming in on him, his own game's, one a healer (Lifethread's, `flowHeal`): what each gives a second as
   *  it last gave (its ramp and chain in it, given whether he has room for it or not), whether he took any, when, and
   *  the skill (the attributes' live Health regeneration, ui/attributes.ts) */
  healsIn = new Map<Player, HealIn>();
  frenzyDecay = 0;
  unchainedUntil = -1;
  /** Colossus Form while it lasts (combat/colossusState.ts): his size, his steps, his slams; null out of it */
  colossus: ColossusForm | null = null;
  /** The bar includes the form's temporary Health. Leave maxLife alone for heals,
   * gear, ward strength and anything that deals a fraction of normal Health. */
  get healthNow(): number { return this.life + (unshaken(this) && this.alive ? this.colossus!.health : 0); }
  get healthCap(): number { return this.stats.maxLife + (unshaken(this) ? this.colossus!.capacity : 0); }

  private loseHealth(damage: number): void {
    const form = this.colossus;
    if (form && !form.ending && damage > 0) {
      const spent = Math.min(form.health, damage);
      form.health -= spent;
      damage -= spent;
    }
    this.life = Math.max(0, this.life - damage);
  }
  private giantHands = false;
  /** till when his hits are held to Colossus Form's slams' bound (combat/hitMost.ts): his form seen on, and a little
   *  after (`COLOSSUS.heardFor`) */
  slamsUntil = 0;

  // co-op
  /** at 0 health (alive false) but waiting for a teammate: seconds left before bleeding out */
  downed = false;
  bleed = 0;
  /** 0..1: how far a teammate is with raising this downed player */
  revive = 0;
  /** out of the run for good (banked, or dead): watching the rest of it */
  out: PlayerOut = null;
  /** not in the arena with us (a partner in the lobby while we fight, or the other way round) */
  away = false;
  /** game time until which a raised player can't be hurt */
  guardUntil = -1;
  /** getting back up after a revive: seconds left of the rise */
  rising = 0;
  /** the pause menu is open in co-op (the game can't stop for one player): the character stands idle */
  idle = false;
  /** whether he may glance round as he stands idle (models/glance.ts): the hall of heroes holds a hero's glances until
   *  his showcase is done */
  glances = true;
  /** a hero whose held spells make no sound (the hall of heroes' showcases: Void Lance's hum played on the opening
   *  screen, unasked); his own player's and a partner's sound as they're held */
  quiet = false;
  /** Reflected light from the lance, scaled down for the hall's close-up. */
  spellLight = 1;
  /** whether a hero built now goes to sit (`sits`): the lab holds it off for every hero it meets (a village check
   *  that never set up stood the boot's hero idle, and he walked off to the campfire's logs) */
  static sitsAtFirst = true;
  /** whether he goes to sit on a seat nearby once he's stood idle a while (`entities/sitting.ts`): the lab holds it
   *  off but for the measure of it */
  sits = Player.sitsAtFirst;
  /** his sit on a log or a stone */
  readonly sitting = new Sitting();
  /** whether his weapons are put by as he sits (`putBy`) */
  /** his neck over his feet as he last stood (m): `framedHeight` lowers his height with it as he sits */
  private standingNeck = 0;
  /** the most light a highlight on him reflects outside the eyes (`kit.u.uShine`; 0: as it is): the hall of heroes'
   *  key light a metre off put a glare on a shield's boss */
  shine = 0;
  /** the slot of the downed partner he raises (`game/revive.ts`: the one he pointed at as he held the revive key;
   *  a remote player's as its game reports it), -1: none */
  raising = -1;
  /** the gear his stats and his look were last made from (`recomputeStats`) */
  equipped: Profile['equipped'] = {};
  /** his gear's bonuses left out of his stats (a duel fought with no gear, game/duel.ts): what he holds and wears
   *  stays on him, as his skills come from the weapon in his hands */
  gearless = false;
  /** shoved by a rival's blow in a duel (m/s, dying away as a foe's knock does) */
  readonly knock = new Vec3();
  /** in a duel, a rival's skills: chilled (slowed) until, and held (frozen or dazed: standing, casting nothing) until,
   *  frozen or not, and no hold taking him again until `holdRest` (all game time) */
  chilledUntil = -1;
  heldUntil = -1;
  heldFrozen = false;
  holdRest = -1;
  get held(): boolean { return this.heldUntil > G.time; }
  /** between a duel's rounds and through its count: nothing is cast (as out of the village's yard, `armed`) */
  truce = false;


  /** The height the camera frames him by: his own, lowered with his neck as he sits (from play: zoomed in over the
   *  shoulder, the camera closed on where a standing hero's shoulders would be, over a seated one's head). */
  /** how long his hands take before he sits and once he's sat (`Model.sitHands`) */
  sitHands(floor: boolean): SitHands {
    return this.model.sitHands?.(floor) ?? NO_HANDS;
  }

  gathering(): boolean {
    return heroEmote.gathering(this);
  }

  /** His height as the camera frames him: grown under Colossus Form, lowered with his neck as he sits. */
  framedHeight(): number { return this.framedOwn() * formSize(this); }

  private framedOwn(): number {
    const neck = this.model.joints?.neck;
    if (!neck) return this.model.height;
    const at = neck.getWorldPosition(_neck).y - this.pos.y;
    if (!this.sitting.pose) {
      this.standingNeck = at;
      return this.model.height;
    }
    return this.standingNeck > 0 ? this.model.height * Math.min(1, at / this.standingNeck) : this.model.height;
  }

  /** the heroes built so far (a build is 100 to 200 ms: `lab behind` counts those a hero's choice makes) */
  static built = 0;

  /** Only the constructor adds the player to the scene and activates the
   *  shared lights. The detached model can be built while the village uploads. */
  static modelInSteps(classId: string, look?: HeroLook): ReturnType<typeof modelSteps> {
    const model = CLASSES[classId].model;
    return modelSteps(model, look && headOfPreset(model, look.preset));
  }

  /** Class `classId`'s hero built a piece at a time (`models/steps.ts`): his model's pieces, then the rest. */
  static *inSteps(classId: string, equipped: Profile['equipped'], local = true, look?: HeroLook, spare = false): Generator<void, Player, undefined> {
    const model = yield* Player.modelInSteps(classId, look);
    yield;
    return new Player(classId, equipped, local, model, look, spare);
  }

  /** his look (data/heroLooks.ts) now: which head is his, and the hair colour it wears (`wearLook`, `setHair`) */
  heroLook: HeroLook;
  /** his head, grown off the page and put on as it comes (models/person/heroHead.ts) */
  private readonly grownHead: HeroHead | null;

  /** `model`: his model built already (`inSteps`); `look`: his look (none: as the slot in play has it, `headFor`, and
   *  his own hair colour). */
  constructor(classId: string, equipped: Profile['equipped'], local = true, model?: Model, look?: HeroLook, spare = false) {
    Player.built++;
    this.cls = CLASSES[classId];
    this.local = local;
    this.sandbox = !local;   // a remote player's casts replay as its owner fires them: no costs here
    const lights = local ? heroLights() : null;
    this.staffLight = lights?.staff ?? null;
    this.handLight = lights?.hand ?? null;
    if (!spare) this.activateLights();
    this.model = model ?? buildModel(this.cls.model, look && headOfPreset(this.cls.model, look.preset));
    // (what he wears kept on him, for his pose worker's mirror: `apartNow`)
    keepWorn(this.model);
    this.heroLook = look ?? { preset: presetOfHead(this.cls.model, headFor(this.cls.model)), hair: null };
    this.grownHead = heroHead(this.model, (piece) => this.heroAsOne.castsToo(piece));
    this.grownHead?.setHair(hairColour(this.heroLook.hair)?.rgb ?? null);
    this.obj.add(this.model.root);
    this.obj.name = `hero ${classId}`;   // names show up in the perf report
    // (drawn into the lamps' faces of what moves, by the engine from the frame's own records: engine/lampShadows.ts)
    this.obj.userData.mover = true;
    applyShadowDetail(this.obj);
    this.farDetail = farDetail(this.model.root);
    this.heroAsOne = new HeroAsOne(this.obj, this.model);
    if (local) this.setColour(ownColour());
    if (!spare) G.scene.add(this.obj, ...(this.staffLight ? [this.staffLight] : []), ...(this.handLight ? [this.handLight] : []));

    for (const def of this.cls.skills) {
      const impl = SKILL_IMPLS[def.impl];
      if (!impl) throw new Error(`Missing skill impl "${def.impl}"`);
      this.known.set(def.impl, { def, impl });
    }
    this.recomputeStats(equipped);   // loads the loadout for the gear held
    this.reset();
  }

  // These are shared with the live hero. Preparing a spare during a skin
  // change must not recolour or switch on either light for a single frame.
  private activateLights(): void {
    if (!this.staffLight || !this.handLight) return;
    this.staffLight.color.set(this.cls.aura.light);
    this.staffLight.intensity = this.cls.aura.intensity;
    this.handLight.color.set(this.cls.aura.hand?.light ?? 0xffffff);
    this.handLight.intensity = 0;
  }

  /** The same bind-space sole, toe and heel bounds the first pose will ask for, once his gear is on. */
  readyFeet(): void {
    const legs = this.model.joints?.root.userData.legs as LegIK | undefined;
    legs?.measureFeet();
  }

  /** Out of the scene, to be brought back whole (`unstowed`): a hero built ahead (`game/hall.ts`). His lights stay: they're
   *  every hero's (`heroLights`), and the scene's count of them every program's. */
  stowed(): void {
    this.heroAsOne.pause();
    G.scene.remove(this.obj);
  }

  /** Back in the scene from `stowed`, as if just built in `equipped`. */
  unstowed(equipped: Profile['equipped']): void {
    this.activateLights();
    // A settled selection is already registered, hidden. Adding it again removes and
    // re-enters every bone and piece. reset() makes the root visible below.
    if (this.obj.parent !== G.scene) G.scene.add(this.obj);
    // takeSpareHero checked the exact gear and detail. Stats and key bindings can still have changed.
    this.recomputeStats(equipped, true);
    this.reset();
    if (this.local && this.colour !== ownColour()) this.setColour(ownColour());
    this.heroAsOne.resume();
  }

  /** Another of his looks from now on: his hands' skin and his hair's colour at once, his head once it can be drawn (the
   *  one he had till then). */
  wearLook(look: HeroLook): void {
    const who = headOfPreset(this.cls.model, look.preset);
    if (!who || !this.model.setLook) throw new Error('Unknown hero look ' + look.preset);
    if (look.preset !== this.heroLook.preset) {
      this.model.setLook(who);
      this.heroAsOne.invalidate(false);
    }
    this.heroLook = look;
    this.setHair(look.hair);
  }

  /** Whether he's drawn with a head, or none is to come. */
  get hasHead(): boolean { return this.grownHead?.here ?? true; }
  /** Done as his head for the look he's in is on him, or has kept him waiting too long (`HeroHead.ready`). */
  headReady(): Promise<void> { return this.grownHead?.ready ?? Promise.resolve(); }

  /** His hair, brows and beard in hair colour `id` (data/heroLooks.ts; null: his look's own). Nothing compiles. */
  setHair(id: string | null): void {
    this.heroLook = { ...this.heroLook, hair: id };
    this.grownHead?.setHair(hairColour(id)?.rgb ?? null);
  }

  /** Dyes the hero's cloth in `colour` (null: his own). A material's colour alone: nothing compiles. */
  setColour(colour: HeroColourId | null): void {
    this.colour = colour;
    this.model.dye?.apply(this.model.root, colour);
    this.heroAsOne.invalidate();
  }

  /** Take the character out of the scene (switching class in the lobby). */
  dispose(retire?: (withdraw: () => () => void, root: Node) => void): void {
    this.chair.letGo();
    this.apart?.dispose();
    this.apart = null;
    endForm(this);
    this.stopChannel();
    this.ward?.onEnd?.();
    // Withdraw the merged draws before releasing any bones. Restoring the loose
    // pieces while still linked queues a second set of records just to delete them.
    if (retire) {
      this.show(false);
      this.heroAsOne.park();
      retire(() => {
        this.heroAsOne.unpark();
        const restore = this.heroAsOne.retireHidden();
        return () => this.releaseModel(restore);
      }, this.obj);
    } else {
      this.heroAsOne.dispose();
      this.releaseModel();
    }
  }

  private releaseModel(restore?: () => void): void {
    // The two local lights belong to the scene, shared with cached heroes. Removing them changes every shader's key.
    G.scene.remove(this.obj);
    // (off the stage by now, so taking it off him tells the engine nothing; before his skins' materials are let go below,
    // as his head's are every hero's)
    this.grownHead?.dispose();
    if (restore) {
      restore();
      this.heroAsOne.dispose();
    }
    this.farDetail.dispose();
    this.obj.traverse((o) => { const m = o as SkinnedMesh; if (m.isSkinnedMesh) { m.skeleton.dispose(); (m.material as Material).dispose(); } });   // (skinned meshes own a copy of their material)
    this.model.dispose();
    // (its lights stay in the scene, the next hero's: `heroLights`. Taken out with a spare hero let go, the frame's 20
    // were 18 and a wave compiled 14 programs late)
  }

  /** Whether a skill his class earns is still to be earned by this hero (data/trialRewards.ts): out of his book and
   *  off his keys till then. A partner's copy has every skill (it casts what its own game sends). */
  locked(impl: string): boolean { return this.local && skillLocked(this.cls.id, impl); }

  /** A loadout with each key bound to a skill still to be earned given the key's own skill before it (the last of
   *  the class's other skills on that key, fitted to the gear held), or nothing: a class's Trial skill is listed
   *  last on its key, so its default loadout had it there and a hero who hadn't won it found the key empty. */
  private unlocked(loadout: Loadout): Loadout {
    for (const key of SKILL_KEYS) {
      const id = loadout[key];
      if (!id || !this.locked(id)) continue;
      const own = this.cls.skills.filter((s) => s.key === key && !this.locked(s.impl)).pop();
      loadout[key] = own ? resolveFor(own, this.gear, this.cls) : null;
    }
    return loadout;
  }

  /** Bind a skill (or nothing) to a key and persist the loadout (of the weapon style held). */
  bind(key: SkillKey, skillId: string | null): void {
    const s = skillId !== null ? this.known.get(skillId) : null;
    if (skillId !== null && (!s || !this.usable(s.def) || this.locked(skillId))) return;   // not with the gear held
    if (this.channel?.key === key) this.stopChannel();
    this.loadout[key] = skillId;
    saveLoadout(this.cls, this.gear, this.loadout);
    if (this.local) emit('skillBound');
  }

  /** His keys read from his save again at the next `recomputeStats`, the style of his weapons the same or not. */
  readKeysAgain(): void { this.keysStale = true; }

  /** Back to the class's default bindings for the weapon style held. */
  resetLoadout(): void {
    if (this.channel) this.stopChannel();
    this.loadout = this.unlocked(defaultLoadout(this.cls, this.gear));
    saveLoadout(this.cls, this.gear, this.loadout);
  }

  /** An AI hero (Versus, game/aiHeroes.ts): driven by `bot` on this game, his casts paid for as a player's are, his
   *  keys his class's defaults (a player's saved loadout is his own hero's). */
  driveBy(bot: NonNullable<Player['bot']>): void {
    this.bot = bot;
    this.sandbox = false;
    this.loadout = this.unlocked(defaultLoadout(this.cls, this.gear));
  }

  /** The weapon style the loadout belongs to (null: the class has one loadout). */
  get weaponStyle(): HeldStyle | null { return this.style; }

  /** Whether the gear held allows a skill (some need a shield, some a two-handed weapon). */
  usable(def: SkillDef): boolean { return usableWith(def, this.gear); }

  /** The skill a key fires. A skill the gear doesn't allow gives way to its fallback for the gear held. */
  skillAt(key: SkillKey): KnownSkill | null {
    const move = giantKey(this, key);
    if (move) return move;
    const id = this.loadout[key];
    const s = id && !this.locked(id) ? this.known.get(id) ?? null : null;
    // (under Colossus Form his blows are slams: combat/colossusState.ts)
    if (!s || this.usable(s.def)) return formed(this, s);
    const alt = resolveFor(s.def, this.gear, this.cls);
    return alt ? formed(this, this.known.get(alt) ?? null) : null;
  }

  recomputeStats(equipped: Profile['equipped'], alreadyWorn = false): void {
    const prevLifePct = this.stats ? this.life / this.stats.maxLife : 1;
    this.equipped = equipped;
    this.stats = computeStats(this.cls.base, this.gearless ? {} : equipped);
    // (Hollis's circlet, found by any hero: +2% pace, every hero, forever: game/hollisQuest.ts)
    if (!this.gearless) this.stats.moveSpeed *= 1 + hollisMoveBonus();
    // (a crossbow is heavier than a bow: data/classes/ranger.ts)
    const weight = weightOf(this.gearless ? null : equipped.weapon?.base);
    this.stats.moveSpeed *= weight.pace;
    this.stats.damageMore = weight.damage;
    // The Marshal's Medallion charges once per distinct challenge across the slot.
    if (!this.gearless) this.stats.maxEnergy *= 1 + challengeEnergyBonus();
    // (the tavern's ale, drunk before the run: his own hero's life's most a share more, game/aleBoost.ts)
    if (this.local) this.stats.maxLife *= aleLifeShare();
    // (and Quickstep Cider's quicker walking, multiplied on his gear's and the circlet's; Bramblebite Bitter's share
    // of every hit, multiplied on what his gear adds: combat/damage.ts)
    if (this.local) {
      this.stats.moveSpeed *= aleSpeedShare();
      this.stats.damageMore *= aleDamageShare();
    }
    this.gear = gearOf(this.cls, equipped);
    this.fitToGear();
    this.giantHands = false;
    if (!alreadyWorn) {
      this.model.setGear?.(this.drawnGear);
      this.heroAsOne.invalidate();
    }
    this.life = this.stats.maxLife * prevLifePct;
  }

  /**
   * The loadout and the skills as the gear held calls for: each weapon style has its own loadout (switching style
   * brings back the one left there), and each skill is as it is with the weapons held that way (a two-hander's blows
   * slower and heavier).
   */
  fitToGear(): void {
    const style = weaponStyle(this.cls, this.gear);
    // Bows share one bar, but a different base can change the shot even when the style stays the same.
    if (this.cls.quiver && this.bowBase !== this.gear.weapon) {
      if (this.bowBase === 'Crossbow' || this.gear.weapon === 'Crossbow') {
        this.nocked = this.gear.weapon === 'Crossbow' ? 1 : 0;
      }
      if (this.casting || this.channel || this.queued) this.standDown();
      this.bowBase = this.gear.weapon;
      const shot = this.known.get('nockShot');
      const base = this.cls.skills.find((s) => s.impl === 'nockShot');
      if (shot && base) shot.def = rangerShot(base, this.bowBase);
    }
    const same = this.loadout && style === this.style && !this.keysStale;
    this.keysStale = false;
    if (same && this.gear.weapon === this.tunedWeapon) return;
    this.tunedWeapon = this.gear.weapon;
    this.sword = style === 'oneHanded' && this.tunedWeapon === 'Sword' ? new SwordReady() : undefined;
    for (const def of this.cls.skills) {
      if (same && !def.weapons) continue;
      const known = this.known.get(def.impl);
      if (known && def.impl !== 'nockShot') known.def = forStyle(def, style, this.tunedWeapon);
    }
    if (same && !this.cls.skills.some(def => def.weapons)) return;
    this.combo = null;
    if (this.queued?.skill.def.combo) this.queued = null;
    if (same) return;
    if (this.channel) this.stopChannel();
    this.style = style;
    this.frenzy = 0;
    this.unchainedUntil = -1;
    this.loadout = this.unlocked(this.bot ? defaultLoadout(this.cls, this.gear) : loadLoadout(this.cls, this.gear));
  }

  /** Stand at a spot facing a direction, as if always there. */
  place(pos: Vec3, facing: number): void {
    this.onStairs = false;
    this.flight = undefined;
    this.pos.set(pos.x, 0, pos.z);
    this.remote.display = undefined;
    if (!ROOM_HERO) this.apart?.invalidate();
    if (!import.meta.env?.FIGHT_SERVER) this.remote.windup = undefined;
    // (standing: a hero placed while walking glided on from the spot, a third of a metre)
    this.vel.set(0, 0, 0);
    this.facing = facing;
    this.heldCourse = undefined;
    this.sitting.clear();
    this.obj.position.set(pos.x, groundHeight(pos.x, pos.z), pos.z);
    this.model.root.rotation.y = facing;
    this.model.reset?.();
  }

  reset(): void {
    this.sword?.reset();
    endForm(this);
    this.endAim();
    if (this.channel) this.stopChannel();
    this.ward?.onEnd?.();
    this.life = this.stats.maxLife;
    this.energy = this.stats.maxEnergy;
    this.drag = 1;
    this.alive = true;
    this.deadT = -1;
    this.combo = this.queued = null;
    this.casting = null;
    this.channel = null;
    this.dash = null;
    this.ward = null;
    this.hitT = 0;
    this.incoming = null;
    this.poise.reset();
    this.blockCd = 0;
    this.guardBroken = -1;
    this.stunnedUntil = this.stunGraceUntil = -1;
    this.seizedUntil = -1;
    this.lift = 0;
    this.tilt = 0;
    this.land = 0;
    this.scenePose = null;
    this.returningFromStone = false;
    this.readyAt = -1;
    this.sceneStep = null;
    this.sceneLook = null;
    this.neighbourLook = null;
    this.shrink = 0;
    this.drift.x = this.drift.z = 0;
    this.float = 0;
    this.inScene = false;
    this.putAway.bringBack();
    this.lastLowEnergy = 0;
    this.cooldowns.clear();
    this.costRuns.clear();
    this.downed = false;
    this.bleed = this.revive = this.rising = 0;
    this.out = null;
    this.guardUntil = -1;
    this.knock.set(0, 0, 0);
    this.chilledUntil = this.heldUntil = this.holdRest = this.rootedUntil = -1;
    this.frenzy = this.frenzyDecay = 0;
    this.frenzyAt = -Infinity;
    this.unchainedUntil = -1;
    this.model.kit.u.uFrozen.value = 0;
    this.pos.copy(this.spawn);
    this.sitting.clear();
    this.remote.x = this.spawn.x; this.remote.z = this.spawn.z;
    this.remote.display = undefined;
    if (!ROOM_HERO) this.apart?.invalidate();
    if (!import.meta.env?.FIGHT_SERVER) this.remote.windup = undefined;
    this.vel.set(0, 0, 0);
    this.model.kit.u.uDissolve.value = 0;
    this.show(!this.away);
    this.model.reset?.();
  }

  /** Show or hide the character. */
  show(v: boolean): void {
    this.obj.visible = v;
  }

  /** What he carries, as he sits: taken through his sit's motion (`sitMotions.ts`), on his own game and on
   *  his partners' alike, as each knows how far he is. His gear then says his
   *  hands are empty, so his class poses a body with free hands. A lone one-hander stays on his lap (from the owner:
   *  "gear should not disappear at all", "he was supposed to rest his gear either on lap, or standing, or on the
   *  bench/log"), but in a high-backed chair what he carries isn't drawn at all (`highBacked`). */
  private putBy(): void {
    const j = this.model.joints;
    const sit = this.local ? this.sitting.pose : this.remoteSit();
    const motion = sit?.motion ? motionNamed(sit.motion) ?? null : null;
    const hides = !!sit?.hides;
    if (motion === this.sitsBy && hides === this.gearHidden) return;
    const wasEmpty = this.handsEmpty, comesOrGoes = hides !== this.gearHidden;
    // (sat again as his hands were on their way: shown after his model hid it, it was drawn in the chair)
    if (comesOrGoes) this.putAway.bringBack();
    if (this.sitsBy) this.sitMotions.end();
    this.sitsBy = motion;
    this.gearHidden = hides;
    if (comesOrGoes) this.gearComing = !hides && !motion;
    if (motion && wasEmpty) this.model.setGear?.(this.gear);
    const { hands } = this.model;
    if (motion && j && hands) this.sitMotions.begin(motion, j, hands, this.model.stows?.() ?? []);
    this.model.setGear?.(this.drawnGear);
    if (comesOrGoes && !motion && j && hands) this.sitMotions.easeFrom(j, hands);
    this.easesApart = comesOrGoes && !motion && !!this.apart?.shows;
    // (nothing of him looks any different till it's drawn)
    if (!this.gearComing) this.heroAsOne.invalidate();
  }

  /** Whether his model has nothing in its hands as he sits: put by with a motion, or not drawn. */
  private get handsEmpty(): boolean { return !!this.sitsBy || this.gearHidden; }
  /** His gear as his model wears it now. */
  private get drawnGear(): Gear {
    if (this.gearHidden) return { ...weaponless(this.gear), unseen: true };
    if (this.gearComing) return { ...this.gear, unseen: true };
    return this.handsEmpty ? weaponless(this.gear) : this.gear;
  }

  /** How far a partner's sit is, as his game says it; none standing. */
  private remoteSit(): SitState | null {
    const { sit } = this.remote;
    return sit.w > 0 || sit.before > 0 || sit.motion || sit.hides ? sit : null;
  }

  /** How much further from a fire he sits for the weapons he carries (m, `Sitter.sitsBack`). */
  sitsBack(): number {
    if (!(this.model.stows?.() ?? []).some(({ kind }) => !kind)) return 0;
    return this.gear.twoHanded ? SEAT.ground.further : SEAT.ground.nearer;
  }

  /** what he held as his motions were last asked for (`readySits`) */
  private readiedFor = '';
  /** Request the motions for what he holds on focus in the hall, then whenever his gear changes. */
  readySits(): void {
    const { weapon, offWeapon, shield } = this.gear;
    const held = `${weapon}|${offWeapon}|${shield}`;
    if (held === this.readiedFor || !this.model.hands) return;
    const stows = this.model.stows?.() ?? [];
    // (dressed before what he holds shows: asked again)
    if (weapon && !stows.length) return;
    this.readiedFor = held;
    readyMotions(stows, weapon ?? null);
  }

  /** The motion he sits down by at `spot` with what he carries (`Sitter.sitMotion`). */
  sitMotion(spot: SeatSpot): { name: string; motion: BakedMotion } | null | undefined {
    const name = this.model.hands ? motionFor(spot, this.model.stows?.() ?? [], this.gear.weapon ?? null) : null;
    if (!name) return null;
    const motion = motionNamed(name);
    return motion && { name, motion };
  }

  /** What he carries as he sits, laid over his pose this frame. */
  private sitsWith(seat: SitState | null, dt: number): AnimState['puts'] {
    const { joints, hands } = this.model;
    if (!joints) return undefined;
    if (!hands || !this.sitMotions.busy) return undefined;
    const on = this.local ? this.sitting.seat : seatNear(G.arena.seats, this.pos.x, this.pos.z, 1.6);
    return this.sitMotions.poses(joints, hands, seat?.at ?? 0, {
      floor: this.obj.position.y,
      ahead: (seat?.foot ?? 0) * (1 - (seat?.w ?? 0)),
      feet: seat?.foot ?? 0,
      top: (seat?.hip ?? 0) - SEAT.hipOver,
      behind: on?.sit ?? 0,
      edge: on?.bed ? edgeOf(on) : undefined,
      ground: on?.ground ? groundHeight : undefined,
      front: on && !on.ground && !on.cushion && !on.bed ? frontOf(on, this.pos.x, this.pos.z, this.obj.position.y) : undefined,
    }, dt);
  }

  /** In the fight: standing, in the arena and still in the run (what enemies go for). */

  get active(): boolean { return this.alive && !this.away && !this.out; }
  /** Still in the run, standing or downed (not banked or dead for good). */
  get inRun(): boolean { return !this.away && !this.out; }

  // through the eyes, the weapon and hand in view: the model stays placed there until the next pose (and where arms
  // drawn by a camera of their own show it, renderer.ts `seenFromArms`)
  get castPoint(): Vec3 {
    const at = (this.model.tip ?? this.model.root).getWorldPosition(new Vec3());
    return this.eyes ? seenFromArms(at, at) : at;
  }

  /** seen through its own eyes (the local player in first person): effects that start at the body show
   *  from the camera, so some place themselves where they're seen instead */
  get eyes(): boolean { return this.local && viewMode() === 'first' && viewSettled(); }

  /** a drawn skill being held and not yet let go (ui/chargeMark.ts shows it at the aim): how far it's drawn (0..1,
   *  1 from `FULL_DRAW` of its time on) and how long it has been held (s); null with none */
  get charge(): { share: number; held: number; strike?: Strike; /** ...and how far on into a Power Strike (1: it is one) */ peak?: number } | null {
    const c = this.casting;
    // (a weapon's strike held ready: how strong it has grown, and which one it is)
    if (c?.brace && !c.fired) return { share: gathered(c.brace.held), held: c.brace.held, strike: c.brace.strike,
      peak: c.brace.peak ? 1 : powerReady(this) ? Math.min(0.99, peaking(c.brace.held)) : 0 };
    // (a crossbow has nothing to charge: whole on a tap)
    if (!c?.drawT || c.fired || c.skill.impl.channel || c.skill.def.snap) return null;
    return { share: Math.min(1, drawShare(c) / FULL_DRAW), held: Math.max(0, c.t - (c.nockT ?? 0)) };
  }

  /** a drawn shot held at full draw and not yet loosed (the crosshair shows it bold: main.ts) */
  get drawnFull(): boolean {
    const c = this.casting;
    return !!c?.drawT && !c.fired && !c.skill.impl.channel && drawShare(c) >= FULL_DRAW;
  }

  /** Where a light for an effect round the body goes when seen through the eyes: ahead in the view, a
   *  little above it. At the body it's at the camera and burns the weapons in view white; straight above,
   *  their steel still mirrors it back into the view. */
  lightAhead(out: Vec3, ahead = 3, up = 0.6): Vec3 {
    const cam = G.camera.position, yaw = cameraYaw();
    return out.set(cam.x - Math.sin(yaw) * ahead, cam.y + up, cam.z - Math.cos(yaw) * ahead);
  }

  get palmPoint(): Vec3 {
    return (this.model.palm ?? this.model.root).getWorldPosition(new Vec3());
  }

  /** The heading (like `facing`) of a shot leaving `from` (the weapon's tip) for `target`: the way the body aims, closing
   *  on the target from `SHOT_NEAR` on. Aimed from the tip, out beside and ahead of the body, a target near the feet sent
   *  the shot sideways or back while the body faced it. */
  shotHeading(from: Vec3, target: Vec3): number {
    const dx = target.x - this.pos.x, dz = target.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 1e-3) return this.facing;
    const k = Math.max(d, SHOT_NEAR) / d;
    return Math.atan2(this.pos.x + dx * k - from.x, this.pos.z + dz * k - from.z);
  }

  /** How much quicker than their own time his casts and attacks go: his casting speed, and Frenzy's on it. */
  get haste(): number { return (1 + (this.stats.castSpeed + this.frenzy * FRENZY.haste) / 100) * aloftHaste(this); }

  /** the cooldown a cast of `def` starts now: none for Bloodrush at a full Frenzy (combat/frenzyRules.ts) */
  cooldownOf(def: SkillDef): number {
    return this.practiceForm(def.impl) ? 0 : cooldownFor(def, this.frenzy, this.stats.cdr);
  }
  /** what's left of skill `id`'s cooldown: none while a full Frenzy frees it */
  cooldownLeft(id: string): number {
    return this.practiceForm(id) ? 0 : cooldownLeftFor(this.skillOf(id)?.def, this.frenzy, this.cooldowns.get(id) ?? 0);
  }
  /** the Energy a cast of `def` costs now: more for each cast of it within its cooldown (Bloodrush, `costRuns`) */
  costOf(def: SkillDef): number {
    return this.practiceForm(def.impl) ? 0 : costFor(def, this.costRuns.get(def.impl)?.casts ?? 0);
  }

  private practiceForm(id: string): boolean {
    return id === 'colossusForm' && inVillageYard(this.pos.x, this.pos.z);
  }

  // --- input & skills -------------------------------------------------------------
  handleInput(dt: number): void {
    this.brakingForObstacle = false;
    // (the seat the cursor rests on, outlined once E would sit him on it: none paused, out of the run, in a wave; through
    // the eyes the crosshair's, as over the shoulder, #720: "Sitting options should appear in all camera views")
    const peace = G.mode !== 'run' || G.run?.phase !== 'fighting';
    if (this.local) {
      // A dialog such as Play together leaves the simulation running. Don't
      // acquire a seat through it, even on the crosshair in a close view.
      const pointing = peace && !this.idle && !this.out && !G.menuOpen && !dialogOpen();
      this.sitting.point(this, pointing ? cursorRay() : null, dt, peace);
    }
    if (this.local) this.readySits();
    if (this.local && this.sitting.guided && peace) {
      this.sitting.update(this, dt, true, false);
      this.goal.set(0, 0, 0);
      if (this.sitting.walking) {
        this.sitting.walkGoal(this, this.stats.moveSpeed, this.goal);
        stepVelocity(this.vel, this.goal, dt);
      } else this.vel.set(0, 0, 0);
      this.steered = true;
      return;
    }
    if (this.idle || this.out || this.held || this.seized || (this.local && (flippingGlass() || drawingCup())) || heroReading.holds(this)) {
      // the co-op pause menu, out of the run (banked, he's still standing, unseen), or held by a rival's skill in a
      // duel: stand still and let go of any channel (walked by a cutscene's step while it's seized him)
      if (this.seized && this.sceneStep) this.goal.copy(this.sceneStep);
      else this.goal.set(0, 0, 0);
      stepVelocity(this.vel, this.goal, dt, this.footing);
      this.steered = true;
      if (this.channel) this.stopChannel();
      return;
    }
    const { x: mx, y: mz } = this.keys.stick;
    if (mx || mz) this.walkTo = null;
    const len = Math.hypot(mx, mz);
    if (!ROOM_HERO) {
      // (E sits him down at once, and gets him up again; a partner down within reach is raised by it instead)
      // (sat by something that takes E, the campfire: E is its, and doesn't get him up, #721)
      const keyLeft = this.sitting.keyLeft;
      const sitKey = this.local && this.keys.pressed('e') && !keyLeft && !this.downedNear() && !this.sitting.ask();
      // (sat or getting up: any key gets him up, and nothing else is done until he's up; a key still held then acts)
      // (a click that took the tavern's mug is the mug's: sat at the bar, he stays sat)
      const clickedThing = clickTaken();
      const acted = sitKey || len > 0 || (this.sitting.placed && !!this.walkTo) ||
        SKILL_KEYS.some((k) => !(k === 'mouse0' && clickedThing) && (this.keys.down(k) || this.keys.pressed(k)));
      if (this.sitting.update(this, dt, this.freeToSit(), acted)) {
        this.goal.set(0, 0, 0);
        this.vel.set(0, 0, 0);
        this.steered = true;
        this.queued = null;
        return;
      }
    }
    // (a giant's heavier stride under Colossus Form)
    let speed = this.stats.moveSpeed * formPace(this);
    // (the tavern's ale held while he chooses to drink it or put it down: carried about at a walk, Kenneth's round 4)
    const drinkingAle = !!this.casting?.skill.def.ale, carryingAle = drinkingAle && drinkChoice.shown;
    if (this.casting && !this.casting.skill.def.freeMove && !drinkingAle) speed *= this.casting.skill.def.still ? 0 : 0.45;
    // (and drunk on the move at half his pace, the mug kept at his lips: stood still through it, Kenneth's round 6,
    // "allow to move while drinking, just .5 of normal speed")
    if (drinkingAle) speed *= carryingAle ? ALE_CARRY_PACE : ALE_DRINK.pace;
    if (this.channel) speed *= this.channel.skill.def.moveMult ?? 0.4;
    if (this.sword?.walking) speed = Math.min(speed, this.travelSpeed);
    if (this.rooted || this.stunned) speed = 0;
    if (this.chilledUntil > G.time) speed *= PVP.chill;
    if (bareWarrior(this)) speed *= 1 + BOLT_SWAT.pace;
    // (an AI hero's stick is the world's way: no camera turns it)
    const yaw = ROOM_HERO || this.keys.world ? 0 : this.steeringYaw(mx, mz), cy = Math.cos(yaw), sy = Math.sin(yaw);
    const k = len ? speed * Math.min(1, len) / len : 0;
    let tx = (mx * cy + mz * sy) * k, tz = (mz * cy - mx * sy) * k;
    // (walking of himself to a spot: along its way round what's in it, slowing as his feet can brake)
    if (!ROOM_HERO && this.pacedWalk && this.pacedWalk.to !== this.walkTo) this.pacedWalk = undefined;
    if (!ROOM_HERO && this.walkTo && !len) {
      const [wx, wz] = this.routeStep(this.walkTo);
      const dx = wx - this.pos.x, dz = wz - this.pos.z, d = Math.hypot(dx, dz);
      const limit = this.pacedWalk ? Math.min(speed, this.pacedWalk.speed) : speed;
      const v = d > 1e-3 ? this.wayPace(d, limit * WALK_PACE * this.walkShare) / d : 0;
      tx = dx * v;
      tz = dz * v;
    }
    this.aim.copy(this.keys.ground);
    this.aimFoe = this.keys.foe;
    this.moveHeading = len && speed ? Math.atan2(tx, tz) : undefined;
    const cast = this.casting, skill = cast?.skill;
    if (cast && skill && !skill.impl.channel && skill.impl.pursue && !this.dash && !this.rooted && this.armed) {
      const continuing = cast.fired && (this.queued?.skill === skill ||
        (cast.key !== undefined && this.keys.down(cast.key) && !this.heldOffByUI(cast.key)));
      this.goal.set(tx, 0, tz);
      skill.impl.pursue(this, skill.def, this.goal, continuing);
      tx = this.goal.x;
      tz = this.goal.z;
    }
    // (the foes in his way slow him, more and bigger ones more, as he walks, casts or holds a channel, but for a skill
    // made to tear through them: `CROWD_DRAG`; a dash is dragged as it moves him, below)
    if (!this.dash) {
      const rips = !!(this.casting?.skill.def.ripsThrough || this.channel?.skill.def.ripsThrough);
      this.drag = easeDrag(this.drag, rips ? 1 : dragOf(crowdLoad(this.pos.x, this.pos.z, this.radius, tx, tz)), dt);
      const pace = this.drag * this.hitPace;
      tx *= pace;
      tz *= pace;
    }
    // (as a body moves itself, pushing and braking against the ground: turning round from a run takes a braking step
    // and a push the other way, `entities/movement.ts`)
    this.goal.set(tx, 0, tz);
    if (!ROOM_HERO && this.sitting.walking) this.sitting.walkGoal(this, speed, this.goal);
    const directed = len > 0 && !this.dash && !this.sitting.walking && !(skill && !skill.impl.channel && skill.impl.pursue);
    if (!peace || this.dash || this.sitting.walking) {
      this.onStairs = false;
      this.flight = undefined;
    } else if (tx || tz) {
      this.flight = G.arena.place === 'village'
        ? stairsAhead(this.pos, this.goal, this.footing, G.arena.room, standsAloft()) : undefined;
      this.onStairs = this.flight ? paceOnFlight(this.flight, this.pos, this.goal, this.footing)
        : stairPace(this.goal, this.pos, this.footing, groundHeight);
    } else if (this.flight?.clear(this.pos.z)) {
      // Momentum can carry the runner past the edge after the key is released.
      this.flight = undefined;
      this.onStairs = false;
    }
    this.slowForWall(this.goal, directed);
    if (directed) {
      slowForProps(this.goal, this.pos, this.radius, this.footing, G.arena.obstacles, standsAloft(),
        this.sitting.relaxed ?? heroReading.relaxed(this));
      // A held key is still intent to run, but the pose needs to know that
      // the world is taking away the forward stride before actual contact.
      // A glancing collision still loads the support. Dropping the brace
      // as the tangent grew snapped the torso back on the last running step.
      this.brakingForObstacle = this.goal.lengthSq() < 0.98 * (tx * tx + tz * tz);
    }
    stepVelocity(this.vel, this.goal, dt, this.footing);
    this.steered = true;

    // (a key let go: its next press casts again, whatever held the hero up meanwhile)
    for (const key of this.castThisHold) if (!this.keys.down(key)) this.castThisHold.delete(key);

    // a channel ends when every key that casts it is released (the same skill on two keys is held by either)
    if (this.channel) {
      const keys = this.keysOf(this.channel.skill), held = keys.filter((key) => this.keys.down(key));
      if (!held.length) this.stopChannel();
      else this.holdWith(keys, held);
    }
    // (out of the village's yard, or with the skill book open, nothing is cast: what was held is let go, what was aimed
    // given up)
    if (!this.armed || this.truce || this.rebinding) {
      if (this.channel) this.stopChannel();
      this.endAim();
      this.queued = null;
      if (!this.armed && this.inBag) this.unarmedPress();
      return;
    }
    this.holdAim();
    if (this.dashShut() || this.staggered) return;
    // the shot remembered from a press while busy: drawn now, and loosed at once if its key is up again (a tap)
    if (this.queued && !this.waits(this.queued.skill)) this.castQueued();
    const busy = !!(this.casting || this.channel);
    // (a challenge of basic attacks alone: the left button's skill, the rest locked, data/challenges.ts)
    const basicOnly = !!challengeRules()?.basicOnly;
    for (const key of SKILL_KEYS) {
      if (this.heldOffByUI(key)) continue;
      if (basicOnly && key !== 'mouse0') { if (this.keys.pressed(key) && this.skillAt(key)) this.lockedSkill(); continue; }
      const pressed = this.keys.pressed(key);
      const owed = !busy && !!this.sword?.due;
      if (!this.keys.down(key) && !pressed && !owed) continue;
      const skill = this.skillAt(key);
      if (!skill || (owed && !this.keys.down(key) && !pressed && skill.def.impl !== 'cleave')) continue;
      if (!busy && skill.def.impl === 'cleave' && this.sword && !this.sword.request()) continue;
      if (pressed && busy) {
        const cast = this.casting;
        const link = skill.def.combo && cast?.skill === skill && cast.dur - cast.t <= skill.def.combo.buffer;
        this.queued = (skill.def.draw || link) && !skill.impl.channel ? { skill, key } : null;
      }
      // (a tap up again within the frame still casts: read only while held, a 60 ms tap was lost at 10 fps)
      if (!this.keys.down(key) && busy) continue;
      this.refused = null;
      if (skill.impl.channel) {
        if ((!this.channel || this.channel.skill.def.block) && !this.casting) {
          this.startChannel(skill, key);
          // (a channel refused at the start is heard as an instant's press is)
          if (this.refused) this.denied(this.refused);
        }
      }
      else if (skill.def.aimed) { if (this.aiming?.key !== key) this.startAim(skill, key); }
      else if (!(skill.def.onPress && this.castThisHold.has(key)) && this.tryCast(skill, key) && skill.def.onPress) {
        // (cast once a press: a key held on is tried every frame until it casts, then no more till it's let go)
        this.castThisHold.add(key);
      }
      // (a press refused is heard; a key held on is tried every frame, and isn't: it casts once the skill is ready)
      if (pressed && this.refused) this.denied(this.refused);
    }
  }

  /** Whether `key` casts nothing because the pointer is over the page's UI: the mouse's buttons alone, whose press
   *  there is the UI's (a button clicked, an item picked up). The keyboard's keys cast on: with all of them held
   *  off, the pointer resting on the skill bar in a fight made 1 to 4 and Q do nothing (from play: "mouse was
   *  hovering over skill, in that case they dont do anything", #816). */
  private heldOffByUI(key: SkillKey): boolean {
    return this.keys.overUI(key);
  }

  /** An aimed skill's key held: aimed from now on (another being aimed is given up). */
  private startAim(skill: KnownSkill, key: SkillKey): void {
    this.endAim();
    this.aiming = { skill, key };
  }

  /**
   * The aimed skill let go: cast at the aim (once the hero is free, if an action is under way: as a shot pressed for
   * meanwhile, it waits for it).
   */
  private holdAim(): void {
    const a = this.aiming;
    if (!a) return;
    const held = this.keys.down(a.key);
    if (held && this.skillAt(a.key) === a.skill) return;
    this.endAim();
    // (its key's skill changed under it, a style's loadout: given up)
    if (held) return;
    // (where its preview was as it was let go, however the aim moves while it waits: the outline round one foe, the
    // mark went on another)
    const impl = a.skill.impl, at = (!impl.channel && impl.settle?.(this, a.skill.def, this.aim)) || this.aim.clone();
    const shield = !!this.channel?.skill.def.block;
    if ((!shield && this.waits(a.skill)) || this.casting && !a.skill.def.overCast || this.dashShut() || this.staggered) this.queued = { skill: a.skill, key: a.key, at };
    else if (!this.tryCast(a.skill, a.key, at) && this.refused) this.denied(this.refused);
  }

  /** Whether `s` has to wait for what he's at: a cast or a channel it isn't cast over, or another dash than it chains on. */
  private waits(s: KnownSkill): boolean {
    if ((this.casting || this.channel) && !s.def.overCast) return true;
    return !!this.dash && !!s.impl.dashes && !this.chainsOver(s);
  }

  /** The shot remembered from a press while busy, cast now the hero is free: refused, heard as its press would be. */
  private castQueued(): void {
    const q = this.queued!;
    this.queued = null;
    if (!this.tryCast(q.skill, q.key, q.at) && this.refused) this.denied(this.refused);
  }

  /**
   * Where the aimed skill would land, shown for this frame: once the foes have moved (`main`'s update), as the cast
   * would find them. Shown during the hero's own update, a mark's preview trailed its foe by the frame's move.
   */
  showAim(dt: number): void {
    const a = this.aiming;
    if (a && !a.skill.impl.channel) a.skill.impl.aim?.(this, a.skill.def, this.aim, dt);
  }

  /** No skill aimed any more: its preview gone, and not cast (a touch press cancelled: `ui/touch.ts`). */
  endAim(): void {
    const a = this.aiming;
    if (!a) return;
    this.aiming = null;
    if (!a.skill.impl.channel) a.skill.impl.aim?.(this, a.skill.def, null, 0);
  }

  /** `key`: the key casting it, which holds a drawn shot (`SkillDef.draw`) until it's let go; `at`: where it's cast (the
   *  aim by default) */
  tryCast(s: KnownSkill, key?: SkillKey, at: Vec3 = this.aim): boolean {
    this.refused = null;
    // (held into, never pressed: combat/powerStrike.ts)
    if (s.def.charged) return false;
    if (!this.armed && !s.def.ale) return false;
    if (this.staggered || !this.alive) return false;
    if (!this.noCooldowns && this.cooldownLeft(s.def.impl) > 0) { this.refused = 'cooldown'; return false; }
    // (over a cast or a channel only a skill cast over one, which leaves it going: Bull Rush as Steel Tempest spins; in
    // a dash only as an open one lets, and no charge or blink)
    if ((this.casting || (this.channel && !this.channel.skill.def.block)) && !s.def.overCast) return false;
    // (nothing over a cast he stands still through: the tavern's ale is drunk to its end)
    if (this.casting?.skill.def.still) return false;
    if (this.dash && (this.dashShut() || (s.impl.dashes && !this.chainsOver(s)))) return false;
    if (!this.sandbox && !this.freeEnergy && this.energy < this.costOf(s.def)) { this.lowEnergy(); this.refused = 'energy'; return false; }
    const target = at.clone();
    const fit = s.impl.channel || !s.impl.canCast || s.impl.canCast(this, s.def, target);
    if (fit !== true) { this.noTarget(fit || undefined); this.refused = 'target'; return false; }
    // Only a cast that can actually start lowers the shield; failed cooldown/energy/target checks keep it up. A skill
    // cast over a channel (Bull Rush) leaves it raised, as it leaves any channel going: lowered, the charge behind the
    // shield ran bare (`lab rush`'s shield casts, since #399).
    if (this.channel?.skill.def.block && !s.def.overCast) this.stopChannel();
    // (the house of records' favourite skill: the local hero's casts in a run)
    if (this.local) countCast(s.def.impl);
    // Choose the entry from the last rendered draw before the cast takes the hand.
    const plan = !s.impl.channel ? s.impl.form?.(this, s.def, target) : undefined;
    if (!s.def.ale) this.sword?.attack();
    const form = plan?.form, run = plan?.run ?? 0;
    const cut = form === undefined ? undefined : s.def.combo?.cuts[form];
    this.combo = null;
    const dur = s.def.still ? s.def.castTime : s.def.castTime * (cut?.time ?? 1) / this.haste;
    const nockT = this.nockTime(s), n = nockT ? { n: nockT } : {};
    // (casting anything else forgets a queued shot)
    if (this.queued?.skill !== s) this.queued = null;
    if (s.def.draw && key) {
      // drawn while the key is held, loosed when it's let go (update)
      const drawT = s.def.draw / this.haste;
      this.casting = { skill: s, t: 0, dur: Infinity, fireAt: Infinity, fired: false, target, key, drawT, nockT };
      if (facesAim(s)) this.faceTowards(target);
      this.tell({ t: 'cast', s: s.def.impl, dur: drawT, x: target.x, z: target.z, h: 1, ...n });
      if (this.local) emit('skillUsed', s.def.impl);
      return true;
    }
    if (this.local) emit('skillUsed', s.def.impl);
    if (dur <= 0) { this.fire(s, target); return true; }
    const turn = plan?.turn, motion = plan?.motion;
    this.casting = { skill: s, t: 0, dur: run + nockT + dur, fireAt: run + nockT + dur * (cut?.fireAt ?? s.def.fireAt ?? 0.55), fired: false, target, nockT, form, turn, run, motion, key };
    // the hero turns after the live aim, never snapping to each cast's: with fire held while the mouse
    // moves, a snap per cast (and holding that aim through the cast) turns it in steps
    if (facesAim(s) && !cut) this.faceTowards(target);
    this.tell({ t: 'cast', s: s.def.impl, dur: run + nockT + dur, x: target.x, z: target.z, form, turn, motion, run: run || undefined, ...n });
    return true;
  }

  /**
   * A skill the hotbar shows held up by another action (it can't be cast now): every other skill while a free-move
   * cast (the draught) is under way, and a consumable while any other action is, until the hero has been free for
   * `BUSY_HOLD`. A held attack is free for a frame between its blows, and its key, tried first, takes that frame; shown
   * free then, the draught's slot flashed with every blow. Not every skill while anything is cast: an attack held down
   * would dim the whole bar.
   */
  heldUp(s: KnownSkill): boolean {
    const under = this.casting?.skill;
    if (under === s || this.channel?.skill === s) return false;
    if (under?.def.freeMove) return true;
    return s.def.tags.includes('consumable') && G.time - this.busyAt < BUSY_HOLD;
  }

  /** A bow's hero's arrow on the string: on it once taken from the quiver, gone with the shot (the reload puts the next on as
   *  the cast ends: cut short, it's taken out again next time), and put back after a while without a shot. */
  private tickQuiver(dt: number): void {
    const q = this.cls.quiver, c = this.casting;
    if (!q) return;
    // (a bow's channel shoots arrow after arrow: it takes them from the quiver and lays them on the string itself)
    if (this.channel?.skill.impl.anim === 'bow') this.sinceShot = 0;
    else if (c && isBowShot(c.skill)) {
      this.sinceShot = 0;
      if (!c.fired && c.t >= (c.nockT ?? 0)) this.nocked = Math.max(this.nocked, c.skill.def.missiles ?? 1);
    } else if (this.gear.weapon !== 'Crossbow' && (this.sinceShot += dt) > q.idle) this.nocked = 0;
  }

  /** `power`: how far a drawn shot was drawn (1 for any other cast) */
  fire(s: KnownSkill, target: Vec3, power = 1, form?: number): void {
    if (s.impl.channel) return;
    if (isBowShot(s)) this.nocked = 0;
    // sandbox (lobby practice) and the training cheats: no costs or cooldowns
    if (!this.sandbox) {
      if (!this.freeEnergy) this.energy -= this.costOf(s.def);
      if (!this.noCooldowns) {
        this.cooldowns.set(s.def.impl, this.cooldownOf(s.def));
        if (s.def.overCooldownCost) this.runCost(s.def);
      }
    }
    if (this.driven) this.tell({ t: 'fire', s: s.def.impl, x: target.x, z: target.z, px: this.pos.x, pz: this.pos.z, f: this.facing, form, ...(s.def.draw ? { k: power } : {}), ...(target.y > 0 ? { y: Math.round(target.y * 100) / 100 } : {}) });
    if (this.local) recorder.mark(`cast ${s.def.impl}`);
    s.impl.cast(this, s.def, target, power, form);
    slamAfter(this, s, target);
  }

  /** A cast of `def` that costs more within its cooldown: one more of its run, and its whole cooldown to wait again as
   *  no Frenzy waives it (from play: "the only way to reset its cast time is to let it cooldown naturally"). */
  private runCost(def: SkillDef): void {
    const casts = (this.costRuns.get(def.impl)?.casts ?? 0) + 1;
    this.costRuns.set(def.impl, { casts, left: cooldownFor(def, 0, this.stats.cdr) });
  }

  /** Follow the close foe under the ray and ease across its silhouette onto the live floor aim. */
  private updateBowContact(cast: CastState, dt: number): void {
    const seen = this.aimFoe;
    const foe = seen && this.keys.foe === seen
      && Math.hypot(seen.pos.x - this.pos.x, seen.pos.z - this.pos.z) <= BOW_CONTACT.range ? seen : null;
    const shot = this.keys.shot;
    if (!foe && (this.keys.foe || this.keys.touch || shot.y > 0.02)) {
      cast.bowContact = undefined;
      return;
    }
    const target = foe ? this.keys.foePoint : shot;
    const contact = cast.bowContact;
    if (!contact) {
      cast.bowContact = { foe, touched: !!foe, at: target.clone(), foeAt: foe?.pos.clone() ?? new Vec3() };
      return;
    }
    if (contact.foe !== foe) {
      contact.handoff = !contact.foe || !foe ? { from: contact.at.clone(), elapsed: 0 } : undefined;
      contact.foe = foe;
      if (foe) { contact.foeAt.copy(foe.pos); contact.touched = true; }
      if (!contact.handoff) contact.at.copy(target);
    } else if (foe) {
      const dx = foe.pos.x - contact.foeAt.x, dz = foe.pos.z - contact.foeAt.z;
      contact.at.x += dx;
      contact.at.z += dz;
      if (contact.handoff) {
        contact.handoff.from.x += dx;
        contact.handoff.from.z += dz;
      }
      contact.foeAt.copy(foe.pos);
    }
    const handoff = contact.handoff;
    if (handoff) {
      handoff.elapsed += dt;
      const progress = smooth(Math.min(1, handoff.elapsed / BOW_CONTACT.groundEase));
      _bowHandoff.lerpVectors(handoff.from, target, progress);
      const step = contact.at.distanceTo(_bowHandoff);
      contact.at.lerp(_bowHandoff, step > 0 ? Math.min(1, BOW_CONTACT.handoffSpeed * dt / step) : 1);
      if (progress >= 1 && contact.at.distanceToSquared(target) < 1e-6) contact.handoff = undefined;
    } else if (foe) contact.at.lerp(target, 1 - Math.exp(-BOW_CONTACT.follow * dt));
    else contact.at.copy(target);
  }

  /** A drawn shot is loosed: what follows the release (the follow-through, the next arrow) is the cast's time. */
  private loose(c: CastState, power: number): void {
    c.fired = true; c.power = power; c.fireAt = c.t;
    c.dur = c.t + c.skill.def.castTime / this.haste;
  }

  /** A remote player's action, replayed as its owner reported it. */
  /** How long `s` cast now takes its arrows from the quiver first (s): a bow's shot with fewer arrows on the string
   *  than it looses; 0 for any other. */
  nockTime(s: KnownSkill): number {
    const q = this.cls.quiver;
    return q && isBowShot(s) && this.nocked < (s.def.missiles ?? 1) ? q.fetch / this.haste : 0;
  }

  /** A skill he knows by its id: his class's, or the tavern's brews every hero knows off his bar (data/tavern.ts). */
  skillOf(id: string): KnownSkill | undefined {
    const move = giantMove(id);
    if (move && this.cls.id === 'warrior') return move;
    const brew = Object.values(BREWS).find((b) => b.def.impl === id)?.def;
    return formed(this, this.known.get(id)) ?? (brew ? { def: brew, impl: SKILL_IMPLS[id] } : undefined);
  }

  /** The ale the tavern's keeper slid across to him, drunk facing `at` (the bar): false if he's busy, out or dead. */
  drinkAle(at: Vec3, brew: BrewId = 'ale'): boolean {
    const ale = this.skillOf(brew);
    return !!ale && this.tryCast(ale, undefined, at);
  }

  replay(a: PlayerAction): void {
    if (ROOM_HERO) throw Error('A room cannot replay a local cast');
    if (a.t === 'che') { this.stopChannel(); return; }
    if (a.t === 'chh') { this.hands = a.h; return; }
    if (a.t === 'hurt') { this.applyHit(a.r); return; }
    if (a.t === 'died') { if (this.alive) this.die(); return; }
    if (a.t === 'stun') { this.stun(a.d); return; }
    if (a.t === 'halt') { this.haltDash(); return; }
    if (a.t === 'brace') { if (a.p) this.reachPeak(); else this.holdReady(a.k); return; }
    if (a.t === 'lower') { if (this.casting?.brace) this.casting = null; return; }
    if (a.t === 'held') { this.heldUntil = G.time + a.s; this.heldFrozen = a.f === 1; return; }
    const s = this.skillOf(a.s);
    // (a hidden partner's casts let go: away, banked or out of the hall of heroes, its spells were drawn all the same)
    if (!s || !this.alive || !this.obj.visible) return;
    if (a.t === 'cast') {
      const target = new Vec3(a.x, 0, a.z);
      const nockT = a.n ?? 0;
      const fire = s.def.combo?.cuts[a.form ?? 0]?.fireAt ?? s.def.fireAt ?? 0.55;
      const lead = nockT + (a.run ?? 0);
      if (a.motion?.strike) { this.letStrike(s, a.motion, target, a.form); return; }
      this.casting = a.h
        ? { skill: s, t: 0, dur: Infinity, fireAt: Infinity, fired: false, target, replay: true, drawT: a.dur, nockT }
        : { skill: s, t: 0, dur: a.dur, fireAt: lead + (a.dur - lead) * fire, fired: false, target, replay: true, nockT, form: a.form, turn: a.turn, run: a.run, motion: a.motion };
    } else if (a.t === 'fire') {
      // (the way it faced as it fired; where it stood is where its reports have it now, played in step with them)
      // (its own cast's: a skill cast over another, Bull Rush over a Power Strike, leaves that one to land as it will)
      this.facing = a.f;
      const own = this.casting?.skill === s ? this.casting : null;
      if (own?.drawT && !own.fired) this.loose(own, a.k ?? 1);
      else if (own) { own.fired = true; own.brace = undefined; }
      this.fire(s, new Vec3(a.x, a.y ?? 0, a.z), a.k ?? 1, a.form);
    } else if (!this.channel) {
      if (a.h) this.hands = a.h;
      this.channel = { skill: s, key: a.k, state: (s.impl as ChannelSkill).start(this, s.def), t: 0, held: 0 };
    }
  }

  /** The cut under way stopped in its wind-up, `strike` held ready. */
  holdReady(strike: Strike): void {
    const c = this.casting;
    if (!c?.motion || c.fired) return;
    if (c.brace) { c.brace.strike = strike; c.brace.since = 0; c.brace.changed = true; }
    else c.brace = bracing(strike, paceOf(this.gear.weapon));
    // (the press that called a strike back is no tap for the next cut)
    this.queued = null;
    // (a press may yet be a tap, whose cut goes on: told only once it's held, `showReady`, or a rival saw it stop)
    if (c.brace.changed || c.motion.strike) this.showReady(strike);
  }

  /** The strike he holds ready told to the other games, once: their copy of him raises it. */
  showReady(strike: Strike): void {
    const brace = this.casting?.brace;
    if (!brace || !this.driven) return;
    brace.shown = true;
    this.raised = true;
    this.tell({ t: 'brace', k: strike });
  }

  /** The strike he holds has become a Power Strike: told to the other games, seen on his weapon and heard. */
  reachPeak(): void {
    const brace = this.casting?.brace;
    if (!brace || brace.peak) return;
    brace.peak = true;
    if (this.driven) this.tell({ t: 'brace', k: brace.strike, p: 1 });
    const at = this.castPoint;
    warBurst('steel', at, 0xffc070, this.eyes ? 0.35 : 0.8, this.facing, at.y);
    sfx.strikePeak();
  }

  /** Whether the others were told of a strike held ready that he still holds, or let go. */
  private raised = false;
  /** A raise that ended with no strike told to the others, whose copies hold it up until they hear of its end. */
  private tellLowered(): void {
    if (!this.raised || this.casting?.brace?.shown) return;
    this.raised = false;
    if (!this.casting?.motion?.strike) this.tell({ t: 'lower' });
  }

  /** How far he turns off the way the view `look`s, to the foe his strike is meant for (rad): eased in, and out again. */
  private turnIn(look: number, dt: number): number {
    // (and stays on one whose back he has just opened, well round to his right: turned back to the view, his strike went by it)
    const foe = this.casting?.foe ?? (this.casting || this.moveHeading === undefined ? openedBy(this, KEEPS_OPENED.within) : undefined);
    const off = foe?.alive ? Math.atan2(foe.pos.x - this.pos.x, foe.pos.z - this.pos.z) - look : 0;
    const wanted = Math.max(-KEEPS_OPENED.turns, Math.min(KEEPS_OPENED.turns, Math.atan2(Math.sin(off), Math.cos(off))));
    this.turnedIn += (wanted - this.turnedIn) * (1 - Math.exp(-(foe ? 20 : 9) * dt));
    return Math.abs(this.turnedIn) < 1e-4 ? 0 : this.turnedIn;
  }

  /** A held strike let go: its cut from where he held it, on its own clock. */
  letStrike(skill: KnownSkill, motion: CleaveMove, target: Vec3, form?: number, foe?: Enemy): void {
    const { beat, wind, out } = STRIKES[motion.strike!], pace = paceOf(this.gear.weapon) / this.haste, fireAt = wind * pace, dur = (wind + out) * pace;
    this.casting = { skill, t: beat * fireAt, dur, fireAt, fired: false, target, form, motion, foe, replay: !this.driven || undefined, key: this.casting?.key,
      clicked: this.casting?.clicked };
    if (this.driven) this.tell({ t: 'cast', s: skill.def.impl, dur, x: target.x, z: target.z, form, motion });
  }

  /**
   * Stunned for `seconds` (a Bull Rush that rammed a crowd, #560): what he casts or holds is let go, nothing stays
   * aimed or queued, and he stands reeling in the stagger's pose with stars over his head until it passes, unable to
   * move, attack or cast. His own game judges it, as it moves him, and tells the partners' (`stun`), whose copy of him
   * reels as long.
   */
  stun(seconds: number): void {
    // (nothing stuns a colossus)
    if (!this.alive || seconds <= 0 || unshaken(this)) return;
    this.stunnedUntil = G.time + seconds;
    this.stunLong = seconds;
    this.combo = null;
    if (this.channel) this.stopChannel();
    this.casting = null;
    this.queued = null;
    this.endAim();
    floatText(this.pos.x, 2.7, this.pos.z, 'Stunned', 'info', '#ffd27a');
    sfx.bullDazed();
    if (!this.local) return;
    addShake(0.2);
    this.tell({ t: 'stun', d: round2(seconds) });
  }

  /** The dash stopped short where he is (a Bull Rush its load or a boss stopped, #397): its hold after it as ever. His
   *  own game decides it and tells the partners', whose copy's charge stops with it (`halt`). */
  haltDash(): void {
    const d = this.dash;
    if (!d || d.t >= d.dur) return;
    d.t = d.dur;
    if (this.driven) this.tell({ t: 'halt' });
  }

  /** How far through his stagger he is (0..1): a stun's, else a broken guard's. */
  private staggerShare(): number {
    if (this.stunned) return 1 - (this.stunnedUntil - G.time) / this.stunLong;
    return 1 - (this.guardBroken - G.time) / BLOCK.guardBreak;
  }

  /** Rush along `dir` (normalized, on the ground) at `speed` for `dur` seconds; `step` runs every frame of it. Cast as
   *  an open dash runs, it rides on that one instead, its own way given up: posed over its legs for its time (Twin
   *  Fangs' lunge in Bull Rush's charge, its cuts landing as it runs; put in the charge's place, it cut it short). */
  startDash(dir: Vec3, speed: number, dur: number, { lift = 0, anim = 'charge', hold = 0, through = false, open = false, rips = false, parts = false, step, pace, chains = false, grips, faces }: DashOpts = {}): void {
    const again = chains && this.dash?.anim === anim;
    if (this.dash?.open && this.dashRunning() && !again) { this.dash.ride = { anim, t: 0, dur: dur + hold }; return; }
    // (the yard's fence holds dashes too: Bull Rush through the gate carried him out of the training grounds, #1193;
    // the yard is convex, so an end kept in keeps the whole dash in)
    if (yardBinds() && speed > 0 && dur > 0) {
      const n = Math.hypot(dir.x, dir.z) || 1;
      dur = Math.min(dur, Math.max(yardDashLen(this.pos.x, this.pos.z, dir.x / n, dir.z / n) * n / speed, 1e-3));
    }
    this.rootedUntil = -1;
    this.dash = { vx: dir.x * speed, vz: dir.z * speed, t: 0, dur, hold, lift, anim, through, open, rips, parts, step, pace, grips, faces };
    if (parts) this.partedAt = G.time + dur;
    this.facing = faces ?? Math.atan2(dir.x, dir.z);
  }

  /** Whether `s` may be cast again over its own dash, running or holding at its stop: a skill free at a full Frenzy
   *  (Bloodrush) while it's full, so it chains one dash into the next (from play: "bloodrush appears disabled after
   *  casting it.... for like a sec... I should be able to chain multiple when on full frenzy"). Each chain is a press
   *  of its own: the skill casts once a press (`onPress`), as a key held on is tried every frame, and chained on a
   *  held key every frame began a new dash, its Energy paid each time ("bloodrush drains all energy somehow"). */
  private chainsOver(s: KnownSkill): boolean {
    if (!s.def.freeAtFullFrenzy || !frenzyFull(this.frenzy)) return false;
    return this.dash?.anim === s.impl.anim && !this.dash.ride;
  }

  /** Whether a dash keeps the hero from casting (any but an open one, `DashOpts.open`, and one with a lunge riding
   *  on it, as its own would). */
  dashShut(): boolean {
    return !!this.dash && (!this.dash.open || !!this.dash.ride);
  }

  /** A particular short walk at up to `speed` m/s. Moving the coordinate
   * origin preserves the target. Steering or picking a new spot cancels it. */
  walkAt(to: Vec3, speed: number): void {
    this.walkTo = to;
    this.pacedWalk = { to, speed };
  }

  /** A continuous outdoor crossing. Replant from the pose already on the
   * screen in the new coordinate system, keeping the stride and heading.
   * The route's arrays are in the old world even though the target moved. */
  shiftOutdoorOrigin(dx: number, dz: number): void {
    for (const v of [this.pos, this.obj.position, this.walkTo]) if (v) {
      v.x += dx;
      v.z += dz;
    }
    this.routeFor = null;
    this.route.length = 0;
    this.routePassed = [NaN, NaN];
    this.routeAt = -Infinity;
    this.obj.updateWorldMatrix(true, true);
    (this.model.joints?.root.userData.legs as LegIK | undefined)?.resume(this.phase);
  }

  /** The spot he walks to moved on to `to`: the pointer's under a held button, or someone he goes to who walks. While it
   *  goes on moving he brakes only for what he gains on it: braked for as a spot that stands, the pointer held 2 m before
   *  him, which the camera takes on with him, slowed the Warrior's run by a third. */
  walkAfter(to: Vec3): void {
    const took = Math.max(1e-3, G.time - this.routeFound);
    const { movesOn, walkTo } = this;
    movesOn.pace = walkTo ? Math.hypot(to.x - walkTo.x, to.z - walkTo.z) / took : 0;
    movesOn.till = G.time + took * MOVES_ON;
    movesOn.to = this.walkTo = to;
  }

  /** The spot `metres` along the way he walks of himself, and past its end on to `beyond` (what he goes to use); its end where it's
   *  shorter. Null while he walks nowhere, or his way isn't found yet. */
  wayAhead(metres: number, beyond: readonly [number, number] | null = null): readonly [number, number] | null {
    if (!this.walkTo || this.routeFor !== this.walkTo) return null;
    let at: readonly [number, number] = [this.pos.x, this.pos.z], left = metres;
    for (const next of beyond ? [...this.route, beyond] : this.route) {
      const [x, z] = [next[0] - at[0], next[1] - at[1]], leg = Math.hypot(x, z);
      if (leg > left) return [at[0] + (x * left) / leg, at[1] + (z * left) / leg];
      left -= leg;
      at = next;
    }
    return at;
  }

  /** The spot he walks to moves on no more (the button let go): he brakes for it from now. */
  spotStands(): void {
    this.movesOn.to = null;
  }

  /** How fast he goes with the next point of his way `near` ahead, at `speed` at the most (m/s): what he can stop from by
   *  the way's end, and what he can take its next corner at. */
  private wayPace(near: number, speed: number): number {
    let left = near;
    for (let next = 1; next < this.route.length; next++) {
      left += Math.hypot(this.route[next][0] - this.route[next - 1][0], this.route[next][1] - this.route[next - 1][1]);
    }
    let pace = Math.min(speed, paceToStop(left, this.footing));
    const { to, pace: spotPace, till } = this.movesOn;
    // (as fast as before within a metre of it: any faster, he'd be past where the pointer last was before it's read again)
    if (to === this.walkTo && G.time < till) pace = Math.max(pace, Math.min(speed * Math.min(1, left), pace + spotPace));
    return this.route.length > 1 ? Math.min(pace, this.cornerPace(near)) : pace;
  }

  /** How fast he may go with the next corner of his way `near` ahead (m/s): what he can turn it at and what he can slow to
   *  that from here. No limit where he can cut it and has room past it, as he mostly does round furniture. */
  private cornerPace(near: number): number {
    const [corner, next] = this.route;
    if (this.corner.at !== corner) {
      const [intoX, intoZ] = [(corner[0] - this.pos.x) / (near || 1), (corner[1] - this.pos.z) / (near || 1)];
      const [outX, outZ] = [next[0] - corner[0], next[1] - corner[1]];
      const turn = Math.abs(Math.atan2(intoX * outZ - intoZ * outX, intoX * outX + intoZ * outZ));
      const [x, z] = [corner[0] - intoX * ROUTE_PASSED * 0.8, corner[1] - intoZ * ROUTE_PASSED * 0.8];
      const cut = lineClear(x, z, next[0], next[1], this.radius, -Infinity, false, standsAloft());
      const leg = Math.hypot(outX, outZ);
      // (his last step to a seat is timed to his sitting down: slowed there, his foot flew to its place)
      const toSeat = this.sitting.walking && this.route.length === 2;
      const free = turn < 0.6 || toSeat || (cut && leg > CORNER.short);
      const off = cut ? Math.min(ROUTE_PASSED, leg / 2) : CORNER.off;
      this.corner.at = corner;
      this.corner.off = off;
      const round = Math.max(CORNER.tight, off / Math.tan(Math.min(3, turn) / 2));
      this.corner.pace = free ? Infinity : Math.sqrt(this.footing.brake * round);
    }
    // (he begins to turn that far before it)
    return paceToStop(Math.max(0, near - this.corner.off), this.footing, this.corner.pace);
  }

  /** The point the hero heads for on his way to `to`: the way found again when `to` changed, each point passed once
   *  he's within a stride of it (`ROUTE_PASSED`). */
  private routeStep(to: Vec3): [number, number] {
    if (this.routeFor !== to) {
      this.routeFor = to;
      this.routeFound = G.time;
      const [ahead] = this.route;
      // (`to.y`: the height of the floor it's on, where the place has two: up in the loft from the room under it)
      this.route = walkPath(this.pos.x, this.pos.z, to.x, to.z, this.radius, to.y);
      // (the button held, a new aim each few frames: one that leads on the same way doesn't send him back to the corner
      // he's just passed, as each did between a turret's door and the point before it)
      const [first, second] = this.route;
      const held = G.time - this.routeAt < AIM_HELD;
      if (held && ahead && second && sameSpot(first, this.routePassed) && sameSpot(second, ahead)) this.route.shift();
    }
    this.routeAt = G.time;
    if (this.stopsShort(to)) this.route = walkPath(this.pos.x, this.pos.z, to.x, to.z, this.radius, to.y);
    while (this.route.length > 1) {
      const [x, z] = this.route[0];
      const near = Math.hypot(x - this.pos.x, z - this.pos.z);
      if (near > ROUTE_PASSED) break;
      const [nx, nz] = this.route[1];
      if (near > ROUTE_REACHED && !lineClear(this.pos.x, this.pos.z, nx, nz, this.radius, -Infinity, false, standsAloft())) break;
      this.routePassed = this.route.shift()!;
    }
    return this.route[0] ?? [to.x, to.z];
  }

  /** Whether he's come to a stop against something on his way to `to`, told once at each place he does. (Coming out of the
   *  keep's bakery the Warrior swung wide of the way by his own weight and leant on the next doorway's jamb for good: the
   *  point he was heading for lay straight behind it.) */
  private stopsShort(to: Vec3): boolean {
    const { x, z } = this.pos, { stopped } = this;
    if (stopped.to !== to) stopped.at = [NaN, NaN];
    if (stopped.to !== to || Math.hypot(this.vel.x, this.vel.z) > STOPPED.pace) stopped.since = G.time;
    stopped.to = to;
    if (G.time - stopped.since < STOPPED.after || Math.hypot(to.x - x, to.z - z) < ROUTE_REACHED) return false;
    if (Math.hypot(x - stopped.at[0], z - stopped.at[1]) < ROUTE_REACHED) return false;
    stopped.at = [x, z];
    stopped.since = G.time;
    return true;
  }

  /**
   * The speed `goal` asks of him out toward the wall no more than he can brake from in the room left before it (as
   * one slows walking up to a wall): stopped by it in a frame from a run, the legs were thrown past their ranges.
   */
  private slowForWall(goal: Vec3, directed: boolean): void {
    const brake = Math.min(WALL_BRAKE, BRAKE_SHARE * this.footing.brake);
    this.slowForRim(goal, brake, directed);
    const speed = Math.hypot(goal.x, goal.z);
    if (speed < 1e-3) return;
    const reach = directed ? roomForSolid(speed, this.footing) : (speed * speed) / (2 * brake);
    const { pos, radius } = this;
    // (a little under his girth: a wall he slides along is beside him, never before him)
    if (!G.arena.wall.faceAhead(pos.x, pos.z, goal.x / speed, goal.z / speed, radius - WALL_BESIDE, reach, FACE_AHEAD)) return;
    const { off, nx, nz } = FACE_AHEAD;
    const into = -(goal.x * nx + goal.z * nz);
    const most = directed ? paceAtSolid(off - WALL_BESIDE, this.footing)
      : Math.sqrt(2 * brake * Math.max(0, off - WALL_BESIDE));
    if (into <= most) return;
    goal.x += nx * (into - most);
    goal.z += nz * (into - most);
  }

  /** The same by an arena's rim, straight out from its middle. */
  private slowForRim(goal: Vec3, brake: number, directed: boolean): void {
    const r = Math.hypot(this.pos.x, this.pos.z);
    if (r < 1e-3) return;
    const ux = this.pos.x / r, uz = this.pos.z / r;
    const out = goal.x * ux + goal.z * uz;
    if (out <= 0) return;
    const room = G.arena.wall.roomOut(this.pos.x, this.pos.z, this.radius);
    const most = directed ? paceAtSolid(room, this.footing) : Math.sqrt(2 * brake * Math.max(0, room));
    if (out <= most) return;
    goal.x -= ux * (out - most);
    goal.z -= uz * (out - most);
  }

  /** Moves him by (dx, dz) over `dt`, kept off the world (`kept`) in steps of `WORLD_STEP` at most, so nothing thinner
   *  than a frame's move is passed through. */
  private moveThroughWorld(dx: number, dz: number, dt: number, kept: boolean): void {
    const steps = kept && !worldOnce ? Math.max(1, Math.ceil(Math.hypot(dx, dz) / WORLD_STEP)) : 1;
    for (let i = 0; i < steps; i++) {
      this.pos.x += dx / steps;
      this.pos.z += dz / steps;
      if (kept) this.resolveWorld(dt / steps);
    }
  }

  /** Kept off the props, then the wall, his speed into what pushed him back let go: pressed against the wall at a
   *  run, he kept running into it, his legs striding in place past their ranges. */
  private resolveWorld(dt: number, motion?: DisplayMotion): void {
    const pos = motion?.point ?? this.pos;
    const v = motion ? _slide.set(motion.vx, 0, motion.vz) : this.vel;
    let x = pos.x, z = pos.z;
    resolveProps(pos, this.radius, motion ? undefined : this.sitting.relaxed ?? heroReading.relaxed(this));
    slide(pos, v, pos.x - x, pos.z - z, 0, dt, motion?.goal);
    x = pos.x;
    z = pos.z;
    G.arena.wall.keepIn(pos, this.radius);
    slide(pos, v, pos.x - x, pos.z - z, WALL_GRIP, dt, motion?.goal);
    if (motion) {
      motion.vx = v.x;
      motion.vz = v.z;
    }
  }

  /** A dash's time on, and the time of what rides on it, let go once over. */
  private dashOn(d: DashState, dt: number): void {
    d.t += dt;
    if (d.ride && (d.ride.t += dt) >= d.ride.dur) d.ride = undefined;
  }

  /** The dash over: what rides on it held on standing for the rest of its time, as its own dash would have held it
   *  (Twin Fangs cast late in a charge's run, its cuts posed to their end). */
  private dashOver(d: DashState): void {
    const r = d.ride;
    this.dash = r ? { vx: 0, vz: 0, t: r.t, dur: r.t, hold: r.dur - r.t, lift: 0, anim: r.anim, through: false, open: false, rips: false } : null;
  }

  /** How far a frame may push him and a foe out of each other (m): not at all while his dash goes through them, then only so
   *  fast for a moment, or one he came to a stop in was flung out of him in a frame. */
  pushOff(dt: number): number {
    if (this.dash?.parts && this.dashRunning()) return 0;
    return pushMost(Math.max(0, G.time - this.partedAt), dt);
  }

  /** Whether a dash is running (not yet into its hold): the body kept on its way, not turned to the aim. */
  private dashRunning(): boolean {
    return !!this.dash && this.dash.t < this.dash.dur;
  }

  startChannel(s: KnownSkill, key: SkillKey): void {
    if (!this.armed || !s.impl.channel || this.casting || this.channel?.skill === s || (s.def.block && this.dash)) return;
    if (this.channel && !this.channel.skill.def.block) return;
    // a broken guard can't be raised again until the shield recovers
    if (this.staggered) return;
    if (!this.sandbox && !this.freeEnergy && this.energy < s.def.cost * 0.2) { this.lowEnergy(); this.refused = 'energy'; return; }
    if (s.impl.canStart && !s.impl.canStart(this, s.def)) { this.noTarget(); this.refused = 'target'; return; }
    if (this.channel) this.stopChannel();
    if (this.local) recorder.mark(`channel ${s.def.impl}`);
    // (the hand its key casts it from, before it starts: its look is made for it)
    const keys = this.keysOf(s);
    this.hands = handsOf(keys, [key]);
    this.channel = { skill: s, key, state: s.impl.start(this, s.def), t: 0, held: 0 };
    if (!s.def.block) this.combo = null;
    this.queued = null;
    this.tell({ t: 'chs', s: s.def.impl, k: key, ...(this.bare ? { h: this.hands } : {}) });
    if (this.local) emit('skillUsed', s.def.impl);
  }

  /** A held block comes back in the same update that a swing finishes, never during it or a dash. */
  private resumeHeldBlock(): void {
    if (this.idle || !this.active || this.casting || this.channel || this.dash || this.staggered) return;
    for (const key of SKILL_KEYS) {
      if (!this.keys.down(key) || this.heldOffByUI(key)) continue;
      const skill = this.skillAt(key);
      if (skill?.def.block) { this.startChannel(skill, key); return; }
    }
  }

  /** The keys that cast `s` now, in the bar's order. */
  private keysOf(s: KnownSkill): SkillKey[] {
    return SKILL_KEYS.filter((key) => this.skillAt(key) === s);
  }

  /** The channel held by `held` of its `keys`: the hands they cast it from, told to the partners as it changes. */
  private holdWith(keys: SkillKey[], held: SkillKey[]): void {
    const hands = handsOf(keys, held);
    if (hands === this.hands) return;
    this.hands = hands;
    if (this.bare) this.tell({ t: 'chh', h: hands });
  }

  /** No weapon held by a hero whose weapons have schools: both his hands are free to cast (the mage's lance). */
  get bare(): boolean { return !!this.cls.schools && !this.gear.weapon; }

  /** A channel that can be cast from both hands is, now: none held, and two of its keys held together. */
  get bothHands(): boolean { return this.bare && this.hands === 'both'; }

  stopChannel(): void {
    const ch = this.channel;
    if (!ch) return;
    this.channel = null;
    (ch.skill.impl as ChannelSkill).stop(this, ch.skill.def, ch.state);
    if (this.driven) this.tell({ t: 'che' });
  }

  /** A bound key pressed with the bag open outside the village's training yard, where nothing is cast: a note over
   *  him says where skills are (from play: "skills need to still be blocked from use when outside training yard in
   *  the village.... lets show a message for it, if user attempts to cast them in inventory mode"). A click on the
   *  panels is theirs, not a press, and the left button's never says it: from above it walks him (`clickWalks` in
   *  `game/village.ts`; from play, "in village ... it says cannot cast skills outside of training yard, lets suppress
   *  that message for LMB"). */
  private unarmedPress(): void {
    const pressed = SKILL_KEYS.some((key) =>
      key !== 'mouse0' && this.keys.pressed(key) && !this.heldOffByUI(key) && this.skillAt(key));
    if (!pressed || G.time - this.lastUnarmed < 1.2) return;
    this.lastUnarmed = G.time;
    this.unarmedSaid++;
    floatText(this.pos.x, 2.6, this.pos.z, 'Skills are cast in the training yard', 'info', '#e8c27a');
  }

  lowEnergy(): void {
    if (G.time - this.lastLowEnergy < 1.2) return;
    this.lastLowEnergy = G.time;
    floatText(this.pos.x, 2.6, this.pos.z, 'Not enough energy', 'info', '#62d0ff');
  }

  /**
   * A press that cast nothing (#572): a soft sound saying so, a knock for a skill cooling or with nothing to cast at
   * and a fizzle for one short of energy (`sfx.denied`). At most one every `DENIED_EVERY` s of the game's time, so a
   * key mashed doesn't rattle; this game's own hero's alone (a partner's copy never presses), and never in free
   * casting, where nothing is refused.
   */
  denied(why: Denial): void {
    if (!this.local || this.sandbox) return;
    if (G.time - this.deniedAt < DENIED_EVERY) return;
    this.deniedAt = G.time;
    sfx.denied(why);
  }

  /** a skill pressed that a challenge locks (basic attacks only): said over him, now and then */
  private lockedSkill(): void {
    if (!this.local || G.time - this.lastNoTarget < 1.2) return;
    this.lastNoTarget = G.time;
    sfx.denied('cooldown');
    floatText(this.pos.x, 2.6, this.pos.z, 'Basic attacks only', 'info', '#e8d9b0');
  }

  /** a skill that needs something to cast at (a mark, a foe) found nothing */
  private noTarget(why = 'No target'): void {
    if (G.time - this.lastNoTarget < 1.2) return;
    this.lastNoTarget = G.time;
    floatText(this.pos.x, 2.6, this.pos.z, why, 'info', '#e8d9b0');
  }

  faceTowards(p: Vec3, instant = false): void {
    // A table drink follows the seat. Clicking a HUD button must not turn
    // the hero away from the mug during the lift or the return.
    if (this.sitting.guided && this.casting?.skill.def.ale) return;
    const a = Math.atan2(p.x - this.pos.x, p.z - this.pos.z);
    this.facing = instant ? a : angleDamp(this.facing, a, 18, G.dt);
  }

  // --- update -----------------------------------------------------------------------
  update(dt: number, draw = true, showcase: ActionState | null = null): void {
    const t = G.time;
    // In a Patch room only bots are Players. Guests are HeroCopy, with no playback here.
    if (ROOM_HERO) {
      if (!this.bot || this.local) throw new Error('Only driven AI heroes can step in a Patch room');
    } else if (!this.driven) {
      this.follow(dt);
      if (this.alive) this.updateRemote(dt, t, draw, showcase);
      else this.updateDeath(dt);
      return;
    }
    if (!this.alive) { this.updateDeath(dt); return; }
    this.tellLowered();

    // A queued shot, a draw or a wind-up can survive input processing after leaving the yard.
    // Stand down before any of them can tick or fire. The tavern's ale is a room interaction.
    if (!this.armed && (this.channel || this.aiming || this.queued || (this.casting && !this.casting.skill.def.ale))) {
      this.standDown();
    }
    if (this.sword) {
      if (!this.armed) this.sword.reset();
      else this.sword.step(dt, !!(this.casting && !this.casting.skill.def.ale) || !!this.channel);
    }
    this.handleInput(dt);
    // An approach or the remaining momentum of a run can outrun
    // the movement goal. Keep intentional dashes independent.
    if (this.sword?.walking && !this.dash && this.vel.lengthSq() > this.travelSpeed ** 2) {
      this.vel.setLength(this.travelSpeed);
    }

    // cast progress
    if (this.casting) {
      const c = this.casting;
      const step = c.skill.def.combo ? dt * this.hitPace : dt;
      if (c.fired && !c.skill.impl.channel) c.skill.impl.over?.(this);
      if (c.fired || c.skill.impl.channel || !c.skill.impl.brace?.(this, c.skill.def, step)) c.t += step;
      // (cast as a dash runs, it lands the way the dash goes: turned to the aim, the charge ran on with the body
      // wheeled off its way)
      // A combo winds into its new direction and finishes on the line of the blow.
      // (from above a drawn shot's body turns to what the pointer is on: the floor behind a straw target under it was
      // up to 27 degrees round from the target)
      if (facesAim(c.skill) && !c.skill.def.combo && !this.dashRunning()) this.faceTowards(isBowShot(c.skill) && this.local && viewMode() === 'top' ? this.shotAim : this.aim);
      const impl = c.skill.impl;
      if (c.drawT) {
        // a drawn shot: loosed when its key is let go, once it's drawn at least as far as its least draw (and the arrow is on the string)
        const k = drawShare(c);
        if (!c.fired && isBowShot(c.skill)) this.updateBowContact(c, dt);
        if (!c.fired && !impl.channel) impl.charging?.(this, c.skill.def, k, dt);
        // (a crossbow is wound already: let go, it looses at once and whole, `SkillDef.snap`)
        const snap = c.skill.def.snap, power = snap ? 1 : k;
        if (!c.fired && c.t >= (c.nockT ?? 0) && !(c.key && this.keys.down(c.key)) && (snap || k >= (c.skill.def.minDraw ?? 0))) {
          const target = (isBowShot(c.skill) ? this.shotAim : this.aim).clone();
          this.loose(c, power);
          this.fire(c.skill, target, power);
        }
      } else {
        if (!c.fired && !impl.channel) impl.charging?.(this, c.skill.def, c.t / c.fireAt, step);
        // (an aimed skill goes where its preview was as it was let go; anything else after the live aim)
        if (!c.fired && c.t >= c.fireAt && (impl.channel || !impl.strike)) {
          c.fired = true;
          this.fire(c.skill, c.skill.def.aimed ? c.target.clone() : this.aim.clone(), 1, c.form);
        }
      }
      if (c.t >= c.dur) {
        if (isBowShot(c.skill)) this.nocked = Math.max(this.nocked, 1);
        this.casting = null;
        // (a shot queued behind it is drawn at once: started next frame, the pose had a frame with no shot between the
        // two, and the archer's bow and draw hand stepped out to rest for it and back)
        if (this.queued && !this.channel) this.castQueued();
      }
    }
    if (this.casting || this.channel || this.dash || this.staggered) this.busyAt = t;
    this.tickQuiver(dt);
    if (this.channel) {
      const ch = this.channel;
      // (from both hands it drains as its `both` has it)
      const own = this.bothHands ? ch.skill.def.both?.cost ?? ch.skill.def.cost : ch.skill.def.cost;
      // (a channel that drains more as it's held says by how much: Rampage)
      // (and one that lasts so long at the most drains at least his whole bar over it: Steel Tempest)
      const lasts = ch.skill.def.lasts ? this.stats.maxEnergy / ch.skill.def.lasts : 0;
      const perSecond = Math.max(lasts, own * ((ch.skill.impl as ChannelSkill).drainScale?.(ch.state) ?? 1));
      // (a channel that opens first drains nothing while it opens, only once it acts: Void Lance's portal, 0.75 s
      // with no beam out; from play, "the ramp-up (the portal being drawn) drains Energy, and it should not", #1204)
      const opens = ch.skill.def.opening ?? 0;
      const acting = Math.max(0, ch.held + dt - Math.max(opens, ch.held));
      ch.held += dt;
      const cost = this.sandbox || this.freeEnergy ? 0 : perSecond * acting;
      if (this.energy < cost) { this.lowEnergy(); this.stopChannel(); }
      else {
        this.energy -= cost;
        if (!this.dashRunning()) this.faceTowards(this.aim);
        (ch.skill.impl as ChannelSkill).tick(this, ch.skill.def, dt, ch.state);
      }
    }

    // movement
    const d = this.dash;
    if (d) {
      if (d.t >= d.dur) this.vel.set(0, 0, 0);
      else if (d.pace && dt > 0) { const k = (d.pace(Math.min(1, (d.t + dt) / d.dur)) - d.pace(d.t / d.dur)) * d.dur / dt; this.vel.set(d.vx * k, 0, d.vz * k); }
      else this.vel.set(d.vx, 0, d.vz);
      // (a dash that doesn't tear through the crowd is slowed by it as a walk is: Twin Fangs' lunge)
      if (d.t < d.dur && !d.rips) {
        this.drag = easeDrag(this.drag, dragOf(crowdLoad(this.pos.x, this.pos.z, this.radius, this.vel.x, this.vel.z)), dt);
        this.vel.multiplyScalar(this.drag);
      }
      this.dashOn(d, dt);
    }
    // (nothing throws a colossus)
    if (unshaken(this)) this.knock.set(0, 0, 0);
    this.moveThroughWorld((this.vel.x + this.knock.x) * dt, (this.vel.z + this.knock.z) * dt, dt,
      (!d?.through || d.t >= d.dur) && !this.sitting.placed);
    this.knock.multiplyScalar(Math.exp(-dt * 6));
    if (d) {
      d.step?.();
      if (d.t >= d.dur + d.hold) { this.dashOver(d); this.vel.multiplyScalar(this.stats.moveSpeed / Math.max(1e-3, Math.hypot(d.vx, d.vz))); }
    }
    const speed = Math.hypot(this.vel.x, this.vel.z);
    const look = ROOM_HERO ? null : lookFacing();
    // (between one attack or cast and the next, the body stays on its aim a moment rather than wheeling round to the way it
    // goes and back: held attacks while backing off or moving sideways would swing the body half round at every blow)
    // (the tavern's ale isn't fighting: held on his aim through it, he was never free to sit with a mug in hand, and E
    // on a stool did nothing, Kenneth's round 5)
    const fighting = (this.casting && facesAim(this.casting.skill) && !this.casting.skill.def.ale) || this.channel;
    this.aimHold = fighting ? AIM_HOLD : Math.max(0, this.aimHold - dt);
    // Running into a cast, the hips turn with the stride. During the attack itself he's
    // free to strafe and backpedal again.
    this.facesWay = !!this.casting?.run && this.casting.t < this.casting.run && this.moveHeading === undefined;
    // (sat, or going down or up: the sit turns him)
    if (this.sitting.placed) this.aimHold = 0;
    // (reading, the reading's pose faces him: turned by the view, he was turned by the mouse a frame at a time and his
    // legs stepped under the pose, #964)
    else if (look !== null && !d && !this.seized) { if (!heroReading.keepsFacing(this) && !(this.local && (flippingGlass() || drawingCup()))) this.facing = look + this.turnIn(look, dt); }
    // (a sidestep keeps its eye on whom it's for: turned to the way he goes, Turnabout's hand closed beside the foe)
    else if (d?.faces !== undefined) this.facing = angleDamp(this.facing, d.faces, 11, dt);
    // In a staged walk the scene turns the body towards its curve. The
    // normal turn towards yesterday's velocity would fight it every frame.
    if (this.inScene && this.sceneLook) this.facesWay = true;
    else if (look !== null && d?.faces !== undefined) this.turnedIn = Math.atan2(Math.sin(this.facing - look), Math.cos(this.facing - look));
    else if (!fighting && this.aimHold > 0) {
      if (!this.combo || t > this.combo.until) this.faceTowards(this.aim);
    }
    // A passer-by can move behind a shoulder during the greeting. The
    // ordinary gaze drops a target there to protect the neck. Turn on
    // the feet as for a seat, leaving a little of the turn for the head.
    // Never take control of a first-person camera, a step or a cast.
    else if (look === null && this.neighbourLook && !this.inScene && !this.seized && !this.casting &&
      !this.channel && !this.goal.x && !this.goal.z && !this.walkTo && this.looksAbout(this.standsIdle(speed, null))) {
      const yaw = Math.atan2(this.neighbourLook.x - this.pos.x, this.neighbourLook.z - this.pos.z);
      const delta = Math.atan2(Math.sin(yaw - this.facing), Math.cos(yaw - this.facing));
      if (Math.abs(delta) > 0.36) this.facing = turnedTo(this.facing, yaw - Math.sign(delta) * 0.36, dt);
    }
    // (the tavern's ale too, walked as he drinks: held to his aim, he walked sideways with the mug at his lips, his hip
    // 36 degrees out past its range, Kenneth's round 6)
    else if (!fighting && (speed > 0.5 || this.pivoting())) {
      const way = this.pivoting() ? this.goal : this.vel;
      const eased = angleDamp(this.facing, Math.atan2(way.x, way.z), 14, dt);
      // (a heavy one no faster than his weight comes round, begun as his foot plants, so he stops side on over both feet:
      // round in a third of a second at the end of it, he span on closed legs)
      const most = (this.footing === WEIGHTY ? TURNS_BACK.most : TURN_MOST) * dt;
      this.facing += Math.max(-most, Math.min(most, eased - this.facing));
      this.facesWay = true;
    }

    this.resumeHeldBlock();

    // resources & cooldowns
    if (!this.channel) this.energy = this.freeEnergy ? this.stats.maxEnergy : Math.min(this.stats.maxEnergy, this.energy + this.stats.energyRegen * dt);
    for (const [id, cd] of this.cooldowns) this.cooldowns.set(id, Math.max(0, cd - dt));
    for (const [id, run] of this.costRuns) if ((run.left -= dt) <= 0) this.costRuns.delete(id);
    this.tickVitals(dt);
    tickFrenzy(this, dt);
    // (a blow is read off the pose: a catch-up tick that skipped it would lose the hit)
    this.animateBody(dt, t, speed, draw || !!this.casting?.skill.def.combo);
    // A pose-dependent hit resolves on the same frame the player sees.
    const c = this.casting;
    if (c?.fired && !c.skill.impl.channel && this.obj.visible) c.skill.impl.followThrough?.(this);
    if (c && !c.fired && !c.skill.impl.channel && c.skill.impl.strike) {
      const swung = this.obj.visible && c.skill.impl.strike(this);
      if (swung || c.t >= c.fireAt) {
        c.fired = true;
        if (swung || c.motion?.peak) this.fire(c.skill, c.skill.def.aimed ? c.target.clone() : this.aim.clone(), 1, c.form);
      }
    }
  }

  /** Health regeneration, hit flash, block recovery and the ward's timer. */
  private tickVitals(dt: number): void {
    // (twice as quick at a full Frenzy, three times at Unchained's most: combat/frenzyRules.ts `regenAt`)
    // (none under a challenge that gives no Health back, data/challenges.ts)
    const regen = challengeRules()?.noHeal ? 0 : this.stats.lifeRegen * regenAt(this.frenzy, unchained(this));
    this.life = Math.min(this.stats.maxLife, this.life + regen * dt);
    this.hitT = Math.max(0, this.hitT - dt * 4);
    this.blockCd = Math.max(0, this.blockCd - dt);
    this.rising = Math.max(0, this.rising - dt);
    if (this.ward) {
      this.ward.t -= dt;
      if (this.ward.t <= 0 || this.ward.amount <= 0) { this.ward.onEnd?.(); this.ward = null; }
    }
  }

  /** Show at most the first frame of an announced wind-up. Never call a skill, change aim,
   *  move the body or advance the replay timer. Some skill pose hooks mutate the real cast. */
  openingPose(a: PlayerAction, elapsed: number): ActionState | undefined {
    if (this.driven || !this.active || !this.obj.visible || this.staggered || this.casting || this.channel ||
        this.dash || this.inScene || this.remote.sit.w || elapsed <= 0) return;
    if (a.t !== 'cast' && a.t !== 'chs' && a.t !== 'fire') return;
    const skill = this.skillOf(a.s);
    if (!skill) return;
    const { impl, def } = skill, t = Math.min(elapsed, 1 / 60);
    if (a.t === 'fire') {
      if (impl.dashes) return { name: impl.anim ?? (a.s === 'blink' ? 'cast' : 'charge'), t: t / 0.5 };
      return;
    }
    if (a.t === 'chs') {
      const open = def.opening ?? 0;
      return { name: impl.anim || 'channel', t: t / 0.2, time: t, open: open > 0 ? Math.min(1, t / open) : 1, hands: a.h };
    }
    if (!(a.dur > 0) || a.run || a.motion?.strike || def.ale) return;
    const fire = def.combo?.cuts[a.form ?? 0]?.fireAt ?? def.fireAt ?? 0.55;
    const action: ActionState = { name: impl.anim || 'cast', t: Math.min(t / a.dur, fire / 2), form: a.form, turn: a.turn };
    if (a.motion) {
      action.hand = a.motion.side;
      action.cleave = cleaveBeat(a.motion, t, a.dur * fire, a.dur, 0, 0);
    }
    if (impl.anim === 'bow') {
      const nock = a.n ?? 0;
      const draw = a.h ? a.dur : (a.dur - nock) * fire;
      if (nock) action.fetch = Math.min(1, t / nock);
      action.draw = Math.min(1, Math.max(0, t - nock) / Math.max(0.001, draw));
      action.t = 0.55 * action.draw;
    }
    return action;
  }

  /**
   * A co-op partner: it glides to where its game last put it (carried on along its velocity for
   * the time since, to make up for the lag), and its casts and channels play out as reported.
   */
  private updateRemote(dt: number, t: number, draw: boolean, showcase: ActionState | null): void {
    const r = this.remote;
    if (this.casting) {
      const c = this.casting;
      const step = c.skill.def.combo ? dt * this.hitPace : dt;
      // (a strike held ready waits, as on its own game: run on, its cut was over in 0.4 s, and he stood at rest till the
      // blow came out of nowhere)
      if (!c.brace || c.skill.impl.channel || !c.skill.impl.brace?.(this, c.skill.def, step)) c.t += step;
      if (!c.fired && !c.skill.impl.channel) c.skill.impl.charging?.(this, c.skill.def, c.drawT ? drawShare(c) : Math.min(1, c.t / c.fireAt), step);
      // (a drawn shot whose release never came: its owner left or fell mid-draw)
      if (c.t >= c.dur && isBowShot(c.skill)) this.nocked = Math.max(this.nocked, 1);
      if (c.t >= c.dur || (!c.fired && c.t > 20)) this.casting = null;
    }
    this.tickQuiver(dt);
    if (this.channel) (this.channel.skill.impl as ChannelSkill).tick(this, this.channel.skill.def, dt, this.channel.state);
    const d = this.dash;
    if (d) {
      this.dashOn(d, dt);
      d.step?.();
      if (d.t >= d.dur + d.hold) this.dashOver(d);
    }
    this.tickVitals(dt);
    // A partner can be on the keep's bridge or the castle's walls while we walk underneath.
    // Foot planting and the root must sample the same relief for the whole pose.
    const speed = Math.hypot(r.vx, r.vz);
    const pose = draw || !!this.casting?.skill.def.combo;
    if (upperFloor()) onStorey(!!r.upper, () => this.animateBody(dt, t, speed, pose, showcase));
    else this.animateBody(dt, t, speed, pose, showcase);
    const cast = this.casting;
    if (cast && !cast.skill.impl.channel && this.obj.visible) cast.skill.impl.followThrough?.(this);
  }

  /** A remote player moves (and lies, when down) where its game's reports have it at the moment shown (net/timeline:
   *  read between them, so it moves as smoothly as they do however irregularly they came). */
  private follow(dt: number): void {
    const r = this.remote;
    this.chair.follow(this, dt);
    this.pos.x = r.x;
    this.pos.z = r.z;
    if (!this.alive) return;
    this.vel.set(r.vx, 0, r.vz);
    // (at his chair turned as his own game turns him: read off his reports, a step of his landed 10 cm short of his own
    // and his shin went through the seat's corner)
    const faces = this.chair.faces;
    this.facing = faces === null ? r.f : turnedTo(this.facing, faces, dt);
    this.aim.set(r.ax, 0, r.az);
  }

  /** The walk cycle's phase moved on by `step` (rad), the way it runs, turning round to `want` only as it crosses a
   *  foot's mid-swing, a whole number of half cycles (the leg IK's windows are centred there): the swinging foot's
   *  window then goes back the way it came as far as it had gone, and the other's is half a cycle off either way, so
   *  the rhythm holds. Turned round anywhere else, a foot just down was due again at once: going round in circles with
   *  a shot drawn, the cycle turned round twice a lap as the body went sideways to its aim, and the feet left out of
   *  turn, both in the air a quarter of the time. */
  private cycleOn(step: number, want: number): number {
    const next = this.phase + step * this.phaseDir;
    if (want === this.phaseDir) return next;
    const halves = Math.floor(next / Math.PI);
    const halvesWere = Math.floor(this.phase / Math.PI);
    if (halves === halvesWere) return next;
    // (back from the half cycle it crossed by as far as it went past it)
    const crossed = Math.max(halves, halvesWere) * Math.PI;
    this.phaseDir = want;
    return 2 * crossed - next;
  }

  /** His reach over the board as he sits at a game (`chessPose`). */
  private playsChess(): ((dt: number) => void) | false | undefined {
    return (this.local ? this.sitting.sat : this.remote.sit.w > 0.98 && !this.chair.at) && this.chessPose;
  }

  /** The hand's glow let go at a chessboard and back as he leaves it. From the board's opening, not the game's start:
   *  the mage's hand turned the near pieces green till then. Stepped whether he's posed or not: stood at the board he's
   *  hidden from the seat's view, and his light stayed on as he was last posed. */
  private quietAtBoard(dt: number): void {
    const quiet = this.atBoard || !!this.playsChess();
    if (!quiet && !this.chessQuiet) return;
    this.chessQuiet = stillHands?.matches ? (quiet ? 1 : 0)
      : Maths.clamp(this.chessQuiet + (quiet ? dt / 0.85 : -dt / 1.05), 0, 1);
    if (this.handLight) this.handLight.intensity = this.handLit * (1 - smooth(this.chessQuiet));
  }

  get displayMotion(): DisplayMotion | undefined {
    if (!this.remote.display || this.driven || !this.active || this.dash || this.casting || this.channel ||
        this.staggered || this.lift || this.remote.sit.w) return;
    return this.remote.display;
  }

  private animateBody(dt: number, t: number, speed: number, draw = true, showcase: ActionState | null = null): void {
    // (fewer triangles of him from afar: from above, across the hall; `heroAsOne` syncs in `engine/bridge.ts` after `viewArms`)
    if (!ROOM_HERO && draw) {
      // (through his own eyes it's his arms that are seen, not his feet 1.7 m below: judged by those, his arms were
      // thinned by up to 4 mm, his skin and the runes inked a third of a millimetre over it each its own way, and most
      // of the ink went under the skin: `lab ui --states armInk`)
      const throughHisEyes = this.local && viewMode() === 'first';
      const camDist = throughHisEyes ? ARMS_OFF_EYES : G.camera.position.distanceTo(this.obj.position);
      this.farDetail.update(camDist);
      setDrapeAfar(this.farDetail.far);
    }

    // (held in a duel: frosted over while frozen, stars round his head while dazed, as a foe is)
    const frozen = this.held && this.heldFrozen;
    this.model.kit.u.uFrozen.value = damp(this.model.kit.u.uFrozen.value, frozen ? 1 : this.chilledUntil > t ? 0.35 : 0, 10, dt);
    if (draw && this.held && !this.heldFrozen) dazedStars(this.pos.x, this.obj.position.y + this.model.height + 0.25, this.pos.z, t, this.heldUntil - t);

    // The room's bodies have only cast anchors. A weapon and the active
    // skill determine those positions even while the hero is running.
    let side = 0;
    if (!ROOM_HERO) {
      // Keep aim and collision on the combat timeline. Only the drawn body uses this sample.
      const motion = this.displayMotion;
      if (motion) this.resolveWorld(dt, motion);
      const facing = motion?.facing ?? this.facing;
      const vx = motion?.vx ?? this.vel.x, vz = motion?.vz ?? this.vel.z;
      if (motion) speed = Math.hypot(vx, vz);
      const fwd = Math.sin(facing) * vx + Math.cos(facing) * vz;
      side = Math.cos(facing) * vx - Math.sin(facing) * vz;
      // (a dash's legs step at a sprint's cadence, not at the dash's speed)
      const gs = this.dash ? Math.min(speed, this.stats.moveSpeed) : speed;
      // (setting off from standing, the cycle starts with the first stride)
      const legs = this.model.joints?.root.userData.legs as LegIK | undefined;
      const apartLegs = this.apartTaking() ? this.apart?.legs : null;
      if (apartLegs) {
        this.phase += apartLegs.phaseOff;
        apartLegs.phaseOff = 0;
      } else if (legs) this.phase = legs.setOff(this.phase);
      // (quicker as he goes off the legs' line, his steps shorter across it: `LegIK.cadence`)
      const pace = apartLegs?.cadence ?? legs?.cadence ?? 1;
      // (backwards only going back against a facing it keeps: turning round to face the way it goes, the body moved
      // against its facing for a few frames, and the cycle turned round and back again, a foot just down due again at once)
      const backwards = fwd < -0.5 && !this.facesWay;
      // (and speeding up, at the cadence of the speed it is going for, as a person accelerating takes quick, short steps
      // from the first: by the speed it had so far, coming out of a turn round from a run the first swing took a walk's
      // 23 frames, and the foot behind stayed planted as the body sped away from it, 75 cm behind the hips)
      const leg = legLength(this.model);
      const goalSpeed = this.dash ? 0 : motion?.goalSpeed ?? Math.hypot(this.goal.x, this.goal.z);
      const change = legs?.runner;
      const steps = this.flight ? (this.vel.z * this.flight.up < 0 ? 4.8 : 4) : 2.75;
      const stairRate = this.onStairs ? Math.PI * Math.min(steps, Math.max(goalSpeed, gs) / 0.24) : 0;
      const cadence = Math.max(gs * gaitRate(gs, leg, change), goalSpeed * gaitRate(goalSpeed, leg, change), stairRate);
      this.phase = this.cycleOn(dt * cadence * pace, backwards ? -1 : 1);
      this.strideRate = motion ? this.phaseDir * cadence * pace : 0;
    }
    let action: ActionState | null = showcase;
    const d = this.dash, dashed: ActionState | null = d ? { name: d.anim ?? 'charge', t: Math.min(1, d.t / (d.dur + d.hold)) } : null;
    if (d?.grips?.alive) dashed!.grips = gripOn(d.grips, this.eyes, this);
    // (a cutscene walking him walks him: game/chamberWake.ts; one posing him (`scenePose`) holds him without a
    // stagger: round 23, the seized hero stood in the stagger's pose under it, whole as each cutscene began, the pose
    // coming in from none)
    const held = !this.sceneStep && !this.scenePose && !this.inScene;
    if (this.seized && held) action = { name: 'stagger', t: 0.35 };
    else if ((this.stunned || this.guardBroken > G.time) && held) action = { name: 'stagger', t: this.staggerShare() };
    // (an open dash shows a skill cast as it runs, its own legs under it, and the action of a dash riding on it)
    else if (dashed && !(d?.open && (this.casting || this.channel || d.ride))) action = dashed;
    else if (d?.ride) action = { name: d.ride.anim ?? 'charge', t: Math.min(1, d.ride.t / d.ride.dur) };
    else if (this.casting && ((this.casting.motion && (!this.eyes || this.casting.motion.style !== 'dual')) || this.casting.t >= (this.casting.run ?? 0))) {
      const c = this.casting, impl = c.skill.impl;
      action = { name: impl.anim || 'cast', t: c.t / c.dur, ...(c.skill.def.ale ? { ale: c.skill.def.ale } : {}) };
      if (!impl.channel) impl.pose?.(this, c.skill.def, action);
      if (!ROOM_HERO && impl.anim === 'bow' && !impl.channel) {
        // how far the bow is drawn (a drawn shot by its time to full draw, any other by its firing time), and since when it's loosed
        const nk = c.nockT ?? 0, draw = c.fired ? (c.power ?? 1) : Math.min(1, Math.max(0, c.t - nk) / Math.max(1e-3, c.drawT ?? c.fireAt - nk));
        action.draw = draw;
        if (nk) action.fetch = Math.min(1, c.t / nk);
        if (c.fired) action.loosed = c.t - c.fireAt;
        action.t = c.fired ? 0.55 + 0.45 * Math.min(1, (c.t - c.fireAt) / Math.max(1e-3, c.dur - c.fireAt)) : 0.55 * draw;
        // (aimed for the arrow as it would leave: a drawn shot looses no weaker than its least draw, any other at full draw)
        action.pitch = impl.pitch?.(this, c.skill.def, c.drawT ? Math.max(draw, c.skill.def.minDraw ?? 0) : 1, this.shotAim) ?? 0;
        action.yaw = this.shotHeading(this.castPoint, this.shotAim);
        action.arrows = c.skill.def.missiles ?? 1; action.fan = c.skill.def.spread ?? 0;
      }
    }
    // a channel's t ramps 0 -> 1 over its first 0.2 s (the pose settling in), then holds
    else if (this.channel) {
      const ch = this.channel, opens = ch.skill.def.opening ?? 0;
      ch.t += dt;
      action = { name: ch.skill.impl.anim || 'channel', t: Math.min(1, ch.t / 0.2), time: ch.t, open: opens > 0 ? Math.min(1, ch.t / opens) : 1 };
      if (this.bare) action.hands = this.hands;
      (ch.skill.impl as ChannelSkill).pose?.(this, ch.skill.def, ch.state, action);
    }
    if (dashed && action && action !== dashed && !this.staggered) action.under = dashed;
    // Both the local hero and co-op partners reach here, after input and before visibility culling.
    if (!action) action = tickFistGuard(this);
    // Guard can deflect a projectile. A preview must never suppress that combat step.
    if (!import.meta.env?.FIGHT_SERVER && !action && !this.driven) action = this.remote.windup ?? null;
    if (!ROOM_HERO) this.quietAtBoard(dt);
    // (a hero not shown isn't posed: the lobby's hidden under the hall of heroes, a partner away in a run or banked;
    // each was posed all the same, his cloth draped, 1.2 to 1.6 ms a frame a hero: `lab coop`'s heroes' update)
    if (this.obj.visible) this.pose(dt, t, Math.min(1, speed / this.stats.moveSpeed), 1, side / this.stats.moveSpeed, action, draw);
    if (draw && this.obj.visible) this.grownHead?.frame(dt);
    // (stunned: the stars a dazed foe has circling over his head, on every game's copy of him; not through his own
    // eyes, where they'd circle round the camera)
    if (draw && this.stunned && this.obj.visible && !this.eyes) {
      dazedStars(this.pos.x, this.obj.position.y + this.model.height + STUN_STARS, this.pos.z, t, this.stunnedUntil - G.time);
    }
  }

  /** the head glances at the nearest foe within a dozen metres (not through the eyes: the camera rides the head), and
   *  with none about looks round now and then while he stands `idle` (models/glance.ts); a training dummy only while
   *  he isn't idle (stared at, the lobby's hero never looked round) */
  private lookAtFoe(dt: number, dead: number, idle: boolean, weight = 1): void {
    const j = this.model.joints;
    if (!j) return;
    const look = this.look ??= new LookAt(j, this.cls.id);
    if (dead >= 0 || this.eyes) { look.reset(); return; }
    const display = this.displayMotion;
    const from = display ? this.obj.position : this.pos;
    _lookFrom.set(from.x, this.obj.position.y, from.z);
    look.update(dt, _lookFrom, display?.facing ?? this.facing, this.foeLookedAt(idle), weight, this.looksAbout(idle));
  }

  /** Whether he glances round now: idle, not on his way to a seat or up from it, and with no chess piece in his hand
   *  (a glance turns his chest, which drew the shoulder back: his fingers left a pawn held over the far corner by
   *  2.6 cm, and it hung in the air beside them). */
  private looksAbout(idle: boolean): boolean {
    return idle && !this.sitting.staged && !this.chessHolds?.();
  }

  /** where the head looks: the nearest foe within a dozen metres (a training dummy only while he isn't idle) */
  private foeLookedAt(idle: boolean): Vec3 | null {
    if (this.inScene && this.sceneLook) return this.sceneLook;
    if (this.neighbourLook && !this.inScene && this.looksAbout(idle)) return this.neighbourLook;
    let best: Enemy | null = null, bd = 144;
    const count = queryFoeRadius(this.pos.x, this.pos.z, 12, _playerFoes);
    for (let i = 0; i < count; i++) {
      const e = _playerFoes[i];
      if (!e.alive || e.spawning || !e.foeOf(this) || (idle && e.def.dummy)) continue;
      const d = (e.pos.x - this.pos.x) ** 2 + (e.pos.z - this.pos.z) ** 2;
      if (d < bd) { bd = d; best = e; }
    }
    _playerFoes.length = 0;
    return best ? _lookAt.set(best.pos.x, best.worldY + best.height * 0.6, best.pos.z) : null;
  }

  /** Whether his pose is taken off the page now: a partner's in a worker (`POSE_APART.on`), not the lab's check. */
  private apartTaking(): boolean {
    // Hall displays also follow remote reports, but their reset and settling poses must reach the same rig
    // synchronously. A worker can skip those poses while busy and later put the old feet back on the plinth.
    return POSE_APART.on > 0 && !POSE_APART.check && !this.local && !this.apart?.failedOnce && G.players.includes(this);
  }

  /** His pose's inputs as plain numbers (`ApartState`), the look's target found as `lookAtFoe` finds it. */
  private apartState(anim: AnimState, dead: number, idle: boolean, owed: number): ApartState {
    const { look: _look, over, puts, ...plain } = anim;
    const root = this.model.root;
    const display = this.displayMotion;
    const from = display ? this.obj.position : this.pos;
    const at = this.model.joints && dead < 0 && !this.eyes ? this.foeLookedAt(idle) : null;
    return {
      anim: plain,
      at: [this.obj.position.x, this.obj.position.y, this.obj.position.z],
      place: [root.position.x, root.position.y, root.position.z],
      turn: [root.rotation.x, root.rotation.y, root.rotation.z],
      order: root.rotation.order as ApartState['order'],
      size: root.scale.x,
      far: this.farDetail.far,
      setOff: this.apartTaking(),
      chair: over?.chair,
      goal: display?.goal,
      eases: puts?.eases,
      look: this.model.joints ? {
        reset: dead >= 0 || !!this.eyes, from: [from.x, this.obj.position.y, from.z], facing: display?.facing ?? this.facing,
        at: at ? [at.x, at.y, at.z] : null, idle: this.looksAbout(idle), dt: owed,
      } : null,
    };
  }

  /** His mirror made or let go as `POSE_APART` asks: a partner's while it's on, the local hero's twin in the check. */
  private apartNow(): PoseApart | null {
    const wanted = this.apartTaking() || (POSE_APART.check > 0 && (this.local || POSE_APART.check > 1));
    if (!wanted) {
      if (this.apart && !this.apart.failedOnce) {
        this.apart.dispose();
        this.apart = null;
      }
      return null;
    }
    // (as his model wears it, whatever put it on: unarmed in the village outside the yard, the giant's hands...)
    const gear = wornBy(this.model) ?? this.gear;
    this.apart ??= new PoseApart(
      { model: this.model, modelId: this.cls.model, classId: this.cls.id },
      gear, !this.apartTaking());
    return this.apart;
  }

  private capturingRest?: ApartState[];

  /** Only for a new, detached display. Keep Player's ordinary state changes and collect the exact
   * model inputs for Bulwark, restoring normal posing before any other code can run. */
  captureRest(frames: ApartState[], update: () => void): void {
    this.capturingRest = frames;
    try { update(); } finally { this.capturingRest = undefined; }
  }

  /** His pose this frame: by the worker (a plain one, a partner's), else by the page, the check's twin beside it. */
  private animateModel(anim: AnimState, dead: number, idle: boolean, owed: number): void {
    if (this.capturingRest) {
      this.capturingRest.push(this.apartState(anim, dead, idle, owed));
      this.model.glows?.(anim);
      return;
    }
    const apart = this.apartNow();
    // (a Cleave follows the foe's own joints and a drawn Sword its belt, which a worker hasn't got)
    const plain = (!anim.over || !!anim.over.chair) && (!anim.puts || (this.easesApart && anim.puts.eases !== undefined))
      && !anim.action?.cleave && !anim.swordDraw && !anim.flinch
      && !this.scenePose && !this.inScene && this.float <= 0 && this.land <= 0
      && !this.returningFromStone && !this.eyes
      && !(anim.action && this.model.readsTops && topsNear(this.pos.x, this.pos.z, this.model.readsTops));
    if (apart && plain && this.apartTaking()) {
      if (apart.ready) {
        const state = this.apartState(anim, dead, idle, owed);
        const motion = this.displayMotion;
        apart.applyReady(anim.t, motion?.facing);
        if (motion) apart.delivery.anticipate(state, motion, this.strideRate, this.stats.moveSpeed);
        apart.pose(state);
        this.model.glows?.(anim);
        return;
      }
      this.model.animate(anim);
      apart.warm(this.apartState(anim, dead, idle, owed));
      return;
    }
    if (apart && this.apartTaking() && apart.passed()) {
      (this.model.joints?.root.userData.legs as LegIK | undefined)?.resume(anim.phase);
      this.tellLegs();
    }
    this.model.animate(anim);
    if (apart && plain && !this.apartTaking()) apart.check(this.apartState(anim, dead, idle, owed));
  }

  /** The legs told where the body is going, as the game eases it there: a stop's last stride lands where it rests. (And a
   *  partner's at his chair, whose place goes round it at no speed: `PosedCopy.pose` tells his mirror's.) */
  private tellLegs(): void {
    const legs = this.model.joints?.root.userData.legs as LegIK | undefined;
    const data = this.model.joints?.root.userData;
    if (data) {
      data.onStairs = this.local && !this.dash && this.steered && this.onStairs;
      data.stairFlight = data.onStairs ? this.flight : undefined;
      data.stairPass = data.onStairs && this.flight ? onFlight(this.flight, this.pos, this.vel, this.facing) : undefined;
    }
    // (leaning into a curve, but not through his own eyes)
    if (this.local && !this.dash && this.steered) {
      if (this.model.joints) {
        this.model.joints.root.userData.headed = this.goal;
        this.model.joints.root.userData.brakingForObstacle = this.brakingForObstacle;
      }
      legs?.intend(this.turnsBack() ? NO_WAY : this.goal, this.facesWay, this.footing, !this.eyes);
    } else if (this.chair.at) legs?.intend(this.goal, this.facesWay, undefined, !this.eyes);
    else {
      const motion = this.displayMotion;
      if (motion) legs?.steer(motion.goal);
    }
  }

  /** standing still with nothing cast, aimed or held on an aim, and no cutscene posing him: free to glance round
   *  (`move` the pose's share of his speed; under a cutscene's pose a glance turned his head under its own, round 23) */
  private standsIdle(move: number, action: ActionState | null): boolean {
    return this.glances && move < 0.05 && !action && !this.dash && !this.aiming && this.aimHold <= 0 && !this.scenePose;
  }

  /** Whether a partner is down within reach of his revive (E raises him then, and doesn't sit). */
  private downedNear(): boolean {
    return G.players.some((p) => p !== this && p.downed && p.inRun
      && Math.hypot(p.pos.x - this.pos.x, p.pos.z - this.pos.z) < COOP.reviveRange);
  }

  /** Whether he could go and sit (or stay sat): nothing cast, aimed or held, no foe near, not hurt and not held where
   *  he is. Through the eyes too: the camera rides his head down onto the seat (#720's review: "Why does he exit 1st
   *  person view when sitting? He should not"). */
  private freeToSit(): boolean {
    // (the tavern's ale drunk sat, as at its bar stools: "drink while seated", Kenneth's round 3)
    return this.sits && this.glances && this.local && this.alive && !this.idle && (!this.casting || !!this.casting.skill.def.ale)
      && !this.channel && !this.dash && !this.aiming && this.aimHold <= 0 && !this.staggered && !this.rooted
      && this.hitT <= 0 && !foeNear(this.pos.x, this.pos.z);
  }

  /** The foe an overhead blow comes down on: the nearest alive on the line straight ahead within `STRUCK_REACH`, its
   *  body across the line, as this game shows it (a co-op partner's copy reads its own foes), or none. */
  private struckAhead(): Struck | null {
    const fx = Math.sin(this.facing), fz = Math.cos(this.facing);
    let best: Enemy | null = null, bestAlong = Infinity;
    const count = queryFoeRadius(this.pos.x, this.pos.z, STRUCK_REACH, _playerFoes);
    for (let i = 0; i < count; i++) {
      const e = _playerFoes[i];
      if (!e.alive || e.spawning || !e.foeOf(this)) continue;
      const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z;
      const along = dx * fx + dz * fz, across = Math.abs(dx * fz - dz * fx);
      if (along <= 0 || along - e.radius > STRUCK_REACH || across > e.radius || along >= bestAlong) continue;
      best = e; bestAlong = along;
    }
    _playerFoes.length = 0;
    if (!best) return null;
    _struck.x = best.pos.x; _struck.z = best.pos.z; _struck.r = best.radius;
    _struck.top = best.worldY + best.height * STRUCK_TOP;
    return _struck;
  }

  pose(dt: number, t: number, move: number, dir: number, lean: number, action: ActionState | null, draw = true): void {
    let scenePose = this.scenePose;
    if (this.readyAt >= 0) {
      // A new action owns the hands immediately. The legs stay under player control.
      const u = Math.max(0, (G.time - this.readyAt) / this.drawFor);
      if (u >= 1 || scenePose || this.inScene || this.float || action || this.dash || this.aiming || this.downed) {
        this.readyAt = -1;
      } else {
        const arms = 1 - u * u * (3 - 2 * u);
        scenePose = { from: 'stand', to: 'stand', mix: 1, arms, weight: 0, dt };
      }
    }
    // (he rises to the floor faster than he settles onto it: Homestead's loft stair, 40 degrees, left him 0.41 m sunk
    // into its treads at 14 as he climbed, world/homeLoft.ts)
    const point = this.obj.position;
    const display = !ROOM_HERO && this.displayMotion;
    point.x = display ? display.point.x : this.pos.x;
    point.z = display ? display.point.z : this.pos.z;
    const floor = groundHeight(point.x, point.z), y = point.y;
    point.y = damp(y, floor, floor > y ? RISE_RATE : SETTLE_RATE, dt);
    // (all of it: through the eyes the last frame placed the model in view, entities/viewModel.ts)
    this.model.root.rotation.set(-this.tilt, display ? display.facing : this.facing, 0);
    // (lain back about his own hips, his facing turned first: the chest leads up)
    this.model.root.rotation.order = this.tilt ? 'YXZ' : 'XYZ';
    if (action && this.style === 'bare') this.fistT = G.time;
    // a jumping dash lifts the model along a parabola
    const d = this.dash, k = d ? Math.min(1, d.t / d.dur) : 0;
    // (and something holding him up lifts him: `seize`)
    this.model.root.position.set(this.drift.x, (d ? d.lift * 4 * k * (1 - k) : 0) + this.lift - LAND.drop * this.land
      - (scenePose ? poseDrop(scenePose) : 0),
      this.drift.z);
    // Shrink from the rig's own size where he stands at it (the Warrior, 1.1). Give scale back to the rig
    // or the live Colossus form on release, leaving both untouched outside the Trial.
    if (!this.cls.builtSize) this.model.root.scale.setScalar(Math.max(0.001, 1 - this.shrink));
    else if (this.shrink > 0 || this.beforeShrink !== undefined) {
      this.beforeShrink ??= this.colossus?.base ?? this.model.root.scale.x;
      const scale = this.beforeShrink * formSize(this);
      this.model.root.scale.setScalar(scale * Math.max(0.001, 1 - this.shrink));
      if (!this.shrink) this.beforeShrink = undefined;
    }
    if (this.tilt) {
      const hips = TILT_ABOUT * Math.sin(this.tilt);
      this.model.root.position.x += Math.sin(this.facing) * hips;
      this.model.root.position.z += Math.cos(this.facing) * hips;
      this.model.root.position.y += TILT_ABOUT * (1 - Math.cos(this.tilt));
    }
    // a raised player gets up the way it went down, in reverse
    const dead = this.deadT >= 0 ? Math.min(1, this.deadT / 1.0) : this.rising > 0 ? this.rising / RISE : -1;
    if (ROOM_HERO) {
      // heroBodies.ts places the weapon tip by action on every drawn step. Keep the root transform
      // above for casts, without preparing the browser's poses, carried gear, sitting or lights.
      if (draw) this.model.animate({ t, dt, phase: this.phase, move, action, hit: this.hitT, dead });
      return;
    }
    this.tellLegs();
    // The legs meet fixed marks. Bring the arm swing into opposition with
    // those contacts gradually, whatever foot led onto the first step.
    const stair = this.model.joints?.root.userData.stairPass;
    if (stair && !action && !this.eyes) {
      const target = (stair.s + 0.58) * Math.PI;
      const advance = angleDamp(this.phase, target, 12, dt) - this.phase;
      this.phase += stair.weight * Math.max(-5 * dt, Math.min(5 * dt, advance));
    }
    // (a co-op partner posed one frame in a few as he's seen from afar or not at all, at Very low one in
    // `poseEvery` at least, the time between given to that one, the copies taking turns by their place; where he stands and
    // faces above every frame: `posePace.ts`. The local hero and the hall's are posed every frame)
    const least = QUALITY[qualityLevel()].poseEvery;
    // (and at a chess chair, his hand on its rail: posed one frame in two, it shook 2 cm along it)
    const every = this.local || this.chair.at ? 1 : posePace(this.pos.x, this.obj.position.y, this.pos.z, this.model.height,
      this.farDetail.far, least);
    this.putBy();
    this.poseOwed += dt;
    // (his mirror asked for as he's first stepped, not at his first turn to be posed: in the frames 63 partners coming
    // in made long, the last of them asked 6.9 s on)
    const mirror = draw && this.apartTaking() ? this.apartNow() : null;
    const place = every > 1 ? G.players.indexOf(this) : -1;
    const regular = draw && (place < 0 || (++this.poseTurn + place) % every === 0);
    const solve = mirror?.ready
      ? mirror.delivery.due(regular, mirror.busy, display ? display.goalSpeed > 0 : move > 0, action?.name)
      : regular;
    if (!solve && mirror && !scenePose && !this.inScene && !this.gearComing) {
      mirror.applyReady(t, display ? display.facing : undefined);
    }
    if (solve) {
      const owed = this.poseOwed;
      this.poseOwed = 0;
      this.putAway.bringBack();
      this.sitMotions.restore();
      // Leave stats, saved equipment and bindings alone. Use the actual bare-handed
      // pose through the transformation, bringing gear back for a weapon skill.
      const hands = unshaken(this) && !this.channel && (!this.casting
        || this.casting.skill.def.impl === 'colossusForm' || !!giantMove(this.casting.skill.def.impl));
      if (this.giantHands !== hands) {
        this.giantHands = hands;
        this.model.setGear?.(hands ? { ...this.gear, weapon: null, shield: false, offWeapon: null, twoHanded: false } : this.gear);
        this.heroAsOne.invalidate();
      }
      const chess = this.playsChess();
      const seat = this.local ? this.sitting.pose : this.remoteSit();
      if (seat) seat.tableTop = G.arena.room === 'tavern' ? wordwatchTop(this.pos) : undefined;
      const resting = bedPose(this.model, seat, t);
      const idle = this.standsIdle(move, action);
      const blow = this.sceneStep || this.scenePose || this.inScene ? null : this.incoming;
      this.animateModel({
        giantHands: this.giantHands,
        t, dt: owed * aloftSlow(this), phase: this.phase, move, moveDir: dir, lean, action, calm: scenePose ? poseCalm(scenePose) : 0,
        flinch: blow && G.time - blow.at < 0.4 ? { angle: blow.angle, heavy: blow.heavy, age: G.time - blow.at } : undefined,
        hit: this.hitT, blockHit: Math.max(0, 1 - (G.time - this.lastBlock) / 0.25), dead,
        guard: this.wary, swordDraw: this.sword?.drawn,
        charge: this.channel ? 1 : this.casting ? this.casting.t / this.casting.dur : 0,
        nocked: this.nocked,
        strike: action?.name === 'chop' ? this.struckAhead() : null,
        approach: !!this.casting?.run && this.casting.t < this.casting.run,
        look: (weight) => this.lookAtFoe(owed, dead, idle, weight),
        // (gone through his sit's motion on his feet, or drawing his chair, he isn't sat yet)
        sit: (seat?.motion || seat?.hides) && seat.w <= 0 ? null : seat,
        chairStep: this.local ? this.sitting.drawingChair && !this.sitting.seat?.tap : !!this.chair.at && !this.chair.at.tap,
        chessQuiet: this.chessQuiet,
        watches: !!this.chessHolds?.(),
        puts: this.sitsWith(seat, owed),
        over: resting ?? (chess ? () => chess(owed) : this.sitting.drawingChair && this.model.hands
          ? () => this.sitting.drawChair(this.model.hands!, this.model.joints)
          : this.chair.hold(this.model.hands) ?? heroEmote.over(this, owed, this.local ? recitalPose(this, owed) ?? glassPose() ?? stillPose() ?? (this.eyes ? mapPoseOf(this.model) : undefined) : undefined)),
      }, dead, idle, owed);
      // (a book held and read in the library: game/study.ts)
      heroReading.pose(this, owed);
      // (floating: his limbs hung loose over the pose, what he carries put away, his hands open)
      if (this.returningFromStone && this.model.joints) {
        poseLimbs(this.model.joints, { from: 'stand', to: 'stand', weight: 0, arms: 1, mix: 1 }, this.cls.restArmsOut);
      }
      if (this.float > 0 && this.model.joints) floatLimbs(this.model.joints, this.float, t, this.returningFromStone);
      // (landing out of the stone: crouched on a knee and a fist, over the pose and the float)
      if (this.land > 0 && this.model.joints) landLimbs(this.model.joints, this.land);
      // (a cutscene's pose, over all of it)
      if (scenePose && this.model.joints) poseLimbs(this.model.joints, scenePose, this.cls.restArmsOut);
      // (floating or posed by a cutscene, what he carries is put away and his hands open: the key rises off his palm)
      const stowed = this.inScene && SCENE_STOW.whole ? 1 : Math.max(this.float, scenePose ? poseCalm(scenePose) : 0);
      // (drawn while his arms still came up from his sides, a staff swung up from behind him)
      if (this.gearComing && this.sitMotions.nearlyThere(this.gear.twoHanded)) {
        this.gearComing = false;
        this.model.setGear?.(this.drawnGear);
        this.heroAsOne.invalidate();
      }
      if (this.gearComing) this.putAway.hide(this.model.carried ?? [], 1);
      if (stowed > 0) {
        this.putAway.hide(this.model.carried ?? [], stowed);
        openHands(this.model.hands, stowed, t, scenePose ? poseCurl(scenePose) : undefined);
      }
    }
    // viewArms anchors the model at the eyes using its current scale. Growing it
    // afterwards about the feet lifts the gauntlets entirely above the frame.
    if (this.eyes && this.colossus) this.model.root.scale.setScalar(this.colossus.base * formSize(this));
    // (dev builds: a joint taken past a body's range is reported; through the eyes the arms keep hand-placed poses)
    if (import.meta.env.DEV && this.local && dead < 0 && !this.eyes && this.model.joints) {
      const pose = this.chessPose && this.sitting.sat ? 'playing chess' : this.sitting.pose ? 'sitting or rising'
        : move > 0.05 ? 'moving' : 'standing';
      watchBody(this.model.joints, action?.name ?? pose);
    }
    this.model.kit.u.uHit.value = this.hitT * (this.incoming && G.time - this.incoming.at < 0.25 ? 0.18 : 0.5);
    this.model.kit.u.uShine.value = !this.eyes ? this.shine : this.gear.offWeapon ? SHINE.pair : SHINE.eyes;
    const glowAt = this.model.heldGlow;
    const held = glowAt && !this.eyes && !G.arena.hallShown;
    const indoors = held && G.arena.room;
    const fighting = G.arena.place !== 'village';
    if (this.staffLight) {
      // a little above the cast point: right at it, the metal round a staff's crystal (a few cm off,
      // with the light's inverse-square falloff) burns out white-green
      // Through the eyes the crystal is in view a little ahead of the camera: a light there floods the
      // sleeve filling the corner of the view, and the eye's adaptation darkens the rest. It shines on
      // ahead and above instead, as the staff would light the ground in front
      if (this.eyes) {
        const cam = G.camera.position, yaw = cameraYaw();
        this.staffLight.position.set(cam.x - Math.sin(yaw) * 1.5, cam.y + 0.8, cam.z - Math.cos(yaw) * 1.5);
      } else {
        const at = this.staffLight.position.copy(this.castPoint);
        at.y += held ? 0.28 : 0.35;
        // (sat: stood, a one-hander's point hangs by his foot, and his light was always there)
        const sat = Math.min(1, (this.sitting.pose?.w ?? 0) / 0.2);
        const low = sat - sat * smooth(Maths.clamp((at.y - this.obj.position.y - AURA_LOW.from) / (AURA_LOW.to - AURA_LOW.from), 0, 1));
        if (low > 0) at.lerp(_aura.copy(this.obj.position).setY(this.obj.position.y + AURA_LOW.over), low);
        // (over him as he strikes: at the blade's own point, it burned out his collar as the blow came down past it, and lit
        // up the foe a thrust was only held at)
        this.struckLit = damp(this.struckLit, this.casting?.motion ? 1 : 0, 14, dt);
        if (this.struckLit > 0.01) {
          _aura.set(this.pos.x + Math.sin(this.facing) * 0.7, this.obj.position.y + AURA_STRIKES, this.pos.z + Math.cos(this.facing) * 0.7);
          at.lerp(_aura, this.struckLit);
        }
      }
      const glow = this.cls.aura.intensity;
      // (in the colour of the staff's school, as its crystal: a value set, nothing compiled)
      if (this.gear.school) this.staffLight.color.set(SCHOOLS[this.gear.school].color);
      // (its intensity alone goes to none: the light stays in the scene, as the light count must)
      const full = this.drawnFull;
      this.auraLit = this.cls.aura.drawn ? damp(this.auraLit, full ? 1 : 0, full ? AURA_EASE.in : AURA_EASE.out, dt) : 1;
      // (hidden, as the hero selection screen hides him: it lights nothing)
      // (nor with his staff put away for the map in his hands: its light tinted one thumb purple)
      // A tucked-away item has its tip inside the gesturing hand. Its light would follow the hand up to the face.
      const shown = this.obj.visible && !(this.local && (handsEmptied() || flippingGlass() || drawingCup() || puttingAway(this))) ? heroEmote.gearLight(this) : 0;
      const pulse = glowAt?.tip ?? (1 + (this.channel ? 0.5 : 0) + Math.sin(t * 6) * 0.13);
      // The same lights survive class and scene switches. Keep the crystal's spill off the far wall in a cottage.
      this.staffLight.distance = held ? (indoors ? 2.4 : 3) : 6;
      this.staffLight.decay = 2 + (held ? staffSoftness(this.pos, G.arena) : HELD_SOFT);
      this.staffLight.intensity = shown * (this.gear.weapon && !this.handsEmpty && !this.gearComing ? 1 : 0) * glow * this.auraLit * pulse * (indoors ? 1.32 : held ? 1.7 : 1);
    }
    // (the glowing hand lights what's round it, breathing as its glow does; off through the eyes, where a light by the
    // camera floods the view; held off the palm, `HAND_LIGHT`)
    const hand = this.cls.aura.hand;
    if (this.handLight && hand) {
      const palm = this.palmPoint, dx = palm.x - this.pos.x, dz = palm.z - this.pos.z, d = Math.hypot(dx, dz) || 1;
      this.handLight.position.set(palm.x + dx / d * HAND_LIGHT.out, palm.y - HAND_LIGHT.below, palm.z + dz / d * HAND_LIGHT.out);
      const shown = this.obj.visible && !this.eyes ? heroEmote.gearLight(this, true) : 0;
      const lit = shown * (glowAt?.palm ?? 1), loud = 1 - smooth(this.chessQuiet), strength = lit * loud;
      this.handLit = lit * hand.intensity * (indoors ? 1.45 : held ? 1.9 : 1);
      this.handLight.intensity = this.handLit * loud;
      const motes = this.cls.aura.motes;
      if (!import.meta.env?.FIGHT_SERVER && held && strength > 0 && motes) {
        const rng = this.palmRandom;
        this.palmDust += Math.min(dt, 0.1) * (fighting ? 4 : 7) * strength;
        for (; this.palmDust >= 1; this.palmDust--) {
          particles.glow.spawn({
            x: palm.x + (rng() - 0.5) * 0.14, y: palm.y, z: palm.z + (rng() - 0.5) * 0.14,
            vx: (rng() - 0.5) * 0.28, vy: 0.24 + rng() * 0.29, vz: (rng() - 0.5) * 0.28,
            life: 0.42 + 0.42 * rng(), size: 0.055 + 0.04 * rng(), sizeEnd: 0,
            color: col(motes[0], 2.2 * strength), colorEnd: col(motes[1], 0.4),
          });
        }
      } else this.palmDust = 0;
    }
  }

  heal(amount: number, silent = false): void {
    if (!this.alive || challengeRules()?.noHeal) return;
    const before = this.life;
    this.life = Math.min(this.stats.maxLife, this.life + amount);
    if (this.local) countHealed(this.life - before);
    if (!silent && this.life - before >= 1) floatText(this.pos.x, 2.4, this.pos.z, `+${Math.round(this.life - before)}`, 'heal', FLOAT_COLOR.healed);
  }

  /** Held to the ground by a vine for `seconds` (the Barkhide Hulk's, `throws.ts`): stopped where he stands, and
   *  walking nowhere until it lets go or a dash tears him free (`startDash`). A dash under way is never caught.
   *  Returns whether it held him. */
  root(seconds: number): boolean {
    if (!this.active || !this.driven || this.dash || unshaken(this)) return false;
    this.rootedUntil = Math.max(this.rootedUntil, G.time + seconds);
    this.vineHolds = this.vineHolds.filter((until) => until > G.time);
    this.vineHolds.push(G.time + seconds);
    this.vel.set(0, 0, 0);
    return true;
  }

  /** Held by a partner's vines for `seconds` (friendly fire in co-op, game/friendlyFire.ts): rooted as a foe's vine
   *  roots him, and taking `taken` more of the foes' damage until it lets go (`hurtPlayer`). */
  snare(seconds: number, taken: number): boolean {
    if (!this.root(seconds)) return false;
    if (this.snaredUntil <= G.time) this.snaredTaken = 0;
    this.snaredUntil = Math.max(this.snaredUntil, G.time + seconds);
    this.snaredTaken = Math.max(this.snaredTaken, taken);
    return true;
  }

  /** Out of the run for good: what he was drawing, casting, channelling or aiming let go, and nothing more taken from
   *  the keys (`handleInput`). A banked ranger drew and aimed on, his bow's sight drawn, as another played on. */
  standDown(): void {
    this.sword?.reset();
    this.combo = null;
    this.stopChannel();
    this.endAim();
    this.casting = null;
    this.queued = null;
  }

  /**
   * Held by a rival's skill in a duel for `seconds` (a freeze, a daze, a charge's carry: game/duel.ts): standing where
   * he is, what he was casting or channelling let go, casting nothing until it ends. His own game's alone, shown on
   * the others from its report; never while a hold's rest runs (`PVP.holdRest`), so he isn't held from one into the
   * next. Returns whether it held him.
   */
  hold(seconds: number, frozen: boolean): boolean {
    if (!this.active || !this.driven || seconds <= 0 || G.time < this.holdRest) return false;
    this.heldUntil = G.time + seconds;
    this.combo = null;
    this.heldFrozen = frozen;
    this.holdRest = this.heldUntil + PVP.holdRest;
    this.stopChannel();
    this.endAim();
    this.casting = null;
    this.queued = null;
    this.dash = null;
    this.vel.set(0, 0, 0);
    this.tell({ t: 'held', s: round2(seconds), f: frozen ? 1 : 0 });
    return true;
  }

  /** Stunned for `seconds` by a boss (a ring that stuns: the Bell-Warden's toll) as `stun` stuns him, but never again
   *  within `STUN.grace` of the last such stun's end, so two guards tolling in turn can't hold him stunned for good.
   *  His own game alone judges it. Returns whether it took him. */
  stunAfterGrace(seconds: number): boolean {
    if (!this.active || !this.driven || G.time < this.stunGraceUntil) return false;
    this.stun(seconds);
    this.vel.set(0, 0, 0);
    this.stunGraceUntil = this.stunnedUntil + STUN.grace;
    return true;
  }

  /** Seized and held for `seconds` (a boss's grip): what he was casting, channelling or aiming let go, and he
   *  neither walks nor acts while what holds him places him and lifts him (`lift`). Not while he's dashing, held
   *  already or stunned. Returns whether it took him. */
  seize(seconds: number): boolean {
    if (!this.active || !this.driven || this.dash || this.seized || this.stunned || unshaken(this)) return false;
    this.seizedUntil = G.time + seconds;
    this.combo = null;
    this.stopChannel();
    this.endAim();
    this.casting = null;
    this.queued = null;
    this.vel.set(0, 0, 0);
    return true;
  }

  /** Let go by a vine (an arrow cut it, `throws.ts`). */
  letGo(): void {
    this.rootedUntil = -1;
    this.vineHolds.length = 0;
  }

  /** Apply already-mitigated damage (see combat/damage hurtPlayer). Returns how it turned out (null: it didn't land,
   *  the hero down or guarded). */
  /** Whether his bare fists are up in their guard and free (`FIST_GUARD`): he struck or was hurt a moment ago, or a
   *  foe is on him, and he isn't striking, dashing or reeling now. */
  get guarding(): boolean {
    return this.style === 'bare' && this.wary;
  }

  /** Whether he's in a fight and free: struck or hurt a moment ago, or a foe near. Armed, it's how he stands alone
   *  (his guard let down with nobody to fight), and guards nothing. */
  get wary(): boolean {
    if (this.casting || this.channel || this.dash || this.staggered) return false;
    if (G.time - this.fistT < FIST_GUARD.after || G.time - this.hurtT < FIST_GUARD.after) return true;
    const reach = this.style === 'bare' ? FIST_GUARD.near : ARMED_WARY;
    const count = queryFoeRadius(this.pos.x, this.pos.z, reach, _playerFoes);
    let near = false;
    for (let i = 0; i < count; i++) {
      const e = _playerFoes[i];
      // (a training dummy threatens nobody: he stood with his guard up in the yard for as long as he was there)
      if (!e.alive || e.spawning || e.def.dummy || !e.foeOf(this)) continue;
      if (Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < reach + e.radius) { near = true; break; }
    }
    _playerFoes.length = 0;
    return near;
  }

  /** Whether he holds a punch charged with both hands empty: one fist chambered, the other left in its guard. */
  get chargingPunch(): boolean {
    const c = this.casting;
    return this.style === 'bare' && !!c?.drawT && !c.fired && c.skill.impl.anim === 'punch' && !this.staggered;
  }

  takeDamage(amount: number, _type: DamageType, from: Vec3 | null, blow?: 'heavy' | 'light'): HitResult | null {
    if (!this.alive || G.time < this.guardUntil) return null;
    // (stone over him under Colossus Form: combat/colossusState.ts)
    amount *= formTaken(this);
    // (his fists' guard takes a share off a blow from his front)
    const front = !from || angleOff(Math.atan2(from.x - this.pos.x, from.z - this.pos.z), this.facing) < BLOCK.arc;
    if (front && this.guarding) amount *= 1 - FIST_GUARD.less;
    else if (front && this.chargingPunch) amount *= 1 - FIST_GUARD.charging;
    this.hurtT = G.time;
    // (each stack of Frenzy, more of every blow: combat/frenzy.ts; Glass Cannon's heroes take more of each too,
    // data/challenges.ts `hurt`)
    const glass = G.mode === 'run' ? challengeRules()?.hurt ?? 1 : 1;
    const r = this.resolveHit(amount * glass * (1 + this.frenzy * FRENZY.frail / 100), from);
    if (blow && r.taken > 0 && !r.broke && this.life > 0 && this.cls.id === 'warrior' && this.gear.weapon
        && !this.dash && !this.channel && !this.staggered && (!this.casting || this.casting.skill.def.combo)
        && (blow === 'heavy' || !this.incoming || G.time - this.incoming.at >= CLEAVE_HURT.slowRecovery)) {
      const angle = from && from.distanceToSquared(this.pos) > 1e-6
        ? Math.atan2(from.x - this.pos.x, from.z - this.pos.z) - this.facing : 0;
      const force = blow === 'heavy' ? POISE.warrior : POISE.strike * (Math.cos(angle) < 0 ? POISE.rear : 1);
      const pressure = this.poise.take(G.time, force, POISE.warrior, CLEAVE_HURT.brace);
      if (pressure) r.blow = { angle: round2(angle), heavy: pressure === 1 };
    }
    this.showHit(r);
    if (this.driven) {
      this.tell({ t: 'hurt', r: { taken: round2(r.taken), blocked: round2(r.blocked), broke: r.broke, absorbed: round2(r.absorbed), blow: r.blow } });
      if (this.local) countTaken(r.taken, r.blocked + r.absorbed);
    }
    if (this.life <= 0) this.die();
    return r;
  }

  /** A sparring blow (the village's tutorial, game/tutorial.ts): the shield's part of a hit of `amount` worked out and
   *  shown as a real one's, a broken guard too, with no health or ward lost. Null: the hero is down. */
  spar(amount: number, from: Vec3 | null): HitResult | null {
    if (!this.alive) return null;
    const life = this.life, ward = this.ward?.amount, shell = this.colossus?.health;
    const r = this.resolveHit(amount, from);
    this.life = life;
    if (this.colossus && shell !== undefined) this.colossus.health = shell;
    if (this.ward && ward !== undefined) this.ward.amount = ward;
    r.taken = r.absorbed = 0;
    this.showHit(r);
    return r;
  }

  /** Work out a hit: the shield's block, then the ward, then health. */
  private resolveHit(amount: number, from: Vec3 | null): HitResult {
    const r: HitResult = { taken: 0, blocked: 0, broke: false, absorbed: 0 };
    const s = this.stats;
    // shield block: a chance per hit (then a short recovery), or every frontal hit while the shield is raised
    if (this.gear.shield && s.blockAmount > 0) {
      const raised = this.channel?.skill.def.block ?? 0;
      const front = !from || angleOff(Math.atan2(from.x - this.pos.x, from.z - this.pos.z), this.facing) < BLOCK.arc;
      let absorb = 0;
      if (raised && front) absorb = s.blockAmount * raised;
      else if (this.blockCd <= 0 && Math.random() * 100 < s.block) { absorb = s.blockAmount; this.blockCd = BLOCK.recovery; }
      if (absorb > 0) {
        r.blocked = Math.min(amount, absorb);
        // more than a raised shield can hold: the guard breaks, the rest gets through
        r.broke = raised > 0 && amount > absorb;
        amount -= r.blocked;
      }
    }
    if (amount > 0 && this.ward) {
      r.absorbed = Math.min(this.ward.amount, amount);
      this.ward.amount -= r.absorbed;
      amount -= r.absorbed;
    }
    r.taken = amount;
    this.loseHealth(amount);
    return r;
  }

  /** A co-op partner's hit, as the host worked it out: its effects here, and its feedback. */
  applyHit(r: HitResult): void {
    if (this.ward && r.absorbed) this.ward.amount -= r.absorbed;
    this.loseHealth(r.taken);
    this.showHit(r);
  }

  /** The feedback of a hit: sparks off a block, the ward flaring, the number, the screen's flinch. */
  private showHit(r: HitResult): void {
    if (r.blow && Number.isFinite(r.blow.angle)) {
      this.incoming = { ...r.blow, at: G.time };
      if (r.blow.heavy) {
        this.combo = this.queued = null;
        if (this.casting?.skill.def.combo) this.casting = null;
      }
    }
    if (r.blocked > 0) {
      this.lastBlock = G.time;
      const p = this.palmPoint;
      if (r.broke) {
        this.guardBroken = G.time + BLOCK.guardBreak;
        this.blockCd = BLOCK.guardBreak;
        this.stopChannel();
        this.casting = null;
        floatText(this.pos.x, 2.7, this.pos.z, 'Guard broken', 'info', '#ff8a50');
        if (this.local) addShake(0.25);
      } else floatText(this.pos.x, 2.5, this.pos.z, `Block ${Math.round(r.blocked)}`, 'info', '#ffd9a0');
      if (!import.meta.env?.FIGHT_SERVER) for (let i = 0; i < 8; i++) {
        particles.glow.spawn({ x: p.x, y: p.y, z: p.z, vx: rand(-4, 4), vy: rand(0, 4), vz: rand(-4, 4), life: rand(0.2, 0.35), size: rand(0.04, 0.09), sizeEnd: 0,
          color: col(0xffe0a0, 2), colorEnd: col(0xff5010, 0.4), gravity: 12 });
      }
      if (this.cls.id === 'warrior') warBurst('steel', p, r.broke ? 0xff7a36 : 0xffe3a1, r.broke ? 1.1 : 0.68, this.facing, p.y);
      if (r.broke) sfx.guardBreak(); else sfx.shieldBlock();
    }
    if (r.absorbed > 0) this.ward?.onHit?.(r.absorbed);
    if (r.taken <= 0) return;
    hitFlash(this, G.time);
    floatText(this.pos.x, 2.3, this.pos.z, Math.round(r.taken), 'player', this.local ? FLOAT_COLOR.taken : '#ff9a80');
    if (!this.local) return;
    flashHurt(Math.min(0.7, (r.taken / this.stats.maxLife) * 4));
    addShake(Math.min(0.35, (r.taken / this.stats.maxLife) * 2), r.blow ? this.facing + r.blow.angle + Math.PI : undefined);
    sfx.hurt();
    emit('playerHurt', r.taken);
  }

  /** `told`: by the game that rules the fight, which isn't told it back (net/sync.ts). */
  die(told = false): void {
    this.incoming = null;
    this.poise.reset();
    this.combo = this.queued = null;
    this.endAim();
    this.life = 0;
    this.alive = false;
    this.deadT = 0;
    this.stopChannel();
    this.casting = null;
    this.dash = null;
    this.ward?.onEnd?.();
    this.ward = null;
    sfx.death();
    if (this.driven) {
      if (!told) this.tell({ t: 'died' });
      if (this.local) countDown();
    }
    emit('playerDied', this);
  }

  /** Co-op: fallen but not gone, until a teammate raises it or it bleeds out. */
  goDown(): void {
    this.downed = true;
    this.bleed = COOP.bleedOut;
    this.revive = 0;
  }

  /** Dead for good: a downed player that bled out starts to fade from here. */
  bleedOut(): void {
    this.downed = false;
    this.deadT = Math.min(this.deadT, 1.2);
  }

  /** Raised by a teammate: back on its feet with some health, untouchable for a moment. */
  raise(lifeK = COOP.reviveLife): void {
    this.downed = false;
    this.alive = true;
    this.deadT = -1;
    this.revive = 0;
    this.rising = RISE;
    this.life = this.stats.maxLife * lifeK;
    this.guardUntil = G.time + COOP.reviveGuard;
    this.model.kit.u.uDissolve.value = 0;
    const p = this.pos;
    if (!import.meta.env?.FIGHT_SERVER) for (let i = 0; i < 40; i++) {
      const a = Math.random() * Math.PI * 2, r = rand(0.2, 0.9);
      particles.glow.spawn({
        x: p.x + Math.cos(a) * r, y: rand(0, 0.4), z: p.z + Math.sin(a) * r, vy: rand(2, 4.5),
        life: rand(0.5, 0.9), size: rand(0.08, 0.2), sizeEnd: 0, color: col(0xfff0c0, 2.5), colorEnd: col(0xffa040, 0.4), drag: 1.5,
      });
    }
    sfx.potion();
  }

  updateDeath(dt: number): void {
    this.deadT += dt;
    this.hitT = Math.max(0, this.hitT - dt * 4);
    this.pose(dt, G.time, 0, 1, 0, null);
    // a downed player lies there whole; the dead fade
    this.model.kit.u.uDissolve.value = this.downed ? 0 : Math.min(0.85, Math.max(0, (this.deadT - 1.2) / 3));
  }
}

/** seconds to get back up after a revive */
const RISE = 0.6;

/** `gear` with nothing in his hands: no weapon, off-hand weapon or shield, nor their glow (`Player.putBy`). */
export function weaponless(gear: Gear): Gear {
  const { weapon: _w, offhand: _o, ...rarity } = gear.rarity;
  return { ...gear, weapon: null, offWeapon: null, shield: false, twoHanded: false, school: null, rarity, putBy: gear };
}
