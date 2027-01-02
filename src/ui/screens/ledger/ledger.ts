// Bram opens the same day book the porters use. Forecast the delayed queue without
// visiting the bay, so looking at an order can never advance a handover.
import { sfx } from '../../../core/audio';
import { wasPressed } from '../../../core/input';
import { hourNow } from '../../../game/clock';
import { G } from '../../../state';
import { supplyRound } from '../../../world/castle/bayQueue';
import { FIRST } from '../../../world/castle/dayBook';
import { quartermaster } from '../../../world/castle/quartermaster';
import { dialog } from '../../dialogs';
import { idOpen, showId } from '../../domCache';
import { scrollToTop } from '../../kit/drawn';
import { drawnFor } from '../../kit/press';
import { scrollBy } from '../../kit/scroll';
import { screen } from '../../screenKit';
import { drawLedger } from './ledgerSheet';

type Book = ReturnType<typeof quartermaster>;
const open = () => idOpen('castle-ledger');
const find = (name: string) => document.querySelector<HTMLElement>('#castle-ledger .' + name)!;
const tabs = () => document.querySelectorAll<HTMLButtonElement>('#castle-ledger [data-page]');
let page = 0;
let checked = '';
let written: Book | undefined;
let beforeDawn = false;
let room: typeof G.arena.room;

function cell(name: string, words = ''): HTMLElement {
  const el = document.createElement('div');
  el.className = 'qm-' + name;
  el.textContent = words;
  return el;
}

export function line(left: string, title: string, note = '') {
  const row = cell('line');
  const body = cell('body');
  body.append(cell('name', title));
  if (note) body.append(cell('note', note));
  row.append(cell('stamp', left), body);
  return row;
}

const columns = ['Stock', 'Target', 'Short', 'Ordered', 'Issued', 'Repair'];

function stores(book: Book) {
  const head = cell('row qm-key');
  head.append(cell('item', 'Goods'), ...columns.map(label => cell('figure', label)));
  const rows = book.stock.map(item => {
    const row = cell('row');
    const name = cell('item');
    name.append(cell('name', item.name), cell('unit', item.unit));
    const values = [item.stored, item.target, item.short, item.ordered, item.issued, item.repair];
    row.append(name, ...values.map((value, i) => {
      const figure = cell('figure', !value && i > 1 ? '–' : String(value));
      figure.classList.toggle('qm-warn', i === 2 && value > 0);
      figure.setAttribute('aria-label', columns[i] + ' ' + value);
      return figure;
    }));
    return row;
  });
  return [head, ...rows, cell('gloss', 'Figures in red show the shortage against the reserve target.')];
}

function contents(book: Book, index: number) {
  if (page === 1) return book.orders.length ? [
    cell('section', 'Incoming wagons'),
    ...book.orders.map((o, i) => {
      const row = line(o.due, o.merchant + '  ·  ' + o.source, o.cargo);
      if (o.round <= index) row.querySelector('.qm-body')!.prepend(cell('day', 'Tomorrow'));
      if (!i) row.classList.add('qm-next');
      return row;
    }),
    cell('gloss', 'Goods enter the stores once the clerk approves them.'),
  ] : [cell('gloss', 'No outstanding orders.')];
  if (page === 2) return [
    cell('section', 'Today’s entries'),
    ...(book.recent.length ? book.recent.map(e => line(e.at, e.text)) : [cell('gloss', 'No entries yet today.')]),
  ];
  return stores(book);
}

function refresh() {
  const hour = hourNow();
  const { index, time } = supplyRound(hour);
  const minutes = Math.floor(hour * 60 + 1e-8) % 1440;
  const tick = [page, minutes, index, Math.floor(time)].join('/');
  if (tick === checked) return;
  checked = tick;
  const book = quartermaster(index, time);
  const stamp = [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2, '0')).join(':');
  const clock = find('qm-time'), task = find('qm-task');
  if (clock.textContent !== stamp) clock.textContent = stamp;
  if (task.textContent !== book.task) task.textContent = book.task;
  // Leave the scroller and its hit targets standing between actual changes.
  if (written === book && beforeDawn === (hour < FIRST)) return;
  // The previous day's accounts stay open until dawn. The wagons due then
  // change from tomorrow's to today's at midnight, even with no stock change.
  beforeDawn = hour < FIRST;
  written = book;
  find('qm-paper').replaceChildren(...contents(book, beforeDawn ? -1 : index));
}

function select(i: number) {
  page = i;
  find('qm-book').classList.toggle('qm-arrivals', i === 1);
  written = undefined;
  checked = '';
  tabs().forEach((tab, k) => {
    tab.classList.toggle('primary', i === k);
    tab.setAttribute('aria-pressed', String(i === k));
  });
  refresh();
  scrollToTop(find('qm-paper'));
}

export function showLedger(): void {
  room = G.arena.room;
  showId('castle-ledger', true);
  select(0);
}

export function closeLedger(): void {
  if (open()) showId('castle-ledger', false);
}

function keys() {
  const count = tabs().length;
  for (let i = 0; i < count; ++i) if (wasPressed(String(i + 1))) return select(i);
  if (wasPressed('arrowleft')) return select((page + count - 1) % count);
  if (wasPressed('arrowright')) return select((page + 1) % count);
  const direction = wasPressed('arrowup') ? -1 : wasPressed('arrowdown') ? 1 : 0;
  if (direction) {
    const panel = drawnFor(find('qm-paper'));
    if (panel) scrollBy(panel, direction * 48);
  }
}

dialog({ open, close: closeLedger, keys });
screen({
  init() {
    drawLedger();
    find('qm-close').onclick = () => { sfx.click(); closeLedger(); };
    tabs().forEach((tab, i) => { tab.onclick = () => { sfx.click(); select(i); }; });
  },
  frame() {
    if (!open()) return;
    if (G.mode !== 'menu' || G.arena.room !== room) closeLedger();
    else refresh();
  },
});
