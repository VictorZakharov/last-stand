// The war table's link (#995, first PR 1377's preview seed): `?at=table` puts the hero at the war table in the
// Homestead as soon as the lobby is open, as leaving a run begun there does (`backToWarTable`), its boards given three
// clears where they have none, and `window.__table.stand(x, z, facing)` stands him anywhere in the room (its metres;
// facing as `G.player.facing`) to see it from another side, and `look(...)` flies the free camera close. It lives in
// the developer mode (a PR's preview, a dev build), so it is in no production build. `lab training --preview` and
// the war table's pictures use it.
import { Vec3 } from '../engine/api/index.ts';
import { G } from '../state';
import { heroSelectOpen } from '../ui/heroSelect';
import { loadingLeft } from '../ui/loading';
import { faceCamera } from '../core/renderer';
import { groundHeight } from '../world/ground';
import { backToWarTable, roomHere } from '../game/rooms';
import { goUse } from '../game/village';
import { HOUSE_OBJECTS } from '../data/houses';
import { trialKey, TRIAL } from '../data/trials';
import { boardOf } from '../game/trials';
import { setWarMode } from '../game/warTable';
import { saveProfile } from '../loot/profile';
import { placeFreeCam, setFreeCam } from './freeCam';
import { time } from './index';

/** Whether the address asks for the war table (`?at=table`). */
function atTable(): boolean {
  return typeof location !== 'undefined' && new URLSearchParams(location.search).get('at') === 'table';
}

/** Give the boards three distinct clears. A board is shared across heroes, so only fill empty ones.
 *  Leave Hollis's handover alone and keep any times the player has set. */
export function seedTableRecords(): boolean {
  const trials = { ...G.profile.records.trials };
  let changed = false;
  for (const biome of ['crypt', 'forest'] as const) {
    for (const [id, times] of [
      ['glass', [267.5]], ['unseen', [381.3]], ['armoured', [214.7, 227.8, 239.2, 258.1, 284.3]],
    ] as const) {
      if (boardOf(id, biome).length) continue;
      trials[trialKey(id, biome)] = times.map((t, i) => ({
        t: t + (biome === 'forest' ? 24 : 0), reached: TRIAL.gauntlet.waves,
        with: [], at: Date.UTC(2026, 10, 23 - i),
      }));
      changed = true;
    }
  }
  if (changed) G.profile.records.trials = trials;
  return changed;
}

/** Stand the hero at the war table once the lobby is open, when the link asks (`?at=table`); and offer `stand`. */
export function startTableLink(): void {
  if (!atTable()) return;
  if (seedTableRecords()) saveProfile(G.profile);
  setWarMode('challenge');
  Object.assign(window, {
    __table: {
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
  // The menu exists before openAtOneOfTheStarts places the hero outdoors. Entering a room
  // earlier left that outdoor position in the Homestead, beyond its walls in the dark.
  const enter = (): void => {
    if (G.mode !== 'menu') return;
    if (heroSelectOpen() || G.arena.hallShown) {
      requestAnimationFrame(enter);
      return;
    }
    backToWarTable(G.player.slot);
  };
  void loadingLeft.then(enter);
}
