// The scroll shelf's card of a foe (#964; ui/screens/study/study.ts lists them): while a row of the list is hovered,
// focused or held down on touch, a card beside the list with the foe's picture (the guide's own portrait,
// ui/guide/portraits.ts), its name and battleground, and a few quick facts read from the guide's words (data/guide.ts:
// its part in a wave, what it's strong and weak at, never written a second time) and its Insight's terms. It stands
// beside the list's box where the window has room, else above or under the row, and always inside the window; it's gone as the pointer leaves, the focus goes or the finger lifts (from Kenneth's play: "a hover card").
import { ENEMIES, type EnemyId } from '../../../data/enemies';
import { BIOMES } from '../../../data/biomes';
import { FOE_NOTES } from '../../../data/guide';
import { INSIGHT_DEFS } from '../../../data/insights';
import { foes } from '../../guide/foes';
import { drawPortrait, hurryPortrait, portrait, portraitMade } from '../../guide/portraits';
import { idOpen } from '../../domCache';
import { studyList } from '../../../game/insights';
import { shownBox } from '../../kit/press';
import { uiScales } from '../../scale';

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

/** how long a finger holds a row before its card shows (ms), and the card's gap from what it stands beside (css px) */
const CARD = { hold: 420, gap: 10 };
/** how long after a held finger lifts a click is its own (ms) */
const HELD_CLICK_MS = 400;

/** a harness's planted faults (`lab insights --canary`): the card of the foe after the one hovered, and a finger
 *  held to read a card picking its foe as it lifts */
export const cardPlant = { nextFoe: false, holdPicks: false };

/** the foe whose card is up (null: none) */
let shown: EnemyId | null = null;
/** a held finger's timer, whether it brought a card up, and when that finger lifted (the browser's clock, ms) */
let holding = 0;
let readByFinger = false;
let readAt = -Infinity;

/** Whether this click is a finger's just lifted from a row held to read its card: it picks nothing. */
export const cardJustRead = (): boolean => !cardPlant.holdPicks && performance.now() - readAt < HELD_CLICK_MS;

/** Where each foe is met first, by the guide's own reading (its battleground). */
function battleground(id: EnemyId): string {
  const all = foes();
  const foe = [...all.common, ...all.bosses].find((f) => f.id === id);
  return foe ? BIOMES[foe.biome].title : '';
}

/** The card's words for `id`: its name, where it's met, its quick facts, its Insight's terms. */
function fill(card: HTMLElement, id: EnemyId, name: string): void {
  const note = FOE_NOTES[id as Exclude<EnemyId, 'dummy'>], def = INSIGHT_DEFS[id];
  $('.sc-name', card).textContent = name;
  const where = battleground(id);
  $('.sc-where', card).textContent = [where && `The ${where}`, ENEMIES[id].boss ? 'boss' : ''].filter(Boolean).join(', ');
  const facts = note ? [note.role, note.strengths[0], note.weaknesses[0]].filter(Boolean) : [];
  $('.sc-facts', card).replaceChildren(...facts.map((text) => {
    const li = document.createElement('li');
    li.textContent = text;
    return li;
  }));
  $('.sc-terms', card).textContent = def ? `+${Math.round(def.bonus * 100)}% damage, wearing off as you strike it` : '';
}

/** The foe's picture in the card, once the guide has made it (a spinner's look till then). */
function picture(card: HTMLElement, id: EnemyId): void {
  const pic = $('.sc-pic', card);
  pic.classList.add('waiting');
  // (made next, before the guide's others queued behind the lobby: shown while its row is hovered)
  const asked = portrait(id);
  hurryPortrait(id);
  void asked.then((made) => {
    if (shown !== id || !made) return;
    drawPortrait($<HTMLCanvasElement>('canvas', pic), made);
    pic.classList.remove('waiting');
  });
}

