import { sfx } from '../../../core/audio';
import { wasPressed } from '../../../core/input';
import { DECOR } from '../../../data/decor';
import { sameScene } from '../../../data/houses';
import { CATALOGUE, designs } from '../../../furniture/data/joinery';
import { visiting } from '../../../game/home';
import { shopNow } from '../../../game/shopClock';
import { villageObject } from '../../../game/village';
import { villageUse } from '../../../game/villageUses';
import { curioOrdersOf, ordersOf } from '../../../loot/decor';
import { G } from '../../../state';
import { dialog } from '../../dialogs';
import { idOpen, showId } from '../../domCache';
import { scrollToTop } from '../../kit/drawn';
import { drawnFor } from '../../kit/press';
import { scrollBy } from '../../kit/scroll';
import { screen } from '../../screenKit';
import { line } from './ledger';
import { deliveryPages, receiptStamp, type Receipt } from './receipts';

const atHome = () => !visiting && sameScene(G.arena?.room ?? null, 'records');
const open = () => idOpen('delivery-book');
const paper = () => document.querySelector<HTMLElement>('#delivery-book .qm-paper')!;
const close = () => showId('delivery-book', false);
let next = 0;
let written = '';

function refresh() {
  const now = shopNow();
  if (now < next) return;
  const furniture = ordersOf(G.profile);
  const rows: Receipt[] = Object.values(curioOrdersOf(G.profile)).map(({ at, id }) =>
    ({ at, name: DECOR[id].name, kind: 'Curio' }));
  for (const id of designs) {
    const at = furniture[id];
    if (at !== undefined) rows.push({ at, name: CATALOGUE[id].name, kind: 'Furniture' });
  }
  const { pending, completed } = deliveryPages(rows, now);
  next = Math.min(now + 1000, pending[0]?.at ?? Infinity);
  const key = JSON.stringify(rows);
  // Keep the scroller (and the reader's place) while a clock ticks.
  if (key === written && pending.length === paper().querySelectorAll('.qm-pending').length) {
    paper().querySelectorAll('.qm-pending .qm-stamp').forEach((el, i) => {
      el.textContent = receiptStamp(pending[i].at, now);
    });
    return;
  }
  written = key;
  function section(title: string, entries: Receipt[], empty: string) {
    const head = document.createElement('div');
    head.className = 'qm-section';
    head.textContent = title + '   ·   ' + entries.length;
    if (!entries.length) {
      const note = document.createElement('div');
      note.className = 'qm-gloss';
      note.textContent = empty;
      return [head, note];
    }
    return [head, ...entries.map(r => {
      const row = line(receiptStamp(r.at, now), r.name, r.kind);
      row.classList.toggle('qm-pending', r.at > now);
      return row;
    })];
  }
  paper().replaceChildren(...section('Pending', pending, 'No parcels on the road.'),
    ...section('Completed', completed, 'No deliveries yet.'));
}

villageUse('deliveryBook', {
  use() {
    if (!atHome()) return;
    next = 0;
    written = '';
    showId('delivery-book', true);
    refresh();
    scrollToTop(paper());
  },
  shows: open, leave: close,
});
dialog({ open, close, keys() {
  const step = wasPressed('arrowup') ? -1 : wasPressed('arrowdown') ? 1 : 0;
  const panel = step && drawnFor(paper());
  if (panel) scrollBy(panel, step * 52);
} });
screen({
  init() {
    villageObject('deliveryBook')!.away = () => !atHome();
    document.querySelector<HTMLButtonElement>('#delivery-book .qm-close')!.onclick = () => { sfx.click(); close(); };
  },
  frame() {
    if (!open()) return;
    if (G.mode !== 'menu' || !atHome()) close();
    else refresh();
  },
});
