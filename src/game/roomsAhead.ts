// The houses' rooms built as the hero holds a door to go in, and let go once he has left and walked off (#1502; from
// the owner: "we def should not load all interiors at boot, thats dumb", "we should only load when player starts
// holding the E button to enter, it takes about 1sec, thats our time to load everything, we also have a loading
// bar"). Built at boot, every house's room was 155 MB of geometry on a player's GPU (the Homestead 68, the stone
// chamber 35, Odo's shop 23, the library 16, the tavern 13), whether he ever walked in. A door's hold (E, the touch
// Use button or a held click: `holdAt` in game/village.ts, `HOLD_TO_USE`) builds its house's scene a few pieces a
// frame and hands its meshes to the engine (`roomWhileHeld`); what the hold didn't is done under the house's Opening
// bar (`finishRoom`, game/rooms.ts). Let go, a room keeps its JavaScript (its folk, what they do, the hooks its build
// set: it's never built twice) and gives up its geometry on the GPU, handed over again at the next hold.
import { G } from '../state';
import { houseDoor, HOUSES, ROOM_IDS, roomsOfScene, sameScene, sceneOf, type RoomId } from '../data/houses';
import { BackSide, LitMaterial, Mesh, plane, type Node } from '../engine/api/index.ts';
import { AHEAD, PIPELINES } from '../engine/pipelinesAside';
import { placeLife } from '../net/placeLife';
import { betaOn, offered } from '../core/betaFeatures';
import { partnersInHouses } from '../net/session';
import { lettered } from '../core/lettered';
import { perfClock } from '../core/perfClock';
import { seeThrough } from '../core/seeThrough';
import { beginApart, letGoApart, readyRoomWorker } from '../world/roomWorker';
import { beginAhead } from '../world/roomFinish';
import { roomBuildShare } from '../world/roomMarks';
import { letFurnitureGo } from '../furniture/game/furnitureAhead';

/**
 * What a room draws with that the village never does, as samples the lobby's warm-up hands over (game/warmup.ts): the
 * pipelines the rooms ask for that no other place does, asked for under the loading screen. A lettered lit face, ghosted and
 * drawn back-faced (the back of the page the library's scholar turns: lettered, drawn sharp too): in the scene from the boot, the rooms had the
 * engine's walk ask for it there; built at the door, it was first asked for in play (a report from play, HDCG-Q0M7;
 * `lab ui --states roomsHeld` names each house's).
 */
export function roomSamples(): Node[] {
  // (as the page's back is made: the book's print, ghosted as the room's built things are (world/roomGhosts.ts), cloned
  // by the scholar seated after and turned back-faced)
  const material = seeThrough(lettered(new LitMaterial({ color: 0xffffff })), 'built');
  material.side = BackSide;
  const back = new Mesh(plane(0.1, 0.1), material);
  back.name = 'back-faced';
  return [back];
}

/** A harness's switches (`lab ui --states roomsAhead --canary`): a hold that builds nothing (`on` off, all left for
 *  the bar), rooms built wherever he stands (`anywhere`, as at boot before), none let go (`letsGo` off), a place let go
 *  though its door is held (`keepsHeld` off), and what the hold left built whole in one task under the bar (`whole`). */
export const ROOMS_AHEAD = { on: true, anywhere: false, letsGo: true, keepsHeld: true, whole: false };

/** what a held door builds a frame (ms by `perfClock`, pieces): pieces till 4 ms have gone, of a 144 Hz frame's 6.9.
 *  A room built in its worker comes to the page in slices of 3 ms or so (#1506, roomPack/unpack.ts), a frame each
 *  made it wait 30 frames for nothing; one still built on the page builds a section of its house a piece (its bar,
 *  its hearth...: `yield` between them in world/houses/), one a frame as ever, as any piece ends the frame past 4 ms */
export const WHILE_HELD = { ms: 4, most: Infinity };
// Spend part of the approach on the detached ward. Direct holds only dispatch workers.
const WALK_TO_WARD = { ms: 4, most: Infinity };
/** what's built a frame of a room a partner stands in, behind the lobby (its keeper serves him: the host's game
 *  simulates him) */
