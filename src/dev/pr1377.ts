// PR 1377's preview seed (#995: the war table's Known Lands). To look at the table at once, the preview opened with
// `?at=table` puts the hero at the war table in the Homestead as soon as the lobby is open, as leaving a run begun
// there does (`backToWarTable`), and `window.__pr1377.stand(x, z, facing)` stands him anywhere in the room (its
// metres; facing as `G.player.facing`) to see it from another side. Only on that PR's host, or in a dev build with
// `?pr1377`; it lives in the developer mode, so it is in no production build. Bound by the one line marked "PR 1377"
// in `index.ts`: to remove it, unbind that line and delete this file, as with `pr1341.ts`.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { heroSelectOpen } from '../ui/heroSelect';
import { faceCamera } from '../core/renderer';
import { groundHeight } from '../world/ground';
import { backToWarTable, roomHere } from '../game/rooms';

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
      /** where things stand, to tell why the room isn't shown */
      state: () => ({ mode: G.mode, here: roomHere(), room: G.arena.room, hall: G.arena.hallShown, at: [G.player.pos.x, G.player.pos.z] }),
    },
  });
  if (new URLSearchParams(location.search).get('at') !== 'table') return;
  // (asked again till he stands in the room with it shown, the lobby's opening done: asked as it opened, the hall
  // shown over the village after it left him in the dark)
  let tries = 0, settled = 0;
  const wait = window.setInterval(() => {
    if (++tries > 600 || G.mode === 'run') { window.clearInterval(wait); return; }
    if (G.mode !== 'menu' || heroSelectOpen() || G.arena.hallShown) { settled = 0; return; }
    if (roomHere() === 'records' && G.arena.room === 'records') { if (++settled > 8) window.clearInterval(wait); return; }
    settled = 0;
    backToWarTable(0);
  }, 500);
}
