// The village's houses walked into (data/houses.ts, world/rooms.ts): a door used takes the hero into its room, shown in
// the village's stead (`Arena.showRoom`), and its door inside back out before the cottage's door; the walls the camera
// stands outside of left out every frame (`Room.cutAway`); the house of records' boards and trophies written from the
// save slot's heroes' records as he comes in. A house of two rooms is one scene (world/houseScene.ts): the room he's in
// is the one his side of the wall between them is, nothing shown, moved or loaded as he walks through its doorway. A
// run or the hall of heroes taking the lobby from under him takes him out.
import { talkFilmed } from './talkCam';
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { CAMERA } from '../data/balance';
import { ENTER_IN, HOUSE_OBJECTS, HOUSES, insideOf, outsideOf, roomOfScene, roomsOfScene, sameScene, sceneOf, TROPHIES, type RoomId } from '../data/houses';
import { circletOnShow } from '../world/trophies/circlet';
import { medallionOnShow } from '../world/trophies/medallion';
import { BIOMES, BIOME_IDS, bossesOf, rungBoss } from '../data/biomes';
import { CLASSES, CLASS_IDS } from '../data/classes/index';
import { ENEMIES, type EnemyId } from '../data/enemies';
import { RARITIES } from '../data/items';
import { peekProfile } from '../loot/profile';
import { saveSlot } from '../loot/saveSlots';
import { faceCamera, holdZoom, setZoom, settleCamera, topEyeFarthest, updateCamera, viewMode } from '../core/renderer';
import { HERO_RADIUS } from '../entities/player';
import { resolveWorld } from '../world/collision';
import { groundHeight, setAloft, upperSeen } from '../world/ground';
import { particles, col } from '../fx/particles';
import { clearEffects } from '../fx/effects';
import { releaseFlashes } from '../fx/lights';
import { clearProjectiles } from '../combat/projectiles';
import { isCoop } from '../net/role';
import { clearFloaters, floatText } from '../ui/floaters';
import { updateVillageMinimap } from '../ui/hud';
import { isMissingChunk, reloadForMissingChunk } from '../ui/pwa';
import { emit } from '../events';
import { rand } from '../util';
import { chronicleForDisplay, favouriteSkill } from './chronicle';
import { invitations, visitHome, visitedHome } from './home';
import { ownExhibits } from '../furniture/game/displayGear';
import { updateDisplays } from '../furniture/world/displayCopies';
import { loftInView } from '../world/homeLoftLive';
import { prepareWardWalks } from '../world/walkPath';
import { furnitureNode, showDeckPieces, showFurniture } from '../furniture/world/furniture';
import { arrangementOf, furnitureOf, turnsOf } from '../loot/decor';
import { support } from '../furniture/game/furniture';
import { homeDecor, showHomeDecor } from '../world/homeDecor';
import { sayingStep } from './readyingSteps';
import { SAYS } from './readyingWords';
import { readyingWhile, whenWarm, type Progress } from './warm';
import { offered, onBetaChange } from '../core/betaFeatures';
import { furnitureLeft } from '../furniture/game/furnitureAhead';
import { atHeroDetail } from '../entities/models/detail';
import { builtInSlices } from '../entities/models/steps';
import { levelDetail } from '../core/quality';
import { painted } from '../world/arena';
import { AHEAD, pipelinesReady } from '../engine/pipelinesAside';
import { perfClock } from '../core/perfClock';
import { markRoom, roomBuildShare } from '../world/roomMarks';
import type { Landing } from '../data/village';
import type { Board, RecordsShown } from '../world/rooms';
import { cameByStair, finishRoom, folkOf, LAB_READIES, pinRooms, prepareKeep, roomHanded, roomMadeReady, roomOpening, roomReady, uploadKeep } from './roomsAhead';
import type { Profile } from '../types';
import { trialFoe } from './trialState';

/** a room's bus line: the hero came into room `id` (game/trialsQuest.ts: the stone chamber found) */
declare module '../events' {
  interface GameEvents {
    /** a room come into (`from`: the room he was in, null from the village) */
    roomEntered: [id: RoomId, from: RoomId | null];
    /** a room left for the village (`quiet`: a run's start or a party's spawn takes him out, not its way out) */
    roomLeft: [id: RoomId, quiet: boolean];
  }
}

/** what keeps a room's way in shut, by its owner (`lockRoom`): the line said as it's used, or null when it opens */
const locks: Partial<Record<RoomId, () => string | null>> = {};
/** Room `id`'s way in shut while `why` says a line (the stone chamber's crack, until Hollis's quest has begun:
 *  game/trialsQuest.ts). A co-op guest joined to a host inside is let in all the same (`joinInRoom`). */
export function lockRoom(id: RoomId, why: () => string | null): void { locks[id] = why; }
/** Whether room `id`'s way in has a lock, shut or not: asked, one may do something of its own (the ruins' key turned). */
export const hasLock = (id: RoomId): boolean => !!locks[id];
/** what a lock says when it shut the way and did its own thing with the use (the sunken door's key turned, a
 *  cutscene begun: game/ruinsWake.ts), so nothing is floated over him */
export const LOCK_HANDLED = '\u0000handled';

/** what a room reached from another does as its way out is used, by its owner (`backFrom`) */
const backs: Partial<Record<RoomId, () => void>> = {};
/** Room `id`'s way out (one reached from another room, `House.from`: the Guardian's Deep) done by `back` (the trial
 *  called off and the hero put back before the stone: game/trialRise.ts), not by going out into the village. */
