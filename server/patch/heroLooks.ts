// What the game's hero (entities/player.ts) asks of the page he is played on, for the AI heroes the server plays: his
// face, his clothes, the poses a cutscene or an emote lays over him, a seat, a book and a map in his hands, the
// keyboard and the player's own profile. None of it is here, so each answers as it does for a hero who has none of it.
import { PointLight, Vec3 } from '../../src/engine/api/index.ts';
import type * as Input from '../../src/core/input';
import type * as FloatPose from '../../src/entities/floatPose';
import type * as HeldMap from '../../src/entities/heldMap';
import type * as Emote from '../../src/entities/heroEmote';
import type * as Lights from '../../src/entities/heroLights';
import type * as Reading from '../../src/entities/heroReading';
import type * as LandPose from '../../src/entities/landPose';
import type * as Armor from '../../src/entities/models/armor';
import type * as Belt from '../../src/entities/models/beltHook';
import type * as Eyes from '../../src/entities/models/chainEyes';
import type * as FarDetail from '../../src/entities/models/farDetail';
import type * as Head from '../../src/entities/models/head';
import type * as AsOne from '../../src/entities/models/heroAsOne';
import type * as Partner from '../../src/entities/partnerChair';
import type * as Apart from '../../src/entities/poseApart';
import type * as Pace from '../../src/entities/posePace';
import type * as ScenePose from '../../src/entities/scenePose';
import type * as SitMove from '../../src/entities/sitMotion';
import type * as SitMoves from '../../src/entities/sitMotions';
import type * as Seat from '../../src/entities/sitting';
import type * as Bed from '../../src/furniture/game/bedRest';
import type * as Still from '../../src/furniture/game/copperStill';
import type * as Recital from '../../src/furniture/game/recital';
import type * as Medallion from '../../src/game/challengeReward';
import type * as Drink from '../../src/game/drinkChoice';
import type * as Hollis from '../../src/game/hollisQuest';
import type * as Glass from '../../src/game/hourglass';
import type * as Takers from '../../src/game/keyTakers';
import type * as Earned from '../../src/loot/earnedSkills';
import type * as Colour from '../../src/net/heroColour';
import type * as Recorder from '../../src/perf/recorder';
import type * as Dialogs from '../../src/ui/dialogs';
import type * as Motion from '../../src/ui/kit/motion';
import type * as Walk from '../../src/world/walkPath';
import type * as Stools from '../../src/world/wordwatchSeats';

const skip = () => undefined, no = () => false, none = () => 0;

// --- how he looks -----------------------------------------------------------------------------------------------
/** Read of a head there is a place for: none here has one (`headOn`). */
export const headBox: typeof Head.headBox = () => { throw new Error('No hero here has a head to measure'); };
export const headFor: typeof Head.headFor = () => 'warrior';
export const headOfPreset: typeof Head.headOfPreset = skip;
export const headOn: typeof Head.headOn = skip;
export const presetOfHead: typeof Head.presetOfHead = () => '';
export const setDrapeAfar: typeof Armor.setDrapeAfar = skip;
export const turnHook: typeof Belt.turnHook = skip;
/** Where a cut's weapon is seen through his own eyes: no hero here is looked through. */
export const headSeen: typeof Eyes.headSeen = none;
export const farDetail: typeof FarDetail.farDetail = () => ({
  far: true, meshes: 0, *prepareClose() { /* no meshes to upload */ },
  poseOffstage: poses => poses, update: skip, dispose: skip,
});

/** His meshes drawn as one: he has none. */
export class HeroAsOne implements Pick<AsOne.HeroAsOne, 'dispose' | 'invalidate' | 'pause' | 'resume'> {
  dispose(): void { /* nothing was made */ }
  invalidate(): void { /* nothing is merged again */ }
  pause(): void { /* nothing is drawn */ }
  resume(): void { /* nor drawn again */ }
}

export const HELD_SOFT: typeof Lights.HELD_SOFT = 0.15;
export const heroLights: typeof Lights.heroLights = () => ({ staff: new PointLight(), hand: new PointLight() });
export const staffSoftness: typeof Lights.staffSoftness = none;
export const ownColour: typeof Colour.ownColour = () => null;

