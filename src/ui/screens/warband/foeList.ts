// The list over a warband's card (ui/screens/warband): every foe of its kind, the healthiest first as it opens, each a
// row with its health and what it does, a click taking that very one (from the owner: "hover over that card should
// expand to see all foes and can select any one of them, should see health ofc"). While it's open its rows keep their
// places: a foe hurt isn't sorted down, one fallen stays, dimmed, and those that rise come at its end, so the row under
// the pointer is the foe it was.
import { mouseGlyph } from '../../mouseGlyph';
import { input } from '../../../core/input';
import { sfx } from '../../../core/audio';
import { askPossess, cannotPossess, versusNetNow } from '../../../net/versus';
import { myWish, waitingFor } from '../../../net/versusMuster';
import type { Enemy } from '../../../entities/enemy';
import { hudPoints } from '../../../game/versus';
import { doingOf, healthOf, wholeness, type Kind } from './roster';

interface Row { foe: Enemy; element: HTMLElement; said: string }

let rows: Row[] = [];
let list: HTMLElement | null = null;

const part = (name: string): HTMLElement => list!.querySelector<HTMLElement>('.' + name)!;

let onTaken = (): void => {};
/** the row's last cell: Autoplay, the next of the kind waited for, or no more (a mouse's right button on the card does
 *  it too, which its picture says) */
const next = document.createElement('button');
next.type = 'button';
next.className = 'wb-row wb-next';
next.innerHTML = `<span class="wb-says"><em class="wb-num"></em><span class="wb-does"></span></span>${mouseGlyph('right')}`;

/** The list is `element`; `taken` runs as a finger takes a foe from it, `wish` as Autoplay is pressed. */
export function bindFoeList(element: HTMLElement, taken: () => void, wish: () => void): void {
  list = element;
  onTaken = taken;
  next.addEventListener('click', (e) => {
    e.stopPropagation();
    wish();
  });
}

/** A foe's row, made once; what it says is written by `writeRow`. */
function rowOf(foe: Enemy): Row {
  const element = document.createElement('button');
  element.type = 'button';
  element.className = 'wb-row';
  element.dataset.foe = String(foe.id);
  element.classList.toggle('champion', foe.hero);
  element.innerHTML = '<em class="wb-num"></em><span class="wb-does"></span>'
    + '<span class="wb-life"><i class="wb-fill"></i></span>';
  element.addEventListener('pointerenter', () => { if (!cannotPossess(foe)) hudPoints([foe]); });
  element.addEventListener('click', (e) => {
    e.stopPropagation();
    if (cannotPossess(foe)) return;
    sfx.click();
    askPossess(foe);
    // (a finger's list covers the line that says what came of it)
    if (input.touchMode) onTaken();
  });
  return { foe, element, said: '' };
}

function writeRow(row: Row, best: Enemy | null): void {
  const { foe, element } = row;
  const does = doingOf(foe);
  const share = `${(wholeness(foe) * 100).toFixed(1)}%`;
  const figures = foe.alive ? healthOf(foe) : '0';
  const off = !!cannotPossess(foe);
  const said = `${does}|${share}|${figures}|${off}|${foe === best}`;
  if (said === row.said) return;
  row.said = said;
  element.querySelector('.wb-does')!.textContent = does;
  element.querySelector<HTMLElement>('.wb-fill')!.style.width = share;
  element.querySelector('.wb-num')!.textContent = figures;
  element.classList.toggle('off', off);
  element.classList.toggle('best', foe === best);
}

/** The list begun for `kind`, the healthiest first. */
export function openFoeList(kind: Kind): void {
  const foes = [...kind.foes].sort((a, b) => b.life - a.life);
  rows = foes.map(rowOf);
  part('wb-rows').replaceChildren(...rows.map((row) => row.element));
}

export function closeFoeList(): void {
  rows = [];
  part('wb-rows').replaceChildren();
}

/** How many foes the list has, and whether Autoplay stands after them. */
export const listCells = (): { foes: number; auto: boolean } => ({ foes: rows.length, auto: next.isConnected });

/** `value` written as `element`'s words, only as they change. */
function say(element: HTMLElement, value: string): void {
  if (element.textContent !== value) element.textContent = value;
}

/** The open list as `kind` stands now. */
export function updateFoeList(kind: Kind): void {
  for (const foe of kind.foes) {
    if (rows.some((row) => row.foe === foe)) continue;
    const row = rowOf(foe);
    rows.push(row);
    part('wb-rows').append(row.element);
  }
  for (const row of rows) writeRow(row, kind.best);
  writeNext(kind);
  const words = waitWords(kind);
  say(part('wb-wait'), words);
  part('wb-wait').classList.toggle('hidden', !words);
  // (nothing to pick: the line says why)
  list!.classList.toggle('hidden', !words && !part('wb-rows').childElementCount);
}

/** The Autoplay cell as `kind` stands, after every foe (gone where none is still to come). */
function writeNext(kind: Kind): void {
  const wished = myWish() === kind.id;
  if (!wished && !canWish(kind)) {
    next.remove();
    return;
  }
  say(next.querySelector('.wb-num')!, wished ? 'Waiting' : 'Autoplay');
  say(next.querySelector('.wb-does')!, wished ? input.touchMode ? 'tap to stop' : 'press to stop' : rows.length ? 'the next one' : 'as it spawns');
  next.classList.toggle('on', wished);
  if (part('wb-rows').lastElementChild !== next) part('wb-rows').append(next);
}

/** Whether another of `kind` is still to come up (or rising now). */
export const canWish = (kind: Kind): boolean =>
  kind.coming > 0 || kind.foes.some((foe) => foe.spawning > 0 || foe.brain.dormant === 1);

/** What the list says under its cells: who else waits for the next of the kind ('' nobody). */
function waitWords(kind: Kind): string {
  const waiting = waitingFor(kind.id);
  const wished = myWish() === kind.id;
  const others = waiting.length - (waiting.some((one) => one.by === versusNetNow()?.self()) ? 1 : 0);
  if (wished && others > 0) return `A roll with ${others} more, better odds after weaker foes`;
  return others > 0 ? `${others} waiting for the next one` : '';
}