export function backFrom(id: RoomId, back: () => void): void { backs[id] = back; }

/** what's told as the hero goes in or out (main.ts: the panels put away, co-op told) */
let told: (room: RoomId | null) => void = () => undefined;
export function onRoomChange(fn: (room: RoomId | null) => void): void { told = fn; }

/** The room the hero stands in, or null: the village. */
export const roomHere = (): RoomId | null => G.arena?.room ?? null;

/** A puff of dust and a glint as a door swings, at (x, z). */
function doorPuff(x: number, z: number): void {
  for (let i = 0; i < 14; i++) {
    particles.smoke.spawn({
      x: x + rand(-0.4, 0.4), y: rand(0.2, 1.6), z: z + rand(-0.4, 0.4), vx: rand(-0.3, 0.3), vy: rand(0.1, 0.5), vz: rand(-0.3, 0.3),
      life: rand(0.6, 1.1), size: rand(0.12, 0.3), sizeEnd: rand(0.4, 0.7), color: col(0x8a7a66, 0.25), colorEnd: col(0x5a4a3a, 0),
    });
  }
}

/** the top view's zoom inside a room (game's zoom: 1 the run's, the lobby 0.45): near enough that the room fills the
 *  screen, never out to where it stood small amid the black past its cut away walls (from play) */
export const ROOM_ZOOM = { least: 0.24, most: 0.36 };

/** where the camera over the shoulder starts in a room (m behind his shoulder): under `ENTER_IN`, so it comes in on
 *  his side of the front wall he came through. At the village's own 4.6 m it stood out past it, the room seen through
 *  that wall's ghost (from play: "have the cam zoom in so that you cant see through the back wall, you can if you want,
 *  but thats for the user to zoom out for") */
export const ROOM_BOOM = 1.6;

/** The hero put at `at`, facing `facing`, the camera behind him there at once. */
export function placeHero(at: Landing): void {
  const p = G.player;
  p.walkTo = null;
  // (the floor he's on is known by his height, which is read from the floor he's put on)
  setAloft(!!at.up);
  p.place(new Vec3(at.x, groundHeight(at.x, at.z), at.z), at.facing);
  faceCamera(at.facing);
  // (there at once: gliding from the other place, the camera swept through the room's walls)
  settleCamera(p.pos);
  // (and the camera itself moved there now: the frame moves it only after `updateRooms` has judged the walls by it, so
  // the first frame of a room left out or ghosted the walls by where it stood outside)
  updateCamera(0, p.pos, p.framedHeight(), p.obj.position.y);
}

/** offsets from a room's entry spot (`insideOf`) by guest slot (1..7), offset from `(0, 0)` so guests never stack
 *  on a host at the doorway or on each other, compact enough for every house and kept clear by `resolveWorld` */
const JOIN_SPOTS: readonly [number, number][] = [
  [-.85, .25], [.85, .25], [0, -.85], [-.85, -.75], [.85, -.75], [-.45, -1.65], [.45, -1.65],
];

/** A house entry deferred while the hall of heroes is open (e.g. a first-visit invitee picking a hero): applied once
 *  the hall closes (`enterPendingRoom`). */
let pendingJoin: { id: RoomId; slot: number; still: () => boolean } | null = null;

/** the most of a room's or a villager's build run in one task before a frame is painted (ms): the bar keeps moving,
 *  a piece (a section of a house, game/roomsAhead.ts `WHILE_HELD`) a slice at least. As the hold's own: at 16 the
 *  Homestead's door, let go before its build was done, held frames of 20 to 30 ms (#1506; 6.9 is a 144 Hz frame) */
const ROOM_SLICE_MS = 4;
/** and of a place built on the page itself (`House.later`: no worker makes any of it), its bar up the while: nothing
 *  moves in a held frame but the bar, so six times the slice takes a sixth of the frames (from the owner, of
 *  Highwarden: "its a bit slow to load from village"), as its hand-over's slices are (engine/ahead.ts). At 12 the keep's
 *  2.6 s of work was some 7 s of frames painted between, `lab rust --village --room castleKeep --cold` */
const PLACE_SLICE_MS = 25;
// In the ward, scenery uploads run alongside character building. Leave room in a frame for both.
const WARD_SLICE_MS = 5;
// Once everyone is seated, uploads can use both queues' combined allowance.
const KEEP_SLICE_MS = 2 * WARD_SLICE_MS;
const inCastle = (id: RoomId): boolean => id === 'castle' || id === 'castleKeep';
function sliceOf(id: RoomId): number {
  if (id === 'castle') return WARD_SLICE_MS;
  if (id === 'castleKeep') return KEEP_SLICE_MS;
  return HOUSES[id].later ? PLACE_SLICE_MS : ROOM_SLICE_MS;
}

// Let short pieces resume between paints. A full frame between every piece makes
// the time to enter scale with the cost of drawing the village behind the bar.
function castlePause(): () => Promise<void> {
  let last = perfClock.now();
  let watching = false;
  return async () => {
    // Message turns often already let Chrome draw. Wait for a frame only when
    // none actually ran, including during worker replies and upload fences.
    if (watching && perfClock.now() - last >= 12) {
      await painted();
      last = perfClock.now();
      return;
    }
    if (!watching) {
      watching = true;
      requestAnimationFrame(() => { last = perfClock.now(); watching = false; });
    }
    await new Promise<void>((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => {
        channel.port1.close();
        channel.port2.close();
        resolve();
      };
      channel.port2.postMessage(null);
    });
  };
}
/** the longest the bar waits for a room's pipelines (ms), as a warm-up's wait (core/shaders.ts) */
const ROOM_PIPELINES_MOST = 15000;
/** what a harness holds (`lab housebar --canary`): false keeps a house from telling the bar how far it is */
export const ROOM_BAR = { reports: true };
/** the bar's share as a house's room and folk are built, as its pipelines compile and before its room shows, and how
 *  long it glides there (ms): a guess at the build, which tells no count of its pieces; the compiles are counted */
