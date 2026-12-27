// `lab castlestairs`: every stair and door between Highwarden's places taken as a player takes it (stood before it,
// E held), from the ward's keep door down to the cellars and up to the roof's hatch, each both ways. Where he comes
// out is read against the door he'd go back by, which must be beside him: its place, its floor, clear of what stands
// there, faced away from it, nothing between him and the camera. The place he left must still be held, or its stair
// would load it again, and the one he comes to is handed to the graphics card once. `canary` spoils two landings (one
// a floor too low, one in the wall), forgets where he came up to the roof from, lets a place go while its door is held,
// and keeps an arch whole with the camera in it: all must be found.
import { Vec3, type Mesh } from './sceneApi.ts';
import type { Lab, Report } from './lab';
import { G } from '../../../src/state';
import { HERO_RADIUS } from '../../../src/data/balance';
import { HOUSE_OBJECTS, HOUSES, sceneOf, type RoomId } from '../../../src/data/houses';
import type { VillageObject } from '../../../src/data/village';
import { faceCamera } from '../../../src/core/renderer';
import { holdInnerWalls } from '../../../src/world/castle/innerCut';
import { labelSays, objectNear } from '../../../src/game/village';
import { OPENING_TIMED, roomHere, roomOpeningNow } from '../../../src/game/rooms';
import { resolveWorld } from '../../../src/world/collision';
import { aloftAt, groundHeight, setAloft } from '../../../src/world/ground';
import { cameByStair, pinRooms, ROOMS_AHEAD } from '../../../src/game/roomsAhead';
import { HANDED } from '../../../src/engine/pipelinesAside';
import { builtFirst, goInto } from './roomsEntered';
import { undrawn } from './unposed';
import { viewBy } from './villageHallCull';

/** What `lab castlestairs` takes. */
export interface CastleStairsOptions { canary: boolean }

/** the castle's places, in the order they're made */
const PLACES: readonly RoomId[] = ['castle', 'castleKeep', 'castleHigh', 'castleCellars'];
/** the longest a door is held, by the browser's clock (ms): its hold, and the place behind it handed over and shown */
const HELD_MOST = 40_000;
/** the frames he's left standing before a door, and after it, till what's near him and what's held are settled */
const SETTLED = 20;
/** how near where he comes out the door back must be (m), and how far off its floor he may stand */
const BESIDE = 1.9;
const FLOOR_OFF = 0.12;
/** how far what stands there may push him, now or since the stair put him down (m) */
const PUSHED_MOST = 0.02;
/** he looks away from the door he came by: the least of the turn from it that's told apart (its cosine) */
const TOWARD = 0.35;
/** the most a place's shapes are handed over as its door is held, of what they weigh: once, with some room for its
 *  pictures. Let go in each frame of the hold, it was 65 times that (2.9 GB of 45 MB) */
const HANDED_MOST = 2;
/** how high up him the camera's line is taken to (m) */
const CHEST = 1.2;
/** a landing in the wall: how far off its own (m) */
const SPOILED_BY = 1.6;

const MB = 1024 * 1024;
/** a frame pictured */
type Picture = Awaited<ReturnType<Lab['screen']>>;
const metres = (value: number): string => value.toFixed(2);

/** Whether `door` goes from one of the castle's places to another. */
function joinsPlaces(door: VillageObject): boolean {
  if (!door.room || !PLACES.includes(door.room)) return false;
  if (door.use === 'leave') return Boolean(HOUSES[door.room].from);
  return door.use === 'enter' && Boolean(door.into && PLACES.includes(door.into));
}

/** Where `door` leads. */
const leadsTo = (door: VillageObject): RoomId => (door.use === 'leave' ? HOUSES[door.room!].from! : door.into!);

/** How high the floor `door` stands on is (m), with him on that floor. */
function floorBy(door: VillageObject): number {
  setAloft(aloftAt(door.floor ?? 0));
  return door.floor ?? groundHeight(door.stand[0], door.stand[1]);
}

