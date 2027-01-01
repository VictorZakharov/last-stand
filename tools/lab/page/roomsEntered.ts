// Into each house's room and out again for a measure that stands him in several (`lab village`'s sweep, `lab tour`):
// the rooms built only as they're first needed built, the Trials' chamber taken as open, and a door that refuses him
// an error. The tour went on where the chamber's door refused him ("First beat wave 15 on a battleground"), and its
// picture of the Stone Chamber was the village's square.
import { Vec3 } from './sceneApi.ts';
import type { Lab } from './lab';
import { G } from '../../../src/state';
import { groundHeight } from '../../../src/world/ground';
import { faceCamera } from '../../../src/core/renderer';
import { enterRoom, everyRoomReady, leaveRoom, readyEveryRoom, roomHere } from '../../../src/game/rooms';
import { HOUSES, type RoomId } from '../../../src/data/houses';
import { AHEAD, pipelinesReady } from '../../../src/engine/pipelinesAside';
import { builtRoom } from './roomFrame';

type TrialsQuest = typeof import('../../../src/game/trialsQuest');

/** the Trials' quest where the commit has it (none before #1286): an A/B copies the lab's page code into the other
 *  commit's tree, and a module imported by name that the tree hasn't got stops every command loading there */
const TRIALS_QUEST = Object.values(
  import.meta.glob<TrialsQuest>('../../../src/game/trialsQuest.ts', { eager: true }))[0];

/** the most frames a room's door may take to open (its warm-up's bar) */
const DOOR_FRAMES = 600;

/** how long a room built for a stand may wait for its pipelines (ms), as the trial's fight waits for the Deep's */
const BUILT_PIPELINES_MOST = 15000;

/** the longest a place built for a stand is waited for, by the browser's clock (ms): Highwarden's ward and keep one
 *  after the other, 21 s of it on the lent 4080 */
const READIED_BY = 120_000;

/** Highwarden's rooms, which the lab's boot leaves unbuilt (`LAB_READIES`, game/roomsAhead.ts) */
const LEFT_UNBUILT: ReadonlySet<RoomId> = new Set<RoomId>(['castle', 'castleCellars', 'castleHigh', 'castleKeep']);

/** A room made ready as its first visit makes it: built, its folk seated and its pipelines come, the
 *  lab's frames run meanwhile (its steps are tasks of the browser's, let go between them). */
export async function readyForVisit(lab: Lab, room: RoomId): Promise<void> {
  if (everyRoomReady([room])) return;
  const until = window.__labClock.realNow() + READIED_BY;
  // (the keep with the ward he comes to it through, its other floors with the keep)
  const rooms: RoomId[] = [];
  for (let one: RoomId | undefined = room; one; one = HOUSES[one].from) rooms.unshift(one);
  void readyEveryRoom(rooms);
  while (!everyRoomReady(rooms)) {
    if (window.__labClock.realNow() > until) throw new Error(`lab: the ${room} wasn't ready in ${READIED_BY / 1000} s`);
    await lab.step(1);
    await new Promise((resolve) => setTimeout(resolve));
  }
}

/** `room` built where it's built only as it's first needed (the Guardian's Deep, as a trial first needs it), and its
 *  pipelines handed over and waited for, as the trial's fight readies it (game/trialFight.ts) */
export async function builtFirst(lab: Lab, room: RoomId): Promise<void> {
  if (LEFT_UNBUILT.has(room)) {
    await readyForVisit(lab, room);
    return;
  }
  // (a commit before the Deep builds every room at boot, and has no way to ask: an A/B's other side)
  const arena: Partial<typeof G.arena> = G.arena;
  if (!arena.roomIsBuilt || arena.roomIsBuilt(room)) return;
  await G.arena.buildRoom(room);
  await AHEAD.handOver?.([builtRoom(room).group]);
  await pipelinesReady(BUILT_PIPELINES_MOST);
}

/** The hero out of the room he's in, out to the village. A room reached from another (the Deep, from the chamber,
 *  `HOUSES[id].from`) is left as a run's start leaves it, quietly, and he's stood at the village's spawn: its way
 *  back is a scene on the game's clock that puts him in the chamber as it goes dark, and every stand read after the
 *  Deep was read there (the square from above read the chamber's 70 draws for the village's 185). */
export function outOfRooms(): void {
  const here = roomHere();
  if (!here) return;
  if (!HOUSES[here].from) {
    leaveRoom();
    return;
  }
  leaveRoom(true, true);
  G.player.walkTo = null;
  G.player.place(G.player.spawn, G.player.facing);
}

/** The hero taken into `room` as the door's E takes him (out of the one he's in first), or out to the village. Throws
 *  where the way in refuses him: read on, the stand would be the village's under the room's name. */
export async function goInto(lab: Lab, room: RoomId | undefined): Promise<void> {
  if ((roomHere() ?? undefined) === room) return;
  outOfRooms();
  if (!room) return;
  // (the Trials' chamber is shut till its quest opens the ruins, and its waking would seize him: taken as open and
  // awake for this page, as the lab's other pages that go down take it, game/trialsQuest.ts)
  TRIALS_QUEST?.openRuinsForPage();
  TRIALS_QUEST?.wakeChamberForPage();
  // A cold boot leaves even the ordinary houses unready. Building geometry alone doesn't finish
  // the Homestead's shared scene. Let the workers finish before timing the door itself.
  await readyForVisit(lab, room);
  enterRoom(room);
  for (let frame = 0; frame < DOOR_FRAMES && roomHere() !== room; frame++) {
    await lab.step(1);
    // A cold tavern still has people to seat. Simulated frames alone never run the browser's loading tasks.
    if (roomHere() !== room) await window.__labClock.realFrame();
  }
  if (roomHere() !== room) throw new Error(`lab: the ${room}'s door never opened`);
}

/** The hero put at (x, z) where he is, in a room or out of doors, facing `facing`, the camera behind him. */
export function placeAt([x, z]: readonly [number, number], facing: number): void {
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  faceCamera(facing);
}
