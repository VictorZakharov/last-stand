// The fixed footer must keep Open the room in place while Dedicated server changes. Read the
// drawn button, not the one-pixel DOM mirror. The canary moves the real button between readings.
import { boxOf, type Lab } from './lab';
import { plantInCoop } from './coopPlant';
import type { Planted } from './uiKit';

/** what the check found: its lines and its problems */
export interface TickFound { lines: string[]; problems: string[] }

/** the canary's plant, as `lab ui`'s state looks for it (`caught` in ../uiKit.ts) */
export const TICK_CANARY: Planted = { name: 'ticking Dedicated server moved', what: 'Open the room shifted on check' };

/** The old page has no kit to plant the shift in. */
let planted = false;
/** Include the dedicated server toggle faults in the UI checks. */
export function tickCanaries(others: Planted[]): Planted[] {
  return planted ? [...others, TICK_CANARY] : others;
}

/** how far Open the room may move as the tick changes (css px) */
const STILL = 0.5;
/** frames for the kit to lay the dialog out again after a tick */
const LAID_OUT = 3;

/** Open the room's place where the engine draws it (css px). */
function placeOf(button: HTMLElement): { top: number; left: number } {
  const box = boxOf(button);
  return { top: box.top, left: box.left };
}

/** Dedicated server ticked and put back on the create page (`showPage` shows the page Open the room is on), Open the
 *  room read before and after each. */
export async function serverTickStill(showPage: (selector: string) => Promise<HTMLElement | null>, canary: boolean,
  lab: Lab): Promise<TickFound> {
  const host = await showPage('#btn-coop-host');
  const tick = document.querySelector<HTMLInputElement>('#coop #coop-room-server');
  if (!host || !tick || tick.disabled) {
    return { lines: [], problems: ['coop: the create page has no Dedicated server to tick, or no Open the room'] };
  }
  await lab.step(LAID_OUT);
  const before = placeOf(host);
  tick.click();
  const undo = canary ? plantInCoop([{ at: '#coop #btn-coop-host', box: { margin: [-24, 0, 0, 0] } }]) : null;
  planted = !!undo;
  await lab.step(LAID_OUT);
  const ticked = placeOf(document.querySelector<HTMLElement>('#coop #btn-coop-host') ?? host);
  undo?.();
  tick.click();
  await lab.step(LAID_OUT);
  const moved = Math.max(Math.abs(ticked.top - before.top), Math.abs(ticked.left - before.left));
  const line = `coop: Dedicated server ticked, Open the room moved ${moved.toFixed(1)} px`;
  const problems = moved > STILL ? [`coop: ticking Dedicated server moved Open the room ${moved.toFixed(1)} px`] : [];
  return { lines: [line], problems };
}
