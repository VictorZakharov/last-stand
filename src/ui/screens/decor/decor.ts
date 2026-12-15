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
import { shopDay, shopNow, msToNewLot, shopShows, soldFrom } from '../../../game/decorShop';
import { DECOR, FAR_OVER, newLotIn, rarityCount, type DecorId } from '../../../data/decor';
import { categories, furnitureLot } from '../../../data/furnitureLot';
import { isDesign, CATALOGUE, CURIO_DELIVERY_MS, type Design, type Orders } from '../../../data/joinery';
import { buyDecor, curioWorth, payableFor, offerFor, orderFurniture, ordersOf, worthOf } from '../../../loot/decor';
import { rarityOf } from '../../../loot/items';
import { G } from '../../../state';
import { sfx } from '../../../core/audio';
import { odoNods } from '../../../entities/models/merchant';
import { lookingAt, sold } from '../../../audio/odo';
import { itemIconSVG } from '../../itemIcons';
import { bindTooltip, itemTooltip } from '../../tooltip';
import { dialog } from '../../dialogs';
import { openPanels, renderMenu } from '../../menus';
import { merchantOpen, showMerchant, showMerchantTab } from '../merchant/merchant';
import { showVillageCard } from '../../villageCard';
import { screen } from '../../screenKit';
import { availablePieces, tradeIn } from '../../furnitureOffer';
import { furniturePayment, homeKey } from '../../../loot/decor';
import { picture } from '../../curioPicture';
import { bindTurntable, stepTurntable } from './turntable';
import { scrollToTop } from '../../kit/drawn';
import type { Item } from '../../../types';

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

/** the view shown: the day's list, or one piece to buy (its spot, and the piece on it as it opened) */
let view: 'list' | 'one' = 'list';
type Ware = DecorId | Design;
const goods = (id: Ware) => isDesign(id) ? CATALOGUE[id] : DECOR[id];
let open: { spot: number; id: Ware } | null = null;
let furniture = false, page = 0, nextTick = 0;
let orders: Orders = {};
const pages = categories.length;
const small = window.matchMedia('(max-width: 600px), (max-height: 520px)');
let offered: Design[] = [], day = -1;
function rangeOf(spot: number) { return small.matches ? page : spot % pages; }

let curioDue = 0;
function delivery(id: Ware): string {
  const at = isDesign(id) ? orders[id] : curioDue;
  if (at === undefined) return '';
  if (!at) return 'Owned';
  const seconds = Math.ceil((at - shopNow()) / 1000);
  return seconds <= 0 ? 'Ready at home' : Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
/** whether the piece shown is bought, and the stash's pieces picked to give */
let bought = false;
const given = new Set<string>();
let autoPicked = false;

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
    autoPicked = false;
    if (given.has(item.id)) given.delete(item.id);
    else given.add(item.id);
    render();
  });
  bindTooltip(b, itemTooltip(item));
  return b;
}

/** His price for `id` as his tag says it: a gem of the rarity's colour, the count of that rarity in its colour. */
export function priceTag(tag: HTMLElement, id: Ware): void {
  const [count, rarity] = goods(id).cost;
  const colour = rarityOf(rarity).color;
  tag.style.setProperty('--rc', colour);
  const words = tag.querySelector<HTMLElement>('b')!;
  words.textContent = rarityCount(count, rarity);
}

/** A card of the day's list: piece `id` on spot `spot`, its picture, name and price; a click or a tap shows it. */
function card(spot: number, id: Ware): HTMLElement {
  const b = document.createElement('button');
  b.className = 'db-card';
  b.dataset.spot = String(spot);
  if (isDesign(id)) b.dataset.design = id;
  b.setAttribute('role', 'listitem');
  b.style.setProperty('--rc', rarityOf(goods(id).cost[1]).color);
  b.innerHTML = '<span class="db-cpic"></span><span class="db-cname"></span>'
    + '<span class="db-tag"><i class="db-gem" aria-hidden="true"></i><b></b></span>';
  if (furniture && (small.matches || spot < pages)) {
    const kind = document.createElement('span');
    kind.className = 'db-kind';
    kind.textContent = categories[rangeOf(spot)];
    b.prepend(kind);
  }
  picture($('.db-cpic', b), id);
  $('.db-cname', b).textContent = goods(id).name;
  priceTag($('.db-tag', b), id);
  const state = isDesign(id) && delivery(id);
  if (state) {
    b.classList.add('db-paid');
    $('.db-tag b', b).textContent = state;
  }
  b.setAttribute('aria-label', goods(id).name + ', ' + $('.db-tag b', b).textContent);
  b.addEventListener('click', () => {
    sfx.click();
    showOne(spot);
  });
  return b;
}

/** The least of the stash that pays for the piece open, picked. */
function autoFill(): void {
  given.clear();
  autoPicked = true;
  if (open) for (const it of offerFor(G.profile, goods(open.id).price)) given.add(it.id);
}

