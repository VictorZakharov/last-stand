// `lab ui --states versus`' cooldowns: the possessed witch's first move (her Bolt) made as her player makes it (the
// bar's slot pressed, `pressMove`, carried by the controls to the simulator's `drive`), and the bottom bar's slot then
// read: its seconds left, its sweep, both on the slot the HUD draws from (from play: "all foe skills need to display
// their cooldown, for example when shooting, I dont think it shows now"). Its canary stops the simulator telling the
// HUD of the move (`moveMade.tell` silenced), so the slot shows no cooldown and must be caught.
import { G } from '../../../src/state';
import { moveIn, movesOf } from '../../../src/entities/foeMoves';
import { moveMade } from '../../../src/entities/possessed';
import { pressMove } from '../../../src/game/versus';
import { possessedHere } from '../../../src/net/versus';
import type { Enemy } from '../../../src/entities/enemy';
import type { Found, Planted } from './uiKit';
import type { Lab, Pictured } from './lab';

/** the canary's plant: the simulator never tells the HUD a move was made */
export const COOLDOWN_CANARY: Planted = { name: 'a move made showed no cooldown on its slot', what: 'the move untold' };

/** the move pressed: the witch's first, her Bolt (the left button's) */
const SHOT = 0;
/** the most frames the foe is waited for to be free, and the shot to be made */
const WAIT_FRAMES = 400;
/** the frames the slot is read after the shot is made: past a frame or two of the bar following the page */
const READ_AFTER = 10;

/** The bottom bar's slot `i`: its seconds' words and its sweep's share (%), as the page hands them to the engine. */
function slotCooling(i: number): { words: string; sweep: number } {
  const slot = document.querySelectorAll<HTMLElement>('#hotbar .slot')[i];
  const words = slot?.querySelector('.cdt')?.textContent?.trim() ?? '';
  const sweep = parseFloat(slot?.querySelector<HTMLElement>('.cd')?.style.getPropertyValue('--p') ?? '') || 0;
  return { words, sweep };
}

/** Frames stepped until `done`, at most `most`; whether it came. */
async function stepUntil(lab: Lab, done: () => boolean, most: number): Promise<boolean> {
  for (let frames = 0; frames < most; frames++) {
    if (done()) return true;
    await lab.step(1);
  }
  return done();
}

/** The witch `foe`'s Bolt pressed as her player presses it, and its slot's cooldown read. */
export async function cooldownShown(lab: Lab, foe: Enemy, canary: boolean): Promise<Found> {
  const found: Found = { lines: [], problems: [] };
  const move = movesOf(foe)[SHOT];
  const told = moveMade.tell;
  if (canary) moveMade.tell = () => {};
  try {
    await stepUntil(lab, () => !foe.action && moveIn(foe, SHOT) <= 0, WAIT_FRAMES);
    const made = await stepUntil(lab, () => {
      if (moveIn(foe, SHOT) <= 0) pressMove(SHOT);
      return moveIn(foe, SHOT) > 0;
    }, WAIT_FRAMES);
    if (!made) {
      found.problems.push(`versus: the witch's ${move?.name ?? 'first move'} was never made by its press`);
      return found;
    }
    await lab.step(READ_AFTER);
    const left = moveIn(foe, SHOT);
    const shown = slotCooling(SHOT);
    found.lines.push(`versus cooldown: ${move.name} made at ${G.time.toFixed(2)} s, ${left.toFixed(2)} s left,`
      + ` its slot says "${shown.words}" swept ${shown.sweep.toFixed(1)}%`);
    if (!shown.words || shown.sweep <= 0) found.problems.push(`versus: ${COOLDOWN_CANARY.name}`);
  } finally {
    moveMade.tell = told;
  }
  return found;
}

/** The bottom bar pictured as the played foe's Bolt cools down, for the eye: the shade and the seconds as drawn. */
export async function coolingPictured(lab: Lab): Promise<Pictured[]> {
  const foe = possessedHere();
  if (!foe) return [];
  await stepUntil(lab, () => !foe.action && moveIn(foe, SHOT) <= 0, WAIT_FRAMES);
  await stepUntil(lab, () => {
    if (moveIn(foe, SHOT) <= 0) pressMove(SHOT);
    return moveIn(foe, SHOT) > 0;
  }, WAIT_FRAMES);
  await lab.step(READ_AFTER);
  return [await lab.screenNow('versus-cooldown', [], '#bottombar')];
}