const FOR_PARTNER = { ms: 0, most: 1 };
/** how long a frame hands a room's meshes to the engine, and seats its folk (ms by `perfClock`, each), at the least:
 *  a hold gives each its own budget's (`WHILE_HELD`), as he stands still, its ring filling, once the room is built.
 *  At 2 ms each, the library's Hollis was seated 0.19 s and the Homestead handed over 0.27 s past the hold (#1522) */
const HANDING_MS = 2;
/** how far from each of its doors he walks (m) before a house's room is let go */
export const LET_GO_FAR = 10;

/** A room prepared for a camera cut must stay on the GPU until the shot ends. */
let reserved: RoomId | null = null;
export function reserveCameraRoom(id: RoomId | null): void { reserved = id && sceneOf(id); }

/** each scene's meshes (by its scene's room, `sceneOf`) and how many of them were handed over since it was held;
 *  `stale` once its folk have seated something, listed again (`listed`) at the next hand-over */
interface Handing {
  meshes: Mesh[];
  handed: number;
  listed: Set<Mesh>;
  stale: boolean;
  listing?: Node[];
}
const handing = new Map<RoomId, Handing>();
/** the scenes made ready since they were last held: built, handed over, their folk seated and pipelines compiled
 *  (game/rooms.ts `roomComing`) */
const ready = new Set<RoomId>();
/** the scenes a harness keeps (the lab's boot readies every room and reads them anywhere: `pinRooms`) */
let pinned = false;
/** the scenes opening under their bar now, never let go meanwhile */
const opening = new Set<RoomId>();
/** the scene of the house he walks to now to go in (`roomWhileGoing`), never let go meanwhile */
let goingInto: RoomId | null = null;
/** the scene whose door he holds, till the frame's letting go has passed it over (`roomWhileHeld`). Only the village's doors
 *  hold a place by his being near (`nearDoors`): on Highwarden's stairs each frame of a hold handed the whole place over and the
 *  same frame let it go, 2.9 GB of a place of 45 MB, and the hold's time was lost (`lab castlestairs`) */
let heldInto: RoomId | null = null;

/** Keep optional battle compilation out of the castle's build and upload. Holding E may
 *  have no walk, and a cancelled hold must let compilation resume on its own. */
let castleHeldUntil = 0;
let keepHeldUntil = 0;
export const buildingWard = (): boolean => opening.has('castle') || opening.has('castleKeep') ||
  G.arena?.room === 'castle' ||
  (!ready.has('castle') && (goingInto === 'castle' || perfClock.now() < castleHeldUntil));

/** a generator seating a room's folk (`Room.seatFolk`) */
type FolkSteps = Generator<void | PromiseLike<unknown>, void, undefined>;
/** a room's folk being seated: one seating a room, stepped as a walk or a hold goes (`seatSome`) and finished under
 *  its bar (`folkOf`, game/rooms.ts `seatFolk`): two of them would seat two of him */
interface Seating { steps: FolkSteps; waiting: PromiseLike<unknown> | null; done: boolean }
const seatings = new Map<RoomId, Seating>();

/** Room `id`'s seating, begun as it's first asked for; none where its room isn't built or has no folk. */
function seatingOf(id: RoomId): Seating | null {
  const had = seatings.get(id);
  if (had) return had;
  const room = G.arena.rooms[id];
  if (!room?.seatFolk) return null;
  const seating: Seating = { steps: room.seatFolk(pinned), waiting: null, done: false };
  seatings.set(id, seating);
  return seating;
}

/** Room `id`'s folk seated for `ms` more, never past a step that waits on a promise till it's kept: whether a step
 *  was taken (what it seated may be meshes the hand-over hasn't listed). */