/** He's stood before `door`, facing it. */
async function standBefore(lab: Lab, door: VillageObject): Promise<void> {
  floorBy(door);
  const [x, z] = door.stand;
  const facing = Math.atan2(door.at[0] - x, door.at[1] - z);
  G.player.walkTo = null;
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  faceCamera(facing);
  await lab.step(SETTLED);
}

/** The door of `place` nearest him, among those that join it to another. */
function nearestDoor(doors: readonly VillageObject[], place: RoomId): { door: VillageObject; far: number } {
  const { x, z } = G.player.pos;
  const { y } = G.player.obj.position;
  const inPlace = doors.filter((door) => door.room === place);
  const farOf = (door: VillageObject): number => (
    Math.hypot(door.at[0] - x, door.at[1] - z, (door.floor ?? groundHeight(x, z)) - y));
  const door = inPlace.reduce((best, one) => (farOf(one) < farOf(best) ? one : best));
  return { door, far: Math.hypot(door.at[0] - x, door.at[1] - z) };
}

/** What's wrong with where he stands, come out of `by` into `place`. */
function faultsOf(by: VillageObject, place: RoomId, doors: readonly VillageObject[]): string[] {
  const faults: string[] = [];
  const { x, z } = G.player.pos;
  const { y } = G.player.obj.position;
  const at = `${metres(x)}, ${metres(z)}, ${metres(y)} up`;
  const { door: back, far } = nearestDoor(doors, place);
  if (far > BESIDE) faults.push(`he comes out at ${at}, ${metres(far)} m from the nearest way back (${back.id})`);
  if (leadsTo(back) !== by.room) {
    faults.push(`beside him at ${at} is ${back.id}, which doesn't go back to the ${by.room}`);
  }
  const floor = back.floor ?? groundHeight(x, z);
  if (Math.abs(y - floor) > FLOOR_OFF) faults.push(`he stands at ${at}, the floor by ${back.id} is ${metres(floor)}`);
  const pushed = { x, z };
  resolveWorld(pushed, HERO_RADIUS);
  const moved = Math.hypot(pushed.x - x, pushed.z - z);
  if (moved > PUSHED_MOST) faults.push(`at ${at} he's in something: it pushes him ${metres(moved)} m`);
  const { comes } = by;
  const since = comes ? Math.hypot(comes.x - x, comes.z - z) : 0;
  if (since > PUSHED_MOST) {
    const at = `${metres(comes!.x)}, ${metres(comes!.z)}`;
    faults.push(`put down at ${at} he was in something: it pushed him ${metres(since)} m`);
  }
  const [toX, toZ] = [back.at[0] - x, back.at[1] - z];
  const { facing } = G.player;
  const toward = (Math.sin(facing) * toX + Math.cos(facing) * toZ) / Math.max(0.01, Math.hypot(toX, toZ));
  if (toward > TOWARD) faults.push(`at ${at} he faces the door he came by`);
  return faults;
}

/** What stands between him and the camera in `place`, and hasn't gone out of its way; null: nothing. */
function cameraBehind(place: RoomId): string | null {
  const hit = { point: new Vec3(), normal: new Vec3(), t: 0, stone: false, name: '' };
  const chest = G.player.obj.position.clone();
  chest.y += CHEST;
  if (!G.arena.wall.cast(chest, G.camera.position, hit, false)) return null;
  const gone = G.arena.roomOf(place).cutNow();
  return gone.some((cut) => hit.name === cut || hit.name === `keep ${cut}`) ? null : hit.name;
}

/** The castle's places held now. */
const heldNow = (): RoomId[] => PLACES.filter((place) => G.arena.roomHeld(sceneOf(place)));

/** What a door that never opened was at: what's near him, and how far its place's opening got. */
function waitingOn(to: RoomId): string {
  const phases = (OPENING_TIMED[sceneOf(to)] ?? []).map(({ phase, at }) => `${phase} ${at.toFixed(0)} ms`);
  return `near him ${objectNear()?.id ?? 'nothing'}, he's in the ${roomHere() ?? 'village'}, `
    + `${roomOpeningNow() ? 'a place opening' : 'nothing opening'}, held: ${heldNow().join(', ')}; `
    + `its opening: ${phases.join(', ') || 'never begun'}`;
}