// --- the poses laid over his own --------------------------------------------------------------------------------
export const floatLimbs: typeof FloatPose.floatLimbs = skip;
export const openHands: typeof FloatPose.openHands = skip;
export const SCENE_STOW: typeof FloatPose.SCENE_STOW = { whole: true };
export class PutAway {
  bringBack(): void { /* nothing was put away */ }
  hide(): void { /* he carries nothing that is seen */ }
}
export const handsEmptied: typeof HeldMap.handsEmptied = no;
export const mapPoseOf: typeof HeldMap.mapPoseOf = skip;
export const heroEmote: typeof Emote.heroEmote = { over: (_hero, _dt, under) => under, gearLight: () => 1, gathering: no };
export const heroReading: typeof Reading.heroReading = { holds: no, keepsFacing: no, pose: skip, relaxed: () => null };
export const LAND: typeof LandPose.LAND = { drop: 0 };
export const landLimbs: typeof LandPose.landLimbs = skip;
export const POSE_APART = { on: 0, check: 0 } as unknown as typeof Apart.POSE_APART;
export class PoseApart {
  constructor() { throw new Error('Patch poses no hero in a worker'); }
}
/** Posed each step: his pose is where his casts leave him (heroBodies.ts), and costs nothing. */
export const posePace: typeof Pace.posePace = () => 1;
export const keepWorn: typeof Apart.keepWorn = skip;
export const wornBy: typeof Apart.wornBy = skip;
export const poseCalm: typeof ScenePose.poseCalm = none;
export const poseCurl: typeof ScenePose.poseCurl = skip;
export const poseDrop: typeof ScenePose.poseDrop = none;
export const poseLimbs: typeof ScenePose.poseLimbs = skip;
export const bedPose: typeof Bed.bedPose = skip;
export const drawingCup: typeof Still.drawingCup = no;
export const stillPose: typeof Still.stillPose = skip;
export const recitalPose: typeof Recital.recitalPose = skip;
export const puttingAway: typeof Recital.puttingAway = no;
export const flippingGlass: typeof Glass.flippingGlass = no;
export const glassPose: typeof Glass.glassPose = skip;

// --- a seat -----------------------------------------------------------------------------------------------------
export const foeNear: typeof Seat.foeNear = no;
export const NO_HANDS: typeof Seat.NO_HANDS = { before: 0, after: 0 };
export const turnedTo: typeof Seat.turnedTo = (_facing, yaw) => yaw;
/** Where he sits: nowhere, and no key of his is for it. */
export class Sitting {
  readonly pose = null;
  readonly relaxed = null;
  readonly guided = false;
  readonly walking = false;
  readonly placed = false;
  readonly staged = false;
  readonly drawingChair = false;
  readonly pianist = false;
  readonly sat = false;
  readonly keyLeft = false;
  readonly hintAt = null;
  point(): void { /* no seat is pointed at */ }
  ask(): boolean { return false; }
  update(): boolean { return false; }
  walkGoal(): void { /* he walks to none */ }
  clear(): void { /* he sits on none */ }
  drawChair(): void { /* he draws none */ }
}
/** The chess chair a partner draws out: a battleground has none, and its hands, sculpted and all, came with it. */
export class PartnerChair implements Pick<Partner.PartnerChair, 'at' | 'faces' | 'follow' | 'hold' | 'letGo'> {
  readonly at = undefined;
  readonly faces = null;
  follow(): void { /* no chair is drawn out */ }
  hold(): undefined { return undefined; }
  letGo(): void { /* he holds none */ }
}
/** What he'd put by as he sat, by motions of 1.3 MB in all: he keeps it. */
export class SitMotion implements Pick<SitMove.SitMotion,
  'begin' | 'busy' | 'easeFrom' | 'end' | 'nearlyThere' | 'poses' | 'restore'> {
  readonly busy = false;
  begin(): void { /* he puts nothing by */ }
  easeFrom(): void { /* his arms come from no such pose */ }
  end(): void { /* none was begun */ }
  nearlyThere(): boolean { return false; }
  poses(): never { throw new Error('Patch poses no hero who sits'); }
  restore(): void { /* nothing was moved */ }
}
export const edgeOf: typeof SitMoves.edgeOf = none;
export const frontOf: typeof SitMoves.frontOf = () => () => none;
export const motionFor: typeof SitMoves.motionFor = () => null;
export const motionNamed: typeof SitMoves.motionNamed = () => null;
export const readyMotions: typeof SitMoves.readyMotions = skip;
export const wordwatchTop: typeof Stools.wordwatchTop = skip;

// --- his player's page ------------------------------------------------------------------------------------------
export const input = {
  aim: null, foe: null, move: null, touchMode: false, mouse: { x: 0, y: 0 }, look: { x: 0, y: 0 }, pressed: new Set<string>(), keys: new Set<string>(),
} as unknown as typeof Input.input;
export const isDown: typeof Input.isDown = no;
export const wasPressed: typeof Input.wasPressed = no;
export const cursorRay: typeof Input.cursorRay = () => null;
/** Where a player's own bow is aimed: no hero here is one's (an AI hero's shot is his brain's, `BrainKeys.shot`).
 *  The same spot each time: a new one read as changed since the fight was built, and a save could not put it back. */
const noShot = new Vec3();
export const aimedShot: typeof Input.aimedShot = () => noShot;
export const clickTaken: typeof Takers.clickTaken = no;
export const dialogOpen: typeof Dialogs.dialogOpen = no;
export const reducedMotion: typeof Motion.reducedMotion = no;
export const drinkChoice: typeof Drink.drinkChoice = {
  cup: null, shown: false, eDrinks: true, downable: true, choose: skip,
};
export const recorder = { mark: skip } as unknown as typeof Recorder.recorder;
export const challengeEnergyBonus: typeof Medallion.challengeEnergyBonus = none;
export const hollisMoveBonus: typeof Hollis.hollisMoveBonus = none;
export const skillLocked: typeof Earned.skillLocked = no;
/** An AI hero steers himself (heroBrain.ts), and none is walked to a click. */
export const walkPath: typeof Walk.walkPath = (_x, _z, tx, tz) => [[tx, tz]];
