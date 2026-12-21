// The curios' placement menu (`#curios`, opened at the player's house's curios lectern: data/decor.ts `arrangeObject`),
// a picture of the room rather than lists (from play, Kenneth's round 16: "I would make this a more graphical
// interface, this is boring"): the curios the save slot owns as cards (step 1), each its picture, its name, a badge
// for where it stands or In storage and its rarity's edge, and the player's house drawn below them (step 2,
// curiosRoom.ts), each display spot a marker on its furniture, a curio's small picture where one stands and a faint
// outline where none does. A card chosen (a click or a tap) then a marker puts the curio there, what was on it going to
// storage; with the mouse a card is dragged onto a marker too. A marker with a curio on it chosen first picks that curio
// up, and an empty one says to choose a curio first and lights the cards. Put away sends the chosen one to storage. No
// more than `DISPLAY_MOST` stand at once: a curio from storage onto an empty spot with that many shown is refused, said
// in words. Every change is kept at once (loot/decor.ts `keepArrangement`) and the room shows it
// (world/homeDecor.ts). The cards' area and the room's keep their size whatever they hold, so nothing moves as
// curios are bought or moved (from Victor's review rules: aligned, no layout shift).
// Each card has a tick in its corner, and Auto-place lays out the ticked ones over the room, spread and never side by
// side (loot/decor.ts `autoPlaced`; from play, Kenneth's "some on the bookcases, one on top, one on the table, a couple
// above the fire"); the tick in the heading ticks them all or none. A card pointed at (or tapped) shows its picture
// large beside it, and a marker its spot's name and what stands on it, in a card of the menu's own (`.cu-peek`) kept
// inside the window. Not the game's tooltip: the engine draws that on its canvas, under the menu the page paints, and
// the picture stood hidden behind it. On a phone (a short screen, or held upright) the two steps are tabs, a card
// chosen turning to the room's. A curio the slot owns more than one of is one card, its count on it ("x2"), each copy
// set out on a spot of its own. A curio put on a spot another stands on asks first, naming both (from Victor's review
// of #1076: "if there is stuff there already, you show a replace warning"), by a click, a tap or a drag alike, and
// Auto-place moving pieces already set out asks once for the lot (`.cu-confirm`: Replace or Cancel, Esc cancels).
import { closedFrom, villageObject } from '../../../game/village';
import { villageUse } from '../../../game/villageUses';
import {
  curioColour, curioNamed, DECOR, DECOR_IDS, DISPLAY_MOST, DISPLAY_SPOTS, type DecorId, type SpotId, type SpotOn,
} from '../../../data/decor';
import {
  arrangementOf, autoPlaced, keepArrangement, placed, shownCopies, slotCopies, slotDecor, turnsOf, type Arrangement,
} from '../../../loot/decor';
import { rarityOf } from '../../../loot/items';
import { input } from '../../../core/input';
import { picture, pictureOf } from '../../curioPicture';
import { idOpen, showId } from '../../domCache';
import { showHomeDecor } from '../../../world/homeDecor';
import { spotAvailable } from '../../../furniture/world/furniture';
import { G } from '../../../state';
import { sfx } from '../../../core/audio';
import { steelTitle } from '../../coopArt';
import { dialog } from '../../dialogs';
import { openPanels } from '../../menus';
import { showVillageCard } from '../../villageCard';
import { arrangeHome } from '../arrange/arrange';
import { screen } from '../../screenKit';
import { uiScales } from '../../scale';
import { onTouchMode } from '../../touch';
import { roomWalls, type Wall } from './curiosRoom';
import { drawCurios } from './curiosSheet';
import { shownBox } from '../../kit/press';
import { pointerOn } from '../../kit/forward';
import { elementUnder, scrollBelow, scrolledBy } from '../../kit/drawn';

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

/** the curio chosen, to be put on the next spot chosen, and the spot it was picked up from (null: its card) */
let chosen: DecorId | null = null;
let chosenFrom: SpotId | null = null;
/** what the replace warning will do on Replace, while it's up */
let confirming: (() => void) | null = null;