/** What a door's canary spoils as it's taken: where he came from forgotten as he comes out, the arch he comes out of
 *  held whole, or the place he goes to let go in each frame of the hold. */
type Spoils = 'forgets' | 'holds' | 'lets go' | null;

/** E held at `door` till he's in `to`: the frames it took, and what was handed over meanwhile (MB). */
async function holdThrough(lab: Lab, door: VillageObject, to: RoomId): Promise<{ frames: number; handed: number }> {
  const handedFrom = HANDED.bytes;
  const began = window.__labClock.realNow();
  let frames = 0;
  // (a place let go is handed over again in tasks of the browser's, let go to between the lab's frames)
  for (; roomHere() !== to; frames++) {
    if (window.__labClock.realNow() - began > HELD_MOST) {
      throw new Error(`lab: castlestairs: ${door.id}: E held, he never came to the ${to} (${waitingOn(to)})`);
    }
    await lab.step(1, () => ({ keys: ['e'] }));
    await new Promise((resolve) => setTimeout(resolve));
  }
  return { frames, handed: (HANDED.bytes - handedFrom) / MB };
}

/** `door` gone through. Its line, and what's wrong. */
async function goThrough(lab: Lab, door: VillageObject, doors: readonly VillageObject[], spoils: Spoils):
Promise<{ line: string; faults: string[]; arrived: Picture | null }> {
  const [from, to] = [door.room!, leadsTo(door)];
  const faults: string[] = [];
  await standBefore(lab, door);
  const near = objectNear();
  if (near !== door) faults.push(`before it the object near is ${near?.id ?? 'none'}`);
  else if (!labelSays(door).says.includes(door.verb)) faults.push(`its prompt says "${labelSays(door).says}"`);
  ROOMS_AHEAD.keepsHeld = spoils !== 'lets go';
  const { frames, handed } = await holdThrough(lab, door, to);
  ROOMS_AHEAD.keepsHeld = true;
  const weighs = geometryOf([to]);
  if (handed > HANDED_MOST * weighs) {
    faults.push(`${handed.toFixed(0)} MB handed over for the ${to}, which weighs ${weighs.toFixed(0)}`);
  }
  if (spoils === 'forgets') cameByStair(null);
  holdInnerWalls(spoils === 'holds');
  await lab.step(SETTLED);
  if (roomHere() !== to) faults.push(`he's in the ${roomHere() ?? 'village'}, not the ${to}`);
  faults.push(...faultsOf(door, to, doors));
  const behind = cameraBehind(to);
  if (behind) faults.push(`the camera is behind the ${behind}`);
  holdInnerWalls(false);
  const held = heldNow();
  // (out by its own door into the ward, the keep is let go: the ward's his to walk about in for as long as he likes)
  const letsGo = door.id === 'castleKeepOut';
  if (!letsGo && !held.includes(from)) faults.push(`the ${from}, just left, was let go`);
  const { x, z } = G.player.pos;
  const line = `${door.id}: "${door.verb}", to the ${to} at ${metres(x)}, ${metres(z)}, `
    + `${metres(G.player.obj.position.y)} up, in ${frames} frames, held: ${held.join(', ')}, `
    + `${geometryOf(held).toFixed(0)} MB of geometry, ${handed.toFixed(0)} handed over`;
  // (as he first sees it, come out facing the room)
  const arrived = spoils ? null : await lab.screen(`${door.id}, into the ${to}`);
  return { line, faults: faults.map((fault) => `${door.id}: ${fault}`), arrived };
}

/** The geometry of `places`, as the page hands it to the engine (MB). */
function geometryOf(places: readonly RoomId[]): number {
  const arrays = new Map<ArrayBufferLike, number>();
  for (const place of places) {
    G.arena.roomOf(place).group.traverse((node) => {
      const { geometry } = node as Mesh;
      if (!geometry) return;
      const sheets = [...Object.values(geometry.attributes), geometry.index];
      for (const sheet of sheets) if (sheet) arrays.set(sheet.array.buffer, sheet.array.buffer.byteLength);
    });
  }
  return [...arrays.values()].reduce((sum, bytes) => sum + bytes, 0) / MB;
}

