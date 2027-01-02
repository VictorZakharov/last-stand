// tools/lab's co-op (`npm run lab -- coop`): two games playing together, the host's in the side's page and the
// guest's in a partner page, their messages carried by the lab with the delay a link of the given ping and jitter
// gives them (tools/lab/node/coop.mjs). Each page's BroadcastChannel, which the game's `?net=local` link talks over, is
// replaced by one the lab carries, so the two games talk as they would through the relay server, every frame on the
// lab's clock. What each game shows is recorded frame by frame and judged against what the other one has: how late
// and how roughly a hero or a foe follows where its own game has it, whether an arrow that struck a foe on the guest's
// screen counted on the host, and whether a blow the guest dodged on its screen hurt it.
import { Mesh, Node, Vec3 } from './sceneApi.ts';
import { filmFrame } from './decorShots';
import { G } from '../../../src/state';
import { POSE_APART_CHECK } from '../../../src/entities/poseApart';
import { CrowdFrame, crowdSizes } from './coopCrowd';
import { PoseFrames } from './coopPose';
import { RUST } from '../../../src/engine';
import { COOP } from '../../../src/data/balance';
import { Timeline } from '../../../src/net/timeline';
import { visualLead } from '../../../src/net/heroMotion';
import { connect, disconnect as stopSocket, drainRelay, viaSocket } from './coopSocket';
export { takePackets } from './coopSocket';
import { BRANCHES } from '../../../src/entities/rootmother';
import { input } from '../../../src/core/input';
import { cameraYaw } from '../../../src/core/renderer';
import { hostRoom, joinRoom, session } from '../../../src/net/session';
import { noteInput } from '../../../src/net/afk';
import * as colourSession from '../../../src/net/session';
import type { HeroColourId } from '../../../src/data/heroColours';
import * as netlog from '../../../src/net/netlog';
import * as netRole from '../../../src/net/role';
import * as warm from '../../../src/game/warm';
import { spawnEnemy } from '../../../src/entities/spawner';
import { clearEnemies, Enemy, RISE_TIME } from '../../../src/entities/enemy';
import * as crowd from '../../../src/entities/models/crowd';
import { clearProjectiles, Projectile } from '../../../src/combat/projectiles';
import { clearTimers } from '../../../src/core/timers';
import { clearEffects } from '../../../src/fx/effects';
import { SKILL_KEYS } from '../../../src/loot/loadout';
import { menuStowed, pauseTab } from '../../../src/ui/menus';
import { openFromLobby } from './uiCoop';
import type { EnemyId } from '../../../src/data/enemies';
import type { Player } from '../../../src/entities/player';
import type { ActionState, School, SkillKey } from '../../../src/types';
import { devSteps, type Frame, type Lab } from './lab';
import type { ServerSeen } from './coopServer';
import type { AiLevelId } from '../../../src/data/aiHeroes';
import type { AiHeroesSeen, AiHeroesStep } from './coopAiHeroes';
import type { KeeperChessSeen, KeeperChessStep } from './coopKeeperChess';
import type { VersusAfter, VersusStep } from './coopVersus';
import { watchHeroCost } from './coopCost';
export { coopHeroCost } from './coopCost';

import { lobbyCastInput, practiseInTheYard, watchHall, watchTags } from './coopLobby';
import { endInput, watchOut } from './coopEnd';
import { pingInput, pingsNow, resetPings, PINGS, PING_FOE, type PingSample } from './coopPing';
import { chatInput, chatNow, SAID, ESC_AT, QUIET, type ChatSample } from './coopChat';
import {
  afkGuestInput,
  afkHostInput,
  afkNow,
  afkQuiet,
  AFK_HIDDEN_AT,
  AFK_SHOWN_AT,
  type AfkSample,
} from './coopAfk';
import { duelInput, duelNow, pickLost, type DuelNow } from './coopDuel';
import { tradeLost, tradeNow, type TradeNow } from './coopTrade';
import { StruckTally } from './coopStruck';
export {
  coopTradeAccept,
  coopTradeAnswer,
  coopTradeAsk,
  coopTradeBack,
  coopTradeDrop,
  coopTradeFit,
  coopTradeHiddenItem,
  coopTradeList,
  coopTradeLoseChanges,
  coopTradeOffer,
  coopTradeScreens,
  coopTradeStock,
} from './coopTrade';
export {
  coopDuelAnswer,
  coopDuelFit,
  coopDuelGo,
  coopDuelLosePicks,
  coopDuelMenu,
  coopDuelMouseBack,
  coopDuelParts,
  coopDuelDeal,
  coopDuelPart,
  coopDuelPlace,
  coopDuelRound,
  coopDuelSetUp,
  coopDuelTaken,
} from './coopDuel';
export {
  coopDuelBackNow,
  coopDuelFreezeCountdown,
  coopDuelResultFit,
  coopDuelResultNow,
  coopDuelResultScreenBack,
} from './coopDuelResult';
export {
  coopDuelGround,
  coopDuelOldWays,
  coopDuelReady,
  coopDuelSpawnFrames,
  coopDuelWatchSpawns,
} from './coopDuelSpawns';
export { coopCastleSeen, coopCastleUnheld, coopChooseCastle, coopPressCastle } from './coopBetas';
import { joinNow, watchJoin, type JoinState } from './coopJoin';
export {
  coopCoverJoining,
  coopHideJoining,
  coopJoinAfresh,
  coopJoinSeen,
  coopReadyingShare,
  coopShowJoining,
} from './coopJoin';
export {
  coopCastEveryInLobby,
  coopCastInLobby,
  coopCloseHall,
  coopHallSeen,
  coopHoldInLobby,
  coopLeaveRun,
  coopLobbyBar,
  coopOpenHall,
  coopPractiseAgain,
  coopSummaryDone,
  coopTagsSeen,
} from './coopLobby';
export {
  coopChairDeaf,
  coopChairFilm,
  coopChairLog,
  coopChairNow,
  coopChairPush,
  coopChairRise,
  coopChairSit,
  coopChairStand,
  coopChairStop,
  coopChairWatch,
} from './coopChair';
export {
  coopCastleMapChanged,
  coopCastleMapPing,
  coopCastleMapSeen,
  coopCastleMapStand,
  coopLargeMapSeen,
  coopMapKey,
} from './coopCastleMap';
export { coopChess } from './coopChess';
export { coopHousehold } from './households';

/** Visit each spoken cue while the other player watches the viewer's hero. */
export async function coopTour(_lab: Lab, { action }: { action?: string }) {
  const { startTour, skipTour, tourOn, tourSeek } = await import('../../../src/game/tour');
  const { CLIPS } = await import('../../../src/data/tour');
  if (action === 'begin') startTour({ manual: true, silent: true });
  else if (action === 'skip') skipTour();
  else if (action === 'stash') tourSeek(9.3);
  else if (action) tourSeek(CLIPS.find(c => c.id === action)!.start + 0.2);
  const partner = G.players.find(p => !p.local)!;
  const cuts = CLIPS.flatMap(c => c.id === 'home' ? [c.id, 'stash'] : [c.id]);
  return { cuts, on: tourOn(), room: G.arena.room,
    x: partner.pos.x, z: partner.pos.z, visible: partner.obj.visible, away: partner.away };
}
export {
  coopEnterHouse,
  coopFaceHouse,
  coopHouseMarkLost,
  coopHousePartyState,
  coopHouseSeen,
  coopIntoCave,
  coopKeepVillage,
  coopLeaveHouse,
  coopPartyHost,
  coopPartyJoin,
  coopPartyLeave,
  coopPlacesIgnored,
  coopVillageMap,
  coopYardSeen,
} from './coopHouses';
export {
  coopOutlineBattle,
  coopOutlineBlind,
  coopOutlineCost,
  coopOutlineFoe,
  coopOutlineSeen,
  coopOutlineSetting,
  coopOutlineStand,
  coopOutlineWhere,
} from './coopOutline';
export { coopChoirCast, coopChoirSamples, coopChoirSetup, coopChoirSpawn } from './coopChoir';
export { coopEmoteDropCopies, coopEmotePlay, coopEmoteStop, coopEmotesSeen } from './coopEmotes';
export { coopLodgersSeen, coopLodgersUse, coopLodgersWatch } from './coopLodgers';
export { coopLadderSeen, coopLadderUnheard, coopStandByLadder, coopTakeLadder, coopUseLadder } from './coopLadder';
export { coopPointAtSeat, coopSeatsSeen, coopSitOn, coopStandBySeat, coopStandUp } from './coopSeats';
import { wallTouchInput } from './coopWallTouch';
import { loadInput, watchLoadFrame } from './coopLoad';
import { tourAttack, takePartyFrame } from './coopTourFilm';
export { coopTourFilm } from './coopTourFilm';
export {
  coopLoadBegin,
  coopLoadCrowd,
  coopLoadEnd,
  coopLoadFrame,
  coopLoadPortal,
  coopLoadTimes,
  coopLoadWantServer,
  coopLoadWho,
} from './coopLoad';
import { touchReviveEnd, touchReviveNow, touchReviveSetUp, touchReviveTurn } from './coopTouchRevive';
import { HITCH_FRAMES, inHitch } from './coopHitches';
export { coopWallTouchKey, coopWallTouchSeen, coopWallTouchStand, coopWallTouchWalk } from './coopWallTouch';
export { coopHeroFireAttack, coopHeroFireStyles, coopHeroFireWhole } from './coopHeroFireAttacks';
export { coopHeroFireRooted, coopHeroFireSnare } from './coopHeroFireVines';
export {
  coopColossusHits,
  coopColossusHusk,
  coopColossusHuskHere,
  coopColossusReady,
  coopColossusSeen,
  coopColossusStep,
} from './coopColossus';
export { coopLimpSeen, coopLimpShoot } from './coopLimp';
export { coopStumbleHusk, coopStumbleSeen, coopStumbleThrow } from './coopStumble';
export { coopDuelFeintBegin, coopDuelFeintSeen, coopDuelArm } from './coopDuelFeint';
import { feintInput } from './coopDuelFeint';
export {
  coopTurnaboutArm,
  coopTurnaboutBegin,
  coopTurnaboutHusks,
  coopTurnaboutRisen,
  coopTurnaboutSeen,
  coopTurnaboutThrow,
  coopTurnaboutThrown,
} from './coopTurnabout';
import { turnaboutInput } from './coopTurnabout';
export {
  coopCrossbowHusk,
  coopCrossbowHuskHere,
  coopCrossbowLetGo,
  coopCrossbowPress,
  coopCrossbowReady,
  coopCrossbowSeen,
} from './coopCrossbow';
export { coopMarksReady, coopMarksSeen } from './coopMarks';
export {
  coopHeroFireDeal,
  coopHeroFireFramed,
  coopHeroFireHead,
  coopHeroFireHold,
  coopHeroFireShare,
  coopHeroFireTaken,
} from './coopHeroFire';
export {
  coopTavernAim,
  coopTavernAsk,
  coopTavernBeer,
  coopTavernDisconnect,
  coopTavernDrink,
  coopTavernInspect,
  coopTavernLeave,
  coopTavernLedger,
  coopTavernMug,
  coopTavernMute,
  coopTavernPutDown,
  coopTavernSeen,
  coopTavernStand,
  coopTavernStandAt,
  coopTavernTake,
} from './coopTavern';
export { coopHomeWordwatch, coopWordwatch } from './coopWordwatch';
export {
  coopBarBack,
  coopBarFit,
  coopBarScreens,
  coopCanvasCover,
  coopClick,
  coopDrag,
  coopDragEnd,
  coopFloor,
  coopFlyingFree,
  coopHold,
  coopOutCanary,
  coopOutSeen,
  coopOutWatch,
  coopSummaryCanary,
  coopTapBar,
  coopThrowItem,
  coopTwist,
  coopWatching,
  coopWorldAngle,
} from './coopEnd';
import { coopChairWatched, stepPosed } from './coopChair';
import { togetherNow, type Together } from './coopEnds';
export { coopBanksSeen, coopContinueShown, coopLateContinue } from './coopBanks';
export { coopFloorHeld, coopPickWithAlt, coopThrowBeforePartner } from './coopFloorPick';
export { coopGearSeen, coopInspectTrade, coopPickFromAbove } from './coopGearBetween';
export { coopChatEnterBetween, coopChatSendTyped, coopChatType } from './coopChatKeys';
export {
  coopInspectAim,
  coopInspectClick,
  coopInspectHold,
  coopInspectLetGo,
  coopInspectPress,
  coopInspectPutAway,
  coopInspectSeen,
  coopInspectSpots,
  coopInspectStand,
  coopInspectSteady,
  coopInspectView,
} from './coopInspect';
export {
  coopForgetRaised,
  coopHelperAim,
  coopHelperAt,
  coopHelperCloseIn,
  coopHelperHold,
  coopHelperShowsDown,
  coopHelperSlot,
  coopHelperStand,
  coopOutlinedDown,
  coopRaiseLog,
  coopRaiseWatch,
} from './coopHelpers';
export { coopRaisedSeen, coopStandByPartner, coopVoteForDowned } from './coopRaised';
export { coopRestoreSeen, coopWound } from './coopRestore';
export { coopCode, coopFall, coopLeaveAgain, coopQuitCanary } from './coopEnds';
export {
  coopButtonOn,
  coopHideSpectateButton,
  coopSpectateButton,
  coopSpectateKey,
  coopStay,
} from './coopSpectateButton';
export {
  coopInProgress,
  coopLeaveWatching,
  coopPopupOn,
  coopScreenPicture,
  coopSpectate,
  coopWatchSeen,
  coopWatchUnsaid,
} from './coopWatchJoin';
export {
  coopWaveDownBank,
  coopWaveDownBledOut,
  coopWaveDownFall,
  coopWaveDownFill,
  coopWaveDownGearAnyway,
  coopWaveDownOldRule,
  coopWaveDownSeen,
} from './coopWaveDown';
// (the server's steps loaded as they're called: they import game modules an older commit hasn't got, and imported
// here at once they stopped every scenario loading on main's side of an A/B)
const serverSteps = (): Promise<typeof import('./coopServer')> => import('./coopServer');
/** Read the current page’s view of the server scenario. */
export const coopServerSeen = async (): Promise<ServerSeen> => (await serverSteps()).coopServerSeen();
/** a step of `ai-heroes` (coopAiHeroes.ts), loaded as it's called as the server's are */
export const coopAiHeroes = async (_lab: Lab, step: AiHeroesStep): Promise<AiHeroesSeen> =>
  (await import('./coopAiHeroes')).aiHeroesStep(step);
