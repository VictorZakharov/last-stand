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
// Each curio has a tick by it, and Auto-place lays out the ticked ones over the room, spread and never side by side
// (loot/decor.ts `autoPlaced`; from play, Kenneth's "some on the bookcases, one on top, one on the table, a couple
// above the fire"); the tick in the column's heading ticks them all or none. A curio pointed at in the list (or
// tapped) shows a picture of it beside it, so the player knows what it is: its model drawn by the guide's portraits
// (ui/guide/portraits.ts), in a card of the menu's own (`.cu-peek`) kept inside the window. Not the game's tooltip:
// the engine draws that on its canvas, under the menu the page paints, and the picture stood hidden behind it.
import { closedFrom, villageObject } from '../../../game/village';
import { villageUse } from '../../../game/villageUses';
import { DECOR, DECOR_IDS, DISPLAY_MOST, DISPLAY_SPOTS, SPOT_IDS, type DecorId, type SpotId } from '../../../data/decor';
import { arrangementOf, autoPlaced, keepArrangement, placed, slotDecor, type Arrangement } from '../../../loot/decor';
import { rarityOf } from '../../../loot/items';
import { input } from '../../../core/input';
import { portrait, portraitMade } from '../../guide/portraits';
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

/** the curios Auto-place may use (unticked ones left out); a curio bought since the menu was last open comes ticked */
const unticked = new Set<DecorId>();
/** the curio whose picture shows (pointed at, or tapped), and its row */
let pictured: DecorId | null = null;
/** each curio's picture as an image's source, made once from its portrait */
const pictureSrc = new Map<DecorId, string>();
/** the picture's size (css px, at the UI's scale): its room kept whether it's made yet or not */
export const PICTURE_PX = 160;
/** the gap kept between the picture's card and its row, and the window's edges (css px) */
const PEEK_GAP = 8;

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

/** a picture's source as kept: WebP, some 15 KB where a PNG was ten times that */
const sourceOf = (pic: HTMLCanvasElement): string => pic.toDataURL('image/webp', 0.9);

/** Curio `id`'s picture as an image's source, or '' while it's being made (its making asked for). */
function pictureOf(id: DecorId): string {
  const have = pictureSrc.get(id);
  if (have) return have;
  const pic = portraitMade(`curio:${id}`);
  if (pic) {
    pictureSrc.set(id, sourceOf(pic));
    return pictureSrc.get(id)!;
  }
  void portrait(`curio:${id}`).then((made) => {
    if (!made) return;
    pictureSrc.set(id, sourceOf(made));
    const img = document.querySelector<HTMLImageElement>(`#curios .cu-peek img[data-curio="${id}"]`);
    if (img) {
      img.src = pictureSrc.get(id)!;
      img.parentElement!.classList.remove('making');
    }
  });
  return '';
}

/** The picture's card (`.cu-peek`), made the first time it's asked for, over the menu in its own layer. */
function peek(): HTMLElement {
  let card = document.querySelector<HTMLElement>('#curios .cu-peek');
  if (!card) {
    card = document.createElement('div');
    card.className = 'cu-peek hidden';
    card.setAttribute('aria-hidden', 'true');
    card.innerHTML = '<div class="cu-pic"><img alt=""></div><div class="cu-peek-name"></div>';
    $('#curios').append(card);
  }
  return card;
}

/** Where a card `w` by `h` (css px) stands by `row`: right of it, else left, else above or below it, always
 *  inside the window. */
function peekAt(row: DOMRect, w: number, h: number): { x: number; y: number } {
  const clamp = (v: number, most: number): number => Math.max(PEEK_GAP, Math.min(v, most - PEEK_GAP));
  const right = row.right + PEEK_GAP, left = row.left - PEEK_GAP - w;
  if (right + w <= innerWidth - PEEK_GAP || left >= PEEK_GAP) {
    const x = right + w <= innerWidth - PEEK_GAP ? right : left;
    return { x, y: clamp(row.top + row.height / 2 - h / 2, innerHeight - h) };
  }
  // (no room beside it, an upright phone's: over the row where it fits, else under it)
  const above = row.top - PEEK_GAP - h;
  const y = above >= PEEK_GAP ? above : row.bottom + PEEK_GAP;
  return { x: clamp(row.left + row.width / 2 - w / 2, innerWidth - w), y: clamp(y, innerHeight - h) };
}

/** Curio `id`'s picture shown by `row` (beside it, inside the window); on touch it stays till the next tap. */
function showPicture(id: DecorId, row: HTMLElement): void {
  pictured = id;
  const src = pictureOf(id);
  const card = peek();
  card.style.setProperty('--c', rarityOf(DECOR[id].cost[1]).color);
  const img = $<HTMLImageElement>('img', card);
  img.dataset.curio = id;
  if (src) img.src = src; else img.removeAttribute('src');
  $('.cu-pic', card).classList.toggle('making', !src);
  $('.cu-peek-name', card).textContent = DECOR[id].name;
  card.classList.remove('hidden');
  const at = peekAt(row.getBoundingClientRect(), card.offsetWidth, card.offsetHeight);
  card.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
}

