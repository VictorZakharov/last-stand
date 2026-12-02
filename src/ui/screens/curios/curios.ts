// The curios' placement menu (`#curios`, opened at the house of records' curios lectern: data/decor.ts `arrangeObject`):
// the curios the save slot owns in the first column (step 1), each saying where it stands or In storage, and the
// room's display spots in the second (step 2), each naming the curio on it or Empty: first then second, as they're
// read (the spots stood first, and the step to take first was the one read last). A curio chosen (a click or a tap)
// then a spot puts it there, what was on that spot going to storage; a spot with a curio on it chosen first picks that
// curio up, and an empty one says to choose a curio first and lights their column. Put away sends the
// chosen one to storage. No more than `DISPLAY_MOST` stand at once: a curio from storage onto an empty spot with that
// many shown is refused, said in words. Every change is kept at once (loot/decor.ts `keepArrangement`) and the room
// shows it (world/recordsDecor.ts). Both columns keep a row for every spot and every curio there could be, so nothing
// moves as curios are bought or moved (from Victor's review rules: aligned, no layout shift).
import { closedFrom, villageObject } from '../../../game/village';
import { villageUse } from '../../../game/villageUses';
import { DECOR, DECOR_IDS, DISPLAY_MOST, DISPLAY_SPOTS, SPOT_IDS, type DecorId, type SpotId } from '../../../data/decor';
import { arrangementOf, keepArrangement, placed, slotDecor, type Arrangement } from '../../../loot/decor';
import { showRecordsDecor } from '../../../world/recordsDecor';
import { G } from '../../../state';
import { sfx } from '../../../core/audio';
import { dialog } from '../../dialogs';
import { openPanels } from '../../menus';
import { showVillageCard } from '../../villageCard';
import { screen } from '../../screenKit';

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

/** the curio chosen, to be put on the next spot chosen */
let chosen: DecorId | null = null;

/** Whether the menu is up. */
export const curiosOpen = (): boolean => !$('#curios').classList.contains('hidden');

/** A row's button: its words left and right, picked (a gold edge) or not, empty or not. */
function row(left: string, right: string, picked: boolean, empty: boolean, onPick: () => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.className = 'cu-item' + (picked ? ' picked' : '') + (empty ? ' empty' : '');
  b.setAttribute('role', 'listitem');
  b.innerHTML = '<span class="cu-name"></span><span class="cu-where"></span>';
  $('.cu-name', b).textContent = left;
  $('.cu-where', b).textContent = right;
  b.addEventListener('click', () => { sfx.click(); onPick(); });
  return b;
}

/** `after` kept as the slot's arrangement and shown in the room. */
function keep(after: Arrangement): void {
  keepArrangement(G.profile, after);
  showRecordsDecor(after);
}

/** How long the curios' column is lit when an empty spot is clicked with none chosen (ms): one slow swell and fade, never
 *  a flash (the root's rule: nothing large pulses faster than 1.5 times a second). */
export const NUDGE_MS = 1100;

/** An empty spot clicked with no curio chosen (from play, Kenneth's: "should be more clear that you need to click item
 *  ... first, maybe have popup if not done"): said in the line kept for what's said, and the curios' column lit once by
 *  a frame over it (`.cu-nudge`, its opacity alone, so nothing is laid out again). */
function chooseFirst(): void {
  const none = !$('#curios .cu-pieces .cu-item');
  $('#curios .cu-said').textContent = none
    ? 'You own no curios yet: Odo sells them in his shop.'
    : 'Choose a curio first, then its spot.';
  const glow = $('#curios .cu-nudge');
  glow.getAnimations().forEach((a) => a.cancel());
  glow.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: NUDGE_MS, easing: 'ease-in-out' });
}

/** A spot chosen: the chosen curio put on it (refused past the cap), or the curio on it chosen. */
function spotPicked(spot: SpotId, shown: Arrangement): void {
  const there = shown.get(spot) ?? null;
  if (!chosen && !there) {
    chooseFirst();
    return;
  }
  if (!chosen) {
    chosen = there;
    render();
    return;
  }
  const after = placed(shown, chosen, spot);
  if (!after) {
    $('#curios .cu-said').textContent = `${DISPLAY_MOST} curios are on display, the most at once: put one away first.`;
    render(false);
    return;
  }
  const name = DECOR[chosen].name;
  keep(after);
  $('#curios .cu-said').textContent = there && there !== chosen
    ? `The ${name} is on the ${DISPLAY_SPOTS[spot].name.toLowerCase()}; the ${DECOR[there].name} went to storage.`
    : `The ${name} is on the ${DISPLAY_SPOTS[spot].name.toLowerCase()}.`;
  chosen = null;
  render(false);
}

/** The menu drawn as the slot's curios stand (`clear`: what was said last cleared). */
function render(clear = true): void {
  const owned = slotDecor(G.profile);
  const shown = arrangementOf(G.profile);
  const spotOf = new Map([...shown].map(([spot, id]) => [id, spot]));
  if (chosen && !owned.has(chosen)) chosen = null;
  if (clear) $('#curios .cu-said').textContent = '';
  $('#curios .cu-count').textContent = `On display: ${shown.size} of ${DISPLAY_MOST}.`;
  $('#curios .cu-spots').replaceChildren(...SPOT_IDS.map((spot) => {
    const id = shown.get(spot);
    return row(DISPLAY_SPOTS[spot].name, id ? DECOR[id].name : 'Empty', !!id && id === chosen, !id,
      () => spotPicked(spot, shown));
  }));
  const pieces = DECOR_IDS.filter((id) => owned.has(id));
  const list = $('#curios .cu-pieces');
  list.replaceChildren(...pieces.map((id) => {
    const spot = spotOf.get(id);
    return row(DECOR[id].name, spot ? DISPLAY_SPOTS[spot].name : 'In storage', id === chosen, !spot, () => {
      chosen = chosen === id ? null : id;
      render();
    });
  }));
  if (!pieces.length) {
    const none = document.createElement('p');
    none.className = 'cu-none';
    none.textContent = 'You own no curios yet: Odo sells them in his shop.';
    list.append(none);
  }
  // (the step to take now lit: the curios' heading till one is chosen, then the spots')
  $('#curios .cu-col-pieces').classList.toggle('now', !chosen);
  $('#curios .cu-col-spots').classList.toggle('now', !!chosen);
  const store = $<HTMLButtonElement>('#curios .cu-store');
  store.disabled = !chosen || !spotOf.has(chosen);
}

/** The menu shown, or put away. */
function showCurios(on: boolean): void {
  $('#curios').classList.toggle('hidden', !on);
  chosen = null;
  if (on) render();
}

dialog({ open: curiosOpen, close: () => showCurios(false) });
// (the curios lectern used, in the house of records: game/villageUses.ts)
villageUse('curios', {
  use() { showVillageCard(null); openPanels(null); showCurios(true); },
  leave() { showCurios(false); },
  shows: () => curiosOpen(),
});

screen({
  init() {
    $('#curios .cu-store').onclick = () => {
      if (!chosen) return;
      sfx.click();
      const name = DECOR[chosen].name;
      keep(placed(arrangementOf(G.profile), chosen, null)!);
      chosen = null;
      render();
      $('#curios .cu-said').textContent = `The ${name} is in storage.`;
    };
    $('#curios .cu-close').onclick = () => {
      sfx.click();
      showCurios(false);
      closedFrom(villageObject('recordsCurios'));
    };
  },
});