/** a step of `keeper-chess` (coopKeeperChess.ts), loaded as it's called as the server's are */
export const coopKeeperChess = async (_lab: Lab, { step }: { step: KeeperChessStep }): Promise<KeeperChessSeen> =>
  (await import('./coopKeeperChess')).keeperChessStep(step);
/** a step of `versus` (coopVersus.ts), loaded as it's called as the server's are */
export const coopVersus = async (lab: Lab, step: VersusStep): Promise<VersusAfter> =>
  (await import('./coopVersus')).versusStep(lab, step);
/** Apply the requested strike in the server scenario. */
export const coopServerStrike = async (lab: Lab, strike: { on: boolean }): Promise<void> =>
  (await serverSteps()).coopServerStrike(lab, strike);
/** Trigger a fall on this party page. */
export const coopServerFall = async (): Promise<void> => (await serverSteps()).coopServerFall();
/** Raise the fallen player for the server check. */
export const coopServerRaise = async (lab: Lab, raise: { on: boolean }): Promise<void> =>
  (await serverSteps()).coopServerRaise(lab, raise);
/** Apply the requested server scenario state. */
export const coopWantServer = async (lab: Lab, want: { on: boolean }): Promise<void> =>
  (await serverSteps()).coopWantServer(lab, want);

// The swarm steps are opt-in and loaded here so every other co-op scenario works on older commits.
export const coopSwarmSetUp: typeof import('./coopSwarm').coopSwarmSetUp = async (lab, args) =>
  (await import('./coopSwarm')).coopSwarmSetUp(lab, args);
/** Read the swarm visible to this client. */
export const coopSwarmRead = async () => (await import('./coopSwarm')).coopSwarmRead();
/** Clear the swarm for the isolated co-op check. */
export const coopSwarmClear = async () => (await import('./coopSwarm')).coopSwarmClear();
/** Restore the swarm after the isolated check. */
export const coopSwarmRestore = async () => (await import('./coopSwarm')).coopSwarmRestore();
/** Apply the test hit to the co-op swarm. */
export const coopSwarmHit = async (lab: Lab, args: Parameters<typeof import('./coopSwarm').coopSwarmHit>[1]) =>
  (await import('./coopSwarm')).coopSwarmHit(lab, args);

/** Let the host's worker drive the fight while its animation frames and its page timer are held. */
export async function coopHiddenHost(lab: Lab, options: { canary: boolean }) {
  const { coopHiddenHost: measure } = await import('./coopHiddenHost');
  return measure(lab, options);
}

/** Sample the same living foe on the guest after the worker advanced the host's fight. */
export function coopChase(_lab: Lab, { id }: { id: number }) {
  const foe = G.enemies.find(enemy => enemy.alive && !enemy.ally && !enemy.standIn && enemy.id === id);
  return foe && G.player.active ? { x: foe.pos.x, z: foe.pos.z } : null;
}

/** Which game a page plays. */
export type Role = 'host' | 'guest';

/** A message a game sent: when (ms since the co-op began, on the lab's clock), on which channel, what. */
export interface Sent {
  at: number;
  name: string;
  data: unknown;
}

/** A message on its way to a game: when it arrives (ms since the co-op began), on which channel, what. */
export interface Arriving {
  due: number;
  name: string;
  data: unknown;
}

/** A point on the ground, x and z. */
export type XZ = [number, number];

/** A hero standing, down (to be raised) or dead. */
export type HeroState = 'up' | 'down' | 'dead';

/** A hero's action as one game shows it in one frame: the one it is posed in (none: standing or moving) and whether
 *  a charge runs under it, whether it dashes, the skill it is casting (its `impl`) and whether that has yet to land,
 *  and the skills it landed this frame. */
export interface Act {
  /** Null until the first completed pose. Omitted outside the relay check. */
  applied?: { action: string | null; move: number } | null;
  shown: string | null;
  under: boolean;
  dashing: boolean;
  casting: string | null;
  charging: boolean;
  landed: string[];
}

/** A foe as one game shows it in one frame. */
export interface FoeSample {
  id: number;
  x: number;
  z: number;
  life: number;
  /** its attack, as shown, reached the moment its blow lands this frame */
  blow: boolean;
  /** this game's own hero is where that blow would land (in its reach and before it, the game's own rule) */
  inReach: boolean;
  /** dazed, as this game shows it (stars over it) */
  dazed: boolean;
  /** alight, as this game shows it (flames rising off it: combat/burn.ts) */
  burning: boolean;
  /** carried before a hero's charge as this game shows it, and how high it flies off it (m: 0 on its feet) */
  carried: boolean;
  up: number;
  /** ducked out of a shot's way as this game shows it, and (a guest's copy) gone in a blink, waiting for the host's
   *  reports to have it where it went (entities/evade.ts) */
  ducked: boolean;
  gone: boolean;
  /** risen out of the floor (its rise over), and drawn as this game would draw it this frame; if not, why not */
  risen: boolean;
  drawn: boolean;
  hidden: string;
}

/** What one game shows in one frame of a scenario. */
export interface Sample {
  crowd?: ReturnType<CrowdFrame['end']>;
  /** Real elapsed milliseconds in the game update, independent of the simulated link. */
  dispatch?: { input: number; player: number };
  /** Sample rendered roots independently of the positions used by combat. */
  roots?: { self: XZ; partner: XZ | null };
  /** In response only, input applied this frame and the partner's root after the frame was drawn. */
  response?: { pressed: boolean; root: XZ | null; relay: boolean };
  /** Received steering and the two clocks, to replay a walk with identical arrivals. */
  motion?: ReturnType<typeof walkReports>;
  /** its game's clock (`G.time`, s) */
  time: number;
  /** its own hero */
  self: XZ;
  /** its own hero's life */
  life: number;
  /** a party frame on its page shows its player healed (the + over it: ui/coop.ts) */
  healedShown: boolean;
  /** its own hero and its partner's as it shows them: standing (`up`), down waiting to be raised, or dead */
  standing: { self: HeroState; partner: HeroState | null };
  /** its partner's hero as it shows it (none before it has arrived) */
  partner: XZ | null;
  /** whether its own hero's body and its partner's are drawn (a blink hides one as it crosses) */
  shown: { self: boolean; partner: boolean | null };
  /** how it plays its partner's reports out (net/timeline, where this tree has one): how far behind the freshest it
   *  plays (ms), its clock's rate this frame, whether a stall held it at the newest report */
  playout: { behind: number; rate: number; held: boolean } | null;
  foes: FoeSample[];
  /** the foes its own hero's arrows struck this frame, by id, one entry an arrow and foe it dealt a blow
   *  (`watchArrows`) */
  struck: number[];
  /** its own hero's arrows loosed this frame */
  loosed: number;
  /** its own hero's action and its partner's, as it shows them */
  acts: { self: Act; partner: Act | null };
  /** what the foes threw as this game shows it (entities/throws.ts; none in an older tree): where each chunk of lava
   *  that came down this frame landed, the vines sent this frame, its own hero held by one and its partner's copy
   *  shown in a vine's coils */
  thrown: { landed: XZ[]; vines: number; held: boolean; coiled: boolean };
  /** the Rootmother's branches that came down this frame as this game shows them (entities/rootmother.ts
   *  `BRANCHES`), where each landed */
  branched: XZ[];
  /** in `ping`: its own party slot, every ping it shows (page/coopPing.ts) and what its finger went down on over
   *  the minimap; the first sample also carries the pings the scenario means */
  slot?: number;
  pings?: PingSample[];
  pressedOn?: string;
  preview?: import('./coopPing').PreviewSample | null;
  view?: import('./coopPing').ViewSample;
  planned?: typeof PINGS;
  /** in `wall`: the guest's Hedgeward as this game shows it (page/coopWall.ts), none while none stands */
  wall?: import('./coopWall').WallSample | null;
  /** in `down-touch`, on the raiser's game: its revive button, held or not (page/coopTouchRevive.ts) */
  touchRevive?: import('./coopTouchRevive').TouchReviveSample;
  /** in `belt`: the Twins' belt skulls as this game shows them (page/coopBelt.ts) */
  belt?: import('./coopBelt').BeltSample;
  /** in `rootcage`: the Rootmother's root cage as this game shows it (page/coopRootCage.ts) */
  cage?: import('./coopRootCage').CageSample;
  /** in `rootburrow`: the Rootmother's burrow as this game shows it (page/coopRootBurrow.ts) */
  burrow?: import('./coopRootBurrow').BurrowSample;
  /** in `stag`: what this game shows of the Stag of Ash's new attacks (page/coopStag.ts) */
  stag?: import('./coopStag').StagSample;
  /** in `moonfall`: Lunaveil's dive as this game shows it (page/coopLuna.ts) */
  luna?: import('./coopLuna').LunaSample;
  /** in `chat`: the chat as this game's page shows it (page/coopChat.ts); the first sample also carries what the
   *  scenario says and when it presses Esc */
  chat?: ChatSample;
  /** in `afk`: each player's name tag's height as drawn (page/coopAfk.ts); the first sample also carries when the
   *  guest's page hides and shows again */
  afk?: AfkSample;
  afkHiddenAt?: number;
  afkShownAt?: number;
  said?: typeof SAID;
  escAt?: typeof ESC_AT;
  quiet?: typeof QUIET;
}

/** Where a page's co-op stands, for the lab to wait on. */
export interface CoopState extends Together {
  mode: string;
  status: string;
  /** the partners' heroes it has */
  partners: number;
  /** its lobby stowed, as a player practises in it */
  stowed: boolean;
  /** its own hero casting freely, as the lobby has him (no costs or cooldowns) */
  free: boolean;
  /** its own party slot and name tag, and its partners' as it knows them, by slot (none in an older tree) */
  slot: number;
  tag: string;
  partnerTags: string[];
  partnerSlots: number[];
  /** joining was refused for its name tag, and it is asked for another */
  renameAsked: boolean;
  /** its own hero's colour and its partners', by slot (net/heroColour.ts; undefined in an older tree), and the
   *  colour each one's cloth is drawn in (`Dye.shown`, hex) */
  colour?: string | null;
  partnerColours?: (string | null)[];
  worn?: number | null;
  partnerWorn?: (number | null)[];
  /** its own hero's look and its partners', by slot, as each is built here
   * (`look/hair`, data/heroLooks.ts; undefined in
   *  an older tree), and the colour each one's hair is drawn in (its hairs' mean, rounded) */
  look?: string;
  partnerLooks?: string[];
  hairDrawn?: string;
  partnersHairDrawn?: string[];
  /** its own save's best wave, and its partners' as the room told it (`Look.best` in net/session.ts; null where it
   *  wasn't told, undefined in a tree without `lookOf`), which rides the same message as the look */
  best?: number;
  partnerBests?: (number | null)[];
  /** its own player out of the run (banked or fallen), the run over here, and its summary shown */
  out: boolean;
  /** the run's phase here ('' out of one) */
  phase: string;
  runOver: boolean;
  summary: boolean;
  /** whether its countdown is held for a guest readying the run, and its seconds (none out of a run) */
  held: boolean;
  timer: number | null;
  /** its own hero's most life, and the duel it's in (page/coopDuel.ts; none out of one) */
  maxLife: number;
  duel: DuelNow | null;
  /** the trade as it shows it (page/coopTrade.ts) */
  trade: TradeNow;
  /** what it shows of a guest joining a run: a guest's joining bar, the host's line and party frames (#561) */
  join: JoinState;
}

/** A turn of frames the lab asks a page for: the messages arrived meanwhile, and what to play. */
export interface CoopTurn {
  arriving: Arriving[];
  frames: number;
  /** the scenario playing (none: standing still, nothing recorded) */
  scenario?: string;
}

/** What a turn of frames gave: the messages sent, where the co-op stands. */
export interface CoopTurnResult {
  sent: Sent[];
  state: CoopState;
}

