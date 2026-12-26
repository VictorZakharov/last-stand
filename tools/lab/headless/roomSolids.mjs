// `lab roomsolids`: `lab solids`' reading of a house's room (`page/solids.ts`: what's drawn at a body's height against
// what keeps bodies off) with the room stood in Node as the arena stands it (`stage.mjs`), so it answers in seconds on
// a PC too busy to boot the game.
import { startEngine } from './engine.mjs';
import { gameHost } from './host.mjs';
import { stageRoom } from './stage.mjs';

/** Room `id` read: what to say and what's wrong. */
export async function roomSolids({ room: id, canary }) {
  const began = performance.now();
  const host = await gameHost({ width: 1280, height: 720 });
  try {
    // (first, as `main.ts` comes to it: the game's modules import in a circle, and met elsewhere it isn't ready)
    await host.load('/src/ui/overlay/glyphs.ts');
    await startEngine(host.load);
    const { room } = await stageRoom(host.load, id);
    const { canaryFound, judgePlace, roomPlace } = await host.load('/tools/lab/page/solids.ts');
    room.group.updateMatrixWorld(true);
    const built = performance.now();
    const { lines, problems, taken } = judgePlace(roomPlace(id, room), canary);
    const took = `(stood in ${((built - began) / 1000).toFixed(0)} s, read in ${
      ((performance.now() - built) / 1000).toFixed(1)} s)`;
    if (!canary) return { lines: [...lines, took], problems };
    const caught = canaryFound(problems, taken);
    const told = `canary: the obstacle most alone taken away ${caught ? 'found' : 'unseen'}`;
    return { lines: [...lines, told, took], problems: caught ? [] : ['canary: an obstacle taken away went unseen'] };
  } finally {
    await host.close();
  }
}