/** the curios Auto-place may use (unticked ones left out); a curio bought since the menu was last open comes ticked */
const unticked = new Set<DecorId>();
/** what the picture's card shows (a curio's card pointed at or tapped, or a spot's marker), or null */
let peeked: { kind: 'curio' | 'spot'; id: string } | null = null;
/** the picture's size in its card (css px, at the UI's scale): its room kept whether it's made yet or not */
export const PICTURE_PX = 160;
/** the gap kept between the picture's card and what it's shown by, and the window's edges (css px) */
const PEEK_GAP = 8;
/** a marker's size with the mouse (px of the menu's box, at the UI's scale), and on touch a finger's (css px) */
export const MARKER_PX = 30;
export const FINGER_PX = 36;
/** the gap between the room's two walls (px of the box: `.cu-wall`'s margins in _curios.scss, 6 each side) */
const ROOM_GAP = 12;
/** how far the mouse moves with a card held before it's a drag (css px) */
const DRAG_FROM = 6;
/** how long after touch mode changes the room is drawn again where no click came of the press (ms of the browser's) */
const REDRAW_MS = 500;
/** the layouts with the two steps as tabs: a short screen (a phone held sideways), a phone held upright */
export const TABBED = '(max-height: 520px), (orientation: portrait) and (max-width: 600px)';

/** a curio's place in a word or two, on its card's badge (the spot's whole name in its picture's card) */
export const PLACE: Record<SpotOn, string> = {
  mantel: 'Mantel', bookcase: 'Bookcase top', caseShelf: 'In a bookcase', desk: 'Desk', table: 'Table',
  shelf: 'Open shelf', stack: 'Ledgers', loft: 'Loft',
};

/** the size the room was last drawn for (its markers' px), and the walls drawn */
let roomFor = 0;
let walls: Wall[] = [];

/** a card held by the mouse: its curio, where it was pressed, and once it's moved far enough the picture following
 *  the mouse and the marker under it */
let held: { id: DecorId; x: number; y: number; ghost: HTMLElement | null; over: HTMLElement | null } | null = null;
/** set as a drag ends, so the click its release makes chooses nothing */
let dropped = false;

/** Whether the menu is up. */
export const curiosOpen = (): boolean => idOpen('curios');

/** Whether the two steps are tabs (a phone's layouts). */
const tabbed = (): boolean => matchMedia(TABBED).matches;

/** The picture's card (`.cu-peek`), made the first time it's asked for, over the menu in its own layer. */
function peek(): HTMLElement {
  let card = document.querySelector<HTMLElement>('#curios .cu-peek');
  if (!card) {
    card = document.createElement('div');
    card.className = 'cu-peek hidden';
    card.setAttribute('aria-hidden', 'true');
    card.innerHTML = '<div class="cu-peek-head"></div><div class="cu-pic"></div><div class="cu-peek-name"></div>'
      + '<div class="cu-peek-where"></div>';
    $('#curios').append(card);
  }
  return card;
}

/** Where a card `w` by `h` (css px) stands by `by`: right of it, else left, else above or below it, always inside the
 *  window. */
function peekAt(by: DOMRect, w: number, h: number): { x: number; y: number } {
  const clamp = (v: number, most: number): number => Math.max(PEEK_GAP, Math.min(v, most - PEEK_GAP));
  const right = by.right + PEEK_GAP, left = by.left - PEEK_GAP - w;
  if (right + w <= innerWidth - PEEK_GAP || left >= PEEK_GAP) {
    const x = right + w <= innerWidth - PEEK_GAP ? right : left;
    return { x, y: clamp(by.top + by.height / 2 - h / 2, innerHeight - h) };
  }
  // (no room beside it, an upright phone's: over it where it fits, else under it)
  const above = by.top - PEEK_GAP - h;
  const y = above >= PEEK_GAP ? above : by.bottom + PEEK_GAP;
  return { x: clamp(by.left + by.width / 2 - w / 2, innerWidth - w), y: clamp(y, innerHeight - h) };
}

/** The picture's card shown by `by`: a heading (a spot's name), curio `id`'s picture and name (or `bare`'s words where
 *  none stands) and a line under them. */
function showPeek(by: HTMLElement, head: string, id: DecorId | null, bare: string, where: string): void {
  const card = peek();
  card.style.setProperty('--c', id ? curioColour(id, (r) => rarityOf(r).color) : 'var(--ink-dim)');
  $('.cu-peek-head', card).textContent = head;
  card.classList.toggle('bare', !id);
  if (id) picture($('.cu-pic', card), id);
  $('.cu-peek-name', card).textContent = id ? DECOR[id].name : bare;
  $('.cu-peek-where', card).textContent = where;
  card.classList.remove('hidden');
  // (beside `by` as the engine draws it; the card at its drawn size once drawn, at the page's before)
  const drawn = shownBox(card);
  const at = peekAt(shownBox(by), drawn.width || card.offsetWidth, drawn.height || card.offsetHeight);
  card.style.transform = `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)`;
}