/** A scenario the two heroes play, each one's input frame by frame. */
interface Scenario {
  about: string;
  /** frames recorded, once both heroes and the foes have settled */
  frames: number;
  host: XZ;
  guest: XZ;
  /** the foes the host spawns as it starts, each standing dazed where it says (thinking of nothing) */
  foes: { type: EnemyId; at: XZ; dazed?: boolean }[];
  /** the guest's life as it starts (unhurt by default) */
  guestLife?: number;
  /** the host's life as it starts (unhurt by default) */
  hostLife?: number;
  /** the page that raises its partner by holding the drawn revive button with a finger, never E
   *  (page/coopTouchRevive.ts) */
  touchRaiser?: Role;
  /** a wave the host lets come for real (its foes thinking and fighting) as the scenario starts, instead of the
   *  foes standing where it puts them */
  wave?: number;
  /** the frames from the scenario's start in which the guest never hears of a foe's spawn, as a guest whose run
   *  started late (its fight warming as the host's began) heard of none */
  spawnsLost?: number;
  /** likewise the frames in which the guest never hears of a foe's death, as the guest in #579 didn't (its copies
   *  stood, still, through the choice after the wave and on into the next) */
  diesLost?: number;
  /** each game holds the messages come to it now and then for a long frame's length (`coopHitches.ts`) */
  hitches?: boolean;
  /** the guest's browser gives its game a frame only every so many of the recording's, as a device that draws slowly:
   *  its time goes on between them, its keys held as ever (`Lab.framed`) */
  guestDrawsEvery?: number;
  /** the skill (its `impl`) the guest's hero must know to play it, or one of them: a class's own */
  skill?: string | string[];
  /** the frames (after it settled) each game's screen is pictured at, with `--pictures` */
  pictures?: number[];
  hostInput(frame: number): Frame;
  guestInput(frame: number): Frame;
}

/** how far past the Stag's body the guest walks back up to it in `stag` (m: within its toss's reach) */
const STAG_CLOSE = 1.6;

/** the frame of `ghosts` (after it settled) the host kills its foes on */
export const GHOSTS_KILLED_AT = 60;

/** where the party's other heroes stand through every scenario, off its action (`--party`: the third and fourth) */
const EXTRA_SPOTS: XZ[] = [
  [-22, 2],
  [-22, 6],
];

/** the frames a scenario plays before it is recorded: the heroes on their spots, their copies arrived */
export const SETTLE_FRAMES = 90;
/** the life every hero is given, so that no blow in a scenario brings one down */
const UNHURT = 1e6;
/** the life a foe is given, so that no arrow kills it */
const UNKILLED = 1e5;
/** the eight ways round, as the keys held for each */
const ROUND = [['w'], ['w', 'd'], ['d'], ['d', 's'], ['s'], ['s', 'a'], ['a'], ['a', 'w']];

/** The keys of running round in a circle, each way for `frames` frames. */
function roundAt(frame: number, frames: number): string[] {
  return ROUND[Math.floor(frame / frames) % ROUND.length];
}

/** Zigzags up the screen, a stop now and then. */
function zigzagAt(frame: number): string[] {
  const beat = frame % 80;
  if (beat < 30) return ['w', 'a'];
  if (beat < 60) return ['w', 'd'];
  return [];
}

/** The partner page's hero walks the touch stick towards (dx, dz) in the world, or stands with none. */
function stickToward(dx: number, dz: number): void {
  const length = Math.hypot(dx, dz);
  if (length < 1e-6) {
    input.stick.x = 0;
    input.stick.y = 0;
    return;
  }
  const yaw = cameraYaw();
  const x = dx / length;
  const z = dz / length;
  input.stick.x = x * Math.cos(yaw) - z * Math.sin(yaw);
  input.stick.y = x * Math.sin(yaw) + z * Math.cos(yaw);
}

/** The foe nearest the local hero, as this game shows it. */
function nearestFoe(): Enemy | null {
  let best: Enemy | null = null;
  let bestDistance = Infinity;
  for (const foe of G.enemies) {
    // (a partner's stand-in is no foe: game/friendlyFire.ts)
    if (!foe.alive || foe.standIn) continue;
    const distance = foe.pos.distanceTo(G.player.pos);
    if (distance < bestDistance) {
      best = foe;
      bestDistance = distance;
    }
  }
  return best;
}

/** the frame of `shoot` from which the host holds Tab (the scores), for its picture */
const SCORES_FROM = 570;
// Keep the full volley, then allow the last projectile to fly and its damage to reach the host.
const SHOOT_FRAMES = 600;
const SHOT_TAIL = 120;

/** the guest's reaction to a blow it sees coming, s into the foe's attack */
const REACTION = 0.15;
/** how long the guest runs from a blow it dodges, frames */
const FLEE_FRAMES = 40;

/**
 * The guest in `dodge`: it stands by the foe, and as it sees an attack begin it runs from every other one (a dodge)
 * and takes the rest standing; once away it walks back.
 */
class Dodger {
  private fleeing = 0;
  private dodgeNext = true;
  private seen: unknown = null;

  input(): Frame {
    const foe = nearestFoe();
    if (!foe) return {};
    const away = { x: G.player.pos.x - foe.pos.x, z: G.player.pos.z - foe.pos.z };
    const action = foe.action;
    if (action && action.name === 'attack' && action !== this.seen && action.t >= REACTION) {
      this.seen = action;
      if (this.dodgeNext) this.fleeing = FLEE_FRAMES;
      this.dodgeNext = !this.dodgeNext;
    }
    if (this.fleeing > 0) {
      this.fleeing--;
      stickToward(away.x, away.z);
    } else if (Math.hypot(away.x, away.z) > 1.6) stickToward(-away.x, -away.z);
    else stickToward(0, 0);
    return {};
  }
}

let dodger = new Dodger();

/** how near a hero comes to raise his partner, m (inside the revive's reach) */
const RAISE_FROM = 1.4;

/** The raiser in `down` (the host) and `down-host` (the guest): he stands until he sees his partner down, then
 *  goes to him and holds the revive key. */
function raiseInput(): Frame {
  const partner = G.players.find(player => !player.local);
  if (!partner?.downed) {
    stickToward(0, 0);
    return {};
  }
  const dx = partner.pos.x - G.player.pos.x;
  const dz = partner.pos.z - G.player.pos.z;
  if (Math.hypot(dx, dz) > RAISE_FROM) {
    stickToward(dx, dz);
    return {};
  }
  stickToward(0, 0);
  return { keys: ['e'] };
}

/** The raiser in `down-touch`: he goes to his downed partner by the move stick as `raiseInput` does, and holds no
 *  key: his finger on the revive button raises him (page/coopTouchRevive.ts). */
function touchRaiseInput(): Frame {
  const keyed = raiseInput();
  return keyed.keys ? {} : keyed;
}

function stateOf(player: Player): HeroState {
  if (player.alive) return 'up';
  return player.downed ? 'down' : 'dead';
}

/** The guest in `shoot`: a tap at the foe every so often, aimed where its screen shows it. */
function shootInput(frame: number): Frame {
  if (frame >= SHOOT_FRAMES) return {};
  const foe = nearestFoe();
  if (!foe) return {};
  const aim = foe.pos.clone();
  aim.y = foe.height * 0.6;
  return { aim, m0: frame % 36 < 2 };
}

/** the frames between the guest's shots in `evade`, each at the other foe */
const EVADE_EVERY = 40;

/** The guest in `evade`: a tap at one foe and then the other, aimed where its screen shows it, its bow ready. */
function evadeInput(frame: number): Frame {
  const foes = G.enemies.filter(foe => foe.alive && !foe.standIn).sort((a, b) => a.id - b.id);
  const foe = foes[Math.floor(frame / EVADE_EVERY) % Math.max(1, foes.length)];
  if (!foe) return {};
  const aim = foe.pos.clone();
  aim.y = foe.height * 0.5;
  return { aim, m0: frame % EVADE_EVERY < 2 };
}

/** the guest's two spots in `blink`, 7 m apart in the open (the lab's `blink` lands there), and the frames between its
 *  blinks from one to the other */
const BLINK_SPOTS: XZ[] = [
  [12, 22],
  [8.65, 15.85],
];
const BLINK_EVERY = 200;
/** the frames the guest holds the blink's key, aimed at the other spot, before it lets go, and the frames it keeps
 *  aiming there after, as a player's cursor stays where it was (the lab's own aim is a step ahead of the hero) */
const BLINK_HOLD = 12;
const BLINK_AIMED = 40;

/** The key the local hero's skill `impl` is on (none: it hasn't got it). */
function keyOf(impl: string): SkillKey | null {
  return SKILL_KEYS.find(key => G.player.skillAt(key)?.def.impl === impl) ?? null;
}

/** `wall`: the guest's spot, the Sporecaller's, where the guest aims its Hedgeward between them, and the frame it
 *  presses its key at and for how many it holds it */
const WALL = { guest: [16, 25] as XZ, foe: [16, 13] as XZ, aim: [16, 21] as XZ, at: 30, hold: 12 };

/** The guest in `wall`: its Hedgeward held over the spot between it and the Sporecaller and let go, its cooldown and
 *  energy made ready first. */
function wallInput(frame: number): Frame {
  const key = keyOf('hedgeward');
  if (!key || frame < WALL.at || frame > WALL.at + WALL.hold + 1) return {};
  if (frame === WALL.at) {
    G.player.cooldowns.clear();
    G.player.energy = G.player.stats.maxEnergy;
  }
  const aim = new Vec3(WALL.aim[0], 0, WALL.aim[1]);
  return { keys: frame < WALL.at + WALL.hold ? [key] : [], aim };
}

/** The wall each game shows, read as `wall` starts (none in another scenario) */
let wallNow: (() => import('./coopWall').WallSample | null) | null = null;
let belt: typeof import('./coopBelt') | null = null;
let rootCage: typeof import('./coopRootCage') | null = null;
let rootBurrow: typeof import('./coopRootBurrow') | null = null;
/** the Stag's scenario's module, loaded for it alone (a tree without the Stag still plays the others), and the
 *  canary's plant on this game to take off again */
let stagPlay: typeof import('./coopStag') | null = null;
let stagUndo: (() => void) | null = null;
let lunaPlay: typeof import('./coopLuna') | null = null;
let lunaUndo: (() => void) | null = null;

/** The guest in `blink`: every so often it holds the blink aimed at its other spot and lets go, its cooldown and
 *  energy made ready first (a blink every few seconds, where its own cooldown would allow one in seven). */
function blinkInput(frame: number): Frame {
  const key = keyOf('blink');
  const beat = frame % BLINK_EVERY;
  if (!key || beat >= BLINK_AIMED) return {};
  if (beat === 0) {
    G.player.cooldowns.clear();
    G.player.energy = G.player.stats.maxEnergy;
  }
  const [x, z] = BLINK_SPOTS[(Math.floor(frame / BLINK_EVERY) + 1) % BLINK_SPOTS.length];
  const aim = new Vec3(x, 0, z);
  return { keys: beat < BLINK_HOLD - 1 ? [key] : [], aim };
}

/** the guest's spot in `rush` and the way it charges (rad: a lane clear of props in the forest, as the lab's `rush`
 *  finds one), the frame it charges at and how far ahead it aims (its whole range) */
const RUSH_FROM: XZ = [-10, -12];
const RUSH_WAY = (120 * Math.PI) / 180;
const RUSH_AT = 20;
const RUSH_AHEAD = 9;

/** A point `ahead` m along the guest's charge in `rush`, from its spot. */
function rushAhead(ahead: number): XZ {
  return [RUSH_FROM[0] + Math.sin(RUSH_WAY) * ahead, RUSH_FROM[1] + Math.cos(RUSH_WAY) * ahead];
}

/** The guest in `strike`: it holds a strike on its spot till it's a Power Strike, casts Bull Rush over it along its way
 *  and lets it go in the charge, which it lands at the end of. Its cooldowns and energy are made ready first. */
function strikeInput(frame: number): Frame {
  const strike = keyOf('cleave');
  const rush = keyOf('bullRush');
  const [x, z] = rushAhead(RUSH_AHEAD);
  const aim = new Vec3(x, 0, z);
  if (!strike || !rush) return { aim };
  const hero = G.player;
  if (frame === RUSH_AT) {
    hero.cooldowns.clear();
    hero.energy = hero.stats.maxEnergy;
    return { keys: [strike], aim };
  }
  if (frame < RUSH_AT || hero.cooldownLeft('bullRush') > 0) return { aim };
  // (cast as its key is let go: held a few frames at a time till it has been)
  return { keys: hero.casting?.brace?.peak && frame % 8 < 4 ? [strike, rush] : [strike], aim };
}

/** The guest in `rush`: it charges along its way once, its cooldown and energy made ready first. */
function rushInput(frame: number): Frame {
  const key = keyOf('bullRush');
  const [x, z] = rushAhead(RUSH_AHEAD);
  const aim = new Vec3(x, 0, z);
  if (!key || frame !== RUSH_AT) return { aim };
  G.player.cooldowns.clear();
  G.player.energy = G.player.stats.maxEnergy;
  return { keys: [key], aim };
}

/** `staffs` (#402): the foes the guest burns and the frames of its two halves. The guest holds a fire staff and
 *  casts at the foes until `STAFFS.mend`, then a healing staff, its beam held on the host from `STAFFS.beam`. */
const STAFFS = {
  foes: [
    [14, 17],
    [16, 16.5],
    [15, 15.5],
  ] as XZ[],
  mend: 300,
  beam: 320,
  hostLife: 800,
  hostHurt: 300,
};

/** The local hero holding a staff of `school`, as equipping one would have him (his bar and his look). */
function holdStaff(school: School): void {
  const hero = G.player;
  hero.gear = { ...hero.gear, weapon: hero.gear.weapon ?? 'Staff', school };
  hero.fitToGear();
  hero.model.setGear?.(hero.gear);
}

/** The guest in `staffs`: a fire staff's orbs at the foes, every one setting what it strikes alight (its chance
 *  made sure), then a healing staff's beam held on the host. */
