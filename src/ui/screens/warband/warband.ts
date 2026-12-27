// The warband (Versus): what a mob player has before him while he plays no foe (from the owner: "lets implement
// strategic UI for when not possessed.... use war map as inspiration... I want to see enemy cards to pick at the
// bottom... pointers at enemies off screen, their health"). Along the foot a card a kind of the wave's foes, bosses
// first (`roster.ts`): its picture, how many are up and still to come, the health of its healthiest. The left button
// possesses that one; the right waits for the next of the kind to spawn, or lets the wish go (net/versusMuster.ts:
// several waiting, a roll). Pointed at, a card opens its list of every foe of the kind (`foeList.ts`) and outlines
// them all; on touch a tap opens it, with a button for each. At the screen's edges stand the markers toward the foes
// out of sight (`pointers.ts`). Drawn by the engine (`warbandSheet.ts`); written only as what it says changes.
import { G } from '../../../state';
import { input, overPanels } from '../../../core/input';
import { sfx } from '../../../core/audio';
import { ENEMIES, type EnemyId } from '../../../data/enemies';
import { askPossess, cannotPossess, playsMobs, possessedHere } from '../../../net/versus';
import { myWish, waitingFor, wishFor } from '../../../net/versusMuster';
import { hudPoints } from '../../../game/versus';
import { foeCard } from '../../foeCards';
import { drawnAt, standsForAt } from '../../kit/press';
import { screen } from '../../screenKit';
import { bindFoeList, canWish, closeFoeList, listCells, openFoeList, updateFoeList } from './foeList';
import { initPointers, showPointers, type CardsBox } from './pointers';
import { healthOf, kindName, kindsNow, wholeness, type Kind } from './roster';
import { cardPointed, sayNote } from './notes';
import { RUN_HTML } from './autoRun';
import { drawWarband, layWarband } from './warbandSheet';

/** how often the cards are written (s of real time), and how long the list stays once the pointer has left it (ms) */
const WRITE_EVERY = 0.1;
const LINGER = 260;

interface Card { element: HTMLElement; said: string }

let root: HTMLElement | null = null;
let shown = false;
let wrote = -Infinity;
let kinds: Kind[] = [];
const cards = new Map<EnemyId, Card>();
/** the kind whose list is open, and when it shuts by itself (none: the pointer's on it) */
let open: EnemyId | null = null;
let shutsAt = Infinity;

const part = (name: string): HTMLElement => root!.querySelector<HTMLElement>('.' + name)!;
const kindOf = (id: EnemyId): Kind | undefined => kinds.find((kind) => kind.id === id);

// --- what a press does ------------------------------------------------------------------------------------------
/** The healthiest of `id` possessed, or why there's none to take. */
function take(id: EnemyId): void {
  const kind = kindOf(id);
  if (!kind) return;
  sfx.click();
  if (kind.best) askPossess(kind.best);
  else if (canWish(kind)) sayNote(`${kindName(id)} isn't up yet`);
  else sayNote(`No ${kindName(id)} left this wave`);
}

/** The next of `id` waited for, or no more. */
function wish(id: EnemyId): void {
  const kind = kindOf(id);
  if (!kind) return;
  sfx.click();
  if (myWish() === id) {
    wishFor(null);
    sayNote(`No longer waiting for ${kindName(id)}`);
  } else if (canWish(kind)) wishFor(id);
  else sayNote(`No more ${kindName(id)} to come this wave`);
  wrote = -Infinity;
}

function openList(id: EnemyId): void {
  shutsAt = Infinity;
  pointAtKind(id);
  if (open === id) return;
  const kind = kindOf(id);
  if (!kind) return;
  open = id;
  openFoeList(kind);
  cardPointed.told = true;
  wrote = -Infinity;
}

function shutList(): void {
  shutsAt = Infinity;
  if (open === null) return;
  open = null;
  cardPointed.kind = '';
  cardPointed.on = false;
  closeFoeList();
  hudPoints([]);
  part('wb-list').classList.add('hidden');
  wrote = -Infinity;
}

/** What the Versus line says of the card open. */
function sayPointed(kind: Kind): void {
  cardPointed.kind = kindName(kind.id);
  cardPointed.on = !!kind.best;
  cardPointed.wished = myWish() === kind.id;
  cardPointed.canWish = canWish(kind);
}

/** Every foe of `id` a player may take outlined, its healthiest the one E or a click takes. */
function pointAtKind(id: EnemyId): void {
  const kind = kindOf(id);
  if (!kind?.best) { hudPoints([]); return; }
  hudPoints([kind.best, ...kind.foes.filter((foe) => foe !== kind.best && !cannotPossess(foe))]);
}

/** Leaves the list a moment to be reached, then shuts it. */
function leave(): void {
  if (!input.touchMode) shutsAt = performance.now() + LINGER;
}

// --- the cards --------------------------------------------------------------------------------------------------
function makeCard(id: EnemyId): Card {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'wb-card';
  element.dataset.kind = id;
  element.classList.toggle('boss', !!ENEMIES[id].boss);
  element.innerHTML = '<span class="wb-face"></span>' + RUN_HTML + '<span class="wb-auto hidden"></span>'
    + '<span class="wb-foot"><span class="wb-count"></span><span class="wb-plus"></span><em class="wb-num"></em></span>'
    + '<span class="wb-life"><i class="wb-fill"></i></span>';
  element.setAttribute('aria-label', kindName(id));
  element.addEventListener('pointerenter', () => { if (!input.touchMode) openList(id); });
  element.addEventListener('pointerleave', leave);
  element.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!input.touchMode) take(id);
    else if (open !== id) openList(id);
    else {
      // (tapped again: its healthiest, as a click takes)
      if (kindOf(id)?.best) take(id);
      shutList();
    }
  });
  element.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!input.touchMode) wish(id);
  });
  return { element, said: '' };
}