const ROOM_BUILT = { share: 0.65, glideMs: 2000 };
const ROOM_COMPILED = { from: 0.75, to: 0.95 };
const ROOM_FULL = { glideMs: 150, held: 100 };
/** how long a room's opening goes on before its bar comes up (ms): one made ready within it is walked into with no bar.
 *  Brought up at once, the bar glided in and was held full 0.25 s at least, on top of the door's 0.9 s hold, for a room
 *  the hold had all but readied (from the owner: "I'm seeing each house's progress bar for 0.5-1sec... it should be
 *  instant after I finish holding", #1522) */
const ROOM_BAR_AFTER = 200;
/** each phase of a scene's last opening, by its scene (ms by `perfClock` from its start, each phase's end): for a
 *  harness (`lab ui --states roomsHeld`), which says where the time from the door to the room went */
export const OPENING_TIMED: Partial<Record<RoomId, { phase: string; at: number }[]>> = {};
/** the rooms whose folk are seated (kept as a room is let go: they're built once a page), and the scenes being
 *  readied now (by each scene's room, `sceneOf`) */
const seated = new Set<RoomId>();
type RoomUse = 'visit' | 'greeting';
/** What a room is readied for, `handed` called once its meshes are the engine's (its pipelines still compiling, off the
 *  page: the next room can be begun), and how long a frame works at it (ms). */
interface RoomOptions { use: RoomUse; handed?: () => void; sliceMs?: number }
const readying = new Map<RoomId, { use: RoomUse; promise: Promise<void> }>();
let castleBar = false;
export const castleBarUp = (): boolean => castleBar;

/**
 * House `id`'s scene readied to show, null where it is: its room built (game/roomsAhead.ts builds it as his hold on its
 * door goes, and this finishes what that left, in slices with a frame painted between), its folk seated the first time
 * (the library's scholar, Odo, Bertram), and the whole handed to the engine and its pipelines waited for. Under the
 * house's Opening bar where anything is left to build or hand over, else without one (a door held to its end readies
 * the room in its frames, a few more frames here at most). Built at the boot, every house's room was 155 MB of a
 * player's GPU (#1502), and its folk, each whole, two tasks of 2.7 and 4.1 s of a player's laptop's loading screen
 * (#838). What a villager shows only now and then (the back of the page the scholar turns, drawn back-faced) is handed
 * over here with the rest: met first by the engine's walk of the scene in play, it compiled as the hero walked the
 * village (`lab tutorial`).
 */