function seatSome(id: RoomId, ms: number): boolean {
  const seating = seatingOf(id);
  if (!seating || seating.done || seating.waiting) return false;
  const from = perfClock.now();
  while (perfClock.now() - from < ms) {
    const step = seating.steps.next();
    if (step.done) {
      seating.done = true;
      return true;
    }
    if (step.value) {
      const wait = step.value;
      seating.waiting = wait;
      void Promise.resolve(wait).then(() => { if (seating.waiting === wait) seating.waiting = null; });
      return true;
    }
  }
  return true;
}

/** What's left of room `id`'s folk's seating, as steps (under its bar, game/rooms.ts): the one a walk or a hold
 *  began, taken up where it stood. */
export function* folkOf(id: RoomId): FolkSteps {
  const seating = seatingOf(id);
  if (!seating) return;
  while (!seating.done) {
    if (seating.waiting) {
      yield seating.waiting;
      seating.waiting = null;
      continue;
    }
    const step = seating.steps.next();
    if (step.done) seating.done = true;
    else yield step.value;
  }
}

/** each frame of a door's hold and what it built (ms by `perfClock`, pieces built, meshes handed): a harness's read */
export const HELD_FRAMES: { into: RoomId; built: number; handed: number }[] = [];
/** House `id`'s scene's meshes handed to the engine for `ms` more: whether all of them are. */
function handSome(at: RoomId, ms: number): boolean {
  const from = perfClock.now();
  const room = G.arena.rooms[at];
  if (!room) return false;
  let state = handing.get(at);
  if (!state) {
    state = { meshes: [], handed: 0, listed: new Set(), stale: true };
    handing.set(at, state);
  }
  // (and what was seated since it was listed: the Homestead's bust, seated after its room was listed, was 16 meshes,
  // 5 materials and a map met by the engine in one frame, 26 to 28 ms of its records on the 4080, `lab walkup`)
  // The castle adds dozens of bodies. List the scenery once, then collect
  // additions after seating instead of walking every subtree for each body.
  const castle = at === 'castle' || at === 'castleKeep';
  if (!state.listing && state.stale && (!state.meshes.length || !castle || seatings.get(at)?.done)) {
    const roots = room.arrivalUploads?.([...room.group.children]) ?? [room.group];
    state.listing = roots.slice().reverse();
    // Seating may attach more meshes during the walk. Mark the listing
    // current at its start so a later addition still triggers a final pass.
    state.stale = false;
  }
  if (state.listing) {
    const stack = state.listing;
    let count = 0;
    while (stack.length) {
      const part = stack.pop()!;
      if ((part as Mesh).isMesh && !state.listed.has(part as Mesh)) {
        state.listed.add(part as Mesh);
        state.meshes.push(part as Mesh);
      }
      for (let i = part.children.length - 1; i >= 0; i--) stack.push(part.children[i]);
      if (++count % 128 === 0 && castle && perfClock.now() - from >= ms) return false;
    }
    state.listing = undefined;
    if (state.stale && seatings.get(at)?.done) return false;
  }
  while (state.handed < state.meshes.length && perfClock.now() - from < ms) {
    AHEAD.prepare?.([state.meshes[state.handed]]);
    state.handed++;
  }
  return state.handed >= state.meshes.length;
}

/** House `id`'s scene's next pieces built within `budget`, then, once it's built, held and a lot of its meshes handed
 *  over and its folk seated, each its own `budget` (a hold's, to be done within it), or the three sharing it
 *  (`shared`: a house loaded near its door, in what a frame leaves): the pieces built and meshes handed this call. */