/** Curio `id`'s picture shown by its card `by`: its name and where it stands (how many of its copies are out). */
function showPicture(id: DecorId, by: HTMLElement): void {
  peeked = { kind: 'curio', id };
  const shown = arrangementOf(G.profile);
  const spot = [...shown].filter(([s]) => spotAvailable(s)).find(([, there]) => there === id)?.[0];
  const copies = slotCopies(G.profile).get(id) ?? 1;
  const where = copies > 1 ? `${[...shown].filter(([s, piece]) => piece === id && spotAvailable(s)).length} of ${copies} on display`
    : spot && spotAvailable(spot) ? DISPLAY_SPOTS[spot].name : 'In storage';
  showPeek(by, '', id, '', where);
}

/** Spot `spot`'s name and what stands on it, shown by its marker `by`. */
function showSpot(spot: SpotId, by: HTMLElement): void {
  peeked = { kind: 'spot', id: spot };
  const id = arrangementOf(G.profile).get(spot) ?? null;
  const next = chosen && chosen !== id ? `Put ${curioNamed(chosen)} here` : id ? 'Choose to pick it up' : '';
  showPeek(by, DISPLAY_SPOTS[spot].name, id, 'Empty', next);
}

/** The picture put away (the pointer left what it's shown by, or the next tap came). */
function hidePicture(): void {
  peeked = null;
  document.querySelector('#curios .cu-peek')?.classList.add('hidden');
}

/** The picture's card shown again by what it was shown by, drawn again (a marker's or a card's state changed): on
 *  touch pinned there, with the mouse only while the pointer is still over it. */
function peekAgain(): void {
  if (!peeked) return;
  const was = peeked;
  const by = was.kind === 'curio'
    ? document.querySelector<HTMLElement>(`#curios .cu-line[data-curio="${was.id}"] .cu-item`)
    : document.querySelector<HTMLElement>(`#curios .cu-marker[data-spot="${was.id}"]`);
  if (!by || by.offsetParent === null || (!input.touchMode && !pointerOn(by))) {
    hidePicture();
    return;
  }
  if (was.kind === 'curio') showPicture(was.id as DecorId, by); else showSpot(was.id as SpotId, by);
}

/** `after` kept as the slot's arrangement and shown in the room. */
function keep(after: Arrangement): void {
  keepArrangement(G.profile, after);
  showHomeDecor(after, true, turnsOf(G.profile));
}

/** The step shown on a phone's layout: the curios' cards, or the room. */
function showTab(tab: 'pieces' | 'spots'): void {
  const spots = tab === 'spots';
  $('#curios .cu-box').classList.toggle('on-spots', spots);
  // (on each column and heading too, for the engine's sheet: a class on the box alone never reached the rules of
  // what's in it, and a phone's tap on Choose its spot left the cards drawn and the room nowhere)
  $('#curios .cu-col-pieces').classList.toggle('tab-off', spots);
  $('#curios .cu-col-spots').classList.toggle('tab-off', !spots);
  $('#curios .cu-head-pieces').classList.toggle('tab-on', !spots);
  $('#curios .cu-head-spots').classList.toggle('tab-on', spots);
  hidePicture();
  sayMoreBelow();
}

/** The cards' area says whether more lie below its foot (`.more`: a fade and its words), read as it's drawn, scrolled
 *  or its tab shown, never each frame. */
function sayMoreBelow(): void {
  const list = $('#curios .cu-pieces');
  const below = scrollBelow(list) > 4;
  $('#curios .cu-col-pieces').classList.toggle('more', below);
}

/** How long the curios' cards are lit when an empty spot is chosen with none chosen (ms): one slow swell and fade,
 *  never a flash (the root's rule: nothing large pulses faster than 1.5 times a second). */
export const NUDGE_MS = 1100;

/** An empty spot chosen with no curio chosen (from play, Kenneth's: "should be more clear that you need to click item
 *  ... first, maybe have popup if not done"): said in the line kept for what's said, and the curios' cards lit once
 *  by a frame over them (`.cu-nudge`, its opacity alone, so nothing is laid out again), turned to on a phone's tabs. */