export function roomComing(id: RoomId, bar = true, report?: Progress,
  { use, handed, sliceMs = ROOM_SLICE_MS }: RoomOptions = { use: 'visit' }, enterWhileFull?: () => void): Promise<void> | null {
  const at = sceneOf(id);
  if (roomReady(at)) return null;
  const existing = readying.get(at);
  if (existing) {
    // A door opened during the tour still needs its scenery after the resident is ready.
    if (existing.use === 'greeting' && use === 'visit') {
      return existing.promise.then(() => roomComing(id, bar, report, { use, handed, sliceMs }, enterWhileFull) ?? undefined);
    }
    return existing.promise;
  }
  const from = perfClock.now();
  const phases: { phase: string; at: number }[] = [];
  OPENING_TIMED[at] = phases;
  const timed = (phase: string): void => {
    phases.push({ phase, at: perfClock.now() - from });
    markRoom(at, phase);
  };
  markRoom(at, 'its bar asked for');
  const build = async (progress: Progress): Promise<void> => {
    // The ward and keep can spend several seconds building after the hold. Advance as pieces finish,
    // leaving the last part of the build for the folk. Other rooms keep their timed glide.
    const measured = inCastle(at);
    let reported = -1;
    const report = (): void => {
      const share = roomBuildShare.get(at) ?? 0;
      if (share === reported) return;
      reported = share;
      progress(0.55 * share, 250);
    };
    if (measured) report();
    else progress(ROOM_BUILT.share, ROOM_BUILT.glideMs);
    const resume = measured ? castlePause() : painted;
    const pause = measured ? () => { report(); return resume(); } : painted;
    await sayingStep(SAYS.room, () => finishRoom(at, pause, measured ? sliceOf(at) : sliceMs));
    timed('built');
    if (measured) progress(ROOM_BUILT.share, 900);
    // The ward's people join as new children. Upload the finished scenery while their bodies are
    // assembled, then send just the additions. Ordinary houses can also add to existing subtrees.
    const destination = G.arena.roomOf(at);
    const { group, painting } = destination;
    const scenery = at === 'castle' && AHEAD.handOver ? new Set(group.children) : null;
    const upload = async () => {
      if (painting) await painting;
      // Resume the walk's listing alongside seating. List again after both
      // queues finish for people added under existing storeys.
      if (at === 'castleKeep' && !roomHanded(at)) await uploadKeep(resume, KEEP_SLICE_MS);
      if (scenery) await AHEAD.handOver?.(destination.arrivalUploads?.([...scenery]) ?? [...scenery], WARD_SLICE_MS, resume);
      if (scenery) timed('scenery uploaded');
    };
    const seating = sayingStep(SAYS.folk, async () => { for (const room of roomsOfScene(at)) await seatFolk(room, resume, measured ? sliceOf(room) : sliceMs); });
    await Promise.all([seating.then(() => timed('folk seated')), upload()]);
    // Indoor workers already have the decor, chess and portraits in flight.
    // Let the page start on it once the two outdoor queues no longer compete.
    if (at === 'castle') prepareKeep();
    progress(ROOM_COMPILED.from);
    const room = G.arena.roomOf(id);
    const resident = use === 'greeting' ? room.keeper?.() ?? room.odo?.() ?? room.folk?.() : null;
    if (resident) await AHEAD.handOver?.([resident.root]);
    else if (scenery) await AHEAD.handOver?.(group.children.filter((child) => !scenery.has(child)), WARD_SLICE_MS, resume);
    // The keep seats people under the upper storey as well as the root.
    // Send both floors together after seating, yielding between upload slices.
    else if (at === 'castleKeep') {
      await uploadKeep(resume, KEEP_SLICE_MS);
    }
    else await AHEAD.handOver?.([group]);
    timed('handed over');
    handed?.();
    // Both static scenery and the people now have their final positions.
    if (at === 'castle') {
      prepareWardWalks(destination, HERO_RADIUS, insideOf('castle'), HOUSES.castleKeep.back!);
    }
    await compiled(progress);
    timed('compiled');
    if (!resident) roomMadeReady(at);
  };
  // (held till its bar is down and he's in it, `withRoom`: no door of the village's is near the castle's rooms to hold
  // them by, and held only as it was readied, the ward and the keep were let go in the moment their full bar showed,
  // and all 45 MB of the keep handed over again in the first frame of it, `lab rust --room castleKeep`)
  roomOpening(at, true);
  // (its work begun at once, the bar told how far it is once it's up: the last share told before is told it then)
  const told: { to: Progress | null; share: number; glideMs?: number } = { to: null, share: 0 };
  const working = build((share, glideMs) => {
    told.share = share;
    told.glideMs = glideMs;
    report?.(share, glideMs);
    told.to?.(share, glideMs);
  });
  // (under the bar, shown full for a moment before the room: gone the moment its work was done, a short wait's bar was
  // never seen filled)
  const shown = async (progress: Progress): Promise<void> => {
    if (ROOM_BAR.reports) {
      told.to = progress;
      progress(told.share, inCastle(at) ? told.glideMs : undefined);
    }
    await working;
    if (!ROOM_BAR.reports) return;
    progress(1, ROOM_FULL.glideMs);
    const full = wait(ROOM_FULL.held);
    // Spend the existing full-bar interval on the first real poses, cull and
    // draw. Keep both the scene switch and bar dismissal on the timeline.
    if (at === 'castle' && enterWhileFull && !isCoop() && !G.paused) {
      enterWhileFull();
      if (G.arena.room === at) {
        const poses = G.arena.roomOf(at).firstStances?.();
        if (poses) await builtInSlices(poses, castlePause(), WARD_SLICE_MS);
        timed('first stances');
        castleBar = false;
        await painted();
      }
    }
    await full;
    timed('bar held full');
  };
  // (the bar up only for an opening that goes on past ROOM_BAR_AFTER)
  const barLater = async (): Promise<void> => {
    const inTime = await Promise.race([working.then(() => true), wait(ROOM_BAR_AFTER).then(() => false)]);
    if (inTime) timed('ready with no bar');
    else {
      if (inCastle(at)) castleBar = true;
      try { await readyingWhile(`Opening ${HOUSES[id].name}`, shown); }
      finally { if (inCastle(at)) castleBar = false; }
    }
  };
  const barred = bar && !(G.arena.roomIsBuilt(at) && roomHanded(at) && seatedAll(at));
  const coming = (barred ? barLater() : working).finally(() => {
    readying.delete(at);
    roomOpening(at, false);
  });
  readying.set(at, { use, promise: coming });
  return coming;
}

/** Whether a house's room is being made ready to go in now, its bar up or not yet (a harness: a door held is opening,
 *  not shut, through the moment before its bar comes, `ROOM_BAR_AFTER`). */
export const roomOpeningNow = (): boolean => readying.size > 0;

/** A promise kept after `ms`. */
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Room `id`'s folk seated, the first time its scene is readied (its room built: they stand in it). */
async function seatFolk(id: RoomId, pause: () => Promise<void>, sliceMs: number): Promise<void> {
  const room = G.arena.roomOf(id);
  if (!room.seatFolk || seated.has(id)) return;
  // (a house of two rooms is one scene, which both its rooms name: its folk are its rooms' own, seated once)
  seated.add(id);
  // (what a walk or a hold began of its seating taken up: game/roomsAhead.ts)
  await builtInSlices(atHeroDetail(folkOf(id), levelDetail()), pause, sceneOf(id) === 'castleKeep' ? WARD_SLICE_MS : sliceMs);
}

/** Whether every room of house `id`'s scene that has folk has them seated. */
const seatedAll = (id: RoomId): boolean =>
  roomsOfScene(id).every((room) => !G.arena.rooms[room]?.seatFolk || seated.has(room));

/** Seated residents survive the release of their room's meshes. Wait for any
 *  opening in progress, since seatFolk marks its work before its first yield. */
export function residentsReady(id: RoomId): boolean {
  return seated.has(id) && !readying.has(sceneOf(id));
}

