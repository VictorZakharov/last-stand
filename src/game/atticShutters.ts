// The attic's shutters thrown open: the first thing the hero does up there, as it's too dark to look for anything. The
// two leaves swing back over a second and a half and the light comes in with them. Open once, they stay open for this
// hero (the quest's step), and stand open whenever the attic is shown after it.
import { G } from '../state';
import { atticMoves } from '../world/atticMoves';
import { atticSounds } from '../core/sounds/shutters';
import { clamp, smooth } from '../util';
import { villageUse } from './villageUses';

declare module '../data/village' {
  interface VillageUses { shutters: true }
}

/** how long they take (s) */
const TAKES = 1.6;
let at = 0, opening = false;
let told: () => void = () => undefined;
let wanted: () => boolean = () => true;

/** `open`: whether this hero has opened them before; `done`: they're open now (game/atticQuest.ts). */
export function shuttersKept(open: () => boolean, done: () => void): void {
  wanted = open;
  told = done;
}

/** Whether they stand shut and can be opened. */
export const shuttersShut = (): boolean => !wanted() && !opening;

export function updateShutters(dt: number): void {
  if (G.arena.room !== 'attic') {
    opening = false;
    at = wanted() ? 1 : 0;
    return;
  }
  if (opening) {
    at = Math.min(1, at + dt / TAKES);
    if (at >= 1) {
      opening = false;
      told();
    }
  } else at = wanted() ? 1 : 0;
  // (slow to start, as a leaf that has hung shut for forty years, then swinging free)
  atticMoves()?.shutters(smooth(clamp(at, 0, 1) ** 1.4));
}

villageUse('shutters', {
  use() {
    if (!shuttersShut() || G.player.seized) return;
    opening = true;
    atticSounds.shutters();
  },
  shows: () => opening,
});
