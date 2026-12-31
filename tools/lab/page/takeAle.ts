// A mug of the tavern's ale taken up and drunk as a player does it (from Kenneth's round 3: the mug waits on the
// counter, never handed over by itself; E takes the one the pointer is on; then Drink or Put down, by E and F or the
// buttons at the screen's foot): the mouse moved onto the mug where the screen shows it, E pressed, and once the
// choice shows, E again. `lab tavern`, its first-person case and `lab coop --scenarios tavern` take their ale so.
import { G } from '../../../src/state';
import { Vec3 } from './sceneApi.ts';
import { drinkChoice } from '../../../src/game/drinkChoice';
import { cursorRay, input } from '../../../src/core/input';
import type { TavernKeeper } from '../../../src/world/tavernKeeper';
import type { Frame, Lab } from './lab';
import { builtRoom } from './roomFrame';

/** Runs `count` frames of the input given (a measure's own stepper, which reads its watch each frame, or the lab's). */
export type Stepper = (count: number, input: () => Frame) => Promise<unknown>;
const labSteps = (lab: Lab): Stepper => (count, input) => lab.step(count, input);

/** the frames the pointer is held on a mug before E is pressed (the camera's settling after a talk) */
const SETTLE = 45;

/** A full mug waiting on a top within `reach` m of this game's hero (the nearest), or -1. */
export function waitingMug(tv: TavernKeeper, reach = 1.3): number {
  const room = builtRoom('tavern').group;
  const at = room.worldToLocal(G.player.pos.clone());
  let best = -1, nearest = reach;
  for (const mug of tv.mugs.mugs) {
    if (mug.place.at !== 'bar' && mug.place.at !== 'table') continue;
    if (mug.full <= 0.5) continue;
    const apart = Math.hypot(mug.place.x - at.x, mug.place.z - at.z);
    if (apart < nearest) {
      nearest = apart;
      best = mug.id;
    }
  }
  return best;
}

/** The mug's position in CSS pixels, for a click or a tap on the canvas. */
export function mugOnPage(tv: TavernKeeper, id: number): { x: number; y: number } {
  G.camera.updateMatrixWorld();
  const at = tv.mugAt(id).project(G.camera);
  const box = G.renderer.domElement.getBoundingClientRect();
  return {
    x: Math.round(box.left + (at.x + 1) * box.width / 2),
    y: Math.round(box.top + (1 - at.y) * box.height / 2),
  };
}

/** Mug `id` (the nearest waiting one by default) taken up by E with the pointer on it (the lab's aim, which puts the
 *  mouse over a point every frame), held there a moment as the camera settles from the talk's view first. Whether a
 *  mug waited to be taken. */
/** what the game offered as the last take's E was pressed (said where a take fails) */
export let lastOffer = '';

/** Pick up a mug and drink the selected ale. */
export async function takeMug(
  lab: Lab,
  tv: TavernKeeper,
  id = waitingMug(tv),
  run: Stepper = labSteps(lab)
): Promise<boolean> {
  if (id < 0) return false;
  // (the talk that asked for it put away first, as a player does: open, its card took the pointer over the bar)
  if (document.querySelector('#talk:not(.hidden)')) await run(1, () => ({ keys: ['escape'], aim: tv.mugAt(id) }));
  await run(SETTLE, () => ({ aim: tv.mugAt(id) }));
  lastOffer = `offered ${tv.doing().offered} as E was pressed, the mouse at ${input.mouse.x.toFixed(0)},` +
    `${input.mouse.y.toFixed(0)}, ray ${cursorRay() ? 'some' : 'none'}, aim ${input.aim ? 'set' : 'none'}, room ` +
    `${G.arena.room}`;
  await run(1, () => ({ keys: ['e'], aim: tv.mugAt(id) }));
  return true;
}

/** where the pointer is put on the floor round the hero (m from him, x and z): the room's side of him first, and the
 *  next where something E uses lies under it there (a stool drawn out, someone walking by) */
const ROUND_HIM: readonly (readonly [number, number])[] = [[-0.6, 0.5], [-0.6, -0.5], [-1.1, 0], [0, 0.9], [0, -0.9],
  [-1.6, 0], [-1.6, 0.8], [-1.6, -0.8], [-1.1, 1.3], [-1.1, -1.3]];
let spot = 0;
/** A point on the floor beside the hero, where the pointer was last off everything E uses. */
export const besideHim = (): Vec3 => G.player.pos.clone().add(new Vec3(ROUND_HIM[spot][0], 0, ROUND_HIM[spot][1]));
/** the frames the pointer is given at each spot to be off what else E would use */
const OFF_IN = 30;

/** The pointer moved off what else E would use (Bertram behind the mug just taken, a stool) till the drink's button
 *  says E is its own, as a player moves it before he drinks. Whether it came to. */
export async function offOthers(run: Stepper): Promise<boolean> {
  for (let tried = 0; tried < ROUND_HIM.length; tried++) {
    for (let frame = 0; frame < OFF_IN && !drinkChoice.eDrinks; frame++) await run(1, () => ({ aim: besideHim() }));
    await run(1, () => ({ aim: besideHim() }));
    if (drinkChoice.eDrinks) return true;
    spot = (spot + 1) % ROUND_HIM.length;
  }
  return false;
}

/** The choice of the mug in his hand answered: Drink by E, Put down by F (one frame), if it's shown. */
export async function pickAle(lab: Lab, pick: 'drink' | 'down', run: Stepper = labSteps(lab)): Promise<boolean> {
  if (!drinkChoice.shown) return false;
  if (pick === 'drink' && !(await offOthers(run))) return false;
  await run(1, () => ({ keys: [pick === 'drink' ? 'e' : 'f'], aim: besideHim() }));
  return true;
}

/** Whether the choice of what to do with the mug in his hand is shown. */
export const choosingAle = (): boolean => drinkChoice.shown;
