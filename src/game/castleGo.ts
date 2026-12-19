// The castle's way in (data/houses/castle.ts, a demonstration of Bulwark's virtual geometry): `?go=castle` on a PR's
// preview or in a dev build takes the hero into its room once the lobby is up and a hero chosen. Anywhere else the
// address does nothing, and nothing of the castle is fetched (its room is a chunk of its own, world/castleRoom.ts).
// Once a page load; reload to go again. Bound by the line marked "castle" in `main.ts`.
import { G } from '../state';
import { isReadying } from './warm';
import { enterRoom } from './rooms';

/** the previews whose address may ask for it: a PR's */
const PREVIEW = /^pr-\d+\.ls\.wellscoped\.dev$/;
/** seconds the lobby must have stood ready before he's taken in, so the village is seen first */
const SETTLE = 1;

/** Whether this page's address asks for the castle where it may. */
export function castleWanted(): boolean {
  if (typeof location === 'undefined') return false;
  if (!PREVIEW.test(location.hostname) && !import.meta.env.DEV) return false;
  return new URLSearchParams(location.search).get('go') === 'castle';
}

let pending = castleWanted();
let ready = 0;

/** A frame of the lobby: the hero taken into the castle once it's stood ready a moment (main.ts). */
export function stepCastleGo(dt: number): void {
  if (!pending) return;
  const waiting = G.mode !== 'menu' || !G.profile || G.arena.hallShown || G.arena.room !== null || isReadying();
  ready = waiting ? 0 : ready + dt;
  if (ready < SETTLE) return;
  pending = false;
  enterRoom('castle');
}