function staffsGuestInput(frame: number): Frame {
  const hero = G.player;
  if (frame === 0) {
    holdStaff('fire');
    const fire = hero.known.get('cinderburst');
    if (fire?.def.burn) fire.def = { ...fire.def, burn: { ...fire.def.burn, chance: 1 } };
  }
  if (frame === STAFFS.mend) {
    holdStaff('healing');
    // (the host's copy with a hero's own Health here too, so its frame can tell it healed)
    for (const other of G.players) if (!other.local) other.stats.maxLife = STAFFS.hostLife;
  }
  if (frame < STAFFS.mend - 60) {
    const [x, z] = STAFFS.foes[0];
    return { m0: true, aim: new Vec3(x, 0, z) };
  }
  const host = G.players.find(other => !other.local);
  if (frame < STAFFS.beam || !host) return {};
  return { m0: true, aim: host.pos.clone() };
}

/** The host in `staffs`: it stands by, and as the guest takes up the healing staff it is hurt, with a hero's own
 *  Health to be healed back to. */
function staffsHostInput(frame: number): Frame {
  if (frame === STAFFS.mend) {
    G.player.stats.maxLife = STAFFS.hostLife;
    G.player.life = STAFFS.hostHurt;
  }
  return {};
}

/** Start from rest in alternate directions. 49 frames visits every phase of both send intervals at 60 Hz. */
function responseInput(frame: number): Frame {
  const f = frame - 30;
  return f >= 0 && f % 49 < 12 ? { keys: [Math.floor(f / 49) % 2 ? 'a' : 'd'] } : {};
}

/** Three separate attacks, followed by a sidestep and Veilstep. */
function reactionInput(frame: number): Frame {
  const aim = G.player.pos.clone();
  aim.z -= 6;
  if (frame < 300) return { aim, m0: frame >= 30 && (frame - 30) % 90 < 14 };
  if (G.player.cls.id === 'mage') return { aim, keys: frame < 306 ? ['4'] : [] };
  return { aim, keys: frame < 316 ? ['a'] : [] };
}

const SCENARIOS: Record<string, Scenario> = {
  pressure: {
    about: 'two moving players send their reports under attack from 72 foes',
    frames: 240,
    host: [10, 19], guest: [14, 21],
    foes: Array.from({ length: 72 }, (_, i) => ({
      type: 'thornling', at: [6 + i % 12, 8 + Math.floor(i / 12)],
    })),
    hostInput: frame => ({ keys: roundAt(frame, 12) }),
    guestInput: frame => ({ keys: roundAt(frame + 36, 12) }),
  },
  reactions: {
    about: 'each partner attacks three times, then sidesteps or blinks',
    frames: 390,
    host: [10, 19], guest: [14, 21],
    foes: [],
    hostInput: reactionInput, guestInput: reactionInput,
  },
  response: {
    about: 'twenty starts per hero from the key press to the first remote draw with movement',
    frames: 30 + 20 * 49,
    host: [10, 19],
    guest: [12, 21],
    foes: [],
    hostInput: responseInput,
    guestInput: responseInput,
  },
  staffs: {
    about:
      'the guest, a mage, sets three dazed foes alight with a fire staff, then heals the hurt host with a ' +
      "healing staff's beam",
    frames: 600,
    host: [9, 19],
    guest: [15, 23],
    foes: STAFFS.foes.map(at => ({ type: 'mossback' as EnemyId, at, dazed: true })),
    skill: 'voidLance',
    pictures: [200, 450],
    hostInput: staffsHostInput,
    guestInput: staffsGuestInput,
  },
  walk: {
    about: 'the host runs round in circles and the guest zigzags, stopping now and then',
    frames: 480,
    host: [9, 19],
    guest: [15, 23],
    foes: [],
    hostInput: frame => ({ keys: roundAt(frame, 12) }),
    guestInput: frame => ({ keys: zigzagAt(frame) }),
  },
  foes: {
    about: 'five foes chase the heroes, the host running back and forth',
    frames: 480,
    host: [9, 19],
    guest: [15, 23],
    foes: [
      { type: 'thornling', at: [4, 14] },
      { type: 'thornling', at: [3, 19] },
      { type: 'thornling', at: [7, 25] },
      { type: 'mossback', at: [17, 14] },
      { type: 'mossback', at: [19, 19] },
    ],
    hostInput: frame => ({ keys: Math.floor(frame / 50) % 2 ? ['a'] : ['d'] }),
    guestInput: () => ({}),
  },
  shoot: {
    about: 'a foe chases the host round in circles while the guest shoots at it, the host holding Tab at the end',
    frames: SHOOT_FRAMES + SHOT_TAIL,
    host: [6, 16],
    guest: [16, 25],
    foes: [{ type: 'mossback', at: [10, 12] }],
    pictures: [590],
    hostInput: frame => ({ keys: frame >= SCORES_FROM ? [...roundAt(frame, 22), 'tab'] : roundAt(frame, 22) }),
    guestInput: shootInput,
  },
  dodge: {
    about: 'a foe attacks the guest, who runs from every other blow as it sees it coming',
    frames: 900,
    host: [-4, 22],
    guest: [12, 22],
    foes: [{ type: 'mossback', at: [12, 20.4] }],
    hostInput: () => ({}),
    guestInput: () => dodger.input(),
  },
  down: {
    about: 'a foe brings the guest down across the arena, and the host comes and raises it',
    frames: 900,
    host: [-10, -12],
    guest: [12, 22],
    foes: [{ type: 'mossback', at: [12, 20.4] }],
    guestLife: 1,
    pictures: [140, 330, 460, 540],
    hostInput: raiseInput,
    guestInput: () => ({}),
  },
  'down-host': {
    about:
      "a foe brings the host down across the arena, and the guest comes and raises it: the guest's revive key " +
      "reaches the host's game as the guest's state, which counts it",
    frames: 900,
    host: [12, 22],
    guest: [-10, -12],
    foes: [{ type: 'mossback', at: [12, 20.4] }],
    hostLife: 1,
    hostInput: () => ({}),
    guestInput: raiseInput,
  },
  'down-touch': {
    about:
      'a foe brings the guest down across the arena, and the host, on a touch screen, walks to it by the stick ' +
      'and holds the revive button the engine draws with a finger, never E',
    frames: 900,
    host: [-10, -12],
    guest: [12, 22],
    foes: [{ type: 'mossback', at: [12, 20.4] }],
    guestLife: 1,
    touchRaiser: 'host',
    pictures: [460],
    hostInput: touchRaiseInput,
    guestInput: () => ({}),
  },
  evade: {
    about:
      'the guest shoots at a Rift Witch and a Sporecaller in turn, each of which may blink or duck out of the way',
    frames: 900,
    host: [-4, 22],
    guest: [16, 25],
    foes: [
      { type: 'witch', at: [8, 17] },
      { type: 'sporecaller', at: [12, 15] },
    ],
    skill: ['nockShot', 'splinterBolt'],
    hostInput: () => ({}),
    guestInput: evadeInput,
  },
  throws: {
    about:
      'a Cinder Brute throws lava and a Barkhide Hulk sends vines at the guest from afar, the guest standing and ' +
      'walking only while a vine holds it, the host standing off',
    frames: 900,
    host: [-14, -10],
    guest: [16, 25],
    // (the Brute far enough off that it throws again once its first lands, in the settling, before it walks into
    // slamming range)
    foes: [
      { type: 'brute', at: [16, 9.5] },
      { type: 'barkhulk', at: [5, 25] },
    ],
    hostInput: () => ({}),
    guestInput: () => ({ keys: (G.player as { rooted?: boolean }).rooted ? ['d'] : [] }),
  },
  belt: {
    about:
      'the Ossuary Twins throw their belt skulls at the guest from where they stand, bombs and poison, the guest ' +
      "standing in them, the host standing off: the same skulls landing in one place on both screens, the belts' " +
      'counts alike on both, the guest alone hurt',
    frames: 1100,
    host: [-14, -10],
    guest: [16, 25],
    foes: [
      // (past the reach of Slab's charge, the guest brought a few metres nearer by the wall)
      { type: 'twinslab', at: [15, 7] },
      { type: 'twinreliquary', at: [19, 8] },
    ],
    hostInput: frame => {
      belt?.holdTwins(frame);
      return {};
    },
    // (kept whole, so the skulls' hurts are counted to the end)
    guestInput: () => {
      G.player.life = G.player.stats.maxLife;
      return {};
    },
  },
  rootcage: {
    about:
      'the Rootmother cages the guest standing still off her, the host comes up beside the cage and strikes the ' +
      'root nearest it till it breaks, and the guest walks out through its gap: the cage, its roots and their lives ' +
      'alike on both screens, the guest out before her blow',
    frames: 1500,
    host: [15, 16],
    guest: [11, 12],
    foes: [{ type: 'rootmother', at: [0, 0] }],
    hostInput: frame => {
      // (her burrow held off: the guest stands far off her, and it's `rootburrow`'s)
      for (const foe of G.enemies) {
        if (foe.def.ai !== 'rootmother') continue;
        foe.brain.burrowT = Infinity;
        foe.brain.farT = -Infinity;
      }
      return rootCage?.hostInput(frame) ?? {};
    },
    guestInput: () => rootCage?.guestInput() ?? {},
  },
  rootburrow: {
    about:
      'the Rootmother, both heroes far off her and standing still, burrows: her sink, her depth under the floor, ' +
      'the spot she rises on and her rise alike on both screens, struck-proof on both while under',
    frames: 900,
    host: [-17, -15],
    guest: [11, 12],
    foes: [{ type: 'rootmother', at: [0, 0] }],
    hostInput: () => {
      rootBurrow?.hostFrame();
      return {};
    },
    guestInput: () => ({}),
  },
  rootmother: {
    about:
      "the Rootmother in the arena's middle throws her branches and sends her vines at the guest standing far " +
      'off, the host standing further off: each branch landing in one place on both screens, the guest hurt by its ' +
      'own game alone',
    frames: 900,
    host: [-17, -15],
    guest: [11, 12],
    foes: [{ type: 'rootmother', at: [0, 0] }],
    // (her root cage and her burrow held off: both heroes stand still and far off here, and they're `rootcage`'s and
    // `rootburrow`'s)
    hostInput: () => {
      for (const foe of G.enemies) {
        if (foe.def.ai !== 'rootmother') continue;
        foe.brain.cageT = Infinity;
        foe.brain.burrowT = Infinity;
        foe.brain.farT = -Infinity;
      }
      return {};
    },
    guestInput: () => ({}),
  },
  stag: {
    about:
      'the Stag of Ash at the guest up close, a log behind the guest along its facing: its toss throws the guest ' +
      "at the log (short of it), its breath over the log sets it alight; at half its life on the host's word it " +
      "sheds its antlers as stakes, and the host's game strikes one: both screens show the guest thrown up, the " +
      'stakes in one place with one life each, and the same wood alight',
    frames: 1300,
    host: [-17, 15],
    // (a fallen log at (0.4, -11): the stag rising facing +z, the guest before its head and the log behind him)
    guest: [0.4, -14.2],
    foes: [{ type: 'stag', at: [0.4, -17.6] }],
    pictures: [120, 640, 960],
    hostInput: frame => {
      stagPlay?.stagHostFrame(frame);
      return {};
    },
    // (walking back up to it when it threw or knocked him off: its toss comes up close alone)
    guestInput: () => {
      const stag = G.enemies.find(e => e.type === 'stag' && e.alive);
      const self = G.player;
      const dx = stag ? stag.pos.x - self.pos.x : 0,
        dz = stag ? stag.pos.z - self.pos.z : 0;
      const far = stag && Math.hypot(dx, dz) > stag.radius + STAG_CLOSE && !self.flying;
      stickToward(far ? dx : 0, far ? dz : 0);
      return {};
    },
  },
  moonfall: {
    about: 'Lunaveil climbing out of reach and diving on the guest, who stands still, over and over: every dive in one '
      + 'place on both screens, under her on the guest\'s, and the guest struck by it, the host standing off',
    frames: 1500,
    host: [-17, 15],
    guest: [8, 17],
    foes: [{ type: 'lunaveil', at: [8, 9] }],
    pictures: [300, 420, 520],
    hostInput: () => {
      lunaPlay?.lunaHostFrame();
      return {};
    },
    guestInput: () => ({}),
  },
  wall: {
    about:
      'the guest, a ranger, raises its Hedgeward between it and a Sporecaller shooting at it, the host standing ' +
      'off: the wall on both screens in one place, the bolts flying over it, and standing on both to the end',
    frames: 600,
    host: [-4, 22],
    guest: WALL.guest,
    foes: [{ type: 'sporecaller', at: WALL.foe }],
    skill: 'hedgeward',
    pictures: [60, 300],
    hostInput: () => ({}),
    guestInput: wallInput,
  },
  blink: {
    about: 'the guest, a mage, blinks between two spots as foes close on it, the host standing off',
    frames: 800,
    host: [-4, 22],
    guest: BLINK_SPOTS[0],
    foes: [
      { type: 'thornling', at: [10, 19] },
      { type: 'thornling', at: [14, 19] },
      { type: 'thornling', at: [9, 24] },
      { type: 'mossback', at: [20, 16] },
    ],
    skill: 'blink',
    pictures: [40, 240],
    hostInput: () => ({}),
    guestInput: blinkInput,
  },
  chat: {
    about:
      'the guest says a line with markup, the host answers and later says one too long, the guest says seven in ' +
      'a breath, and opens the box and shuts it with Esc; quiet, the chat fades, and a line brings it back',
    frames: 1160,
    host: [9, 19],
    guest: [15, 23],
    foes: [],
    // (the guest's line come; the host's answer typed in its open box; both after it, the box as small as short lines
    // leave it; the guest's burst told it's too fast; faded for quiet; back)
    pictures: [70, 220, 250, 448, 1100, 1145],
    hostInput: frame => chatInput('host', frame),
    guestInput: frame => chatInput('guest', frame),
  },
  afk: {
    about:
      "the guest's page is hidden for 3 s, as a player switching tabs hides it, and shown again: the " +
      "host's screen must say Idle over its name tag meanwhile (#847)",
    frames: 360,
    host: [9, 19],
    guest: [11, 19],
    foes: [],
    pictures: [150],
    hostInput: afkHostInput,
    guestInput: afkGuestInput,
  },
  ghosts: {
    about:
      'the host kills three dazed foes by the guest, whose game never hears of their deaths: its copies must go ' +
      "as the host's snapshots no longer name them",
    frames: 240,
    host: [-4, 22],
    guest: [12, 22],
    foes: [
      { type: 'mossback', at: [12, 19], dazed: true },
      { type: 'thornling', at: [14, 20], dazed: true },
      { type: 'mossback', at: [10, 20], dazed: true },
    ],
    diesLost: 1000,
    pictures: [30, 170],
    hostInput: frame => {
      // (killed on the host alone, as its own hits would: its death reports dropped on the way to the guest)
      if (frame === GHOSTS_KILLED_AT) for (const foe of G.enemies) if (foe.alive && !foe.standIn) foe.die();
      return {};
    },
    guestInput: () => ({}),
  },
  wave: {
    about:
      'the host lets wave 4 come, its foes rising at the gates and fighting, both heroes standing by the dais; ' +
      'the guest hears of no spawn for its first 6 s, as a guest whose run started late',
    frames: 900,
    host: [-1.5, 3],
    guest: [1.5, 3],
    foes: [],
    wave: 4,
    spawnsLost: 360,
    hostInput: () => ({}),
    guestInput: () => ({}),
  },
  rush: {
    about: 'the guest, a warrior, charges through three dazed foes, the host standing off',
    frames: 240,
    host: [-4, 22],
    guest: RUSH_FROM,
    foes: [
      { type: 'mossback', at: rushAhead(2.5), dazed: true },
      { type: 'thornling', at: rushAhead(4.5), dazed: true },
      { type: 'mossback', at: rushAhead(6.5), dazed: true },
    ],
    skill: 'bullRush',
    pictures: [RUSH_AT + 20, RUSH_AT + 40, RUSH_AT + 120],
    hostInput: () => ({}),
    guestInput: rushInput,
  },
  ping: {
    about:
      'the guest pings a foe and a spot with Left Shift, then a foe held first over the floor, then a spot by a ' +
      'finger held on the minimap, and the ' +
      "host a spot: each shown on the other game's screen, in the world and on its minimap; then the guest in " +
      "first person, the host's ping off to its side",
    frames: 520,
    host: [9, 19],
    guest: [15, 23],
    foes: [{ type: 'mossback', at: PING_FOE, dazed: true }],
    pictures: [40, 175, 290, 440],
    hostInput: frame => pingInput('host', frame),
    guestInput: frame => pingInput('guest', frame),
  },
  strike: {
    about:
      'the guest, a warrior, holds a Power Strike and casts Bull Rush over it through three dazed foes, the ' +
      'strike let go in the charge and landing at its end, the host standing off',
    frames: 360,
    host: [-4, 22],
    guest: RUSH_FROM,
    foes: [
      { type: 'mossback', at: rushAhead(2.5), dazed: true },
      { type: 'thornling', at: rushAhead(4.5), dazed: true },
      { type: 'mossback', at: rushAhead(6.5), dazed: true },
    ],
    skill: 'cleave',
    pictures: [RUSH_AT + 130, RUSH_AT + 145],
    hostInput: () => ({}),
    guestInput: strikeInput,
  },
  // (last: the scenarios run on from each other, so one added before them moved every reading after it)
  hitches: {
    about:
      'as walk, and from 15 s on each game holds the messages come to it for 150 ms every 2 s (the guest half way ' +
      "between the host's), as a long frame does: the play-out must wait no longer for them",
    frames: HITCH_FRAMES,
    host: [9, 19],
    guest: [15, 23],
    foes: [],
    hitches: true,
    hostInput: frame => ({ keys: roundAt(frame, 12) }),
    guestInput: frame => ({ keys: zigzagAt(frame) }),
  },
  // (after hitches: the scenarios run on from each other)
  slow: {
    about:
      "as walk, the guest's device drawing a frame a second (1 fps): its hero must still go as fast and show on " +
      "the host's screen as smoothly, its keys read and its reports sent between its frames",
    frames: 600,
    host: [9, 19],
    guest: [15, 23],
    foes: [],
    guestDrawsEvery: 60,
    hostInput: frame => ({ keys: roundAt(frame, 12) }),
    guestInput: frame => ({ keys: zigzagAt(frame) }),
  },
};

