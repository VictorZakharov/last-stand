// The chair field's way in (PR 1537, a demonstration of Bulwark's virtual geometry kept for later sessions):
// `?go=chairs` on that PR's preview (https://pr-1537.ls.wellscoped.dev/?go=chairs) or a dev build loads the field
// beside the boot (engine/index.ts) and, once the lobby is up and a hero chosen, takes him into its room
// (data/houses/chairs.ts). Anywhere else the address does nothing, and nothing of the field is fetched. Once a page
// load; reload to go again. Its frames also run the way back past the tape (game/chairFieldEdge.ts) and the chairs
// round him as obstacles (game/chairFieldChairs.ts). Bound by the line marked "chair field" in `main.ts`.
import { G } from '../state';
import { isReadying } from './warm';
import { enterRoom } from './rooms';
import { chairFieldWanted } from '../engine/chairFieldGate';
import { stepChairFieldEdge } from './chairFieldEdge';
import { stepChairObstacles } from './chairFieldChairs';

/** seconds the lobby must have stood ready before he's taken in, so the village is seen first */
const SETTLE = 1;

let pending = chairFieldWanted();
let ready = 0;

/** A frame of the lobby: the hero taken into the field once it's stood ready a moment (main.ts). */
export function stepChairFieldGo(dt: number): void {
  stepChairFieldEdge(dt);
  stepChairObstacles();
  if (!pending) return;
  const waiting = G.mode !== 'menu' || !G.profile || G.arena.hallShown || G.arena.room !== null || isReadying();
  ready = waiting ? 0 : ready + dt;
  if (ready < SETTLE) return;
  pending = false;
  enterRoom('chairs');
}