/** The list drawn: a card for each piece still on his spots, or the day's sold out said. */
function renderList(): void {
  $('#decor-buy').classList.toggle('db-furniture', furniture);
  if (furniture) {
    day = shopDay();
    offered = furnitureLot(day).filter((_, i) => !small.matches || i % pages === page);
  }
  const shows = furniture ? offered : shopShows();
  $('#decor-buy .db-list').setAttribute('aria-label', furniture ? 'Furniture' : "Today's curios");
  $('#decor-buy .db-sub').textContent = furniture ? 'Delivered to your Homestead in five minutes' : 'Fragile delivery to your Homestead in two minutes';
  for (const item of document.querySelectorAll('#decor-buy .db-pages')) item.classList.toggle('hidden', !furniture || !small.matches);
  $('#decor-buy .db-pages.db-count').textContent = (page + 1) + ' / ' + pages;
  drawn = shows.join();
  const cards = shows.map((id, spot) => (id ? card(spot, id) : null)).filter((b): b is HTMLElement => !!b);
  $('#decor-buy .db-cards').replaceChildren(...cards);
  $('#decor-buy .db-empty').classList.toggle('hidden', cards.length > 0);
}

/** The piece open drawn, as the stash stands and what's picked. */
function render(): void {
  if (!open) return;
  const def = goods(open.id);
  const receipt = bought;
  $('#decor-buy .db-tracking .db-side').textContent = furniture ? 'Furniture delivery' : 'Fragile delivery';
  for (const part of ['.db-pay', '.db-price', '.db-unit', '.db-warn', '.db-buy']) {
    $('#decor-buy ' + part).classList.toggle('hidden', receipt);
  }
  $('#decor-buy .db-one').classList.toggle('db-receipt', receipt);
  $('#decor-buy .db-back').textContent = furniture ? 'All furniture' : 'All curios';
  const pic = $('#decor-buy .db-pic');
  const turn = furniture && !receipt;
  pic.classList.toggle('db-turnable', turn);
  if (turn) pic.setAttribute('aria-label', 'Drag to turn ' + def.name);
  else pic.removeAttribute('aria-label');
  $('#decor-buy .db-turn').classList.toggle('hidden', !turn);
  $('#decor-buy .db-tracking').classList.toggle('hidden', !receipt);
  picture(pic, open.id);
  $('#db-name').textContent = def.name;
  $('#decor-buy .db-line').textContent = def.line;
  $('#decor-buy .db-value').textContent = shown(def.price);
  priceTag($('#decor-buy .db-one .db-tag'), open.id);
  const stash = bought ? [] : payableFor(G.profile);
  const stored = bought ? [] : availablePieces();
  for (const id of [...given]) if (!stash.some(it => it.id === id) && !stored.some(d => homeKey(d) === id)) given.delete(id);
  const list = $('#decor-buy .db-given');
  const scrolled = list.scrollTop;
  list.replaceChildren(...stored.map(id => tradeIn(id, false, given, () => {
    // A deliberate trade-in replaces the suggested offer, never silently add the suggested gear.
    if (autoPicked) for (const it of stash) given.delete(it.id);
    autoPicked = false;
    render();
  })), ...stash.map(tile));
  list.scrollTop = scrolled;
  list.classList.toggle('empty', !bought && !stash.length && !stored.length);
  const pay = stash.filter((it) => given.has(it.id));
  const { credit } = furniturePayment(G.profile, [...given]);
  const value = worthOf(pay) + credit;
  $('#decor-buy .db-one .db-count').textContent = given.size ? `· ${shown(value)} / ${shown(def.price)}` : '';
  const enough = given.size > 0 && value >= def.price - 1e-6;
  const need = $('#decor-buy .db-need');
  const far = enough && value >= def.price * FAR_OVER;
  need.classList.toggle('ok', enough && !far);
  need.textContent = bought ? ''
    : !stash.length && !stored.length ? 'Bring banked gear or put furniture into storage.'
      : !given.size ? 'Choose gear or stored furniture. Auto-fill uses gear only.'
        : !enough ? `${shown(def.price - value)} more value needed.`
          : credit ? 'Trade-in ' + shown(credit) + (value > def.price ? ' · Odo keeps the extra ' + shown(value - def.price) + '.' : ' · Price covered.')
          : far ? 'Worth far more than he asks: no change given.'
            : 'Enough: he keeps what you give.';
  $<HTMLButtonElement>('#decor-buy .db-fill').disabled = bought || !stash.length;
  const buy = $<HTMLButtonElement>('#decor-buy .db-buy');
  buy.textContent = credit ? 'Trade in' : 'Order';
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
  nextTick = shopNow() + 250;
  if (furniture || bought) {
    const id = open?.id;
    if (id && bought) {
      const state = delivery(id);
      const time = $('#decor-buy .db-time');
      const label = state === 'Owned' ? 'Collected' : state === 'Ready at home' ? 'Ready' : state;
      if (time.textContent !== label) time.textContent = label;
      const note = state === 'Owned' ? 'Place it at home with Arrange Home → Furnish.'
        : state === 'Ready at home' ? 'Open the crates just inside your Homestead, on the left.'
          : furniture ? 'Order placed. Look just inside your Homestead door.' : 'Open the fragile crate on the left inside your Homestead.';
      const said = $('#decor-buy .db-said');
      if (said.textContent !== note) said.textContent = note;
    }
    if (view === 'list') for (const card of document.querySelectorAll<HTMLElement>('#decor-buy .db-card')) {
      const item = offered[Number(card.dataset.spot)];
      const tag = $('b', card), state = delivery(item);
      if (state && tag.textContent !== state) {
        tag.textContent = state;
        card.setAttribute('aria-label', goods(item).name + ', ' + state);
      }
    }
  }
  const words = view === 'list' ? (furniture ? newLotIn(msToNewLot(), 'furniture') : newLotIn(msToNewLot()))
    : bought ? 'Order receipt' : furniture ? 'Home delivery   ·   Five minutes' : 'Home delivery   ·   Two minutes';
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
  const id = furniture ? offered[spot] : shopShows()[spot];
  if (!id) {
    showCurioList();
    return;
  }
  open = { spot, id };
  lookingAt('browse');
  bought = isDesign(id) && orders[id] !== undefined;
  if (!bought) autoFill();
  $('#decor-buy .db-said').textContent = '';
  scrollToTop($('#decor-buy .db-given'));
  const pay = $('#decor-buy .db-pay'), said = $('#decor-buy .db-said');
  if (furniture) $('#decor-buy .db-about').append(pay, said);
  else $('#decor-buy .db-top').after(pay, said);
  showView('one');
  renderRestock();
  if (furniture) {
    scrollToTop($('.mc-box'));
  }
  render();
}