/** The pipelines compiling waited for, the bar told how many of them are done. */
async function compiled(progress: Progress): Promise<void> {
  const { from, to } = ROOM_COMPILED;
  await sayingStep(SAYS.shaders, () =>
    pipelinesReady(ROOM_PIPELINES_MOST, (share) => progress(from + (to - from) * share)));
}

/** House `id` couldn't be readied: said over him where he stands. Its builder may be a chunk of an older build than the
 *  host serves now (a page left open across a deploy): the page is loaded anew then, but never offline, nor in a party,
 *  which a reload would leave. */
function cannotOpen(id: RoomId, error: unknown): void {
  const missing = isMissingChunk(error);
  // (an error on the console is offered to him as a fault of the game's to report: a lost connection is none)
  const say = missing ? console.warn : console.error;
  say(`${HOUSES[id].name} couldn't be opened:`, error);
  if (missing && navigator.onLine && !isCoop() && reloadForMissingChunk(error)) return;
  const { x, z } = G.player.pos;
  const why = missing ? "can't be reached: check your connection" : "can't be opened just now";
  floatText(x, 2.6, z, `${HOUSES[id].name} ${why}`, 'info', '#e8c27a');
}

/** `go` once house `id`'s scene is ready to show (`roomComing`) and the Homestead's owned furniture built: at once
 *  where they are. What the door's hold didn't build of the furniture is built under a bar of its own. */
function withRoom(id: RoomId, go: () => void): void {
  let entered = false;
  const household = G.arena.readyHousehold(id);
  const furnished = (): void => {
    if (entered) return;
    entered = true;
    const left = furnitureLeft(id, painted);
    if (left || household) void readyingWhile(`Opening ${HOUSES[id].name}`, async () => {
      await Promise.all([left, household]);
    }).then(go);
    else go();
  };
  const coming = roomComing(id, true, undefined, { use: 'visit' }, furnished);
  if (coming) void coming.then(furnished, (error: unknown) => cannotOpen(id, error));
  else furnished();
}

/** Every house's room built and readied, its folk seated, no bar, and every room kept (the lab's boot, which readies
 *  everything at once: its commands walk in and read a room or a villager in the same task, from anywhere; a room
 *  built only as it's first needed, the Guardian's Deep, among them: `lab houses` walks into every room), but
 *  Highwarden's two (`LAB_READIES`); `only` those rooms alone (a lab check that reads one house's room and nothing of
 *  the others'). */
export function readyEveryRoom(only: readonly RoomId[] = LAB_READIES): Promise<void> {
  pinRooms(true);
  const scenes = [...new Set(only.map(sceneOf))];
  return Promise.all(scenes.map((id) => roomComing(id, false))).then(() => undefined);
}

/** Whether every house's room is ready (the lab's boot waits for it with every need). */
export const everyRoomReady = (only: readonly RoomId[] = LAB_READIES): boolean => only.every(roomReady);
/** `readyEveryRoom` and `everyRoomReady` by their old names, which the lab's page code calls on main's side of an
 *  A/B too (tools/lab/page/pipelinesFolk.ts) */
export const seatEveryFolk = readyEveryRoom;
export const everyFolkSeated = everyRoomReady;

/** Put the hero inside room `id` immediately (`rooms` must already be warm), in by its door from the village (a room
 *  within another's, by the doorway from that one: a partner joining him there, a harness), or where the door he took
 *  leads (`comes`). `slot`: party slot (0 for solo entry). */
function goIntoRoom(id: RoomId, slot = 0, comes?: Landing): void {
  // (a place switched off while its room was being made ready: he stays where he is)
  if (G.mode !== 'menu' || roomHere() === id || !offered(HOUSES[id])) return;
  markRoom(sceneOf(id), 'shown');
  const from = roomHere();
  const at: Landing = comes ? { ...comes } : insideOf(id);
  // (already in its house: only stood in that room of it, as the scene stands)
  if (sameScene(roomHere(), id)) {
    placeHero(at);
    G.arena.showRoom(id);
    return;
  }
  leaveTheVillageBehind();
  cameByStair(comes ? from : null);
  G.arena.showRoom(id);
  showFoes(false);
  // (what each of its rooms shows written as he comes into the house: its rooms are one scene, seen through the doorway)
  const rooms = roomsOfScene(id);
  if (rooms.includes('records')) {
    writeRecords();
    const displayed = [...(visitedHome()?.pieces ?? arrangementOf(G.profile)).values()];
    circletOnShow(displayed.includes('circlet'));
    medallionOnShow(displayed.includes('medallion'));
  }
  if (rooms.includes('home')) writeHome();
  // (his zoom reset as he comes into a house, each view's: from above the village's own, held to the room's range,
  // a house's own where it has one: the Trials' chamber is wider)
  holdZoom({ ...(HOUSES[id].zoom ?? ROOM_ZOOM), boom: ROOM_BOOM });
  setZoom(HOUSES[id].zoom?.start ?? CAMERA.lobbyZoom);
  if (slot > 0) {
    const [ox, oz] = JOIN_SPOTS[(slot - 1) % JOIN_SPOTS.length];
    const pos = { x: at.x + ox, z: at.z + oz };
    resolveWorld(pos, HERO_RADIUS);
    at.x = pos.x;
    at.z = pos.z;
  }
  placeHero(at);
  // (the dust where he came in by, the door's inside or the way he came down: a doorway has none)
  const by = HOUSES[id].out?.at;
  if (!HOUSES[id].within && !comes) doorPuff(by?.[0] ?? 0, by?.[1] ?? at.z + ENTER_IN - 0.4);
  told(roomHere());
  emit('roomEntered', id, from);
}

