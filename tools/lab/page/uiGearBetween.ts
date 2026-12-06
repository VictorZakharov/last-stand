// tools/lab ui `gearBetween` (and `gearBetweenTouch`'s): the inventory opened between a run's waves
// (src/game/gearBetweenWaves.ts; from the owner: "lets make it possible to view inventory between waves, change gear
// if player wants... not including pending gear ofc... only what players owned at the start of run").
// The run is held at its choice after a wave (`Lab.holdChoice`) with a bag of finds, then I (or the touch Bag
// button) opens it: pictured with the choice beside it at every screen, and read:
// - the panels open, and no item of the run's bag among them (loot stays hidden until banked);
// - on a desktop the run's bottom bar whole beside the bag's panel, none of it under it, its orbs drawn
//   (`gearBarClear.ts`), and the choice in the middle of that room, glided there (`gearChoiceClear.ts`);
// - the village's crest not shown over the run (it lay on the choice's title);
// - the panels put away as the next wave's countdown begins.
// A swap, a throw and where a thrown item goes after are `lab gearbetween`'s.
// Canaries: one of the bag's finds put in his inventory before it opens, which must be found shown; and on a
// desktop the bar and the choice left in the window's middle, the bar's orbs left out, and the choice placed with
// no glide; the crest shown again.
import { G } from '../../../src/state';
import { showDecision } from '../../../src/ui/hud';
import { makeItem } from '../../../src/loot/items';
import { gearOpenBetweenWaves, setGearBetweenWaves } from '../../../src/game/gearBetweenWaves';
import type { Item, RarityId } from '../../../src/types';
import type { Lab } from './lab';
import { closeDecision, unfolded } from './uiDecision';
import { touchMode } from './uiTouch';
import type { Found } from './uiKit';
import { barClearOfBag } from './gearBarClear';
import { choiceGlides } from './gearChoiceClear';

/** the run's bag as the choice holds it: finds that must never show */
const BAG: RarityId[] = ['legendary', 'rare', 'common'];
/** frames for the panels to open or close and the engine to draw them */
const SETTLE_FRAMES = 4;
/** the problem the canary must raise */
export const GEAR_CANARY = { name: 'run\'s bag shown', what: 'a find of the run put in his inventory' };
/** the crest's canary: the village's name shown over the run again */
export const CREST_CANARY = { name: 'crest shown in the run', what: 'the village\'s crest shown over the run' };

/** What the state set and must put back. */
interface Held {
  bag: Item[];
  planted: Item | null;
}
let held: Held | null = null;

/** The run at its choice after a wave with a bag of finds; then the inventory opened by I, or on touch by the Bag
 *  button. */
async function openGear(lab: Lab, touch: boolean): Promise<void> {
  const run = G.run;
  if (!run) throw new Error('gearBetween: no run');
  if (touch) await touchMode(lab);
  held = { bag: run.bag, planted: null };
  lab.holdChoice(true);
  run.bag = BAG.map((rarity) => makeItem({ slot: 'weapon', rarity }));
  await lab.step(1);
  showDecision();
  await unfolded(lab);
  if (touch) await tapBag(lab);
  else await lab.press('KeyI');
  await lab.step(SETTLE_FRAMES);
}

/** The touch Bag button tapped where it's drawn. */
async function tapBag(lab: Lab): Promise<void> {
  const bag = document.querySelector<HTMLElement>('#touch-village .tv-bag');
  if (!bag?.checkVisibility()) return;
  const box = bag.getBoundingClientRect();
  await lab.tap({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
}

/** The desktop's state opened. */
export const openGearBetween = (lab: Lab): Promise<void> => openGear(lab, false);
/** The touch state opened. */
export const openGearBetweenTouch = (lab: Lab): Promise<void> => openGear(lab, true);

/** The panels put away, the run held in its countdown again as the set-up had it. */
export async function closeGearBetween(lab: Lab): Promise<void> {
  setGearBetweenWaves(false);
  closeDecision();
  lab.holdChoice(false);
  if (held && G.run) G.run.bag = held.bag;
  if (held?.planted) G.profile.inventory = G.profile.inventory.filter((item) => item !== held!.planted);
  held = null;
  await lab.step(SETTLE_FRAMES);
}

/** Whether `item` shows among the panels. */
const shown = (item: Item): boolean =>
  !!document.querySelector<HTMLElement>(`[data-item="${item.id}"]`)?.checkVisibility();

/** Each of the run's finds shown among the panels, as problems. */
function bagHidden(lines: string[], problems: string[]): void {
  const seen = (G.run?.bag ?? []).filter(shown);
  lines.push(`  the run's bag: ${G.run?.bag.length ?? 0} finds, ${seen.length} shown`);
  if (seen.length) problems.push(`gearBetween: the run's bag shown (${seen.map((item) => item.rarity).join(', ')})`);
}

/** The village's crest, which the lobby's panels bring with them, not shown over the run; with the canary, again
 *  with it shown as the lobby shows it. */
function crestHidden(canary: boolean, lines: string[], problems: string[]): void {
  const crest = document.querySelector<HTMLElement>('.menu-crest');
  if (!crest) return;
  const shows = (): boolean => crest.checkVisibility();
  lines.push(`  the village's crest: ${shows() ? 'shown' : 'not shown'}`);
  if (shows()) problems.push('gearBetween: the village\'s crest shown in the run, over the choice');
  if (!canary) return;
  crest.style.display = 'flex';
  if (shows()) problems.push(`gearBetween: the village's ${CREST_CANARY.name} (planted)`);
  crest.style.display = '';
}

/** The next wave's countdown begun: the panels put away. */
async function goneAtCountdown(lab: Lab, lines: string[], problems: string[]): Promise<void> {
  lab.holdChoice(false);
  await lab.step(2);
  const open = gearOpenBetweenWaves();
  lines.push(`  at the countdown: ${open ? 'still open' : 'put away'}`);
  if (open) problems.push('gearBetween: the inventory stayed open into the next wave\'s countdown');
  lab.holdChoice(true);
}

/** Why the inventory isn't open: each thing it waits on, as a line. */
function whyClosed(): string {
  const p = G.player;
  return `  (mode ${G.mode}, phase ${G.run?.phase}, duel ${!!G.run?.duel}, active ${p.active}, `
    + `in the run ${p.inRun}, alive ${p.alive}, downed ${!!p.downed})`;
}

/** What the state reads (the module's header), the bar against the bag's panel where `desktop`; with the canary,
 *  a find planted in his inventory first. */
export async function gearBetweenShown(lab: Lab, canary: boolean, desktop = false): Promise<Found> {
  const lines: string[] = [];
  const problems: string[] = [];
  if (canary && held && G.run?.bag[0]) {
    held.planted = G.run.bag[0];
    G.profile.inventory.push(held.planted);
    setGearBetweenWaves(false);
    await lab.step(2);
    setGearBetweenWaves(true);
    await lab.step(SETTLE_FRAMES);
  }
  const open = gearOpenBetweenWaves();
  lines.push(`  the inventory between waves: ${open ? 'open' : 'not open'}`);
  if (!open) {
    lines.push(whyClosed());
    problems.push('gearBetween: the inventory didn\'t open between waves');
    return { lines, problems };
  }
  bagHidden(lines, problems);
  crestHidden(canary, lines, problems);
  if (desktop) await barClearOfBag(lab, canary, lines, problems);
  if (desktop) await choiceGlides(lab, canary, lines, problems);
  await goneAtCountdown(lab, lines, problems);
  return { lines, problems };
}