/** A card's foot: the health a click takes, or what's to come. */
function footOf(kind: Kind): string {
  if (kind.best) return healthOf(kind.best);
  if (kind.foes.some((foe) => foe.spawning > 0)) return 'Rising';
  if (kind.foes.length) return 'All played';
  return kind.coming ? `+${kind.coming} to come` : 'None left';
}

function writeCard(card: Card, kind: Kind): void {
  const { element } = card;
  const wished = myWish() === kind.id;
  const waiting = waitingFor(kind.id).length;
  const up = !!kind.best;
  const gone = !kind.foes.length && !kind.coming;
  const count = kind.foes.length ? `×${kind.foes.length}` : '';
  const plus = kind.foes.length && kind.coming ? `+${kind.coming}` : '';
  const life = kind.best ? `${(wholeness(kind.best) * 100).toFixed(1)}%` : '0%';
  const foot = footOf(kind);
  const ribbon = waiting > 1 ? `Roll of ${waiting}` : 'Auto';
  const pictured = !!foeCard(kind.id);
  const said = [up, gone, wished, open === kind.id, count, plus, life, foot, ribbon, pictured].join('|');
  if (said === card.said) return;
  card.said = said;
  element.classList.toggle('up', up);
  element.classList.toggle('gone', gone);
  element.classList.toggle('wished', wished);
  element.classList.toggle('open', open === kind.id);
  element.toggleAttribute('data-pictured', pictured);
  element.querySelector('.wb-count')!.textContent = count;
  element.querySelector('.wb-plus')!.textContent = plus;
  element.querySelector('.wb-auto')!.textContent = ribbon;
  element.querySelector('.wb-auto')!.classList.toggle('hidden', !wished);
  element.querySelector<HTMLElement>('.wb-fill')!.style.width = life;
  element.querySelector('.wb-num')!.textContent = foot;
}

function writeCards(): void {
  kinds = kindsNow();
  const row = part('wb-cards');
  const ids = kinds.map((kind) => kind.id);
  const standing = [...row.children].map((element) => (element as HTMLElement).dataset.kind);
  for (const id of ids) if (!cards.has(id)) cards.set(id, makeCard(id));
  if (ids.join() !== standing.join()) row.replaceChildren(...ids.map((id) => cards.get(id)!.element));
  for (const kind of kinds) writeCard(cards.get(kind.id)!, kind);
  const kind = open === null ? undefined : kindOf(open);
  if (kind) {
    sayPointed(kind);
    updateFoeList(kind);
  }
  else if (open !== null) shutList();
  layWarband({ cards: kinds.length, over: open === null ? 0 : ids.indexOf(open), ...listCells() });
}

/** Where the cards are drawn, for what keeps clear of them (null: not yet). */
function cardsBox(): CardsBox | null {
  const row = part('wb-cards');
  const first = row.firstElementChild && drawnAt(row.firstElementChild);
  const last = row.lastElementChild && drawnAt(row.lastElementChild);
  if (!first || !last || first.h <= 0) return null;
  return { top: first.y, left: first.x, right: last.x + last.w };
}

/** Where the open row of a kind's foes is drawn (null: none is). */
function rowBox(): CardsBox | null {
  const box = open === null ? null : drawnAt(part('wb-list'));
  return box && box.h > 0 ? { top: box.y, left: box.x, right: box.x + box.w } : null;
}

function put(on: boolean): void {
  shown = on;
  root!.classList.toggle('hidden', !on);
  wrote = -Infinity;
  cardPointed.told = false;
  if (on) return;
  shutList();
  hudPoints([]);
  showPointers(false);
}

/** A finger's press off the list shuts it. */
function pressedAway(e: PointerEvent): void {
  if (open === null || !input.touchMode) return;
  const under = overPanels.element(e.clientX, e.clientY) ?? standsForAt(e.clientX, e.clientY);
  if (!under || !root!.contains(under)) shutList();
}

screen({
  init() {
    root = document.getElementById('warband');
    if (!root) return;
    drawWarband(root);
    initPointers();
    const list = part('wb-list');
    bindFoeList(list, shutList, () => { if (open !== null) wish(open); });
    list.addEventListener('pointerenter', () => { shutsAt = Infinity; });
    list.addEventListener('pointerleave', leave);
    part('wb-rows').addEventListener('pointerleave', () => { if (open !== null) pointAtKind(open); });
    window.addEventListener('pointerdown', pressedAway, true);
  },
  frame() {
    if (!root) return;
    const phase = G.run?.phase;
    const want = playsMobs() && G.mode === 'run' && !possessedHere() && (phase === 'countdown' || phase === 'fighting');
    if (want !== shown) put(want);
    if (!want) return;
    const now = performance.now();
    if (now > shutsAt) shutList();
    if (now / 1000 - wrote >= WRITE_EVERY) {
      wrote = now / 1000;
      writeCards();
    }
    showPointers(true, cardsBox(), rowBox());
  },
});