function chooseFirst(): void {
  const none = !$('#curios .cu-pieces .cu-item');
  $('#curios .cu-said').textContent = none
    ? 'You own no curios yet: Odo sells them in his shop.'
    : 'Choose a curio first, then its spot.';
  if (tabbed()) showTab('pieces');
  const glow = $('#curios .cu-nudge');
  glow.getAnimations().forEach((a) => a.cancel());
  glow.animate([{ opacity: 0 }, { opacity: 1, offset: 0.3 }, { opacity: 0 }], { duration: NUDGE_MS, easing: 'ease-in-out' });
}

/** whether a curio put on a filled spot asks first (a harness's canary sets it off: `holdReplaceWarning`) */
let warnsBeforeReplace = true;

/** For a harness (tools/lab): the replace warning left out (`on` false), the move made at once as before it. */
export function holdReplaceWarning(on: boolean): void { warnsBeforeReplace = on; }

/** Whether the replace warning is up. */
export const confirmUp = (): boolean => confirming !== null;

/** The replace warning shown over the menu (`words`; `yes` the button's word), `then` run on it, nothing on Cancel or
 *  Esc. Laid over the menu's box, so nothing in it moves. */
function confirmFirst(words: string, yes: string, then: () => void): void {
  if (!warnsBeforeReplace) {
    then();
    return;
  }
  confirming = then;
  const box = $('#curios .cu-confirm');
  $('.cu-confirm-words', box).textContent = words;
  $('.cu-confirm-yes', box).textContent = yes;
  box.classList.remove('hidden');
  hidePicture();
  $<HTMLButtonElement>('.cu-confirm-yes', box).focus({ preventScroll: true });
}

/** The replace warning put away: Replace runs what it asked about (`yes`), Cancel or Esc nothing. */
function confirmed(yes: boolean): void {
  const then = confirming;
  confirming = null;
  $('#curios .cu-confirm').classList.add('hidden');
  if (yes) then?.();
  else {
    // (cancelled: nothing chosen, so the next card or marker starts afresh)
    chosen = null;
    chosenFrom = null;
    render(false);
  }
}

/** A spot chosen: the chosen curio put on it (refused past the cap; asked first where another curio stands there), or
 *  the curio on it chosen. */
function spotPicked(spot: SpotId, shown: Arrangement): void {
  const there = shown.get(spot) ?? null;
  if (!chosen && !there) {
    chooseFirst();
    return;
  }
  if (!chosen) {
    chosen = there;
    chosenFrom = spot;
    render();
    return;
  }
  const id = chosen;
  const packed = [...shown].find(([s, piece]) => piece === id && !spotAvailable(s));
  const after = placed(shown, id, spot, slotCopies(G.profile).get(id) ?? 1, chosenFrom ?? packed?.[0]);
  if (!after) {
    $('#curios .cu-said').textContent = `${DISPLAY_MOST} curios are on display, the most at once: put one away first.`;
    render(false);
    return;
  }
  const put = (): void => {
    keep(after);
    const name = curioNamed(id, true);
    $('#curios .cu-said').textContent = there && there !== id
      ? `${name} is on the ${DISPLAY_SPOTS[spot].name.toLowerCase()}; ${curioNamed(there)} went to storage.`
      : `${name} is on the ${DISPLAY_SPOTS[spot].name.toLowerCase()}.`;
    chosen = null;
    chosenFrom = null;
    render(false);
  };
  if (there && there !== id) {
    confirmFirst(`Replace ${curioNamed(there)} with ${curioNamed(id)}? ${curioNamed(there, true)} goes to storage.`,
      'Replace', put);
    return;
  }
  put();
}

/** A marker's size now (px of the menu's box): a finger's on touch, or where the device has a touch screen. */
function markerSize(): number {
  const finger = input.touchMode || matchMedia('(any-pointer: coarse)').matches;
  return finger ? Math.max(MARKER_PX, Math.ceil(FINGER_PX / uiScales.ui)) : MARKER_PX;
}

/** A marker's button for `spot`, at its place on its wall. */
function marker(spot: SpotId, left: number, top: number): HTMLButtonElement {
  const b = document.createElement('button');
  b.className = 'cu-marker';
  b.dataset.spot = spot;
  b.style.left = `${left.toFixed(1)}px`;
  b.style.top = `${top.toFixed(1)}px`;
  b.innerHTML = '<span class="cu-pic"></span>';
  b.addEventListener('click', () => {
    sfx.click();
    spotPicked(spot, arrangementOf(G.profile));
    // (on touch its spot's card shows after, pinned to the marker drawn again)
    if (input.touchMode) {
      const now = document.querySelector<HTMLElement>(`#curios .cu-marker[data-spot="${spot}"]`);
      if (now && now.offsetParent !== null) showSpot(spot, now);
    }
  });
  b.addEventListener('mouseenter', () => { if (!input.touchMode) showSpot(spot, b); });
  b.addEventListener('mouseleave', () => { if (!input.touchMode) hidePicture(); });
  return b;
}