/** `load`'s canary on (or off): this page sends its portal group's fight to the whole room (coopLoad.mjs). */
export function coopLoadUnscoped(_lab: Lab, { on }: { on: boolean }): void {
  wire.unscoped = on;
}

let crowdFrame: CrowdFrame | undefined;
for (const size of crowdSizes) {
  SCENARIOS['crowd' + size] = {
    ...SCENARIOS.response, frames: 30 + 6 * 49 + 60,
    about: 'guest snapshot cost while starting and stopping beside ' + size + ' foes',
    foes: Array.from({ length: size }, (_, i) => ({
      type: 'thornling', dazed: true, at: [(i % 40 - 20) * 0.75, Math.floor(i / 40) - 15],
    })),
  };
}

/** The scenarios, by name, and what each plays. */
export const COOP_SCENARIOS = Object.fromEntries(Object.entries(SCENARIOS).map(([name, s]) => [name, s.about]));

/** The channels of this page's game and the messages in and out, as the lab carries them. */
const wire = {
  /** the lab's clock as the co-op began, ms */
  start: 0,
  outbox: [] as Sent[],
  inbox: [] as Arriving[],
  channels: new Set<LabChannel>(),
  /** the canary's: this page's look messages dropped as sent (`coopPickLook`'s `quiet`) */
  dropLooks: false,
  /** this page's choices dropped on their way to the host, by kind (`bank`, `vote`): every one or the first alone
   *  (`coopDropChoice`) */
  dropChoices: new Map<Choice, Lose>(),
  /** the canary of `hitches`: messages handed over with no time of their arrival, as main's link handed them (the
   *  game takes the moment it handles one) */
  unstamped: false,
  /** `load`'s canary: a portal group's fight reports sent to the whole room, their recipient dropped */
  unscoped: false,
};

/** A guest's choice after a wave as it goes to the host (`sendControl` in main.ts): Bank, or Continue. */
type Choice = 'bank' | 'vote';
/** How many of a kind of message the link loses: every one sent, or the first alone (said again after it). */
type Lose = 'every' | 'first';

/** `banks`: this guest's Bank or Continue lost on its way to the host, as a link may lose it (`lose` false: none). */
export function coopDropChoice(_lab: Lab, { choice, lose }: { choice: Choice; lose: Lose | false }): void {
  if (lose) wire.dropChoices.set(choice, lose);
  else wire.dropChoices.delete(choice);
}

/** The choice a packet carries to the host, if it carries one. */
function choiceOf(data: unknown): Choice | null {
  const packet = data as { ch?: string; data?: { t?: string } } | null;
  if (packet?.ch !== 'ctl') return null;
  const kind = packet.data?.t;
  return kind === 'bank' || kind === 'vote' ? kind : null;
}

/** Whether the link loses this packet: a choice it's told to lose (the first alone is lost once). */
function lostChoice(data: unknown): boolean {
  const choice = choiceOf(data);
  const lose = choice && wire.dropChoices.get(choice);
  if (!choice || !lose) return false;
  if (lose === 'first') wire.dropChoices.delete(choice);
  return true;
}

function wireTime(): number {
  return window.__labClock.t - wire.start;
}

/** This page's time on the link now, ms since it opened or joined the room: what its messages' times count from (a
 *  page that joins later counts from later, `Pair.add`). */
export function coopLinkTime(): number {
  return wireTime();
}

let relaying = false;

/** Join the lab's local relay room before starting the measured exchange. */
export function connectRelay(_lab: Lab, { port, host }: { port: number; host: boolean }): Promise<void> {
  return connect(port, host);
}

/** Both workers have joined. Include anything already queued on the page. */
export function beginRelay(): void {
  relaying = true;
  for (const packet of wire.outbox) viaSocket(packet);
}
/** Return to the ordinary lab link for the trip back to the village. */
export function disconnect(): void {
  relaying = false;
  stopSocket();
}

/** Stands in for the browser's BroadcastChannel, which the game's `?net=local` link talks over. */
class LabChannel {
  onmessage: ((event: { data: unknown; timeStamp?: number }) => void) | null = null;

  constructor(readonly name: string) {
    wire.channels.add(this);
  }

  postMessage(data: unknown): void {
    if (play.scenario === 'pressure' && (data as Packet)?.ch === 'pl') sentAt = window.__labClock.realNow();
    if (wire.dropLooks && (data as Packet | null)?.ch === 'look') return;
    if (lostChoice(data)) return;
    const packet = structuredClone(data) as { to?: string; data?: { expedition?: string } } | null;
    if (wire.unscoped && packet?.data?.expedition) delete packet.to;
    const message = { at: wireTime(), name: this.name, data: packet };
    if (relaying) viaSocket(message);
    wire.outbox.push(message);
  }

  close(): void {
    wire.channels.delete(this);
  }
}

/** A packet of the game's local link (`localLink` in src/net/transport.ts) as the lab carries it. */
interface Packet {
  ch?: string;
  data?: { x?: { k: string }[] };
}

/** The host's report with its spawns or its deaths taken out, while the scenario has the guest lose them
 *  (`spawnsLost`, `diesLost`). */
function loseSpawns(message: Arriving): void {
  const scenario = SCENARIOS[play.scenario];
  if (play.role !== 'guest' || !scenario) return;
  const packet = message.data as Packet;
  if (packet.ch !== 'w' || !packet.data?.x) return;
  const lost = (kind: string, frames = 0) => play.frame < frames && kind;
  const spawns = lost('spawn', scenario.spawnsLost),
    dies = lost('die', scenario.diesLost);
  if (spawns || dies) packet.data.x = packet.data.x.filter(event => event.k !== spawns && event.k !== dies);
}

/**
 * Hands the game the messages that have arrived by the frame about to run, in the order they arrive, each with when
 * it arrived (its event's `timeStamp`, on the page's clock), as the relay's socket in its worker stamps them; none
 * while the scenario has this game in a hitch.
 */
function deliver(): void {
  if (hitching()) return;
  const by = wireTime() + window.__labClock.frame;
  while (wire.inbox.length && wire.inbox[0].due <= by) {
    const message = wire.inbox.shift()!;
    loseSpawns(message);
    if (pickLost(message.data) || tradeLost(message.data)) continue;
    const arrived = Math.min(wire.start + message.due, performance.now());
    const event = wire.unstamped ? { data: message.data } : { data: message.data, timeStamp: arrived };
    for (const channel of wire.channels) {
      if (channel.name === message.name) channel.onmessage?.(event);
    }
  }
}

/** This game given a frame only every `every` frames of its recording (none: every frame), its own tick stepping it
 *  between them (the `canary`: none, its frames alone), its page's timer held so the ticks are the lab's alone
 *  (`guestDrawsEvery`). */
function drawSlowly(lab: Lab, every: number | undefined, canary: boolean): void {
  devSteps()?.holdTicks?.(every !== undefined);
  lab.ticksBetween = !canary;
  if (every === undefined) {
    lab.framed = null;
    return;
  }
  const frames = SCENARIOS[play.scenario].frames;
  lab.framed = () => {
    const recorded = play.frame + play.turnFrame - SETTLE_FRAMES;
    return recorded < 0 || recorded >= frames || recorded % every === 0;
  };
}

/** Whether this game holds the messages come to it in the frame about to run, a long frame of its own (`hitches`). */
function hitching(): boolean {
  if (!SCENARIOS[play.scenario]?.hitches || play.extra !== null) return false;
  const recorded = play.frame + play.turnFrame - SETTLE_FRAMES;
  return recorded >= 0 && inHitch(recorded, play.role === 'guest');
}

/**
 * The round trip to the co-op server the game shows (the scoreboard's ping), as the relay's pings would measure it:
 * a ping a second, half the link's least round trip (the server between the two games) and up to the jitter more.
 */
const link = { ping: 0, jitter: 0, sinceRtt: 0, random: 0x2f6b1d9 };

function linkRandom(): number {
  link.random = (Math.imul(link.random, 1664525) + 1013904223) >>> 0;
  return link.random / 4294967296;
}

function reportRtt(): void {
  link.sinceRtt += window.__labClock.frame;
  if (link.sinceRtt < 1000) return;
  link.sinceRtt -= 1000;
  netlog.serverRtt(link.ping / 2 + link.jitter * linkRandom());
}