function stepRoom(id: RoomId, budget: { ms: number; most: number }): StepDone {
  const at = sceneOf(id);
  const from = perfClock.now();
  const build = G.arena.roomBuild(at);
  if (build) {
    const before = build.pieces;
    build.step(budget);
    const parts = { build: perfClock.now() - from, hold: 0, hand: 0, seat: 0 };
    return { built: build.pieces - before, handed: 0, parts };
  }
  G.arena.holdRoom(at);
  const held = perfClock.now();
  const before = handing.get(at)?.handed ?? 0;
  // (its folk seated beside the hand-over, each its share of the frame: seated once all was handed over, the
  // library's Hollis was 0.23 to 0.38 s and the Homestead's hand-over 0.15 s past a door's hold, under its bar: #1522)
  const ms = at === 'castleKeep' && budget.ms > 0 ? budget.ms : Math.max(HANDING_MS, budget.ms);
  const sharing = at === 'castleKeep' && !seatings.get(at)?.done;
  if (!G.arena.rooms[at]?.painting) handSome(at, sharing ? ms / 2 : ms);
  const handed = perfClock.now();
  let seated = false;
  const seatMs = at === 'castleKeep' ? Math.max(0, ms - (handed - held)) : ms;
  if (seatMs > 0) for (const room of roomsOfScene(at)) seated = seatSome(room, seatMs) || seated;
  const state = handing.get(at);
  if (seated && state) state.stale = true;
  if (at === 'castleKeep') rememberKeepReady();
  const parts = { build: 0, hold: held - from, hand: handed - held, seat: perfClock.now() - handed };
  return { built: 0, handed: (handing.get(at)?.handed ?? 0) - before, parts };
}

/** What a step of a room's opening did: the pieces it built, the meshes it handed over, and its time by its part
 *  (ms): its build's pieces (its worker's answer unpacked among them), its scene put in the world's, the hand-over,
 *  its folk seated. */
interface StepDone {
  built: number;
  handed: number;
  parts: { build: number; hold: number; hand: number; seat: number };
}

/** how near a house's door (m) a worker is readied for its room, its builder loaded (`roomsNear`) */
const WORKER_NEAR = 12;

/** the scenes whose rooms' lives have begun what they wait on (`aheadNear`) */
const AHEAD_BEGUN = new Set<RoomId>();
let nextDistantDoor = 2;

/** What the lives of scene `id`'s rooms wait on begun, once (`beginAhead`, world/roomFinish.ts): the Homestead's
 *  bust's stone parts, made by a worker of its own in some 1.3 s, which a hold begun at the door waited out (its
 *  door shown 3.4 s after it was held, main's 1.4; #1506). Off the page: nothing of the room is built here. */
function aheadNear(id: RoomId): void {
  if (AHEAD_BEGUN.has(id)) return;
  AHEAD_BEGUN.add(id);
  for (const room of roomsOfScene(id)) beginAhead(room);
}

/** A worker readied for the room of each house whose door he's near (`readyRoomWorker`, world/roomWorker.ts), so a
 *  hold builds at once: its modules are loaded ahead, never its room (from the owner, of #1502: a room is built as its
 *  door is held), and what its life waits on begun in workers of their own (`aheadNear`). From the village's
 *  update. */
export function roomsNear(at: { x: number; z: number }): void {
  // The walk to the arch passes other houses. Their grown heads request a burst
  // of shaders for people in rooms we won't enter. Explicit destinations still
  // call aheadNear directly, and cancelling the walk restores proximity work.
  if (!ROOMS_AHEAD.on || buildingWard()) return;
  // The starting square can have four doors within 12 m. Loading four worker
  // modules and the bust together competed with the first live frames. Keep
  // nearer doors ready, and always honour a door prompt or a walk straight in.
  for (const id of ROOM_IDS) {
    if (!offered(HOUSES[id])) continue;
    const { ahead } = HOUSES[id];
    if (ahead && !AHEAD_BEGUN.has(sceneOf(id))) {
      const way = houseDoor(id);
      if (Math.hypot(at.x - way.x, at.z - way.z) < ahead) aheadNear(sceneOf(id));
    }
    // (nor a house built only as it's first needed, `later`: the chair field's way in is on the square, and standing
    // by it fetched its game, a chunk of its own: game/chairFieldStep.ts)
    if (HOUSES[id].from || HOUSES[id].within || HOUSES[id].later) continue;
    const door = houseDoor(id);
    const distance = Math.hypot(at.x - door.x, at.z - door.z);
    if (distance >= WORKER_NEAR) continue;
    if (distance >= 5 && !AHEAD_BEGUN.has(sceneOf(id))) {
      if (G.time < nextDistantDoor) continue;
      nextDistantDoor = G.time + 0.35;
    }
    for (const room of roomsOfScene(id)) readyRoomWorker(room);
    aheadNear(sceneOf(id));
  }
}