/** The room drawn again where its markers' size changed (a first tap, a turn of the screen): its walls and markers. */
function drawRoom(): void {
  const size = markerSize();
  if (size === roomFor) return;
  roomFor = size;
  walls = roomWalls(size);
  const room = $('#curios .cu-room');
  room.style.setProperty('--m', `${size}px`);
  // (the box as wide as the room in one row, within the window: a finger's markers ask for a wider room)
  const row = walls.reduce((sum, wall) => sum + wall.width, 0) + ROOM_GAP * (walls.length / 2 - 1);
  $('#curios .cu-box').style.setProperty('--room-w', `${Math.ceil(row)}px`);
  room.style.setProperty('--room-h', `${Math.max(...walls.map((wall) => wall.height))}px`);
  room.replaceChildren(...walls.map((wall) => {
    const box = document.createElement('div');
    // (a wall's first half and its second, joined where they stand side by side)
    box.className = `cu-wall ${wall.name ? 'first' : 'second'}`;
    box.dataset.wall = wall.key;
    box.style.width = `${wall.width}px`;
    box.style.height = `${wall.height}px`;
    box.innerHTML = `<span class="cu-wall-name">${wall.name}</span><svg viewBox="0 0 ${wall.width} ${wall.height}" `
      + `width="${wall.width}" height="${wall.height}" aria-hidden="true">${wall.svg}</svg>`;
    const hearth = wall.pieces.find(p => p.spots.includes('mantel-1'));
    if (hearth) {
      const flame = document.createElement('span');
      flame.className = 'cu-coals';
      const width = (hearth.right - hearth.left) * .43;
      flame.style.left = String((hearth.left + hearth.right - width) / 2) + 'px';
      flame.style.top = String(hearth.bottom - width * .52 - 5) + 'px';
      flame.style.width = width + 'px';
      box.append(flame);
    }
    box.append(...wall.markers.map((m) => marker(m.spot, m.left, m.top)));
    return box;
  }));
}

/** Every marker shown as the room stands: a curio's picture where one stands, the chosen one's lit, the spots one
 *  can be put on marked while one is chosen. */
function showMarkers(shown: Arrangement): void {
  for (const b of document.querySelectorAll<HTMLButtonElement>('#curios .cu-marker')) {
    const spot = b.dataset.spot as SpotId;
    const id = shown.get(spot) ?? null;
    const holder = $('.cu-pic', b);
    b.classList.toggle('filled', !!id);
    b.classList.toggle('picked', !!id && id === chosen);
    b.classList.toggle('target', !!chosen && id !== chosen);
    b.style.setProperty('--c', id ? curioColour(id, (r) => rarityOf(r).color) : '');
    if (id) picture(holder, id); else holder.replaceChildren();
    b.setAttribute('aria-label', `${DISPLAY_SPOTS[spot].name}: ${id ? DECOR[id].name : 'empty'}`);
  }
}

/** A curio's card: its picture in its rarity's edge, its name, its badge (where it stands, or In storage), and its tick
 *  for Auto-place in its corner (a box of its own over the card, so ticking chooses nothing). */