/** The hero put in room `id` now, where a hero coming in stands (`insideOf`), from the village or another room: no
 *  lock asked and no warm-up waited for (the Trial's way between the stone chamber and the Guardian's Deep, whose
 *  readying is its own: game/trialRise.ts). */
export function intoRoomNow(id: RoomId): void {
  goIntoRoom(id);
}

/** whether a harness keeps what the village has going as a room is shown, as it was */
let villageKept = false;

/** For a harness (tools/lab): what the village has going kept as a room is shown, as it was (a canary's). */
export function holdVillageKept(kept: boolean): void {
  villageKept = kept;
}

/** What the village has going let go as a room is shown in its stead, as the hall of heroes' opening does: the room
 *  stands at the world's middle and the training yard is a few metres off it, so a skill left going there (a partner's
 *  held channel or a draw, whose end never comes while he's away, or his own) drew its projectiles, beams, ground marks,
 *  particles, lights and numbers over the room's frame, and its hum played on (from play, "make sure you cant see any
 *  casts while inside the village houses"; `lab coop --scenarios houses`). A partner out in the village is away while
 *  he's inside (`syncAway` in net/session.ts), so nothing he casts there is played here after. */
function leaveTheVillageBehind(): void {
  if (villageKept) return;
  for (const p of G.players) p.standDown();
  clearProjectiles();
  clearEffects();
  releaseFlashes();
  particles.clear();
  clearFloaters();
}

/** where he stood as he asked to go in: the room he was in and his place */
interface AskedFrom { room: RoomId | null; x: number; z: number }
/** how far (m) he may have moved from where he asked to go in by the time its room is ready, and still go in */
const ASKED_MOVED_MOST = 2;

/** Where he stands now, as a way in is asked for. */
const askedNow = (): AskedFrom => ({ room: roomHere(), x: G.player.pos.x, z: G.player.pos.z });

/** Whether he still stands where he asked to go in (`asked`), in the lobby: a way in waited for (the rooms' warm-up,
 *  its room's build) is taken only so. Taken whenever it was ready, a door held on a cold boot put him in its room
 *  seconds after he'd been in it, left and walked to another (`lab ui --states roomsHeld --cold`, #1522). */
const stillAsked = (asked: AskedFrom): boolean => G.mode === 'menu' && roomHere() === asked.room
  && Math.hypot(G.player.pos.x - asked.x, G.player.pos.z - asked.z) <= ASKED_MOVED_MOST;

const enterWarm = whenWarm<[RoomId, string, AskedFrom, Landing?]>(['rooms'], (id, owner, asked, comes): void => {
  pendingJoin = null;
  if (!stillAsked(asked)) return;
  withRoom(id, () => {
    if (!stillAsked(asked)) return;
    if (owner && (id !== 'records' || !invitations.has(owner) || roomHere() || G.mode !== 'menu')) return;
    if (!roomHere()) visitHome(owner);
    goIntoRoom(id, owner ? invitations.get(owner)!.entry : 0, comes);
  });
}, (id: RoomId) => `Opening ${HOUSES[id].name}`);

/** where a party stands at the war table, slot by slot, either side of its middle (m apart) */
const AT_TABLE_APART = 0.9;

/** The hero back at the Homestead's war table, his partners beside him by slot: a battle begun there and left
 *  (main.ts `enterMenu`; #995, from play: "place war table at house -- Homestead"). */
export const backToWarTable = whenWarm(['rooms'], (slot: number): void => {
  withRoom('records', () => {
    if (G.mode !== 'menu') return;
    goIntoRoom('records');
    const o = HOUSE_OBJECTS.find((x) => x.id === 'warTable');
    if (roomHere() !== 'records' || !o?.stand) return;
    const facing = Math.atan2(o.at[0] - o.stand[0], o.at[1] - o.stand[1]);
    const aside = G.players.length > 1 ? (slot - (G.players.length - 1) / 2) * AT_TABLE_APART : 0;
    const at = { x: o.stand[0] + Math.cos(facing) * aside, z: o.stand[1] - Math.sin(facing) * aside };
    resolveWorld(at, HERO_RADIUS);
    placeHero({ ...at, facing });
  });
}, () => `Opening ${HOUSES.records.name}`);

/** The hero into house `id`'s room (its programs warmed first, under the loading bar if they aren't yet); a way in
 *  still shut (`lockRoom`) says so over him, and nothing opens. */
export function enterRoom(id: RoomId, owner = '', comes?: Landing): void {
  const shut = locks[id]?.();
  if (shut) {
    if (shut !== LOCK_HANDLED) floatText(G.player.pos.x, 2.6, G.player.pos.z, shut, 'info', '#e8c27a');
    return;
  }
  enterWarm(id, owner, askedNow(), comes);
}

const enterJoined = whenWarm(['rooms'], (id: RoomId, slot: number, still: () => boolean): void => {
  withRoom(id, () => {
    if (!still() || G.mode !== 'menu') return;
    if (G.arena.hallShown) { pendingJoin = { id, slot, still }; return; }
    pendingJoin = null;
    goIntoRoom(id, slot);
  });
}, (id: RoomId) => `Opening ${HOUSES[id].name}`);

/**
 * A guest welcomed into a party whose host stands in house `id` (null: outside in the village): put in the same place
 * so the party starts together (the entire village is already loaded and warmed at boot, so leaving the house after
 * does not lag). Already in that house, stay where they stand; in another or outside, enter once `rooms` is warm (or
 * once the hall of heroes closes if it's up). `still`: whether the guest is still in the same party.
 */