/** the scene whose rooms' builds were begun in their workers at its door (`roomAtDoor`), till he walks off it */
let atDoor: RoomId | null = null;

/** A frame of him at the door into `into`, its E prompt shown (game/village.ts), or at none (null): its rooms'
 *  builds begun in their workers there, nothing of them on the page till its hold takes them up, and let go as he
 *  walks off past `LET_GO_FAR` before it does. Begun at the press, a worker's 0.35 to 0.95 s and the rest of the
 *  build ran past the 0.9 s hold, and the bar showed 0.5 to 1 s after it (from the owner, of #1523: "it should be
 *  instant after I finish holding"; their choice, of where to begin: at the door's E prompt). */
export function roomAtDoor(into: RoomId | null): void {
  if (!ROOMS_AHEAD.on) return;
  const scene = into && !HOUSES[into].from && !HOUSES[into].within ? sceneOf(into) : null;
  if (scene && scene !== atDoor) {
    letGoAtDoor();
    atDoor = scene;
    // (asked whether it is built, never for its build: `roomBuild` begins one on the page, which waits on its worker
    // only once a hold steps it)
    if (!G.arena.roomIsBuilt(scene)) for (const room of roomsOfScene(scene)) beginApart(room);
    aheadNear(scene);
  }
  if (!scene && atDoor && !nearDoors(atDoor) && goingInto !== atDoor) letGoAtDoor();
}

/** The builds begun at a door and not yet taken up by its hold let go (`letGoApart`). */
function letGoAtDoor(): void {
  if (atDoor) for (const room of roomsOfScene(atDoor)) letGoApart(room);
  atDoor = null;
}

/** A frame of his walk to go into `into` (a click on its name on the village's map, or on its door from afar: he's
 *  going in), its house's scene built on the way as a held door builds it and kept held meanwhile; none: he isn't.
 *  Begun only as he reached the door, a map's way in built from there: 0.75 s on the tavern's first visit in Chrome
 *  that his walk could have covered (#1522). */
export function roomWhileGoing(into: RoomId | null): void {
  goingInto = into ? sceneOf(into) : null;
  if (into) {
    aheadNear(sceneOf(into));
    roomWhileHeld(into, true);
  }
}

/** A frame of a hold on the door into `into`: its house's scene's next pieces built, or its meshes handed over. */
export function roomWhileHeld(into: RoomId, walking = false): void {
  // (how things stand in there asked of a partner inside: his Odo is seen at once where he is)
  placeLife.askAhead(sceneOf(into));
  heldInto = ROOMS_AHEAD.keepsHeld ? sceneOf(into) : null;
  if (!ROOMS_AHEAD.on || ready.has(sceneOf(into))) return;
  // A keyboard walk, map click and hold can all point at the keep. Only one
  // queue should drive its builder, and it should run outside the input tick.
  if (into === 'castleKeep' && G.arena.room === 'castle' && !opening.size && !document.hidden) {
    if (!walking) keepHeldUntil = perfClock.now() + 100;
    prepareKeep();
    return;
  }
  if (into === 'castle') {
    castleHeldUntil = perfClock.now() + 200;
    // A single scenery batch can take far longer than the hold's frame budget.
    // Let workers run during a direct press and attach their results under the opening bar.
    if (!walking && roomBuildShare.has(into) && !G.arena.roomIsBuilt(into)) return;
  }
  const did = stepRoom(into, into === 'castle' ? (walking ? WALK_TO_WARD : { ms: 0, most: 1 }) : WHILE_HELD);
  HELD_FRAMES.push({ into, ...did });
}

/** Begin every requested worker before finishRoom steps any scene. The page
 *  unpacks one house at a time, but its worker needn't wait on earlier houses.
 *  A partly stepped build has already taken its workers from beginApart. */
export function beginRoomWorkers(ids: readonly RoomId[]): void {
  for (const id of ids) {
    const at = sceneOf(id);
    if (G.arena.roomBuild(at)?.pieces !== 0) continue;
    for (const room of roomsOfScene(at)) beginApart(room);
    aheadNear(at);
  }
}