/** What the page's heap holds (MB). */
async function memoryNow(lab: Lab): Promise<number> {
  const { heapUsed } = await lab.memory();
  return heapUsed / MB;
}

/** Two landings spoiled: the watch's stair down to the floor under the riders', the household's up into the wall. Back
 *  as they were by what's returned. */
function spoiled(doors: readonly VillageObject[]): () => void {
  const byId = (id: string): VillageObject => {
    const door = doors.find((one) => one.id === id);
    if (!door?.comes) throw new Error(`lab: castlestairs: no stair ${id} to spoil`);
    return door;
  };
  const [low, walled] = [byId('castleStair-second-northwest'), byId('castleStair-first-southwest')];
  const [lowWas, walledWas] = [low.comes!, walled.comes!];
  low.comes = { x: lowWas.x, z: lowWas.z, facing: lowWas.facing };
  walled.comes = { ...walledWas, x: walledWas.x - SPOILED_BY, z: walledWas.z + SPOILED_BY };
  return () => {
    low.comes = lowWas;
    walled.comes = walledWas;
  };
}

/** the doors a canary spoils as they're taken */
const SPOILS: Readonly<Record<string, Spoils>> = {
  // sorted
  castleRoofStair: 'forgets',
  'castleStair-cellars-northeast': 'holds',
  'castleStair-ground-southwest': 'lets go',
};

/** `lab castlestairs`: each of the castle's stairs taken, both ways. */
export async function castleStairs(lab: Lab, { canary }: CastleStairsOptions): Promise<Report> {
  const doors = HOUSE_OBJECTS.filter(joinsPlaces);
  const memory = [await memoryNow(lab)];
  await goInto(lab, 'castle');
  await viewBy(lab, 'third');
  memory.push(await memoryNow(lab));
  const lines: string[] = [];
  const faults: string[] = [];
  const moments: Picture[] = [];
  const mend = canary ? spoiled(doors) : null;
  const left = new Set(doors);
  try {
    while (left.size) {
      const here = roomHere();
      const next = [...left].find((door) => door.room === here) ?? [...left][0];
      if (next.room !== here) await goInto(lab, next.room);
      await builtFirst(lab, leadsTo(next));
      // (the lab keeps every room it has readied: here they're let go as the game does)
      pinRooms(false);
      const taken = await undrawn(() => goThrough(lab, next, doors, (canary && SPOILS[next.id]) || null));
      left.delete(next);
      lines.push(taken.line);
      faults.push(...taken.faults);
      if (taken.arrived && !canary) moments.push(taken.arrived);
      memory.push(await memoryNow(lab));
    }
  } finally {
    mend?.();
    ROOMS_AHEAD.keepsHeld = true;
    holdInnerWalls(false);
    pinRooms(true);
    setAloft(false);
  }
  const most = Math.max(...memory);
  lines.push(`${doors.length} doors taken; the page's heap ${memory[0].toFixed(0)} MB in the village, `
    + `${memory[1].toFixed(0)} in the ward, ${most.toFixed(0)} at the most`);
  if (canary) {
    const caught = [
      /second-northwest: he stands at .* the floor by/,
      /first-southwest: .*in something/,
      /RoofStair: .*let go/,
      /ground-southwest: .*handed over/,
      /cellars-northeast: the camera is behind/,
    ].map((fault) => faults.some((one) => fault.test(one)));
    const verdict = `canary, a landing a floor too low: ${caught[0] ? 'caught' : 'NOT caught'}, `
      + `one in the wall: ${caught[1] ? 'caught' : 'NOT caught'}, `
      + `where he came from forgotten: ${caught[2] ? 'caught' : 'NOT caught'}, `
      + `a place let go while its door is held: ${caught[3] ? 'caught' : 'NOT caught'}, `
      + `an arch held whole before the camera: ${caught[4] ? 'caught' : 'NOT caught'}`;
    return { text: [...lines, ...faults, verdict].join('\n'), problems: caught.every(Boolean) ? [] : [verdict] };
  }
  return { text: [...lines, ...faults].join('\n'), problems: faults, moments };
}
