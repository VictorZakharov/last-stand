// Odo's curios bought through him (`#decor-buy`, the Curios page of his window, ui/screens/merchant, beside its Gear
// page; game/decorShop.ts, data/decor.ts): never from the bare stand (from
// Victor's review of #1076: "buying goes through Odo"). Talk to Odo in the close-up walks the hero to his counter and
// opens his talk about it (ui/screens/talk: its line and his price, then I'll take it), and his talk's Show me your
// curios lists the day's pieces here, as the window's Curios tab does. Over them how long till the next lot, kept to
// the minute while it shows; a lot turned over under it is listed afresh. Two views, laid in one cell so the page keeps
// its size whichever shows:
// the list, a card a piece (its picture, name and price as his tag says it, a gem of the rarity's colour), and one
// shown to buy: its picture large, its name and story, his price, and the stash to pay it from, every piece of it (a
// legendary pays for a curio too: from play, Kenneth's, "just a poor deal, with no change given back"), the least worth
// first, each a button with its icon and tooltip by the mouse or a tap. As it opens the least of it that pays is picked
// (loot/decor.ts `payFor`), as Auto-fill cheapest picks again; a click or a tap picks a piece or lets it go. What's
// given is summed against his price, what's missing said, and given far over it (`FAR_OVER`), said that he gives no
// change; an empty stash says so. Buy takes what's picked and the curio goes to the player's house. Its rows keep
// their places whatever it shows: the stash's area is three rows tall however many pieces, and Buy keeps its room once
// bought.
import { closedFrom, villageObject } from '../../../game/village';
import { msToNewLot, shopShows, soldFrom } from '../../../game/decorShop';
import { DECOR, FAR_OVER, newLotIn, rarityCount, type DecorId } from '../../../data/decor';
import { buyDecor, curioWorth, payableFor, payFor, worthOf } from '../../../loot/decor';
import { rarityOf } from '../../../loot/items';
import { G } from '../../../state';
import { sfx } from '../../../core/audio';
import { odoNods, odoTrades } from '../../../entities/models/merchant';
import { lookingAt, sold } from '../../../audio/odo';
import { itemIconSVG } from '../../itemIcons';
import { bindTooltip, hideTooltip, itemTooltip } from '../../tooltip';
import { dialog } from '../../dialogs';
import { openPanels, renderMenu } from '../../menus';
import { merchantOpen, showMerchant, showMerchantTab } from '../merchant/merchant';
import { showVillageCard } from '../../villageCard';
import { screen } from '../../screenKit';
import { picture } from '../../curioPicture';
import { scrollToTop } from '../../kit/drawn';
import type { Item } from '../../../types';

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

/** the view shown: the day's list, or one piece to buy (its spot, and the piece on it as it opened) */
let view: 'list' | 'one' = 'list';
let open: { spot: number; id: DecorId } | null = null;
/** whether the piece shown is bought, and the stash's pieces picked to give */
let bought = false;
const given = new Set<string>();

/** the pieces on his spots as last drawn: others (a day turned over, the host's day heard) are drawn afresh */
let drawn = '';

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

/** His price for `id` as his tag says it: a gem of the rarity's colour, the count of that rarity in its colour. */
export function priceTag(tag: HTMLElement, id: DecorId): void {
  const [count, rarity] = DECOR[id].cost;
  const colour = rarityOf(rarity).color;
  tag.style.setProperty('--rc', colour);
  const words = tag.querySelector<HTMLElement>('b')!;
  words.textContent = rarityCount(count, rarity);
}

/** A card of the day's list: piece `id` on spot `spot`, its picture, name and price; a click or a tap shows it. */
function card(spot: number, id: DecorId): HTMLElement {
  const b = document.createElement('button');
  b.className = 'db-card';
  b.dataset.spot = String(spot);
  b.setAttribute('role', 'listitem');
  b.style.setProperty('--rc', rarityOf(DECOR[id].cost[1]).color);
  b.innerHTML = '<span class="db-cpic"></span><span class="db-cname"></span>'
    + '<span class="db-tag"><i class="db-gem" aria-hidden="true"></i><b></b></span>';
  picture($('.db-cpic', b), id);
  $('.db-cname', b).textContent = DECOR[id].name;
  priceTag($('.db-tag', b), id);
  b.setAttribute('aria-label', `${DECOR[id].name}, for ${rarityCount(DECOR[id].cost[0], DECOR[id].cost[1])}`);
  b.addEventListener('click', () => {
    sfx.click();
    showOne(spot);
  });
  return b;
}

/** The least of the stash that pays for the piece open, picked. */
function autoFill(): void {
  given.clear();
  if (open) for (const it of payFor(G.profile, open.id)) given.add(it.id);
}

/** The list drawn: a card for each piece still on his spots, or the day's sold out said. */
function renderList(): void {
  const shows = shopShows();
  drawn = shows.join();
  const cards = shows.map((id, spot) => (id ? card(spot, id) : null)).filter((b): b is HTMLElement => !!b);
  $('#decor-buy .db-cards').replaceChildren(...cards);
  $('#decor-buy .db-empty').classList.toggle('hidden', cards.length > 0);
}

