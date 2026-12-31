// The room of `lab patch --player`'s pages stepped as fast as they can follow, and read off the wire: what the checks
// of patchBanks.mjs and patchVersus.mjs share.

/** ticks run a real second: faster than the room's 30, so a wave takes seconds, and slow enough for pages to follow */
const TICKS_A_SECOND = 120;
/** more life than any foe of a first wave; a blow on a later one is cut to the most his gear could deal */
const BLOW = 1000;
let blows = 1e6;

/** Wait a given number of milliseconds between player steps. */
export const wait = (ms) => new Promise((done) => setTimeout(done, ms));

/** The world's events the server has told since it was last lost. */
export const events = ({ told }) => told.flatMap(({ ch, data }) => (ch === 'w' && data.x) || []);

/** The foes standing, as the server last told them, or those within `reach` of a place. */
export function standing(patch, { x, z, reach } = { x: 0, z: 0, reach: Infinity }) {
  const told = patch.told.findLast(({ ch, data }) => ch === 'w' && data.s);
  const foes = told?.data.s.e ?? [];
  return foes.filter(([, foeX, foeZ]) => Math.hypot(foeX - x, foeZ - z) < reach).map(([id]) => id);
}

/** Blows from the host's hero on each foe of `ids`, as his page would send them. */
export function strike(patch, server, ids) {
  if (!ids.length) return;
  const data = ids.map((id) => [++blows, id, BLOW, 0, 0]);
  patch.server.message(patch.room, { id: 'host' }, [{ ch: 'dmg', to: server, data }]);
}

/** The room's ticks run until `reached` answers. */
export async function play(patch, reached, what) {
  for (let ticks = 0; ticks < 3000; ticks++) {
    const answer = reached();
    if (answer) return answer;
    await patch.server.tick(patch.room);
    if (ticks % 4 === 0) await wait(4000 / TICKS_A_SECOND);
  }
  throw Error('the room never came to: ' + what);
}

/** The room's ticks run while its pages come to `waited`. */
export async function meanwhile(patch, waited) {
  let settled = false;
  const done = () => { settled = true; };
  waited.then(done, done);
  await play(patch, () => settled, 'what its pages were waited for');
  return waited;
}

/** The room's process lost, and a new one on what the room had saved in `memory`: what it says as it's back. */
export async function restart(patch, memory) {
  await patch.loseServer(memory);
  const resumed = () => patch.told.find(({ data }) => data.t === 'fight-resumed');
  return (await play(patch, resumed, 'the fight taken up again')).data;
}
