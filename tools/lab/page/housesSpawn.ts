// `lab houses`' first frames in a house: the walls are left out or made ghosts by where the camera stands as
// `updateRooms` runs, ahead of the camera's own update, so each frame from the spawn is read and the first pictured:
// the walls must be as they stay from the first (from the review of #1216 and #1289).
import type { Lab, Pictured } from './lab';
import { enterRoom, leaveRoom } from '../../../src/game/rooms';
import type { RoomId } from '../../../src/data/houses';
import { builtRoom } from './roomFrame';

/** the frames read after the spawn: well past a ghost's fade (0.4 s) */
const FRAMES = 40;

/** The walls left out and those made, or coming to be, ghosts, in room `id` now. */
function walls(id: RoomId): string {
  const room = builtRoom(id);
  return `cut ${room.cutNow().join('+') || 'none'}, ghost ${room.ghostNow?.().join('+') || 'none'}`;
}

/** Spawned in house `id` from where he stands, its first frames read and the
 * first pictured; out of it again. Any frame with other
 *  walls than it settles on is a problem. */
export async function spawnFrames(lab: Lab, id: RoomId, moments: Pictured[],
): Promise<{ line: string; problems: string[] }> {
  enterRoom(id);
  const read: string[] = [];
  for (let frame = 1; frame <= FRAMES; frame++) {
    await lab.step(1);
    read.push(walls(id));
    if (frame === 1) moments.push(await lab.screen(`houses-${id}-spawn-first-frame`, [read[0]]));
  }
  const settled = read[read.length - 1];
  const wrong = read.findIndex((state) => state === settled);
  leaveRoom();
  await lab.step(FRAMES);
  const line = `${id} spawned: ${wrong} frame(s) with other walls than it settles on `
    + `(first: ${read[0]}; settled: ${settled})`;
  return { line, problems: wrong ? [line] : [] };
}
