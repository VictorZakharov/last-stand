// `lab decor`'s shared steps: what its checks find, the hero stood somewhere in the room he's in, and the doors of the
// houses walked through (`decor.ts` the shop's checks, `decorRecords.ts` the house of records').
import { Vec3 } from './sceneApi.ts';
import type { Lab, Pictured } from './lab';
import { G } from '../../../src/state';
import { enterRoom, leaveRoom } from '../../../src/game/rooms';
import { faceCamera, viewMode, type ViewMode } from '../../../src/core/renderer';
import { aloftAt, groundHeight, setAloft } from '../../../src/world/ground';
import type { RoomId } from '../../../src/data/houses';
import { viewBy } from './villageHallCull';

/** What the checks found: lines for the report, problems, and the moments pictured. */
export interface Findings { lines: string[]; problems: string[]; moments: Pictured[] }

/** the frames a stand or a click settles for, and the most a door may take to open */
export const SETTLE = 12;
const DOOR_FRAMES = 600;

/** The hero put at (x, z) of the room he's in, facing `facing`, in `view`, and let settle. */
export async function standAt(
  lab: Lab,
  x: number,
  z: number,
  facing: number,
  view?: ViewMode,
  floor = 0
): Promise<void> {
  if (view && viewMode() !== view) await viewBy(lab, view);
  G.player.walkTo = null;
  // (on the floor `floor` high: Homestead's loft over the room's, world/ground.ts)
  setAloft(aloftAt(floor));
  G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
  faceCamera(facing);
  await lab.step(SETTLE);
}

/** Into house `id` by its door, out of any he's in first. */
export async function goInto(lab: Lab, id: RoomId): Promise<void> {
  if (G.arena.room) leaveRoom();
  await lab.step(2);
  enterRoom(id);
  // The outer ward builds its people and uploads its grounds in parallel.
  // A cold run with a busy renderer can still be seating them at 600 frames.
  const limit = id === 'castle' ? 2 * DOOR_FRAMES : DOOR_FRAMES;
  // (the browser let go each frame: the Homestead's door waits for the
  // furniture's worker, furniture/world/furnitureWorker.ts,
  // whose messages never come while frames are stepped back to back)
  for (let frame = 0; frame < limit && G.arena.room !== id; frame++) {
    await lab.step(1);
    await window.__labClock.realFrame();
  }
  if (G.arena.room !== id) throw new Error(`lab: ${id} never opened (not within ${limit} frames)`);
  await lab.step(SETTLE);
}

/** Out of the room he's in, into the village. */
export async function goOut(lab: Lab): Promise<void> {
  leaveRoom();
  await lab.step(SETTLE);
}
