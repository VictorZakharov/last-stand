// Hollis's hunt in the training tracker's place (issue #929): a small card under the
// village's minimap, in the training's style, lit while the hunt is under way, out of doors
// and inside the houses alike (hud.ts stands the minimap's column there with this card alone), never in a run (a
// battleground's or the training grounds': from play, "Quest should not be visible if not complete in battle", where
// it stood under the fight's objectives and spoils).
// It stands beside the training's own card, never in its place, so a tutorial station and the
// hunt read together. All ten found, it says the hunt isn't done: the pages go back to Hollis,
// its next step lit in gold. Handed in, the artifact's card says the rest (ui/screens/artifact),
// and this one goes. Hollis's second quest, the way into the Trials (game/trialsQuest.ts), takes the same card once
// it's begun, while the hunt isn't under way: its step (the crack, then the stone chamber found) and what's next, till
// the stone has been touched (its trial is part 2's).
import { on } from '../events';
import { parchmentShown, questCount, questDone, questFound, questNeed, questStarted } from '../game/hollisQuest';
import { refreshParchments } from '../world/parchments';
import { refreshCirclet } from '../world/trophies/circlet';
import { visitedHome } from '../game/home';
import { HOLLIS_QUEST } from '../data/quests/hollis';
import { TRIALS_QUEST } from '../data/sunkenTrials';
import { ruinsOpen, trialsFound, trialsOf, trialsStarted } from '../game/trialsQuest';
import { G } from '../state';
import { wagonPending, wagonTrip } from '../game/wagon';
import { WAGON_HEALTH } from '../game/wagonTrip';
import { initQuestPanel } from './questPanel';
import { readCookie, writeCookie } from '../core/cookies';

/** the cookie keeping whether the card is folded to its header (`1`) or open */
const FOLDED_COOKIE = 'last-stand-quest-folded';
/** a harness's hold: the arrow does nothing (`lab quest --canary`) */
export const QUEST_FOLD = { dead: false };

let root: HTMLElement, title: HTMLElement, count: HTMLElement, hint: HTMLElement, next: HTMLElement, doneLine: HTMLElement;
let shown = false;
/** the quest the card shows: the hunt, the Trials' or none */
type Shows = 'hunt' | 'trials' | 'wagon' | null;
let lastEscort = '';
let showing: Shows = null;
let fold: HTMLButtonElement;

/** whether the card is wanted now: the hunt under way (from its start to its hand-in: done, the artifact's card told
 *  it) and the hero in the village or its houses, where the hunt is, never in a run */
const wanted = (): boolean => shows() !== null;

/** which quest the card shows now (the hunt first), out of a run and in the village or its houses alone */
function shows(): Shows {
  if (G.mode === 'run' || G.arena?.place !== 'village') return null;
  // Public travel uses the same encounter simulation but never takes over a quest card.
  if (wagonTrip()?.escort || wagonPending()) return 'wagon';
  if (questStarted() && !questDone()) return 'hunt';
  if (trialsStarted() && !trialsOf().touched) return 'trials';
  return null;
}

function render(): void {
  refreshParchments(parchmentShown);
  refreshCirclet(visitedHome()?.circlet ?? questDone());
  showing = shows();
  delete root.dataset.wagonHealth;
  if (!showing) { setShown(false); return; }
  setShown(true);
  if (showing === 'wagon') {
    const trip = wagonTrip();
    lastEscort = escortKey();
    if (!trip) {
      title.textContent = 'The Last Wagon';
      count.textContent = 'Wardenhollow';
      hint.textContent = 'Meet Rowan at the east gate.';
      next.textContent = 'East of the fountain.';
      doneLine.textContent = '';
      root.dataset.short = 'Meet Rowan';
      root.classList.remove('done', 'found');
      return;
    }
    title.textContent = 'The Last Wagon';
    const failed = trip.phase === 'lost';
    const hp = `${trip.health} / ${WAGON_HEALTH} HP`;
    root.dataset.wagonHealth = String(trip.health / WAGON_HEALTH);
    count.textContent = hp;
    hint.textContent = failed ? 'Escort failed. Talk to Odo to try again.'
      : trip.waiting ? 'Catch up to Rowan.'
      : trip.phase === 'arrival' ? 'Enter the main gate.'
      : trip.phase === 'ambush' ? 'Protect the wagon!' : 'Guard Rowan’s wagon.';
    next.textContent = failed ? '' : 'Reward · 15% off in shops';
    doneLine.textContent = '';
    root.dataset.short = failed ? 'Escort failed' : `Wagon · ${trip.health} HP`;
    root.classList.remove('done', 'found');
    return;
  }
  if (showing === 'trials') { renderTrials(); return; }
  const n = questCount(), need = questNeed(), found = questFound();
  title.textContent = `Quest: ${HOLLIS_QUEST.title}`;
  count.textContent = `${n} of ${need} parchments`;
  hint.textContent = found
    ? 'All found. Bring them home to Brother Hollis for your reward.'
    : 'Find the lost parchments round the village and its houses.';
  next.textContent = found ? 'Return to Brother Hollis in the library' : '';
  doneLine.textContent = '';
  root.classList.toggle('found', found);
  // (folded, the header says the quest and its count alone)
  root.dataset.short = `Quest · ${n}/${need}`;
  root.classList.remove('done');
}

