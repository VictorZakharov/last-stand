// The buy card of one of Odo's curios (`#decor-buy`, opened at a piece on his stands: game/decorShop.ts, data/decor.ts):
// its name and a line on it, what he asks, and the stash to pay it from, every piece of it (a legendary pays for a
// curio too: from play, Kenneth's, "just a poor deal, with no change given back"), the least worth first, each a
// button with its tooltip by the mouse or a tap. As it opens the least of it that pays is picked (loot/decor.ts
// `payFor`), as Auto-fill cheapest picks again; a click or a tap picks a piece or lets it go. What's given is summed
// against his price, what's missing said, and given far over it (`FAR_OVER`), said that he gives no change. Buy takes
// what's picked and the curio goes to the house of records. Its rows keep their places whatever it shows: the stash's
// area is three rows tall however many pieces, and Buy keeps its room once bought.
import { closedFrom, villageObject } from '../../../game/village';
import { villageUse } from '../../../game/villageUses';
import { shopShows, soldFrom } from '../../../game/decorShop';
import { DECOR, FAR_OVER, rarityCount, type DecorId } from '../../../data/decor';
import { buyDecor, curioWorth, payableFor, payFor, worthOf } from '../../../loot/decor';
import { rarityOf } from '../../../loot/items';
import { G } from '../../../state';
import { sfx } from '../../../core/audio';
import { odoNods } from '../../../entities/models/merchant';
import { itemIconSVG } from '../../itemIcons';
import { bindTooltip, hideTooltip, itemTooltip } from '../../tooltip';
import { dialog } from '../../dialogs';
import { openPanels, renderMenu } from '../../menus';
import { showVillageCard } from '../../villageCard';
import { screen } from '../../screenKit';
import type { VillageObject } from '../../../data/village';
import type { Item } from '../../../types';

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

/** the spot whose piece the card shows (its object, and the piece on it as it opened), or none */
let open: { o: VillageObject; spot: number; id: DecorId } | null = null;
/** whether the card shows the piece bought, and the stash's pieces picked to give */
let bought = false;
const given = new Set<string>();

/** A value as the trade screen shows one: to a tenth under a hundred. */
const shown = (v: number): string => (Math.round(v * 10) / 10).toString();

/** A piece of the stash: its icon in its rarity's colour, its name, its worth toward a curio, picked or not; a click or
 *  a tap picks it or lets it go; its tooltip by the mouse or a tap. */
function tile(item: Item): HTMLElement {
  const b = document.createElement('button');
  b.className = 'db-item' + (given.has(item.id) ? ' picked' : '');
  b.dataset.id = item.id;
  b.setAttribute('role', 'listitem');
  b.style.setProperty('--rc', rarityOf(item.rarity).color);
  b.innerHTML = '<span class="db-icon"></span><span class="db-iname"></span><b class="db-ivalue"></b>';
  $('.db-icon', b).innerHTML = itemIconSVG(item);
  $('.db-iname', b).textContent = item.name;
  $('.db-ivalue', b).textContent = shown(curioWorth(item));
  b.addEventListener('click', () => {
    if (bought) return;
    sfx.click();
    if (given.has(item.id)) given.delete(item.id);
    else given.add(item.id);
    render();
  });
  bindTooltip(b, itemTooltip(item));
  return b;
}

/** The least of the stash that pays for the piece open, picked. */
function autoFill(): void {
  given.clear();
  if (open) for (const it of payFor(G.profile, open.id)) given.add(it.id);
}