/** The scenes of `ids` put together on the page one after another, `sliceMs()` of them before each `pause`, nothing of
 *  them handed to the engine: when each is, by its place in `ids`. */
export function buildRoomsBehind(ids: readonly RoomId[], pause: () => Promise<void>, sliceMs: () => number): Promise<void>[] {
  beginRoomWorkers(ids);
  let last = Promise.resolve();
  return ids.map((id) => (last = last.then(() => G.arena.roomBuild(sceneOf(id))?.finish(pause, sliceMs()))));
}

/** What's left of house `id`'s scene built, `sliceMs` of it before each `pause`, and the scene held: as its bar is
 *  shown (game/rooms.ts), or a harness's. */
export async function finishRoom(id: RoomId, pause: () => Promise<void>, sliceMs: number): Promise<void> {
  await G.arena.roomBuild(id)?.finish(pause, ROOMS_AHEAD.whole ? Infinity : sliceMs);
  G.arena.holdRoom(id);
}

/** Whether house `id`'s scene is ready to show (built, held, its meshes handed over, its folk seated and its
 *  pipelines compiled), as `roomComing` made it and nothing has let it go since. */
export const roomReady = (id: RoomId): boolean => ready.has(sceneOf(id)) && G.arena.roomHeld(id);
/** Whether every mesh of house `id`'s scene was handed to the engine since it was last held. */
export function roomHanded(id: RoomId): boolean {
  if (id === 'castleKeep' && !seatings.get(id)?.done) return false;
  const state = handing.get(sceneOf(id));
  return !!state && !state.listing && !state.stale && state.handed >= state.meshes.length;
}

/** Once both floors and their people have been uploaded and all outstanding
 *  pipelines have finished, later background requests don't belong to this door. */
function rememberKeepReady(): void {
  if (!PIPELINES.compiling && roomHanded('castleKeep') && G.arena.roomHeld('castleKeep')) {
    roomMadeReady('castleKeep');
  }
}

/** Resume the ward walk's upload. The second listing picks up people seated
 *  under either floor, without submitting scenery a second time. */
export async function uploadKeep(pause: () => Promise<void>, ms: number): Promise<void> {
  const state = handing.get('castleKeep');
  if (state) state.stale = true;
  // Share the opening bar's budget only while both queues have work. When
  // the walk has already seated everyone, uploads get the full slice from
  // their first turn. Keep the second listing for any late additions.
  while (!handSome('castleKeep', seatings.get('castleKeep')?.done ? ms : ms / 2)) await pause();
}
/** House `id`'s scene made ready (`roomComing`). */
export function roomMadeReady(id: RoomId): void {
  const at = sceneOf(id);
  ready.add(at);
  if (at === 'castleKeep') roomBuildShare.set(at, 1);
}
/** House `id`'s scene opening under its bar (`on`), or no longer: never let go meanwhile. */
export function roomOpening(id: RoomId, on: boolean): void {
  if (on) opening.add(sceneOf(id));
  else opening.delete(sceneOf(id));
}

/** For the lab's boot, which readies every room and reads them anywhere (`on`), or a harness's walk of letting go
 *  (off): every built room kept, never let go. */
export function pinRooms(on: boolean): void { pinned = on; }
/** The rooms the lab's boot readies (`readyEveryRoom`): all but Highwarden's ward and keep, a place of their own beyond
 *  the arch that few measures go to. Built with the rest they added 13 to 16 s to each boot of some 55 on the lent 4080,
 *  and a measure that goes in has them built first (`builtFirst`, tools/lab/page/roomsEntered.ts). */
export const LAB_READIES: readonly RoomId[] = ROOM_IDS.filter((id) => !id.startsWith('castle'));

/** Whether every built room is kept (`pinRooms`). */
export const roomsPinned = (): boolean => pinned;