function card(id: DecorId, spot: SpotId | undefined, pieces: readonly DecorId[], copies = 1, out = 0): HTMLElement {
  const line = document.createElement('div');
  line.className = 'cu-line';
  line.dataset.curio = id;
  line.setAttribute('role', 'listitem');
  line.style.setProperty('--c', curioColour(id, (r) => rarityOf(r).color));
  const b = document.createElement('button');
  b.className = 'cu-item' + (id === chosen ? ' picked' : '') + (spot ? '' : ' empty');
  b.innerHTML = '<span class="cu-pic"></span><span class="cu-where"></span><span class="cu-name"></span>';
  picture($('.cu-pic', b), id);
  $('.cu-name', b).textContent = DECOR[id].name;
  // (a curio owned twice or more: its count on the picture, and how many of them stand out)
  if (copies > 1) {
    const n = document.createElement('span');
    n.className = 'cu-copies';
    n.textContent = `x${copies}`;
    $('.cu-pic', b).append(n);
  }
  const where = copies > 1 ? `${copies - out} stored / ${copies}` : spot && spotAvailable(spot) ? PLACE[DISPLAY_SPOTS[spot].on] : 'In storage';
  $('.cu-where', b).textContent = where;
  b.setAttribute('aria-label', `${DECOR[id].name}${copies > 1 ? `, ${copies} owned` : ''}: ${copies > 1 ? where : spot && spotAvailable(spot) ? DISPLAY_SPOTS[spot].name : 'in storage'}`);
  b.addEventListener('click', () => {
    if (dropped) return;
    sfx.click();
    chosen = chosen === id ? null : id;
    chosenFrom = null;
    render();
    if (chosen && tabbed()) showTab('spots');
    // (a tap shows its picture too, pinned by the card drawn again)
    else if (input.touchMode) {
      showPicture(id, document.querySelector<HTMLElement>(`#curios .cu-line[data-curio="${id}"] .cu-item`)!);
    }
  });
  b.addEventListener('mouseenter', () => { if (!input.touchMode && !held?.ghost) showPicture(id, b); });
  b.addEventListener('mouseleave', () => { if (!input.touchMode) hidePicture(); });
  b.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button === 0) held = { id, x: e.clientX, y: e.clientY, ghost: null, over: null };
  });
  const tick = document.createElement('label');
  tick.className = 'cu-tick';
  tick.title = 'Auto-place may use it';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = !unticked.has(id);
  box.setAttribute('aria-label', `Auto-place may use ${curioNamed(id)}`);
  box.addEventListener('change', () => {
    sfx.click();
    if (box.checked) unticked.delete(id); else unticked.add(id);
    showTicks(pieces);
  });
  tick.append(box);
  line.append(b, tick);
  return line;
}