/** This page's role, the scenario it plays and what it recorded. */
const play = {
  role: 'host' as Role,
  /** which of the party's other heroes this page plays (`EXTRA_SPOTS`), or null: the host or the guest */
  extra: null as number | null,
  scenario: '',
  frame: 0,
  /** the frames run of the turn under way (`deliver` runs before each) */
  turnFrame: 0,
  samples: [] as Sample[],
  /** arrows seen in flight, so a new one is counted as loosed once */
  seen: new WeakSet<Projectile>(),
  /** the Rootmother's branches counted as come down */
  branches: new WeakSet<object>(),
  /** the foes its own hero's arrows struck, until a frame's sample takes them (`watchArrows`) */
  struck: new StruckTally<Projectile, Enemy>(),
  /** its own hero's arrow in its flight now (`Projectile.update`), none between them */
  flying: null as Projectile | null,
  /** each foe's shown attack and how far through it was last frame */
  attacks: new Map<number, { action: unknown; share: number }>(),
  /** the chunks of lava and the vines in the scene last frame, a chunk with where it was */
  chunks: new Map<Node, XZ>(),
  vines: new WeakSet<Node>(),
};

/** Notes each foe an arrow of its own hero's strikes on this game's screen: one its flight deals a blow (its life
 *  falls on this screen at once, a guest's copy's too), never where it ended (page/coopStruck.ts, #302). */
function watchArrows(): void {
  const proto = Projectile.prototype as Projectile & { labWatched?: boolean };
  if (proto.labWatched) return;
  proto.labWatched = true;
  const update = proto.update;
  proto.update = function (this: Projectile, dt: number) {
    play.flying = !this.hostile && this.by === G.player ? this : null;
    try {
      return update.call(this, dt);
    } finally {
      play.flying = null;
    }
  };
  // (a stand-in's own `takeDamage` tells its hero's game, never this one: rival.ts)
  const foe = Enemy.prototype;
  const takeDamage = foe.takeDamage;
  foe.takeDamage = function (this: Enemy, ...args: Parameters<Enemy['takeDamage']>) {
    if (this.alive) play.struck.blow(play.flying, this, args[0]);
    return takeDamage.apply(this, args);
  };
}

/** What a page is told as it opens or joins the room. */
interface CoopOpening {
  role: Role;
  code?: string;
  /** its player's name tag (the host's 'Host' and a guest's 'Guest' by default) */
  tag?: string;
  /** one of the party's other heroes (`EXTRA_SPOTS`), joining as a guest */
  extra?: number;
  /** the hero's colour its player picked (data/heroColours.ts; null: none, the room gives one) */
  colour?: string | null;
  ping: number;
  jitter: number;
  /** how many the host's room holds (its village: 2 to `COOP.villagePlayers`; none, the game's default) */
  max?: number;
  /** the host's room opened as Versus (net/versus.ts), its guests told by the welcome */
  versus?: boolean;
  /** with `versus`, the room's AI heroes and their level (data/aiHeroes.ts) */
  ai?: number;
  aiLevel?: AiLevelId;
}

/** The room opened (the host) or joined (the guest) over the lab's channels. Returns the room's code. */
export async function coopOpen(lab: Lab, open: CoopOpening): Promise<string> {
  const { role, code } = open;
  play.extra = open.extra ?? null;
  history.replaceState(null, '', `${location.pathname}?net=local`);
  (window as unknown as { BroadcastChannel: unknown }).BroadcastChannel = LabChannel;
  wire.start = window.__labClock.t;
  play.role = role;
  lab.beforeFrame.push(deliver);
  link.ping = open.ping;
  link.jitter = open.jitter;
  // (an older tree's network log has no round trips to keep)
  if (typeof netlog.serverPings === 'function') {
    netlog.watchServer("the lab's link");
    lab.beforeFrame.push(reportRtt);
  }
  watchArrows();
  drawApart();
  pickColour(open.colour ?? null);
  // (a room's fifth to eighth pages, `load`'s alone, each draw their random numbers apart: the lab seeds every page
  // alike, and two of them opening in one step made one link id, `localLink`'s, which the host took as one guest)
  for (let draw = 0; draw < Math.max(0, (open.extra ?? 0) - 1) * 97; draw++) Math.random();
  // (four, the game's default, where only Versus is asked for)
  const max = open.max ?? (open.versus ? 4 : 0);
  const ai = open.ai ? { ai: open.ai, aiLevel: open.aiLevel } : {};
  const plan = max
    ? { kind: 'private' as const, name: '', max, password: '', versus: open.versus, ...ai }
    : undefined;
  if (role === 'host') await hostRoom(open.tag ?? 'Host', plan);
  else await joinRoom(code!, open.tag ?? 'Guest');
  return session.code;
}

/** where the game keeps the colour picked (net/heroColour.ts; an older tree reads nothing there) */
const COLOUR_KEY = 'last-stand.colour.v1';

/** The colour this page's player picked, kept as the picker keeps it (null: none). */
function pickColour(colour: string | null): void {
  if (colour) localStorage.setItem(COLOUR_KEY, colour);
  else localStorage.removeItem(COLOUR_KEY);
}

/** A hero's colour and the colour his cloth is drawn in (none in an older tree). */
type Dyed = { colour?: string | null; model: { dye?: { shown: number } } };
const colourOf = (player: Player): string | null | undefined => (player as unknown as Dyed).colour;
const wornOf = (player: Player): number | null => (player as unknown as Dyed).model.dye?.shown ?? null;

/** draws each of the party's other heroes' pages makes before it joins, a share for each */
const DRAWS_APART = 16;

/**
 * Sets this page's random numbers apart from the other pages' before it joins: every page's are seeded alike and
 * seeded again each frame from the frames run, so two joining on the same frame drew the same link id
 * (`localLink`'s `self`), and the room took them for one player.
 */
function drawApart(): void {
  if (play.extra === null) return;
  for (let draw = 0; draw < DRAWS_APART * (play.extra + 1); draw++) Math.random();
}

/** The canary: this page's hero dressed in `colour` behind the room's back (its partners never told). */
export function coopWearColour(_lab: Lab, { colour }: { colour: string }): void {
  (G.player as unknown as { setColour(colour: string): void }).setColour(colour);
}

/** A live picker click, or a competing request whose swatch became occupied while it was in flight. */
export async function coopPickColour(
  lab: Lab,
  { colour, request = false }: { colour: HeroColourId | null; request?: boolean }
): Promise<void> {
  if (request) {
    const choose = (colourSession as { chooseColour?: (id: HeroColourId | null) => void }).chooseColour;
    if (!choose) throw new Error('lab: live colour changes are unavailable in this tree');
    choose(colour);
    return;
  }
  const root = G.mode === 'run' ? '#hero-colour-settings' : '#coop';
  if (G.mode === 'run') {
    if (!G.menuOpen) {
      await lab.press('Escape');
      await lab.step(1);
    }
    pauseTab('settings');
  } else openFromLobby();
  const swatch = document.querySelector<HTMLButtonElement>(`${root} .cc-swatch[data-colour="${colour ?? ''}"]`);
  if (!swatch || swatch.disabled) throw new Error(`lab: colour ${colour} is unavailable in the live picker`);
  swatch.click();
}

/** how long a look picked may take to be made and built (real ms) */
const RESTYLE_MS = 180000;

/** A partner's look as the room told this game (`lookOf` in net/session.ts; none in an older tree). */
const roomLookOf = (colourSession as { lookOf?: (player: Player) => { best?: number } | null }).lookOf;

/** A hero's look as built (`look/hair`; none in an older tree). */
function lookOf(player: Player): string | undefined {
  const look = (player as unknown as { heroLook?: { preset: string; hair: string | null } }).heroLook;
  return look && `${look.preset}/${look.hair ?? 'own'}`;
}

/** The colour his scalp's hair is drawn in: its points' mean, rounded to a hundredth (none before he has a head). */
function hairDrawnOf(player: Player): string | undefined {
  let drawn: string | undefined;
  player.model.root.traverse(child => {
    const colours = child.name.endsWith('grown hair') ? (child as Mesh).geometry.attributes.color : undefined;
    if (!colours || drawn) return;
    const sum = [0, 0, 0];
    for (let at = 0; at < colours.count; at++) {
      for (let c = 0; c < 3; c++) sum[c] += colours.getComponent(at, c) / colours.count;
    }
    drawn = sum.map(channel => channel.toFixed(2)).join(',');
  });
  return drawn;
}

/**
 * This page's player picks look `preset` and hair colour `hair` as a player does: the hero selection screen opened on
 * his class, its Look page's buttons clicked, the hall's hero built again in it, and the screen closed (the lobby's
 * hero takes the look as it closes, and the room is told). `quiet`: the canary's, the look kept and worn here but the
 * room never told. `best`: the save's best wave set first, which the room is told with the look (`Look.best`).
 */
export async function coopPickLook(
  lab: Lab,
  { preset, hair, quiet = false, best }: { preset: string; hair: string | null; quiet?: boolean; best?: number }
): Promise<void> {
  if (best !== undefined) G.profile.records.bestWave = best;
  const select = await import('../../../src/ui/heroSelect');
  const hall = await import('../../../src/game/hall');
  select.openHeroSelect(G.profile.classId);
  document.querySelector<HTMLButtonElement>(`#heroes .hl-preset[data-look="${preset}"]`)?.click();
  document.querySelector<HTMLButtonElement>(`#heroes .hl-swatch[data-hair="${hair ?? ''}"]`)?.click();
  // (real time: a look's head is grown by a worker, slowly on a loaded machine)
  const deadline = window.__labClock.realNow() + RESTYLE_MS;
  while (hall.hallHeroRestyling(G.profile.classId)) {
    if (window.__labClock.realNow() > deadline) throw new Error('lab: the hall never built the look picked');
    await new Promise(resolve => setTimeout(resolve, 50));
    await lab.step(1);
  }
  // (the canary's look kept and worn here, its messages dropped on the way out: the room is never told)
  wire.dropLooks = quiet;
  select.closeHeroSelect();
}

/** This page's camera brought close onto its first partner from in front of him and drawing (`on`), for a picture of
 *  his copy as this game draws it; or back to its own hero, not drawing. */
export async function coopFacePartner(lab: Lab, { on }: { on: boolean }): Promise<void> {
  const { stageCamera } = await import('../../../src/core/renderer');
  lab.drawing = on;
  const partner = G.players.find(player => !player.local);
  if (!on || !partner) {
    stageCamera(null, true);
    return;
  }
  const at = partner.obj.position,
    facing = partner.facing;
  const pos = new Vec3(at.x + Math.sin(facing) * 3.2, at.y + 1.75, at.z + Math.cos(facing) * 3.2);
  stageCamera({ pos, look: new Vec3(at.x, at.y + 1.45, at.z), fov: 30 }, true);
}

/** Joins the room again as `tag`: asked for another name tag, the player types one. */
export async function coopRejoin(_lab: Lab, { code, tag }: { code: string; tag: string }): Promise<void> {
  drawApart();
  await joinRoom(code, tag);
}

/** The guest practising on the lobby's dummies while it waits for its host, as a player does: its lobby stowed, as
 *  Space and a phone's Practice stow it, and in the village in its training yard, where the dummies stand (anywhere
 *  else a hero isn't armed, and its lobby never became practice). */
export function coopPractise(): void {
  practiseInTheYard();
}

/** The host starts the run (its guest comes along). */
export function coopStart(): void {
  document.getElementById('btn-start')?.click();
}

function stateNow(): CoopState {
  const partners = G.players.filter(player => !player.local).sort((a, b) => a.slot - b.slot);
  const known = session as { tag?: string; renameAsked?: boolean };
  return {
    mode: G.mode,
    status: session.status,
    partners: partners.length,
    stowed: menuStowed(),
    free: G.player.sandbox,
    slot: G.player.slot,
    tag: known.tag ?? '',
    partnerTags: partners.map(player => (player as { tag?: string }).tag ?? ''),
    partnerSlots: partners.map(player => player.slot),
    renameAsked: Boolean(known.renameAsked),
    colour: colourOf(G.player),
    partnerColours: partners.map(player => colourOf(player) ?? null),
    worn: wornOf(G.player),
    partnerWorn: partners.map(wornOf),
    look: lookOf(G.player),
    partnerLooks: partners.map(player => lookOf(player) ?? ''),
    hairDrawn: hairDrawnOf(G.player),
    partnersHairDrawn: partners.map(player => hairDrawnOf(player) ?? ''),
    best: G.profile.records.bestWave,
    partnerBests: roomLookOf ? partners.map(player => roomLookOf(player)?.best ?? null) : undefined,
    out: Boolean(G.player.out),
    phase: G.run?.phase ?? '',
    runOver: !G.run || G.run.phase === 'over',
    summary: !document.getElementById('summary')?.classList.contains('hidden'),
    held: (G.run as { held?: boolean } | null)?.held === true,
    timer: G.run ? G.run.timer : null,
    maxLife: G.player.stats.maxLife,
    duel: duelNow(),
    ...togetherNow(),
    trade: tradeNow(),
    join: joinNow(),
  };
}

/** The host's wave cleared, as its foes all fall: the run no longer held in its countdown, so the choice after the
 *  wave comes (`coopEnd`'s bank). On the guests, nothing to do: they follow the host. */
export function coopClearWave(lab: Lab): void {
  const at = lab.beforeFrame.indexOf(holdTheRun);
  if (at >= 0) lab.beforeFrame.splice(at, 1);
  const run = G.run;
  if (play.role !== 'host' || !run) return;
  clearEnemies();
  run.queue = [];
  run.boss = null;
  run.pending = 0;
  run.phase = 'fighting';
}

/** The run held in its countdown again (a run started after the scenarios: no wave comes). */
export function coopHoldRun(lab: Lab): void {
  play.scenario = '';
  if (!lab.beforeFrame.includes(holdTheRun)) lab.beforeFrame.push(holdTheRun);
}
/** The guest's fight's programs kept cold (`chill`), so the run the host starts waits for them under its loading
 *  bar, as a slow device's does (from play, "readying the fight for slower device takes forever, and first wave
 *  already launched"). */