/** Whether he stands within `LET_GO_FAR` of a door into house `at`'s scene, in the village. */
function nearDoors(at: RoomId): boolean {
  if (G.mode !== 'menu' || G.arena.hallShown || G.arena.room) return false;
  const p = G.player?.pos;
  if (!p) return false;
  return roomsOfScene(at).some((id) => {
    // (the chair field has no door, only a spot on the square its address leads from: held by it, its 10,000 chairs
    // stayed the engine's for as long as he stood round the fountain)
    if (HOUSES[id].later && !HOUSES[id].from) return false;
    // (nor one that's switched off: put out of it he stands before its door, and all of it stayed the engine's)
    if (!offered(HOUSES[id])) return false;
    const door = houseDoor(id);
    return Math.hypot(door.x - p.x, door.z - p.z) < LET_GO_FAR;
  });
}

/** the place he came from by one of its stairs, while he's where it brought him (`cameByStair`) */
let cameFrom: RoomId | null = null;
/** He's gone from `from` by a stair into another place (null: by any other way). The stair is there to go back by, and what he
 *  left is no more than was held a moment ago: let go, the keep's upper rooms were handed over again each time he came down
 *  off its roof. */
export function cameByStair(from: RoomId | null): void { cameFrom = from; }

/** Whether house `at`'s scene must stay held: shown, opening, a partner in it, a room reached from it shown (the
 *  stone chamber while he's in the Guardian's Deep), he near one of its doors, or a harness keeps it. */
function keptHeld(at: RoomId, partners: readonly RoomId[]): boolean {
  const here = G.arena.room;
  if (here === 'castle' && at === 'castleKeep') return true;
  if (at === 'castleKeep' && opening.has('castle')) return true;
  if (pinned || reserved === at || opening.has(at) || goingInto === at || heldInto === at || sameScene(here, at) || nearDoors(at)) return true;
  // (and what it's reached from: the ward and the keep both, from the keep's second floor and its cellars; the same of
  // the place his stair brought him from, or the keep was handed over again as he came down off its roof)
  const reached = (room: RoomId | undefined | null): boolean => !!room && (sameScene(room, at) || reached(HOUSES[room].from));
  if (here && (reached(HOUSES[here].from) || reached(cameFrom))) return true;
  return partners.some((room) => sameScene(room, at));
}

let mapWasOpen = false;
let keepIdle = false;
let wardEntry = -Infinity;
/** Lab counters for work in message tasks between game ticks. */
export const keepWork = { build: 0, hand: 0, seat: 0, slices: 0 };
let keepDeadline = 0;
let resumeKeep: (() => void) | undefined;

/** Share one deadline across the game tick and all the message tasks that
 *  follow it. Leave room for the last indivisible piece and the next paint. */
export function beginKeepFrame(start: number): void {
  keepDeadline = start + 15;
  resumeKeep?.();
}

/** Spare browser time between courtyard frames, including when the GPU
 *  limits the frame rate. Never queue work behind a press or another room. */