/** The card drawn for the piece open, as the stash stands and what's picked. */
function render(): void {
  if (!open) return;
  const def = DECOR[open.id];
  $('#db-name').textContent = def.name;
  $('#decor-buy .db-line').textContent = def.line;
  $('#decor-buy .db-value').textContent = shown(def.price);
  // (in gear, as his tag by the piece says it, the rarity in its own colour; any gear worth as much pays too)
  const [count, rarity] = def.cost;
  const unit = $('#decor-buy .db-unit');
  const named = document.createElement('b');
  named.className = 'db-rarity';
  named.style.color = rarityOf(rarity).color;
  named.textContent = rarityCount(count, rarity);
  unit.replaceChildren('in gear: ', named, ', or any gear worth as much');
  const stash = bought ? [] : payableFor(G.profile);
  for (const id of [...given]) if (!stash.some((it) => it.id === id)) given.delete(id);
  const list = $('#decor-buy .db-given');
  const scrolled = list.scrollTop;
  list.replaceChildren(...stash.map(tile));
  list.scrollTop = scrolled;
  const pay = stash.filter((it) => given.has(it.id));
  const value = worthOf(pay);
  $('#decor-buy .db-count').textContent = pay.length ? `(${pay.length} ${pay.length === 1 ? 'piece' : 'pieces'}, `
    + `value ${shown(value)})` : '';
  const enough = pay.length > 0 && value >= def.price - 1e-6;
  const need = $('#decor-buy .db-need');
  const far = enough && value >= def.price * FAR_OVER;
  need.classList.toggle('ok', enough && !far);
  need.textContent = bought ? ''
    : !stash.length ? 'Your stash is empty: bank some gear first.'
      : !pay.length ? 'Pick gear from your stash, or press Auto-fill cheapest.'
        : !enough ? `${shown(def.price - value)} more value needed.`
          : far ? 'Worth far more than he asks: no change given.'
            : 'Enough: he keeps what you give.';
  $<HTMLButtonElement>('#decor-buy .db-fill').disabled = bought || !stash.length;
  const buy = $<HTMLButtonElement>('#decor-buy .db-buy');
  buy.disabled = !enough || bought;
  buy.classList.toggle('gone', bought);
  $('#decor-buy .db-close').textContent = bought ? 'Done' : 'Leave';
}

/** The card shown for spot `spot`'s piece (none there: nothing), the least that pays picked; or put away. */
function showCard(o: VillageObject | null): void {
  hideTooltip();
  const spot = o ? Number(o.id.replace('shopDecor', '')) : -1;
  const id = o ? shopShows()[spot] : null;
  open = o && id ? { o, spot, id } : null;
  bought = false;
  autoFill();
  $('#decor-buy .db-said').textContent = '';
  $('#decor-buy').classList.toggle('hidden', !open);
  $('#decor-buy .db-given').scrollTop = 0;
  render();
}

/** Whether the card is up. */
export const decorCardOpen = (): boolean => !$('#decor-buy').classList.contains('hidden');

/** The piece open bought with what's picked: his, the spot bare till he restocks. */
function buy(): void {
  if (!open || bought) return;
  if (!buyDecor(G.profile, open.id, [...given])) return;
  sfx.loot(2);
  odoNods();
  soldFrom(open.spot);
  bought = true;
  given.clear();
  $('#decor-buy .db-said').textContent = `The ${DECOR[open.id].name} is yours: it's on show in the House of Records.`;
  renderMenu();
  render();
}

dialog({ open: decorCardOpen, close: () => showCard(null) });
// (a curio on Odo's stand used: game/villageUses.ts)
villageUse('decor', {
  use(o) { showVillageCard(null); openPanels(null); showCard(o); },
  leave() { showCard(null); },
  shows: () => decorCardOpen(),
});

// (a screen of its own, started by ui/screens.ts: Leave puts the spot's use away)
screen({
  init() {
    $('#decor-buy .db-buy').onclick = () => buy();
    $('#decor-buy .db-fill').onclick = () => {
      sfx.click();
      autoFill();
      render();
      $('#decor-buy .db-given').scrollTop = 0;
    };
    $('#decor-buy .db-close').onclick = () => {
      sfx.click();
      const o = open?.o;
      showCard(null);
      closedFrom(o ?? villageObject('shopDecor0'));
    };
  },
});