/** The piece open drawn, as the stash stands and what's picked. */
function render(): void {
  if (!open) return;
  const def = DECOR[open.id];
  picture($('#decor-buy .db-pic'), open.id);
  $('#db-name').textContent = def.name;
  $('#decor-buy .db-line').textContent = def.line;
  $('#decor-buy .db-value').textContent = shown(def.price);
  priceTag($('#decor-buy .db-one .db-tag'), open.id);
  const stash = bought ? [] : payableFor(G.profile);
  for (const id of [...given]) if (!stash.some((it) => it.id === id)) given.delete(id);
  const list = $('#decor-buy .db-given');
  const scrolled = list.scrollTop;
  list.replaceChildren(...stash.map(tile));
  list.scrollTop = scrolled;
  list.classList.toggle('empty', !bought && !stash.length);
  const pay = stash.filter((it) => given.has(it.id));
  const value = worthOf(pay);
  $('#decor-buy .db-count').textContent = pay.length ? `(${pay.length} ${pay.length === 1 ? 'piece' : 'pieces'}, `
    + `value ${shown(value)})` : '';
  const enough = pay.length > 0 && value >= def.price - 1e-6;
  const need = $('#decor-buy .db-need');
  const far = enough && value >= def.price * FAR_OVER;
  need.classList.toggle('ok', enough && !far);
  need.textContent = bought ? ''
    : !stash.length ? 'You carry no gear: bank some from a run, or take some from your stash.'
      : !pay.length ? 'Pick gear you carry, or press Auto-fill cheapest.'
        : !enough ? `${shown(def.price - value)} more value needed.`
          : far ? 'Worth far more than he asks: no change given.'
            : 'Enough: he keeps what you give.';
  $<HTMLButtonElement>('#decor-buy .db-fill').disabled = bought || !stash.length;
  const buy = $<HTMLButtonElement>('#decor-buy .db-buy');
  buy.disabled = !enough || bought;
  buy.classList.toggle('gone', bought);
  $('#decor-buy .db-close').textContent = bought ? 'Done' : 'Leave';
}

/** One view shown, the other hidden in its place (the box keeps the larger's size). */
function showView(which: 'list' | 'one'): void {
  view = which;
  $('#decor-buy .db-list').classList.toggle('off', which !== 'list');
  $('#decor-buy .db-one').classList.toggle('off', which !== 'one');
}

/** How long till the next lot, over the page. */
function renderRestock(): void {
  const words = newLotIn(msToNewLot());
  const line = $('#decor-buy .db-restock');
  if (line.textContent !== words) line.textContent = words;
}

/** His window turned to its Curios page, opened if it's shut (from his talk). */
function showPage(): void {
  if (merchantOpen()) showMerchantTab('curios');
  else {
    showVillageCard(null);
    openPanels(null);
    showMerchant(true, 'curios');
  }
  renderRestock();
}

/** Spot `spot`'s piece shown to buy (none there: the list), the least that pays picked. */
function showOne(spot: number): void {
  const id = shopShows()[spot];
  if (!id) {
    showCurioList();
    return;
  }
  open = { spot, id };
  lookingAt('browse');
  bought = false;
  autoFill();
  $('#decor-buy .db-said').textContent = '';
  scrollToTop($('#decor-buy .db-given'));
  showView('one');
  render();
}

/** Odo's curios of the day listed (his talk's Show me your curios). */
export function showCurioList(): void {
  open = null;
  bought = false;
  showPage();
  lookingAt('browse');
  showView('list');
  renderList();
}

/** Spot `spot`'s curio shown to buy (his talk's I'll take it). */
export function showCurioCard(spot: number): void {
  showPage();
  showOne(spot);
}

/** His window put away, its use with it. */
function closeBox(): void {
  showMerchant(false);
  open = null;
  closedFrom(villageObject('shopCounter'));
}

/** Whether his window is up on its Curios page. */
export const decorCardOpen = (): boolean => merchantOpen() && !$('#decor-buy').classList.contains('off');

/** The piece open bought with what's picked: his, the spot bare for him till the next day's lot. */
function buy(): void {
  if (!open || bought) return;
  if (!buyDecor(G.profile, open.id, [...given])) return;
  sfx.loot(2);
  odoNods();
  sold();
  soldFrom(open.spot);
  bought = true;
  given.clear();
  $('#decor-buy .db-said').textContent = `The ${DECOR[open.id].name} is yours: it's on show in your homestead.`;
  renderMenu();
  render();
}

dialog({ open: decorCardOpen, close: () => closeBox() });

// (a screen of its own, started by ui/screens.ts: Leave or Done puts it away)
screen({
  init() {
    for (const tab of document.querySelectorAll<HTMLElement>('#merchant .mc-tab')) {
      tab.onclick = () => {
        sfx.click();
        // (the list, whatever was open on the page: turned to afresh, it shows what's on his spots now)
        if (tab.dataset.tab === 'curios') showCurioList();
        else showMerchantTab('gear');
      };
    }
    $('#decor-buy .db-buy').onclick = () => buy();
    $('#decor-buy .db-fill').onclick = () => {
      sfx.click();
      autoFill();
      render();
      scrollToTop($('#decor-buy .db-given'));
    };
    $('#decor-buy .db-back').onclick = () => {
      sfx.click();
      showCurioList();
    };
    for (const close of ['.db-close', '.db-list-close']) {
      $(`#decor-buy ${close}`).onclick = () => {
        sfx.click();
        closeBox();
      };
    }
  },
  // (while it shows: the countdown kept, and a new lot under it listed)
  frame() {
    if (!decorCardOpen()) return;
    renderRestock();
    const shows = shopShows();
    if (view === 'list' && shows.join() !== drawn) renderList();
    else if (view === 'one' && open && !bought && shows[open.spot] !== open.id) showCurioList();
  },
});

/** For a harness (tools/lab): which view the box shows. */
export const decorView = (): 'list' | 'one' => view;