export function joinInRoom(id: RoomId | null, slot: number, still: () => boolean): void {
  pendingJoin = null;
  if (G.mode !== 'menu') return;
  if (id) {
    if (sameScene(roomHere(), id)) return;
    if (G.arena.hallShown) { pendingJoin = { id, slot, still }; return; }
    enterJoined(id, slot, still);
    return;
  }
  if (roomHere()) leaveRoom(true, true);
  G.player.walkTo = null;
  G.player.place(G.player.spawn, G.player.facing);
  // (always: out of a place the party's host has off he's before its door already, no longer in it)
  settleCamera(G.player.pos);
}

/** Drop any deferred party house entry (leaving the room or starting a run). */
export function clearPendingRoom(): void { pendingJoin = null; }

/** If a guest joined a host inside a house while the hall of heroes was open, enter it now that the hall closed. */
export function enterPendingRoom(): void {
  const next = pendingJoin;
  pendingJoin = null;
  if (!next || !next.still() || G.mode !== 'menu' || G.arena.hallShown) return;
  enterJoined(next.id, next.slot, next.still);
}

/** The hero out of the room he's in, before its cottage's door (`quiet`: nothing placed, a run's start or party spawn
 *  places him; `giveBackZoom`: restore the outside zoom held when entering, true unless a run sets its own). */
export function leaveRoom(quiet = false, giveBackZoom = !quiet): void {
  const id = roomHere();
  if (!id) return;
  // (a room reached from another goes back into it by its way out, as its owner has it: never out to the village)
  const back = HOUSES[id].from ? backs[id] : undefined;
  if (back && !quiet) { back(); return; }
  const { from, back: outAt } = HOUSES[id];
  if (from && outAt && !quiet) {
    // (that room was kept while he was in this one, `keptHeld` in roomsAhead.ts: shown at once)
    withRoom(from, () => {
      if (roomHere() !== id) return;
      goIntoRoom(from);
      // (by a stair between the keep's floors, as by its others: the ward's keep door lets the keep go as he walks off)
      if (HOUSES[from].from) cameByStair(id);
      placeHero(outAt);
    });
    return;
  }
  visitHome('');
  G.arena.showRoom(null);
  emit('roomLeft', id, quiet);
  showFoes(true);
  // (his own zoom given back as it was, but as a run takes him out: it sets its own)
  holdZoom(null, giveBackZoom);
  if (!quiet) {
    const out = outsideOf(id);
    placeHero(out);
    doorPuff(out.x - Math.sin(out.facing) * 0.9, out.z - Math.cos(out.facing) * 0.9);
  }
  told(null);
}

/** The hero back in the village, before its way in, if he stands in a place that's just been switched off, at once and
 *  from any room of it (from the owner: "if player is in the castle, and they disable it... they should be teleported
 *  back to village"). */
function outOfWhatIsOff(): void {
  const id = roomHere();
  if (!id || offered(HOUSES[id])) return;
  leaveRoom(true, true);
  placeHero(outsideOf(id));
  // (from the pause menu no frame steps till he resumes, and the minimap beside it named the place he'd left)
  updateVillageMinimap(0, true);
}
onBetaChange(outOfWhatIsOff);

/** The lobby's foes (the yard's dummies) shown, or hidden while he's in a room: they stand in the village's frame, which
 *  the room's floor lies over. */
function showFoes(on: boolean): void {
  // (by its dissolve: a foe drawn in its kind's crowd is drawn whatever its own meshes' visibility, and a dissolved
  // one casts no shadow)
  for (const e of G.enemies) {
    // (the trial's foes stand in the chamber itself: game/trialFight.ts)
    if (trialFoe(e)) continue;
    e.obj.visible = on;
    e.model.kit.u.uDissolve.value = on ? 0 : 1;
  }
}

const _eye = new Vec3();
/** For a harness (tools/lab `trialzoom --same`'s canary): a room cut from above from the camera's own eye, as it was,
 *  so the wheel changed what's cut; or from the top view's farthest (`topEyeFarthest`). */
export const ROOM_CUT = { fromCamera: false };
/** The room's frame: the walls the camera stands outside of left out; out of it if the lobby's gone from under him;
 *  the room of a house of two he's in as his side of the wall between them says (one scene: nothing moves). */