/** Every listed foe's picture queued as the menu opens, the list's first made first: asked for only as a row was
 *  hovered, each was made behind the lobby at its pace, a few seconds to a card while its spinner turned (#1400, from
 *  Kenneth: "Pictures for Foes take too long to load"). */
export function queueStudyPictures(ids: readonly EnemyId[]): void {
  // (each queued goes first: the last asked is made first)
  for (const id of [...ids].reverse()) if (!portraitMade(id)) void portrait(id);
}

/** Whether the menu is up with a listed foe's picture still to make: made then each frame, as the guide's are while
 *  it's open, whatever else holds the build behind the lobby (main.ts). */
export const studyPicturesWaiting = (): boolean => idOpen('study') && studyList().some(({ id }) => !portraitMade(id));

/** The card placed beside `box` (the list's box), level with `row`, inside the window. */
function place(card: HTMLElement, box: DOMRect, row: DOMRect): void {
  // (its size as its sheet draws it, `min(330px, 100vw - 20px)` by 168, the UI's scale on both)
  const w = Math.min(330 * uiScales.ui, innerWidth - 20), h = 168 * uiScales.ui;
  const roomRight = innerWidth - box.right - CARD.gap, roomLeft = box.left - CARD.gap;
  let x: number, y: number;
  if (roomRight >= w || roomLeft >= w) {
    x = roomRight >= w ? box.right + CARD.gap : box.left - CARD.gap - w;
    y = row.top + row.height / 2 - h / 2;
  } else {
    // (no room either side, a phone held sideways: above the row where it's in the window's lower half, else under
    // it, its middle over the row's; over the list's far side, it lay on the row itself, which spans the list)
    x = row.left + row.width / 2 - w / 2;
    y = row.top + row.height / 2 > innerHeight / 2 ? row.top - CARD.gap - h : row.bottom + CARD.gap;
  }
  x = Math.min(Math.max(CARD.gap, x), innerWidth - w - CARD.gap);
  y = Math.min(Math.max(CARD.gap, y), innerHeight - h - CARD.gap);
  card.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

/** `id`'s card shown beside `row`. */
export function showFoeCard(id: EnemyId, name: string, row: HTMLElement): void {
  const card = $('#study-card'), box = $('#study .sd-box');
  if (cardPlant.nextFoe) {
    const next = row.nextElementSibling as HTMLElement | null;
    if (next?.dataset.id) { id = next.dataset.id as EnemyId; name = id; }
  }
  if (shown !== id) {
    shown = id;
    fill(card, id, name);
    picture(card, id);
  }
  card.classList.remove('hidden');
  place(card, shownBox(box), shownBox(row));
}

/** The card put away (only `id`'s, if given: the pointer left that row). */
export function hideFoeCard(id?: EnemyId): void {
  clearTimeout(holding);
  if (id && shown !== id) return;
  shown = null;
  $('#study-card').classList.add('hidden');
}

/** The foe whose card is up, if any (the lab reads it). */
export const foeCardShown = (): EnemyId | null => shown;

/** A row of the list given its card: on the mouse's hover, the keyboard's focus, and a finger held on it. */
export function cardOnRow(row: HTMLElement, id: EnemyId, name: string): void {
  row.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') showFoeCard(id, name, row); });
  row.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hideFoeCard(id); });
  row.addEventListener('focus', () => showFoeCard(id, name, row));
  row.addEventListener('blur', () => hideFoeCard(id));
  row.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') return;
    clearTimeout(holding);
    readByFinger = false;
    holding = window.setTimeout(() => {
      readByFinger = true;
      showFoeCard(id, name, row);
    }, CARD.hold);
  });
  for (const end of ['pointerup', 'pointercancel'] as const) {
    row.addEventListener(end, (e) => {
      if (e.pointerType === 'mouse') return;
      if (readByFinger) readAt = performance.now();
      readByFinger = false;
      hideFoeCard(id);
    });
  }
  // (a held finger's card is no long-press menu of the browser's)
  row.addEventListener('contextmenu', (e) => e.preventDefault());
}