/** the Trials' quest on the card: its step (the door to unlock while it's shut, then the stair; done once the chamber
 *  is found) and what's next */
function renderTrials(): void {
  const found = trialsFound(), shut = !found && !ruinsOpen();
  title.textContent = `Quest: ${TRIALS_QUEST.title}`;
  count.textContent = found ? TRIALS_QUEST.stepDone : shut ? TRIALS_QUEST.unlock : TRIALS_QUEST.step;
  hint.textContent = found ? '' : shut ? TRIALS_QUEST.unlockHint : TRIALS_QUEST.blurb;
  next.textContent = found ? TRIALS_QUEST.next : '';
  doneLine.textContent = '';
  root.classList.toggle('found', found);
  root.dataset.short = `Quest · ${found ? 1 : 0}/2`;
  root.classList.remove('done');
}

function setShown(on: boolean): void {
  if (on === shown) return;
  shown = on;
  root.classList.toggle('hidden', !on);
}

/** Whether the card is folded to its header. */
export const questFolded = (): boolean => root.classList.contains('folded');

/** The card folded to its header or opened, kept for the next visit when the player chose it (`keep`). */
function setFolded(folded: boolean, keep: boolean): void {
  root.classList.toggle('folded', folded);
  fold.setAttribute('aria-expanded', String(!folded));
  fold.setAttribute('aria-label', folded ? 'Open the quest' : 'Fold the quest');
  if (keep) writeCookie(FOLDED_COOKIE, folded ? '1' : '0');
}

export function initQuestTracker(): void {
  root = document.querySelector<HTMLElement>('#quest')!;
  title = root.querySelector<HTMLElement>('.q-title')!;
  count = root.querySelector<HTMLElement>('.q-count')!;
  hint = root.querySelector<HTMLElement>('.q-hint')!;
  next = root.querySelector<HTMLElement>('.q-next')!;
  doneLine = root.querySelector<HTMLElement>('.q-done')!;
  fold = root.querySelector<HTMLButtonElement>('.q-fold')!;
  setFolded(readCookie(FOLDED_COOKIE) === '1', false);
  fold.addEventListener('click', () => {
    if (!QUEST_FOLD.dead) setFolded(!questFolded(), true);
  });
  // (drawn by the engine: the page's card is out of sight in the minimap's column, ui/questPanel.ts)
  initQuestPanel();
  render();
  on('questChanged', render);
  on('trialsChanged', render);
}

/** its frame: the hunt's pages and the circlet refreshed (rooms build on demand: a page built while the hunt runs must
 *  still show at once), and the card drawn again as the hunt changes (the card's shown or not with the minimap's
 *  column, hud.ts `updateVillageMinimap`) */
export function updateQuestTracker(_visible: boolean): void {
  refreshParchments(parchmentShown);
  refreshCirclet(visitedHome()?.circlet ?? questDone());
  if (shows() === showing && wanted() === shown && (showing !== 'wagon' || lastEscort === escortKey())) return;
  render();
}

function escortKey() {
  const trip = wagonTrip();
  return trip ? [trip.phase, trip.health, trip.waiting].join('/') : '';
}
