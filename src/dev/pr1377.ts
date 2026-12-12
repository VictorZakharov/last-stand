// PR 1377's preview seed (#995: the war table's Known Lands). To look at the table at once, the preview opened with
// `?at=table` puts the hero at the war table in the Homestead as soon as the lobby is open, as leaving a run begun
// there does (`backToWarTable`), and `window.__pr1377.stand(x, z, facing)` stands him anywhere in the room (its
// metres; facing as `G.player.facing`) to see it from another side, and `look(...)` flies the free camera close. Only
// on that PR's host, or in a dev build with `?pr1377`; it lives in the developer mode, so it is in no production
// build. Bound by the one line marked "PR 1377" in `index.ts`: to remove it, unbind that line and delete this file,
// as with `pr1341.ts`.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { heroSelectOpen } from '../ui/heroSelect';
import { faceCamera } from '../core/renderer';
import { groundHeight } from '../world/ground';
import { backToWarTable, roomHere } from '../game/rooms';
import { goUse } from '../game/village';
import { HOUSE_OBJECTS } from '../data/houses';
import { placeFreeCam, setFreeCam } from './freeCam';
import { time } from './index';

const HOST = 'pr-1377.ls.wellscoped.dev';

/** Whether this page is PR 1377's preview (or a dev build asked to act as it). */
function onPr1377(): boolean {
  if (typeof location === 'undefined') return false;
  if (location.hostname === HOST) return true;
  return import.meta.env.DEV && new URLSearchParams(location.search).has('pr1377');
}

/** Stand the hero at the war table once the lobby is open, when the link asks (`?at=table`); and offer `stand`. */
export function startPr1377(): void {
  if (!onPr1377()) return;
  Object.assign(window, {
    __pr1377: {
      stand(x: number, z: number, facing: number): void {
        G.player.place(new Vec3(x, groundHeight(x, z), z), facing);
        faceCamera(facing);
      },
      /** the game frozen and the free camera at the war table plus (x, y, z) metres, looking at it plus (tx, ty, tz),
       *  to see its map close; `look()` alone gives the game back */
      look(x?: number, y = 0, z = 0, tx = 0, ty = 0.84, tz = 0): void {
        if (x === undefined) { setFreeCam(false); time.frozen = false; return; }
        const table = G.scene.getObjectByName('war table');
        if (!table) return;
        const at = table.getWorldPosition(new Vec3());
        const dx = tx - x, dy = ty - y, dz = tz - z;
        setFreeCam(true);
        time.frozen = true;
        placeFreeCam(new Vec3(at.x + x, at.y + y, at.z + z), Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
      },
      /** the war table used, as a click on it uses it: walked to, its card opened */
      plan(): void {
        const table = HOUSE_OBJECTS.find((o) => o.id === 'warTable');
        if (table) goUse(table);
      },
      /** where things stand, to tell why the room isn't shown */
      state: () => ({ mode: G.mode, here: roomHere(), room: G.arena.room, hall: G.arena.hallShown, at: [G.player.pos.x, G.player.pos.z] }),
    },
  });
  if (new URLSearchParams(location.search).get('at') !== 'table') return;
  // (asked again till he stands in the room with it shown, the lobby's opening done: asked as it opened, the hall
  // shown over the village after it left him in the dark)
  let tries = 0, settled = 0;
  let placed: Vec3 | null = null;
  const wait = window.setInterval(() => {
    if (++tries > 600 || G.mode === 'run') { window.clearInterval(wait); return; }
    if (G.mode !== 'menu' || heroSelectOpen() || G.arena.hallShown) { settled = 0; placed = null; return; }
    // (kept there: the lobby's opening has put him back in the village after he was stood at the table)
    const there = roomHere() === 'records' && G.arena.room === 'records' && placed !== null
      && Math.hypot(G.player.pos.x - placed.x, G.player.pos.z - placed.z) < 1;
    if (there) { if (++settled > 8) window.clearInterval(wait); return; }
    settled = 0;
    if (placed && roomHere() === 'records' && tries % 4 !== 0) return;
    backToWarTable(0);
    window.setTimeout(() => { if (roomHere() === 'records') placed = G.player.pos.clone(); }, 400);
  }, 500);
}