export function updateRooms(): void {
  const id = roomHere();
  if (!id) return;
  if (G.mode !== 'menu') { leaveRoom(true); return; }
  const now = roomOfScene(id, G.player.pos.z);
  // (nothing told: it's one place, its panels left as they are; a partner reads his room off his state, StateMsg.rm)
  if (now !== id) G.arena.showRoom(now);
  // (every frame: the dummies' own update shows them again)
  showFoes(false);
  const room = G.arena.roomOf(now);
  // (from above, cut as from the top view's farthest zoom: the wheel brings the eye nearer, never changes what's cut)
  // (a talk's camera flies down into the room: the walls and the ceiling back as it comes inside them)
  // Furnish cuts from its own camera on each orbit, resize and floor change (arrange/plan.ts).
  if (!room.arranging) {
    const above = viewMode() === 'top', fromAbove = above && !ROOM_CUT.fromCamera && !talkFilmed();
    room.cutAway(fromAbove ? topEyeFarthest(_eye) : G.camera.getWorldPosition(_eye), !(fromAbove || (above && talkFilmed())));
  }
  if (room === G.arena.rooms.home) {
    updateDisplays(() => visitedHome()?.exhibits ?? ownExhibits());
    showHomeFloor(room.arranging ? loftInView() : upperSeen());
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// The house of records' boards

/** seconds as h:mm:ss or m:ss */
function clock(s: number): string {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` : `${m}:${String(sec).padStart(2, '0')}`;
}
const num = (n: number): string => Math.round(n).toLocaleString('en-US');

/** Every hero of the save slot in play as stored (the one played from the game: his records are the freshest). */
function heroesOfSlot(): { id: string; p: Profile }[] {
  return CLASS_IDS.flatMap((id) => {
    const p = id === G.profile.classId ? G.profile : peekProfile(id, saveSlot());
    return p ? [{ id, p }] : [];
  });
}

/** The skill named by its `impl` in class `classId`'s data, or the impl itself. */
function skillName(classId: string, impl: string): string {
  return CLASSES[classId].skills.find((s) => s.impl === impl)?.name ?? impl;
}

/** What the house of records shows for the save slot in play and the hero played. */
export function recordsShown(): RecordsShown {
  return visitedHome()?.records ?? ownRecords();
}

export function ownRecords(): RecordsShown {
  const heroes = heroesOfSlot(), p = G.profile, r = p.records, c = chronicleForDisplay(p);
  const name = CLASSES[p.classId].name;
  const bests: Board = {
    title: 'Best Waves Banked',
    rows: heroes.flatMap(({ id, p: h }) => BIOME_IDS.map((b) => [`${CLASSES[id].name} · ${BIOMES[b].title}`, String(h.records.bestBanked[b] ?? '—')] as const)),
  };
  const fav = favouriteSkill(c);
  const feats: Board = {
    title: `Feats of the ${name}`,
    rows: [
      ['Longest run', c.longestRun ? clock(c.longestRun) : '—'],
      ['Most waves in one run', c.mostWaves ? String(c.mostWaves) : '—'],
      ['Most foes in one run', c.mostKills ? num(c.mostKills) : '—'],
      ['Most damage in one run', c.mostDealt ? num(c.mostDealt) : '—'],
      ['Favourite skill', fav ? skillName(p.classId, fav.impl) : '—'],
      ['Times cast', fav ? num(fav.casts) : '—'],
      ['Falls', String(c.deaths)],
      ['Partners raised', String(c.revives)],
      ['Runs with a party', String(c.coopRuns)],
    ],
  };
  const slain = slainBy(heroes);
  const left: Board = {
    title: 'Runs & Spoils',
    rows: [
      ['Runs begun', num(r.runs)],
      ['Runs banked', num(c.banks)],
      ['Best score', num(r.bestScore)],
      ['Foes slain', num(r.kills ?? 0)],
      ['Time in battle', clock(r.time ?? 0)],
      ['Items banked', num(r.banked)],
      ...RARITIES.map((x) => [`· ${x.name}`, num(c.bankedBy[x.id] ?? 0)] as const),
    ],
  };
  // (every boss a battleground can bring, its ladder's and its exceptions', a pair under its first by its pair's name)
  const bosses = [...new Set([...BIOME_IDS.flatMap((b) => bossesOf(b)), ...(Object.keys(TROPHIES) as EnemyId[])])]
    .filter((b) => rungBoss(b) === b);
  const right: Board = {
    title: 'Bosses Slain',
    rows: [
      ...bosses.map((b) => [ENEMIES[b]?.pair ?? ENEMIES[b]?.name ?? b, String(slain[b] ?? 0)] as const),
      ['By this hero', String(Object.values(c.bosses).reduce((a, n) => a + n, 0))],
      ['Damage over all runs', num(c.dealt)],
      ['Heroes of this slot', String(heroes.length)],
    ],
  };
  return { bests, feats, left, right, slain };
}

/** How often each boss fell to any hero of the slot (the trophies are the slot's, its records hall the heroes'). */
function slainBy(heroes: { p: Profile }[]): Partial<Record<EnemyId, number>> {
  const slain: Partial<Record<EnemyId, number>> = {};
  for (const { p } of heroes) {
    for (const [boss, n] of Object.entries(p.records.chronicle?.bosses ?? {})) {
      slain[boss as EnemyId] = (slain[boss as EnemyId] ?? 0) + n;
    }
  }
  return slain;
}

/** what the house of records is shown of the records, as they are but where the developer mode's link shows more
 *  (src/dev/trophiesLink.ts: every trophy) */
let recordsSeen = (records: RecordsShown): RecordsShown => records;
/** What the house of records is shown of the records seen through `by` (the developer mode's alone). */
export function seeRecordsBy(by: (records: RecordsShown) => RecordsShown): void { recordsSeen = by; }

/** The house of records' boards and trophies written afresh (nothing while it isn't built: written as he comes in). */
export function writeRecords(): void {
  G.arena.rooms.records?.showRecords?.(recordsSeen(recordsShown()));
}

/** Furniture and its displays must cut away together, including the last
 *  frame of a floor change after the camera has moved. */
export function showHomeFloor(upper: boolean): void {
  showDeckPieces(upper);
  for (const p of homeDecor()) {
    const id = p.shown && p.spot && support(p.spot);
    if (id) p.piece.visible = furnitureNode(id).visible;
  }
}

/** The player's house shown as the save slot has it: its curios as arranged (world/homeDecor.ts). */
export function writeHome(draft?: import('../furniture/data/furniture').Layout): void {
  const owner = visitedHome();
  const home = G.arena.rooms.home;
  if (!home) return;
  showFurniture(home, owner?.layout ?? draft ?? furnitureOf(G.profile));
  showHomeDecor(owner?.pieces ?? arrangementOf(G.profile), true, owner?.turns ?? turnsOf(G.profile));
}