export function prepareKeep(): void {
  if (keepIdle || !ROOMS_AHEAD.on || document.hidden) return;
  if (opening.has('castle') && (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
  keepIdle = true;
  // A GPU-bound walk can go several turns without a frame. Keep making
  // progress between frames, yielding to input after each slice.
  const arena = G.arena;
  // Keep work moving during the approach, but leave gaps between speculative
  // slices while exploring the outer ward. A chain of posted tasks can keep
  // the main thread busy even when each individual task is short.
  const channel = new MessageChannel();
  const door = HOUSES.castleKeep.back!;
  let lastSlice = -Infinity;
  const post = () => channel.port2.postMessage(0);
  // If the GPU is behind, a frame can take several turns to arrive.
  // Also make progress if the game loop is suspended under a loading bar.
  const afterFrame = () => {
    const timeout = setTimeout(wake, 20);
    function wake() {
      clearTimeout(timeout);
      resumeKeep = undefined;
      post();
    }
    resumeKeep = wake;
  };
  channel.port1.onmessage = () => {
    const arriving = opening.size === 1 && opening.has('castle');
    if (G.arena !== arena || (arriving ? arena.roomIsBuilt('castleKeep') : arena.room !== 'castle' || opening.size > 0) ||
        ready.has('castleKeep') || roomHanded('castleKeep') || document.hidden || !ROOMS_AHEAD.on) {
      channel.port1.close();
      channel.port2.close();
      keepIdle = false;
      return;
    }
    const hero = G.player.pos;
    const now = perfClock.now();
    const holding = now < keepHeldUntil;
    const exploring = !arriving && !holding && goingInto !== 'castleKeep' &&
      Math.hypot(hero.x - door.x, hero.z - door.z) > 30;
    const left = keepDeadline - now;
    // Give the first outdoor frames the entire budget. On exploration
    // frames that already ran long, don't start another indoor piece.
    const settling = arriving && arena.room === 'castle' || exploring && now - wardEntry < 350;
    // Two refreshes at 144 Hz are only 13.9 ms. Leave several ms for an
    // indivisible part, and let a slow device make progress at a lower rate.
    const busy = exploring ? left < 6 && now - lastSlice < 100 : left < 2 && now - lastSlice < 32;
    if (settling || (!arriving && !holding && busy)) {
      afterFrame();
      return;
    }
    const ms = arriving || exploring || (!holding && left < 4) ? 1 : 2;
    const did = stepRoom('castleKeep', { ms, most: 64 });
    lastSlice = perfClock.now();
    if (import.meta.env.DEV) {
      keepWork.build += did.parts.build;
      keepWork.hand += did.parts.hold + did.parts.hand;
      keepWork.seat += did.parts.seat;
      keepWork.slices++;
    }
    if (arriving) setTimeout(post, 4);
    else if (!holding && (exploring || lastSlice >= keepDeadline - 2)) afterFrame();
    else if (did.built || did.handed) post();
    else setTimeout(post, 4);
  };
  channel.port2.postMessage(0);
}

/** A frame of the houses' rooms: a partner's room built behind the lobby, and each room not kept (`keptHeld`) let go. */
export function updateRoomsAhead(mapOpen = false): void {
  if (G.arena.room !== 'castle') wardEntry = -Infinity;
  else if (wardEntry === -Infinity) wardEntry = perfClock.now();
  // Overlap the map unfolding with Highwarden's off-page work. Leave smaller
  // devices and data-saving connections on the normal approach trigger.
  if (mapOpen && !mapWasOpen && betaOn('castle') && ROOMS_AHEAD.on && !ready.has('castle') && navigator.hardwareConcurrency >= 6 &&
      !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) {
    // Keep the arch trigger independent in case this speculative batch expires.
    beginAhead('castle');
  }
  mapWasOpen = mapOpen;
  const partners = partnersInHouses().map((inside) => inside.room);
  if (G.arena.room === 'castle' && !ready.has('castleKeep')) rememberKeepReady();
  // The ward has no village door proximity trigger. Use the walk from the arch,
  // including keyboard movement, sharing the same build as click-to-walk and E.
  if (G.arena.room === 'castle' && ROOMS_AHEAD.on && !opening.size &&
      goingInto !== 'castleKeep' && heldInto !== 'castleKeep' && !partners.includes('castleKeep') &&
      !ready.has('castleKeep') && !roomHanded('castleKeep') &&
      !(navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) {
    prepareKeep();
  }
  for (const room of partners) {
    stepRoom(room, FOR_PARTNER);
  }
  if (ROOMS_AHEAD.anywhere) {
    // (built whole, as the boot built them before)
    for (const id of ROOM_IDS) if (!HOUSES[id].later) stepRoom(id, { ms: Infinity, most: Infinity });
    return;
  }
  if (!ROOMS_AHEAD.letsGo) return;
  for (const room of G.arena.roomScenes) {
    const at = sceneOf(room.id);
    if (!G.arena.roomHeld(at) || keptHeld(at, partners)) continue;
    if (!G.arena.letGoRoom(at)) continue;
    if (sameScene(at, 'records')) letFurnitureGo();
    handing.delete(at);
    ready.delete(at);
  }
  heldInto = null;
}