/** The picture put away (the pointer left its row, or the next tap came). */
function hidePicture(): void {
  pictured = null;
  document.querySelector('#curios .cu-peek')?.classList.add('hidden');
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
  $('#curios .cu-count').textContent = `On display: ${shown.size} (${DISPLAY_MOST} at most).`;
  $('#curios .cu-spots').replaceChildren(...SPOT_IDS.map((spot) => {
    const id = shown.get(spot);
    return row(DISPLAY_SPOTS[spot].name, id ? DECOR[id].name : 'Empty', !!id && id === chosen, !id,
      () => spotPicked(spot, shown));
  }));
  const pieces = DECOR_IDS.filter((id) => owned.has(id));
  const list = $('#curios .cu-pieces');
  list.replaceChildren(...pieces.map((id) => {
    const spot = spotOf.get(id);
    const b = row(DECOR[id].name, spot ? DISPLAY_SPOTS[spot].name : 'In storage', id === chosen, !spot, () => {
      chosen = chosen === id ? null : id;
      render();
      // (a tap shows its picture too, pinned by the row drawn again)
      if (input.touchMode) showPicture(id, list.querySelector<HTMLElement>(`.cu-line[data-curio="${id}"] .cu-item`)!);
    });
    b.addEventListener('mouseenter', () => { if (!input.touchMode) showPicture(id, b); });
    b.addEventListener('mouseleave', () => { if (!input.touchMode) hidePicture(); });
    // (its tick: whether Auto-place may use it, a box of its own beside the row, so ticking chooses nothing)
    const tick = document.createElement('label');
    tick.className = 'cu-tick';
    tick.title = 'Auto-place may use it';
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = !unticked.has(id);
    box.setAttribute('aria-label', `Auto-place may use the ${DECOR[id].name}`);
    box.addEventListener('change', () => {
      sfx.click();
      if (box.checked) unticked.delete(id); else unticked.add(id);
      showTicks(pieces);
    });
    tick.append(box);
    const line = document.createElement('div');
    line.className = 'cu-line';
    line.dataset.curio = id;
    line.setAttribute('role', 'listitem');
    b.removeAttribute('role');
    line.append(tick, b);
    return line;
  }));
  showTicks(pieces);
  // (drawn again under the pointer: its picture kept by the new row, which no pointer entered)
  if (pictured && !input.touchMode) {
    const under = list.querySelector<HTMLElement>(`.cu-line[data-curio="${pictured}"] .cu-item`);
    if (under?.matches(':hover')) showPicture(pictured, under); else hidePicture();
  }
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

/** The heading's tick and Auto-place's button as the ticks stand among `pieces` (the curios owned). */
function showTicks(pieces: readonly DecorId[]): void {
  const all = $<HTMLInputElement>('#curios .cu-all input');
  const ticked = pieces.filter((id) => !unticked.has(id)).length;
  all.checked = pieces.length > 0 && ticked === pieces.length;
  all.indeterminate = ticked > 0 && ticked < pieces.length;
  all.disabled = !pieces.length;
  $<HTMLButtonElement>('#curios .cu-auto').disabled = !ticked;
}

/** Auto-place pressed: the ticked curios laid out over the room, the rest in storage; said in words. */
function autoPlace(): void {
  const ticked = DECOR_IDS.filter((id) => slotDecor(G.profile).has(id) && !unticked.has(id));
  if (!ticked.length) return;
  sfx.click();
  const after = autoPlaced(ticked);
  keep(after);
  chosen = null;
  render();
  // (the ticked ones it had no room for said as such: "16 in storage" beside "13 of 16" read as its ticks ignored)
  const left = ticked.length - after.size;
  $('#curios .cu-said').textContent = `${after.size} set out, spread apart.`
    + (left ? ` ${left} ticked didn't fit, the cheapest; untick some to choose which.` : '');
}

/** The menu shown, or put away. */
function showCurios(on: boolean): void {
  $('#curios').classList.toggle('hidden', !on);
  chosen = null;
  hidePicture();
  if (on) {
    render();
    // (the pictures of the curios owned made behind the lobby as the menu opens, so one pointed at is ready)
    for (const id of DECOR_IDS) if (slotDecor(G.profile).has(id)) pictureOf(id);
  }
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
    $('#curios .cu-auto').onclick = autoPlace;
    $<HTMLInputElement>('#curios .cu-all input').onchange = (e) => {
      sfx.click();
      const on = (e.target as HTMLInputElement).checked;
      for (const id of DECOR_IDS) if (on) unticked.delete(id); else unticked.add(id);
      render(false);
    };
    $('#curios .cu-pieces').addEventListener('scroll', () => { if (!input.touchMode) hidePicture(); });
    // (on touch a tap anywhere but a curio's row puts the picture away; a row's own tap shows its own)
    document.addEventListener('pointerdown', (e) => {
      if (pictured && input.touchMode && !(e.target as Element).closest?.('.cu-pieces .cu-item')) hidePicture();
    }, true);
    $('#curios .cu-close').onclick = () => {
      sfx.click();
      showCurios(false);
      closedFrom(villageObject('recordsCurios'));
    };
  },
});