/** The menu drawn as the slot's curios stand (`clear`: what was said last cleared). */
function render(clear = true): void {
  const owned = slotDecor(G.profile);
  const copies = slotCopies(G.profile);
  const shown = arrangementOf(G.profile);
  const visible = new Map([...shown].filter(([spot]) => spotAvailable(spot)));
  const spotOf = new Map([...visible].map(([spot, id]) => [id, spot]));
  if (chosen && !owned.has(chosen)) chosen = null;
  if (chosenFrom && shown.get(chosenFrom) !== chosen) chosenFrom = null;
  if (clear) $('#curios .cu-said').textContent = '';
  // Storage first, including spare copies of a design already on display.
  const spare = (id: DecorId) => (copies.get(id) ?? 0) > shownCopies(visible, id);
  const pieces = DECOR_IDS.filter(id => owned.has(id)).sort((a, b) => Number(spare(b)) - Number(spare(a)));
  const empty = pieces.length === 0;
  $('#curios .cu-box').classList.toggle('uncollected', empty);
  $('#curios .cu-welcome').classList.toggle('hidden', !empty);
  for (const sel of ['.cu-auto', '.cu-cols', '.cu-store', '.cu-said']) {
    $('#curios ' + sel).classList.toggle('hidden', empty);
  }
  $('#curios .cu-count').textContent = empty ? '' : `${shown.size} / ${DISPLAY_MOST} on display`;
  if (!empty) {
    drawRoom();
    showMarkers(shown);
  }
  const list = $('#curios .cu-pieces');
  list.replaceChildren(...pieces.map((id) => card(id, spotOf.get(id), pieces, copies.get(id) ?? 1, shownCopies(visible, id))));
  showTicks(pieces);
  // (the step to take now lit: the curios' till one is chosen, then the room's)
  for (const sel of ['.cu-col-pieces', '.cu-head-pieces']) $(`#curios ${sel}`).classList.toggle('now', !chosen);
  for (const sel of ['.cu-col-spots', '.cu-head-spots']) $(`#curios ${sel}`).classList.toggle('now', !!chosen);
  $('#curios .cu-hint').textContent = chosen ? `Placing ${curioNamed(chosen)}`
    : input.touchMode ? 'Choose a curio first' : 'Drag a curio to a spot below';
  sayMoreBelow();
  const store = $<HTMLButtonElement>('#curios .cu-store');
  store.disabled = !chosen || !spotOf.has(chosen);
  peekAgain();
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

/** Auto-place pressed: the ticked curios laid out over the room (each copy owned of them), the rest in storage; said in
 *  words. Where it would move or put away curios already set out, it asks once first, for the lot. */
function autoPlace(): void {
  const copies = slotCopies(G.profile);
  const ticked = DECOR_IDS.filter((id) => copies.has(id) && !unticked.has(id))
    .flatMap((id) => Array.from({ length: copies.get(id)! }, () => id));
  if (!ticked.length) return;
  sfx.click();
  const before = arrangementOf(G.profile);
  const after = autoPlaced(ticked, spotAvailable);
  const lay = (): void => {
    keep(after);
    chosen = null;
    chosenFrom = null;
    render();
    // (the ticked ones it had no room for said as such: "16 in storage" beside "13 of 16" read as its ticks ignored)
    const left = ticked.length - after.size;
    $('#curios .cu-said').textContent = `${after.size} set out, spread apart.`
      + (left ? ` ${left} ticked didn't fit, the cheapest; untick some to choose which.` : '');
  };
  // (the pieces out now that it moves or puts away: one warning for them all)
  const moved = [...before].filter(([spot, id]) => after.get(spot) !== id).length;
  if (moved) {
    const what = moved === 1 ? 'the curio' : `the ${moved} curios`;
    confirmFirst(`Auto-place will move ${what} already set out; any it has no room for go to storage.`,
      'Auto-place', lay);
    return;
  }
  lay();
}

/** The held card's picture following the mouse (`.cu-ghost`, over the menu in its own layer, moved by its transform). */
function ghostOf(id: DecorId): HTMLElement {
  const ghost = document.createElement('div');
  ghost.className = 'cu-ghost';
  ghost.style.setProperty('--c', curioColour(id, (r) => rarityOf(r).color));
  ghost.innerHTML = '<span class="cu-pic"></span>';
  picture($('.cu-pic', ghost), id);
  $('#curios').append(ghost);
  return ghost;
}

/** The mouse moved with a card held: past `DRAG_FROM` its picture follows it, and the marker under it is lit. */
function dragMove(e: PointerEvent): void {
  if (!held) return;
  if (!held.ghost) {
    if (Math.hypot(e.clientX - held.x, e.clientY - held.y) < DRAG_FROM) return;
    held.ghost = ghostOf(held.id);
    $('#curios').classList.add('dragging');
    hidePicture();
    if (tabbed()) showTab('spots');
  }
  held.ghost.style.transform = `translate(${Math.round(e.clientX)}px, ${Math.round(e.clientY)}px)`;
  const over = elementUnder(e.clientX, e.clientY)?.closest<HTMLElement>('#curios .cu-marker') ?? null;
  if (over === held.over) return;
  held.over?.classList.remove('over');
  over?.classList.add('over');
  held.over = over;
}

/** The mouse let go with a card held: dropped on a marker, the curio put there as if chosen then the marker clicked. */
function dragEnd(): void {
  if (!held) return;
  const was = held;
  held = null;
  if (!was.ghost) return;
  was.ghost.remove();
  was.over?.classList.remove('over');
  $('#curios').classList.remove('dragging');
  dropped = true;
  setTimeout(() => { dropped = false; }, 0);
  if (!was.over) return;
  sfx.click();
  chosen = was.id;
  spotPicked(was.over.dataset.spot as SpotId, arrangementOf(G.profile));
}

/** The menu shown, or put away. */
function showCurios(on: boolean): void {
  if (on) roomFor = 0; // tables and shelves may have moved into or out of storage
  showId('curios', on);
  chosen = null;
  chosenFrom = null;
  if (confirming) confirmed(false);
  hidePicture();
  if (on) {
    showTab('pieces');
    render();
    // (the pictures of the curios owned made behind the lobby as the menu opens)
    for (const id of DECOR_IDS) if (slotDecor(G.profile).has(id)) pictureOf(id);
  }
}

// (Esc puts the replace warning away first, then the menu)
dialog({ open: curiosOpen, close: () => { if (confirming) confirmed(false); else showCurios(false); } });
// (the curios lectern used, in the player's house: game/villageUses.ts)
function book(on: boolean) {
  showId('homeBook', on);
}
dialog({ open: () => idOpen('homeBook'), close: () => book(false) });
villageUse('curios', {
  use() { showVillageCard(null); openPanels(null); book(true); },
  leave() { book(false); showCurios(false); },
  shows: () => idOpen('homeBook') || curiosOpen(),
});

/** how far the cards' area and the room were scrolled at the last frame (css px), to hear a scroll the engine made */
let scrolledWas = -1;
/** the window's size and the tab shown at the last frame: the cards laid out again as they change */
let laidOutAs = '';
/** frames left to read "More below" again after the cards were laid out anew (the kit lays them out a frame or two
 *  later) */
let readsLeft = 0;
/** how many frames "More below" is read after a change of the window or the tab */
const READS_AFTER = 3;

/** The menu's lists as the engine scrolls them, each frame it shows: the page hears no scroll of theirs. "More
 *  below" is read again as they're scrolled, and for a few frames after the window or the tab changes. */
function followScrolls(): void {
  if (!curiosOpen()) {
    scrolledWas = -1;
    laidOutAs = '';
    return;
  }
  const as = `${innerWidth}x${innerHeight} ${$('#curios .cu-box').classList.contains('on-spots')}`;
  if (as !== laidOutAs) readsLeft = READS_AFTER;
  laidOutAs = as;
  if (readsLeft > 0) {
    readsLeft--;
    sayMoreBelow();
  }
  const now = scrolledBy($('#curios .cu-pieces')) + scrolledBy($('#curios .cu-room'));
  if (now === scrolledWas) return;
  if (scrolledWas >= 0 && !input.touchMode) hidePicture();
  scrolledWas = now;
  sayMoreBelow();
}

screen({
  frame: followScrolls,
  init() {
    $('#hb-title').innerHTML = steelTitle('Arrange Homestead');
    drawCurios();
    $('#homeBook .hb-close').onclick = () => { sfx.click(); book(false); closedFrom(villageObject('homeCurios')); };
    for (const page of ['furniture', 'curios', 'finishes', 'plans'] as const) {
      $('#homeBook [data-page=' + page + ']').onclick = () => {
        sfx.click();
        book(false);
        if (page === 'curios') showCurios(true);
        else arrangeHome(page);
      };
    }
    $('#curios .cu-confirm-yes').onclick = () => { sfx.click(); confirmed(true); };
    $('#curios .cu-confirm-no').onclick = () => { sfx.click(); confirmed(false); };
    $('#curios .cu-store').onclick = () => {
      if (!chosen) return;
      sfx.click();
      const name = curioNamed(chosen, true);
      keep(placed(arrangementOf(G.profile), chosen, null, 1, chosenFrom)!);
      chosen = null;
      chosenFrom = null;
      render();
      $('#curios .cu-said').textContent = `${name} is in storage.`;
    };
    $('#curios .cu-auto').onclick = autoPlace;
    $<HTMLInputElement>('#curios .cu-all input').onchange = (e) => {
      sfx.click();
      const on = (e.target as HTMLInputElement).checked;
      for (const id of DECOR_IDS) if (on) unticked.delete(id); else unticked.add(id);
      render(false);
    };
    for (const tab of document.querySelectorAll<HTMLElement>('#curios .cu-tab')) {
      tab.onclick = () => {
        if (!tabbed()) return;
        sfx.click();
        showTab(tab.dataset.tab === 'spots' ? 'spots' : 'pieces');
      };
    }
    for (const sel of ['.cu-pieces', '.cu-room']) {
      $(`#curios ${sel}`).addEventListener('scroll', () => {
        if (!input.touchMode) hidePicture();
        sayMoreBelow();
      });
    }
    window.addEventListener('pointermove', dragMove);
    window.addEventListener('pointerup', dragEnd);
    window.addEventListener('pointercancel', dragEnd);
    // (on touch a tap anywhere but a card or a marker puts the picture away; theirs show their own)
    document.addEventListener('pointerdown', (e) => {
      if (peeked && input.touchMode && !(e.target as Element).closest?.('#curios .cu-item, #curios .cu-marker')) hidePicture();
    }, true);
    // (the room drawn again for a finger as touch mode comes, or for the mouse as it goes: once the press that changed
    // it has made its click, so a marker pressed is never moved from under the finger before it's taken, or a moment
    // after where the press made none)
    let redraw = 0;
    const redrawn = (): void => {
      if (!redraw) return;
      clearTimeout(redraw);
      redraw = 0;
      if (curiosOpen()) render(false);
    };
    onTouchMode(() => {
      if (!curiosOpen()) return;
      clearTimeout(redraw);
      redraw = window.setTimeout(redrawn, REDRAW_MS);
    });
    addEventListener('click', redrawn);
    addEventListener('resize', () => { if (curiosOpen()) render(false); });
    $('#curios .cu-arrange').onclick = () => {
      showCurios(false);
      arrangeHome();
    };
    $('#curios .cu-close').onclick = () => {
      sfx.click();
      showCurios(false);
      closedFrom(villageObject('homeCurios'));
    };
  },
});