/** The same shop day as curios, including when visiting the host. */
export function showFurnitureList(next = 0): void {
  furniture = true;
  page = next;
  orders = ordersOf(G.profile);
  open = null;
  bought = false;
  if (merchantOpen()) showMerchantTab('furniture');
  else {
    showVillageCard(null);
    openPanels(null);
    showMerchant(true, 'furniture');
  }
  showView('list');
  renderList();
  renderRestock();
  scrollToTop($('.mc-box'));
}

/** Odo's curios of the day listed from his talk or the shop tabs. */
export function showCurioList(): void {
  furniture = false;
  open = null;
  bought = false;
  showPage();
  lookingAt('browse');
  showView('list');
  renderList();
  renderRestock();
}

/** Spot `spot`'s curio shown to buy (his talk's I'll take it). */
export function showCurioCard(spot: number): void {
  furniture = false;
  $('#decor-buy').classList.remove('db-furniture');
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
  const id = open.id;
  if (isDesign(id)) {
    if (day !== shopDay()) { showFurnitureList(page); return; }
    if (!orderFurniture(G.profile, id, [...given], shopNow(), day)) return;
    orders = ordersOf(G.profile);
    scrollToTop($('.mc-box'));
  } else {
    const now = shopNow();
    if (shopShows()[open.spot] !== id || !buyDecor(G.profile, id, [...given], now)) return;
    curioDue = now + CURIO_DELIVERY_MS;
    soldFrom(open.spot);
  }
  sfx.loot(2);
  odoNods();
  sold();
  bought = true;
  given.clear();
  renderRestock();
  renderMenu();
  render();
}

dialog({ open: decorCardOpen, close: () => closeBox() });

// (a screen of its own, started by ui/screens.ts: Leave or Done puts it away)
screen({
  init() {
    bindTurntable();
    small.addEventListener('change', () => {
      if (furniture && decorCardOpen() && view === 'list') renderList();
    });
    for (const tab of document.querySelectorAll<HTMLElement>('#merchant .mc-tab')) {
      tab.onclick = () => {
        sfx.click();
        // (the list, whatever was open on the page: turned to afresh, it shows what's on his spots now)
        if (tab.dataset.tab === 'curios') showCurioList();
        else if (tab.dataset.tab === 'furniture') showFurnitureList();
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
    $('#decor-buy .db-prev').onclick = () => { sfx.click(); showFurnitureList((page + pages - 1) % pages); };
    $('#decor-buy .db-next').onclick = () => { sfx.click(); showFurnitureList((page + 1) % pages); };
    $('#decor-buy .db-back').onclick = () => {
      sfx.click();
      if (furniture) showFurnitureList(page);
      else showCurioList();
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
    const showing = decorCardOpen();
    stepTurntable(showing && furniture && view === 'one' && !bought && open && isDesign(open.id) ? open.id : undefined);
    if (!showing) return;
    if (!furniture || shopNow() >= nextTick) renderRestock();
    if (furniture) {
      if (day !== shopDay() && (view === 'list' || !bought)) showFurnitureList(0);
      return;
    }
    const shows = shopShows();
    if (view === 'list' && shows.join() !== drawn) renderList();
    else if (view === 'one' && open && !bought && shows[open.spot] !== open.id) showCurioList();
  },
});

/** For a harness (tools/lab): which view the box shows. */
export const decorView = (): 'list' | 'one' => view;
