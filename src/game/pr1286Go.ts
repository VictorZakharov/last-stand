// PR 1286's test shortcut, from Kenneth (8 Dec): `?go=cave` takes the hero straight into the stone chamber once the
// lobby is up (a first visit: once a hero is chosen), `?go=boss` begins the trial there too, so the cave and its
// fight (and their music) can be tried without the walk. On that PR's preview, or a dev build with `?pr1130Trials`
// (the seed that opens the way down, loot/pr1130Trials.ts). Once a page load; reload to go again. Bound by the lines
// marked "PR 1286" in `main.ts`: to remove it, unbind those.
import { G } from '../state';
import { pr1130WayOpen } from '../loot/pr1130Trials';
import { isReadying } from './warm';
import { enterRoom } from './rooms';
import { beginTrial } from './trialFight';

const wanted = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('go');
/** seconds the place must have stood ready before the next step, so each is seen arriving */
const SETTLE = 1.5;
let stage: 'lobby' | 'chamber' | 'done' = wanted === 'cave' || wanted === 'boss' ? 'lobby' : 'done';
let ready = 0;

export function stepPr1286Go(dt: number): void {
  if (stage === 'done' || !pr1130WayOpen()) return;
  const inChamber = G.arena.room === 'trials';
  const waiting = G.mode !== 'menu' || G.arena.hallShown || isReadying() || (stage === 'chamber' && !inChamber);
  ready = waiting ? 0 : ready + dt;
  if (ready < SETTLE) return;
  ready = 0;
  if (stage === 'lobby') {
    stage = wanted === 'boss' ? 'chamber' : 'done';
    if (!inChamber) enterRoom('trials');
    return;
  }
  stage = 'done';
  void beginTrial();
}