export function coopSlowToReady(): void {
  warm.chill('fight');
}

/** The guest's fight's programs warm: the run it waited for begins. */
export function coopReady(): void {
  warm.markWarm('fight');
}

/** The canary: the host told no guest is readying, every frame, so its countdown never holds. */
export function coopForgetReadying(lab: Lab): void {
  // (an older tree, whose host never waits, has none to tell)
  const readying = (netRole as { readying?: { guests: string[] } }).readying;
  const forget = (): void => {
    if (readying) readying.guests = [];
  };
  if (!lab.beforeFrame.includes(forget)) lab.beforeFrame.push(forget);
  forgetting = forget;
}

/** The canary's hook taken off again. */
export function coopRememberReadying(lab: Lab): void {
  const at = forgetting ? lab.beforeFrame.indexOf(forgetting) : -1;
  if (at >= 0) lab.beforeFrame.splice(at, 1);
  forgetting = null;
}
let forgetting: (() => void) | null = null;

/** The run's countdown held (no wave comes) and every hero kept from falling. */
function holdTheRun(): void {
  const run = G.run;
  // (a wave let come runs as the game runs it)
  if (SCENARIOS[play.scenario]?.wave) return;
  if (run && play.role === 'host') {
    run.queue = [];
    run.phase = 'countdown';
    run.timer = Infinity;
  }
}

function makeUnhurt(player: Player): void {
  player.stats.maxLife = UNHURT;
  player.life = UNHURT;
}

/** What the last scenario left going taken off, as a run's end does (`cleanupWorld`, game/run.ts): a pod the
 *  Rootmother had flung as she was cleared still landed, and its Thornlings struck the guest through `belt`. */
function clearLeftovers(): void {
  clearTimers();
  clearProjectiles();
  clearEffects();
}

let playerAt = NaN, sentAt = NaN, inputAt = NaN;
let endTiming: (() => void) | undefined;
let filmingResponses = false, checkPose = false, motionHz = 60;
const responsesFilm: string[] = [];

/** Take the visible partner's recorded bow, spell or dodge at 30 frames per second. */
export function coopResponsesFilm(): string[] {
  return responsesFilm.splice(0);
}

/** Sets scenario `name` up on this page: its hero on its spot, the foes spawned on the host, nothing recorded yet. */
export async function coopScenario(lab: Lab, { name, canary, threads }: {
  name: string; canary?: boolean; threads?: boolean;
}): Promise<void> {
  const scenario = SCENARIOS[name];
  if (!scenario) throw new Error(`lab: coop: no scenario ${name}`);
  // (the wall's module loaded only for its scenario: a tree without the wall still plays the others)
  wallNow = name === 'wall' ? (await import('./coopWall')).wallNow : null;
  belt?.watchHeldHurts(false);
  belt = name === 'belt' ? await import('./coopBelt') : null;
  belt?.watchHeldHurts(true);
  rootCage = name === 'rootcage' ? await import('./coopRootCage') : null;
  rootBurrow?.deafToBurrow(false);
  rootBurrow = name === 'rootburrow' ? await import('./coopRootBurrow') : null;
  // (the canary's: the guest's game deaf to her burrow)
  rootBurrow?.deafToBurrow(Boolean(canary) && play.role === 'guest');
  // (the canary's: the guest's roots never told their life by the host)
  rootCage?.deafOnThisGame(Boolean(canary) && play.role === 'guest');
  // (the canary's: the guest's game never shows a skull lying where it landed)
  belt?.unlayOnThisGame(Boolean(canary) && play.role === 'guest');
  // (the Stag's too; its canary: the guest deaf to its stakes' life)
  stagUndo?.();
  stagUndo = null;
  stagPlay = name === 'stag' ? await import('./coopStag') : null;
  if (stagPlay && canary && play.role === 'guest') stagUndo = stagPlay.deafToStakes();
  // (Lunaveil's; its canary: the guest deaf to her landings)
  lunaUndo?.();
  lunaPlay = name === 'moonfall' ? await import('./coopLuna') : null;
  lunaUndo = lunaPlay?.watchLandings(Boolean(canary) && play.role === 'guest') ?? null;
  await touchReviveEnd(lab);
  const touchRaiser = scenario.touchRaiser === play.role && play.extra === null;
  await touchReviveSetUp(lab, { raiser: touchRaiser, canary: Boolean(canary) });
  play.scenario = name;
  crowdFrame = name.startsWith('crowd') ? new CrowdFrame(threads && play.role === 'host') : undefined;
  endTiming?.();
  endTiming = undefined;
  if (name === 'pressure') {
    const hero = G.player, update = hero.update;
    hero.update = (...args) => {
      update.apply(hero, args);
      playerAt = window.__labClock.realNow();
    };
    endTiming = () => { hero.update = update; };
  }
  play.frame = 0;
  play.samples = [];
  play.struck.take();
  drawSlowly(lab, play.role === 'guest' ? scenario.guestDrawsEvery : undefined, Boolean(canary));
  wire.unstamped = name === 'hitches' && Boolean(canary);
  play.attacks.clear();
  dodger = new Dodger();
  resetPings();
  stickToward(0, 0);
  if (!lab.beforeFrame.includes(holdTheRun)) lab.beforeFrame.push(holdTheRun);
  const extraSpot = play.extra === null ? null : EXTRA_SPOTS[play.extra];
  const [x, z] = extraSpot ?? (play.role === 'host' ? scenario.host : scenario.guest);
  G.player.place(new Vec3(x, 0, z), Math.PI);
  G.player.vel.set(0, 0, 0);
  for (const player of G.players) makeUnhurt(player);
  if (play.role === 'guest' && play.extra === null && scenario.guestLife !== undefined) {
    G.player.life = scenario.guestLife;
  }
  if (play.role === 'host' && scenario.hostLife !== undefined) G.player.life = scenario.hostLife;
  // (on both: the host clears its foes without a word to the guest, whose copies of them would stay where they were)
  clearEnemies();
  clearLeftovers();
  if (play.role !== 'host') return;
  if (scenario.wave && G.run) {
    G.run.wave = scenario.wave;
    G.run.phase = 'countdown';
    G.run.timer = 0;
  }
  for (const foe of scenario.foes) {
    const enemy = spawnEnemy(foe.type, new Vec3(foe.at[0], 0, foe.at[1]), { wave: 1 });
    enemy.life = UNKILLED;
    if (foe.dazed) enemy.dazed = Infinity;
  }
}

/** Runs a turn of frames: the messages arrived meanwhile handed over as they arrive, the scenario's input. */
export async function coopFrames(lab: Lab, turn: CoopTurn): Promise<CoopTurnResult> {
  wire.inbox.push(...turn.arriving);
  // (in a party of more, each sender's come in its order, the senders' between each other by when they arrive)
  wire.inbox.sort((a, b) => a.due - b.due);
  const scenario = turn.scenario ? SCENARIOS[turn.scenario] : null;
  // (a finger on the drawn revive button as it shows, in `down-touch`; lifted once the scenario is over)
  if (scenario) await touchReviveTurn(lab);
  else await touchReviveEnd(lab);
  let pressed = false;
  const inputOf = (frame: number): Frame => {
    const end = endInput();
    if (end) return end;
    const feint = feintInput();
    if (feint) return feint;
    const turned = turnaboutInput();
    if (turned) return turned;
    const duel = duelInput(play.frame + frame);
    if (duel) return duel;
    const lobby = lobbyCastInput(play.frame + frame);
    if (lobby) return lobby;
    const touch = wallTouchInput();
    if (touch) return touch;
    const moving = loadInput(play.frame + frame);
    if (moving) return moving;
    if (tourAttack.active) {
      const host = play.role === 'host';
      return { aim: new Vec3(1, 0, -1.75), m2: host, m0: !host, keys: ['1'] };
    }
    // (the party's other heroes stand where they were put)
    if (!scenario || play.extra !== null) return {};
    const at = Math.floor((play.frame + frame - SETTLE_FRAMES) * 60 / motionHz);
    if (at < 0) return {};
    crowdFrame?.begin(play.role === 'guest', at);
    const input = play.role === 'host' ? scenario.hostInput(at) : scenario.guestInput(at);
    pressed = !!input.keys?.length;
    // Scripted key presses bypass the browser event that clears the player's idle flag.
    if (pressed || (play.scenario === 'reactions' && input.m0)) noteInput();
    if (play.scenario === 'pressure') {
      inputAt = window.__labClock.realNow();
      playerAt = sentAt = NaN;
    }
    return input;
  };
  const record = (frame: number): void => {
    const costs = crowdFrame && play.frame + frame >= SETTLE_FRAMES ? crowdFrame.end() : undefined;
    play.turnFrame = frame + 1;
    watchHall();
    watchTags();
    watchHeroCost();
    watchOut();
    watchJoin();
    watchLoadFrame(frame);
    if (!scenario) return;
    const sample = sampleNow();
    if (play.scenario === 'pressure' && Number.isFinite(sentAt - playerAt)) {
      sample.dispatch = { input: sentAt - inputAt, player: sentAt - playerAt };
    }
    if (costs) sample.crowd = costs;
    if (lab.drawing && (crowdFrame || ['response', 'walk', 'reactions'].includes(play.scenario))) {
      const partner = G.players.find(p => !p.local)!;
      const pos = partner.obj.position;
      sample.roots = { self: [G.player.obj.position.x, G.player.obj.position.z],
        partner: partner.obj.visible ? [pos.x, pos.z] : null };
      const i = play.frame + frame - SETTLE_FRAMES;
      if (filmingResponses && i >= 0 && i % 2 === 0 &&
          (play.scenario === 'walk' ? i < 240 : i < 118 || i >= 278)) {
        const at = new Vec3(pos.x, pos.y + 1, pos.z);
        responsesFilm.push(filmFrame(lab, { at, from: new Vec3(1, 0.4, -1), distance: 4.6, fov: 36 }));
      }
    }
    if (crowdFrame || play.scenario === 'response') {
      sample.response = { pressed, relay: checkPose, root: sample.roots?.partner ?? null };
    }
    if (checkPose && play.scenario === 'walk') sample.motion = walkReports();
    if (play.frame + frame >= SETTLE_FRAMES) play.samples.push(sample);
  };
  play.turnFrame = 0;
  if (coopChairWatched() || filmingResponses || checkPose) await stepPosed(lab, turn.frames, inputOf, record);
  else await lab.step(turn.frames, inputOf, record);
  if (tourAttack.filming) takePartyFrame();
  play.frame += turn.frames;
  play.turnFrame = 0;
  return { sent: wire.outbox.splice(0), state: stateNow() };
}

/** Why this game's hero can't play scenario `name` (null: it can). */
export function coopUnplayable(_lab: Lab, { name }: { name: string }): string | null {
  const skill = SCENARIOS[name].skill;
  const skills = skill === undefined ? [] : [skill].flat();
  if (!skills.length || skills.some(keyOf)) return null;
  return `the ${G.player.cls.id} has no ${skills.join(' or ')} skill`;
}

/** How many frames scenario `name` records, and the frames its screens are pictured at. */
export function coopScenarioFrames(_lab: Lab, { name }: { name: string }): { frames: number; pictures: number[] } {
  return { frames: SCENARIOS[name].frames, pictures: SCENARIOS[name].pictures ?? [] };
}

/** Draws the game's frames as it does (on: for a picture) or skips the drawing (off). */
export function coopDrawing(lab: Lab, { on, film, relay, frame, hz }: {
  on: boolean; film?: boolean; relay?: boolean; frame?: number; hz?: number;
}): void {
  checkPose = on && !!relay;
  POSE_APART_CHECK.watch = checkPose ? observePose : undefined;
  motionHz = checkPose ? hz ?? 60 : 60;
  if (frame) window.__labClock.frame = frame;
  lab.drawing = on;
  filmingResponses = on && !!film;
}

/** After the seeded walk, run the two games independently on wall time. No node round trips,
 *  simulated delay or waiting on poses between the receiving worker and a drawn partner. */
export async function coopDelivery(lab: Lab, { arriving, hz }: { arriving: Arriving[]; hz: number }) {
  const peer = [...session.peers.values()][0];
  if (!peer?.player || !relaying || !lab.drawing) throw new Error('live walk needs a visible relay partner');
  const { realNow } = window.__labClock;
  const stamps = new Map<number, { workerAt: number; pageMs: number }>();
  const samples = [], poses = [];
  const log = new PoseFrames();
  POSE_APART_CHECK.watch = log.watch;
  wire.inbox.push(...arriving);
  // Drain the end of the synthetic link before timing the direct socket.
  for (const message of wire.inbox) message.due = wireTime();
  deliver();
  // A route change leaves the seeded jitter reserve on the game clock for several seconds.
  // Start the local link with the same empty clock a newly joined partner gets.
  peer.clock = new Timeline(1000 / COOP.sendRate);
  const start = realNow();
  let last = start;
  for (let i = 0; i < 160; i++) {
    await new Promise(resolve => setTimeout(resolve, Math.max(1, last + 1000 / hz - realNow())));
    const began = realNow();
    const interval = began - last;
    window.__labClock.frame = Math.min(50, interval);
    last = began;
    const busy = i % 80 >= 40;
    const until = began + (busy ? 8 : 0);
    while (realNow() < until) { /* hold the page as a long game task would */ }
    // Preserve the worker's actual arrival spacing when mapping the real epoch to the lab clock.
    const origin = performance.timeOrigin + realNow() - wireTime();
    for (const packet of drainRelay()) {
      const { name, data } = packet;
      const m = data as { ch?: string; data?: { t: number } };
      if (m.ch === 'pl' && m.data) stamps.set(m.data.t, packet);
      wire.inbox.push({ name, data, due: packet.workerAt - origin });
    }
    const before = RUST.frames;
    log.begin();
    noteInput();
    await lab.step(1, () => ({ keys: roundAt(Math.floor((began - start) * 0.06), 12) }));
    const drawn = realNow();
    const end = performance.timeOrigin + drawn;
    play.frame++;
    wire.outbox.length = 0;
    const player = peer.player, display = player.displayMotion;
    if (RUST.frames === before || !player.obj.visible) continue;
    if (i % 40 >= 6) poses.push(log.draw(drawn, interval, busy));
    if (!display) continue;
    if (player.obj.position.x !== display.point.x || player.obj.position.z !== display.point.z) continue;
    const report = peer.track.dataAt(peer.shownAt + visualLead(peer.clock.behind));
    const stamp = report && stamps.get(report.t);
    if (!report || !stamp) continue;
    stamps.delete(report.t);
    // Exclude the first six frames of each block while the previous load leaves the playout buffer.
    if (i % 40 < 6 || stamp.workerAt < performance.timeOrigin + start) continue;
    samples.push({ busy, page: stamp.pageMs, draw: end - stamp.workerAt, task: end - performance.timeOrigin - began });
  }
  return { samples, poses };
}

