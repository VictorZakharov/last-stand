// The inventory between a run's waves (from the owner: "lets make it possible to view inventory between waves, change
// gear if player wants... not including pending gear ofc... only what players owned at the start of run"): while the
// choice after a wave stands, I (or the touch Bag button) opens the hero's equipment, attributes, skills and inventory,
// the lobby's own panels, over the battleground. What the run has found stays in its bag, unseen until banked
// (`gainLoot` in game/run.ts), so only what he owned as the run began is there. Nothing is thrown on the floor in a
// run (`ui/menus.ts`), the stash stays at the chest, and a change of gear keeps his health's share
// (`gearChangedInRun` in main.ts): no heal for a swap. The panels go as the choice does: the next wave's countdown,
// the bank, a fall.
import { setIdClass } from '../ui/domCache';
import { G } from '../state';
import { barLayout, openPanels, panelsOpen, showMenu } from '../ui/menus';

/** whether the panels were opened between waves (and so are this module's to put away) */
let open = false;

/** whether the HUD was last told the bar stands beside the panels (`#hud.bag-beside`) */
let beside = false;

/** The run's bottom bar stood in the room the panels leave it while they're open where they stand side by side
 *  (`barLayout`: a desktop's), as the lobby's bag has it (ui/barRoom.ts `besideBag`): in the window's middle its
 *  energy's orb and half its bar lay under the bag's panel. Written only as it changes. */
function barBeside(on: boolean): void {
  if (on === beside) return;
  beside = on;
  setIdClass('hud', 'bag-beside', on);
}

/** Whether the inventory can be opened now: a run's wave cleared, its choice still to come for this player. */
export function gearOpenable(): boolean {
  const run = G.run;
  if (G.mode !== 'run' || !run || run.duel || run.phase !== 'cleared') return false;
  return G.player.active && G.player.inRun && G.player.alive && !G.player.downed;
}

/** Whether the inventory is open between waves. */
export const gearOpenBetweenWaves = (): boolean => open && panelsOpen() !== null;

/** The inventory opened between waves (`on`) or put away; opened only where `gearOpenable`. */
export function setGearBetweenWaves(on: boolean): void {
  if (on === open) return;
  if (on && !gearOpenable()) return;
  open = on;
  document.body.classList.toggle('gear-between', on);
  barBeside(on && barLayout());
  if (on) {
    showMenu(true);
    openPanels('inventory');
  } else {
    openPanels(null);
    showMenu(false);
  }
}

/** I's toggle between waves. */
export function toggleGearBetweenWaves(): void { setGearBetweenWaves(!open); }

/** Every frame: the panels put away once the choice is gone (the next wave's countdown, a bank, a fall, the run's
 *  end), or once a player put them away himself (Esc, the rail's close). */
export function updateGearBetweenWaves(): void {
  if (!open) return;
  if (!gearOpenable() || panelsOpen() === null) setGearBetweenWaves(false);
  // (the screen turned or touch taken up with them open: one panel at a time has no room beside it)
  else barBeside(barLayout());
}