/** What this game recorded of the scenario. */
export function coopSamples(): Sample[] {
  crowdFrame?.stop();
  crowdFrame = undefined;
  endTiming?.();
  endTiming = undefined;
  return play.samples;
}

/** What this game shows this frame (called once a frame: it notes each foe's attack as it goes). */
function sampleNow(): Sample {
  const self = G.player;
  const partner = G.players.find(player => !player.local);
  const sample: Sample = {
    self: [self.pos.x, self.pos.z],
    time: G.time,
    life: self.life,
    healedShown: document.querySelector('#party .pf.healed') !== null,
    standing: { self: stateOf(self), partner: partner ? stateOf(partner) : null },
    partner: partner ? [partner.pos.x, partner.pos.z] : null,
    shown: { self: self.obj.visible, partner: partner ? partner.obj.visible : null },
    playout: playoutNow(),
    foes: crowdFrame ? [] : G.enemies.filter(foe => foe.alive && !foe.standIn).map(foe => foeSample(foe, self)),
    struck: play.struck.take(),
    loosed: loosedArrows(),
    acts: { self: actOf(self), partner: partner ? actOf(partner) : null },
    thrown: thrownNow(self, partner),
    branched: branchedNow(),
  };
  if (play.scenario === 'ping') {
    Object.assign(sample, { slot: self.slot, ...pingsNow() });
    if (!play.samples.length) sample.planned = PINGS;
  }
  if (play.scenario === 'wall' && wallNow) sample.wall = wallNow();
  if (play.scenario === 'belt' && belt) sample.belt = belt.beltNow();
  const touchRevive = touchReviveNow();
  if (touchRevive) sample.touchRevive = touchRevive;
  if (play.scenario === 'rootcage' && rootCage) sample.cage = rootCage.cageNow();
  if (play.scenario === 'rootburrow' && rootBurrow) sample.burrow = rootBurrow.burrowNow();
  if (play.scenario === 'afk') {
    sample.afk = afkNow();
    if (!play.samples.length) Object.assign(sample, { afkHiddenAt: AFK_HIDDEN_AT, afkShownAt: AFK_SHOWN_AT });
  }
  if (play.scenario === 'stag' && stagPlay) sample.stag = stagPlay.stagNow();
  if (play.scenario === 'moonfall' && lunaPlay) sample.luna = lunaPlay.lunaNow();
  if (play.scenario === 'chat') {
    sample.chat = chatNow();
    if (!play.samples.length) Object.assign(sample, { said: SAID, escAt: ESC_AT, quiet: QUIET });
  }
  return sample;
}

/** Whether `a` is within `reach` of `b` on the floor. */
const near = (a: Vec3, b: Vec3, reach: number): boolean => Math.hypot(a.x - b.x, a.z - b.z) < reach;

/** how near a hero's feet a vine's coils are to be his (m) */
const COILED_NEAR = 0.3;

/** What the foes threw this frame as this game shows it, read from the scene by its meshes' names (`lava chunk`,
 *  `vine`, `vine coils`: an older tree has none): a chunk gone from it since last frame landed where it last was. */
function thrownNow(self: Player, partner: Player | undefined): Sample['thrown'] {
  const chunks = new Map<Node, XZ>();
  let vines = 0,
    coiled = false;
  for (const object of G.scene.children) {
    if (object.name === 'lava chunk') chunks.set(object, [object.position.x, object.position.z]);
    if (object.name === 'vine' && !play.vines.has(object)) {
      play.vines.add(object);
      vines++;
    }
    if (object.name === 'vine coils' && partner && near(object.position, partner.pos, COILED_NEAR)) coiled = true;
  }
  const landed = [...play.chunks].filter(([chunk]) => !chunks.has(chunk)).map(([, at]) => at);
  play.chunks = chunks;
  const held = Boolean((self as { rooted?: boolean }).rooted);
  return { landed, vines, held, coiled };
}

/** The Rootmother's branches come down this frame on this game (each once), where each landed. */
function branchedNow(): XZ[] {
  const landed: XZ[] = [];
  for (const b of BRANCHES) {
    if (!b.landed || play.branches.has(b)) continue;
    play.branches.add(b);
    landed.push([b.landed.x, b.landed.z]);
  }
  return landed;
}

function foeSample(foe: Enemy, hero: Player): FoeSample {
  const action = foe.action;
  const def = foe.def;
  const hitAt = def.windup / (def.windup + def.recover);
  const share = action && action.name === 'attack' ? action.t / action.dur : -1;
  const last = play.attacks.get(foe.id);
  const fresh = !last || last.action !== action;
  const blow = share >= hitAt && (fresh || last.share < hitAt);
  play.attacks.set(foe.id, { action, share });
  const distance = Math.hypot(hero.pos.x - foe.pos.x, hero.pos.z - foe.pos.z);
  const inReach = distance < def.range + hero.radius + 0.3 && foe.inFront(hero.pos.x, hero.pos.z, 1.3);
  // (an older tree's foes are never dazed, carried nor thrown)
  const dazed = ((foe as { dazed?: number }).dazed ?? 0) > 0;
  // (an older tree's foes never burn)
  const burning = ((foe as { burning?: number }).burning ?? 0) > 0;
  const carried = Boolean(foe.carried);
  const up = foe.tossed?.y ?? 0;
  // (an older tree's foes never evade)
  const ducked = ((foe as { ducked?: number }).ducked ?? 0) > 0;
  const gone = ((foe as { gone?: number }).gone ?? 0) > 0;
  const risen = !foe.spawning;
  const hidden = hiddenWhy(foe);
  return {
    id: foe.id,
    x: foe.pos.x,
    z: foe.pos.z,
    life: foe.life,
    blow,
    inReach,
    dazed,
    burning,
    carried,
    up,
    ducked,
    gone,
    risen,
    drawn: !hidden,
    hidden,
  };
}

/** a foe dissolved this far is not to be seen */
const DISSOLVED = 0.99;
/** a body scaled smaller than this is not to be seen */
const SHRUNK = 0.01;

/**
 * Why this game would not draw `foe` this frame ('' if it would): out of the scene, hidden, dissolved, shrunk to
 * nothing, or (drawn in a crowd, as every creature is) left out of its crowd.
 */
function hiddenWhy(foe: Enemy): string {
  if (foe.obj.parent !== G.scene) return 'out of the scene';
  if (!foe.obj.visible || !foe.model.root.visible) return 'hidden';
  const dissolve = foe.model.kit?.u?.uDissolve?.value ?? 0;
  if (dissolve >= DISSOLVED) return `dissolved (${dissolve.toFixed(2)})`;
  foe.obj.updateMatrixWorld(true);
  const scale = foe.model.root.matrixWorld.getMaxScaleOnAxis();
  if (scale < SHRUNK) return `shrunk (${scale.toFixed(3)})`;
  // (an older tree draws no crowds)
  const seated = (crowd as { inCrowd?: (body: Enemy) => boolean }).inCrowd;
  const crowdKind = foe.model.root.userData.crowdKind as string | undefined;
  if (seated && crowdKind && crowd.crowdSlots(foe.model).length && !seated(foe)) return 'out of its crowd';
  return '';
}

/** how long a foe's rise is, for the judge (s) */
export const FOE_RISE = RISE_TIME;

let recordedThrough = -Infinity;

/** Only the reports received since the previous frame, including a whole burst after a stall. */
function walkReports() {
  const peer = [...session.peers.values()][0];
  if (!peer?.player || !peer.clock.started) return;
  if (!play.samples.length) recordedThrough = -Infinity;
  const reports = [];
  for (let row = peer.track.dataAt(Infinity); row && row.t > recordedThrough;) {
    const { x, z, vx, vz, f, t, mv } = row;
    reports.unshift({ x, z, vx, vz, f, t, mv });
    // Timestamps are quantized to tenths of a millisecond. Before the first, dataAt returns it again.
    const prior = peer.track.dataAt(t - 0.01);
    if (prior === row) break;
    row = prior;
  }
  if (reports.length) recordedThrough = reports[reports.length - 1].t;
  const { x, z, vx, vz, f } = peer.player.remote;
  // The raw prediction is separate from the model's landing. Replay needs the velocity left
  // after contact too, as it carries into the next prediction.
  const shown = peer.player.displayMotion;
  const target = shown ?? peer.player.remote;
  const slide = shown && (shown.point.x !== shown.x || shown.point.z !== shown.z)
    ? [shown.vx, shown.vz] : undefined;
  return { reports, at: peer.shownAt, behind: peer.clock.behind, combat: { x, z, vx, vz, f },
    predicted: [target.x, target.z], slide };
}

/** How this game plays its partner's reports out, where this tree's session has a timeline for it. */
function playoutNow(): Sample['playout'] {
  type Peer = { clock?: { behind: number; rate: number; held: boolean } };
  const peer = [...session.peers.values()][0] as Peer | undefined;
  const clock = peer?.clock;
  return clock ? { behind: clock.behind, rate: clock.rate, held: clock.held } : null;
}

/** What a hero's hooks saw of the frame: the action it was posed in, and the skills it landed. */
interface Watched {
  applied?: Act['applied'];
  pending?: { frame: number; pose: Act['applied'] };
  shown: ActionState | null;
  landed: string[];
}

const watched = new WeakMap<Player, Watched>();

const observePose: NonNullable<typeof POSE_APART_CHECK.watch> = (hero, event, frame, state) => {
  const partner = G.players.find(p => p.model === hero.model);
  const seen = partner && watched.get(partner);
  if (!seen) return;
  if (state) {
    seen.pending = { frame, pose: { action: state.anim.action?.name ?? null, move: state.anim.move } };
  } else if (event === 'laid' && seen.pending?.frame === frame) {
    seen.applied = seen.pending.pose;
    seen.pending = undefined;
  }
};

/** A hero's action this frame as this game shows it (its pose and its landings watched from its first sample). */
function actOf(hero: Player): Act {
  let seen = watched.get(hero);
  if (!seen) {
    seen = { shown: null, landed: [] };
    watched.set(hero, seen);
    watch(hero, seen);
  }
  const cast = hero.casting;
  const act: Act = {
    shown: seen.shown?.name ?? null,
    applied: checkPose && !hero.local ? seen.applied ?? null : undefined,
    // (an older tree poses no charge under another action)
    under: Boolean((seen.shown as { under?: unknown } | null)?.under),
    dashing: hero.dash !== null,
    casting: cast?.skill.def.impl ?? null,
    charging: Boolean(cast && !cast.fired),
    landed: seen.landed,
  };
  seen.landed = [];
  return act;
}

/** `hero`'s pose and landings watched into `seen`: the action each pose is given, and each skill's `fire`. */
function watch(hero: Player, seen: Watched): void {
  // Some actions require the page's own joints. Count those only after animate returns.
  if (!hero.local) {
    const animate = hero.model.animate.bind(hero.model);
    hero.model.animate = anim => {
      animate(anim);
      if (checkPose) {
        seen.pending = undefined;
        seen.applied = { action: anim.action?.name ?? null, move: anim.move };
      }
    };
  }
  const pose = hero.pose.bind(hero);
  hero.pose = (dt, t, move, dir, lean, action, draw) => {
    seen.shown = action;
    pose(dt, t, move, dir, lean, action, draw);
  };
  const fire = hero.fire.bind(hero);
  hero.fire = (skill, target, power) => {
    seen.landed.push(skill.def.impl);
    fire(skill, target, power);
  };
}

/** The local hero's arrows that went up this frame (on the host, its partner's replayed ones too). */
function loosedArrows(): number {
  let loosed = 0;
  for (const projectile of G.projectiles) {
    if (projectile.hostile || play.seen.has(projectile)) continue;
    play.seen.add(projectile);
    loosed++;
  }
  return loosed;
}

/** Focused Training grounds steps, loaded only by the training co-op command. */
export async function coopTraining(
  lab: Lab,
  command: import('./trainingCoop').TrainingStep
): Promise<import('./lab').Report> {
  const { trainingCoop } = await import('./trainingCoop');
  return trainingCoop(lab, command);
}

/** The canary of `afk`: this page's state never says it's away (`quiet`), or says so again. */
export function coopAfkQuiet(_lab: Lab, { quiet }: { quiet: boolean }): void {
  afkQuiet(quiet);
}
