// Odo's curios bought through him (`#decor-buy`, the Curios page of his window, ui/screens/merchant, beside its Gear
// page; game/decorShop.ts, data/decor.ts): never from the bare stand (from
// Victor's review of #1076: "buying goes through Odo"). Talk to Odo in the close-up walks the hero to his counter and
// opens his talk about it (ui/screens/talk: its line and his price, then I'll take it), and his talk's Show me your
// curios lists the day's pieces here, as the window's Curios tab does. Over them how long till the next lot, kept to
// the minute while it shows; a lot turned over under it is listed afresh. Two views share the space beneath the tabs:
// the list, a card a piece (its picture, name and price as his tag says it, a gem of the rarity's colour), and one
// Trade value and store credit are shared with the Gear tab. Auto-fill
// suggests only enough inventory gear to cover the unpaid balance.
import { closedFrom, villageObject } from '../../../game/village';
import { nextHomeOrder } from '../../../game/homeOrders';
import { shopDay, shopNow, msToNewLot, shopShows, soldFrom, stockOf } from '../../../game/decorShop';
import { DECOR, newLotIn, type DecorId } from '../../../data/decor';
import { askingPrice, askingTag } from '../../../loot/wagon';
import { cloudCredit } from '../../../loot/cloud';
import { checkout, creditOf, ordering, quote, showValue as shown } from '../../../loot/storeCredit';
import { needsLargeCrate } from '../../../furniture/data/delivery';
import { categories, furnitureLot } from '../../../furniture/data/furnitureLot';
import { isDesign, CATALOGUE, type Design, type Orders } from '../../../furniture/data/joinery';
import { buyDecor, curioOrdersOf, slotCopies, curioWorth, payableFor, offerFor, orderFurniture, ordersOf, worthOf } from '../../../loot/decor';
import { rarityOf } from '../../../loot/items';
import { G } from '../../../state';
import { sfx } from '../../../core/audio';
import { odoNods } from '../../../entities/models/merchant';
import { deliveryLine, lookingAt, orderPlaced } from '../../../audio/odo';
import { itemIconSVG } from '../../itemIcons';
import { bindTooltip, itemTooltip } from '../../tooltip';
import { dialog } from '../../dialogs';
import { openPanels, renderMenu } from '../../menus';
import { merchantOpen, showBalance, showMerchant, showMerchantTab } from '../merchant/merchant';
import { showVillageCard } from '../../villageCard';
import { screen } from '../../screenKit';
import { availablePieces, tradeIn } from '../../../furniture/ui/furnitureOffer';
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
// The lot is two rows of five categories. Page by row in landscape and by column on narrow phones.
const narrow = window.matchMedia('(max-width: 600px) and (min-height: 521px), (max-width: 499px)');
const short = window.matchMedia('(max-height: 520px)');
const pageCount = () => narrow.matches ? categories.length : short.matches ? 2 : 1;
let offered: Design[] = [], day = -1;

// A bare stand keeps its place in the menu as a receipt.
let curios: DecorId[] = [];
const receipts = new Map<DecorId, number>();
const due = (id: Ware) => isDesign(id) ? orders[id] : receipts.get(id);
function delivery(id: Ware): string {
  const at = due(id);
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
  const [, rarity] = goods(id).cost;
  const colour = rarityOf(rarity).color;
  tag.style.setProperty('--rc', colour);
  const words = tag.querySelector<HTMLElement>('b')!;
  words.textContent = askingTag(G.profile, goods(id));
}

/** A card of the day's list: piece `id` on spot `spot`, its picture, name and price; a click or a tap shows it. */
function card(spot: number, id: Ware, copies = 0): HTMLElement {
  const b = document.createElement('button');
  b.className = 'db-card';
  b.dataset.spot = String(spot);
  if (isDesign(id)) b.dataset.design = id;
  b.setAttribute('role', 'listitem');
  b.style.setProperty('--rc', rarityOf(goods(id).cost[1]).color);
  b.innerHTML = '<span class="db-cpic"></span><span class="db-cname"></span>'
    + '<span class="db-tag"><i class="db-gem" aria-hidden="true"></i><b></b></span>';
  if (furniture && spot < categories.length) {
    const kind = document.createElement('span');
    kind.className = 'db-kind';
    kind.textContent = categories[narrow.matches ? page : spot];
    b.prepend(kind);
  }
  picture($('.db-cpic', b), id);
  $('.db-cname', b).textContent = goods(id).name;
  priceTag($('.db-tag', b), id);
  const state = delivery(id);
  b.classList.toggle('db-owned', state === 'Owned' || (!state && copies > 0));
  // A later lot can offer another copy. Keep its price and the option to buy it.
  if (!state && copies) $('.db-tag b', b).prepend('Owned ×' + copies + '  ·  ');
  if (state) {
    b.classList.add('db-paid');
    $('.db-tag b', b).textContent = state;
  }
  const action = isDesign(id) && CATALOGUE[id].interaction;
  if (action) {
    const mark = document.createElement('span');
    mark.className = 'db-action';
    mark.setAttribute('aria-label', action);
    mark.onclick = e => e.stopPropagation();
    bindTooltip(mark, () => ({ color: '#ffd27a',
      html: '<div class="tt-card" style="--c:#d9a658"><div class="tt-name" style="color:#ffd27a">Interactive furniture</div>'
        + '<div class="tt-stat implicit">' + action + '</div></div>' }));
    b.append(mark);
  }
  b.setAttribute('aria-label', [goods(id).name, $('.db-tag b', b).textContent, action].filter(Boolean).join(', '));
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

/** The daily lot keeps its order as each piece is bought. */
function renderList(): void {
  $('#decor-buy').classList.toggle('db-furniture', furniture);
  const pages = pageCount();
  if (furniture) {
    day = shopDay();
    page %= pages;
    const lot = furnitureLot(day);
    const n = categories.length;
    offered = narrow.matches ? [lot[page], lot[n + page]]
      : short.matches ? lot.slice(page * n, (page + 1) * n) : lot;
  }
  const shows = furniture ? offered : shopShows();
  const copies = furniture ? null : slotCopies(G.profile);
  if (!furniture) {
    day = shopDay();
    curios = stockOf(day);
    receipts.clear();
    const parcels = Object.values(curioOrdersOf(G.profile));
    for (const [spot, id] of curios.entries()) {
      if (shows[spot]) continue;
      receipts.set(id, Math.max(0, ...parcels.filter(order => order.id === id).map(order => order.at)));
    }
  }
  $('#decor-buy .db-list').setAttribute('aria-label', furniture ? 'Furniture' : "Today's curios");
  $('#decor-buy .db-sub').textContent = furniture ? 'Delivered to your Homestead in five minutes' : 'Fragile delivery to your Homestead in two minutes';
  for (const item of document.querySelectorAll('#decor-buy .db-pages')) item.classList.toggle('hidden', !furniture || pages === 1);
  $('#decor-buy .db-pages.db-count').textContent = (page + 1) + ' / ' + pages;
  drawn = shows.join();
  const cards = furniture ? offered.map((id, spot) => card(spot, id))
    : curios.map((id, spot) => card(spot, id, copies?.get(id)));
  $('#decor-buy .db-cards').replaceChildren(...cards);
  $('#decor-buy .db-empty').classList.toggle('hidden', cards.length > 0);
}

/** The piece open drawn, as the stash stands and what's picked. */
function render(): void {
  if (!open) return;
  const def = goods(open.id);
  const receipt = bought;
  $('#decor-buy .db-tracking .db-side').textContent = furniture ? 'Furniture delivery' : 'Fragile delivery';
  // (a curio's receipt keeps the card's size: what it hides keeps its room, the delivery shown over the payment's
  // box; a furniture receipt fills the page, the payment's parts gone)
  const inRoom = receipt && !furniture;
  for (const part of ['.db-pay', '.db-price', '.db-unit', '.db-warn', '.db-buy']) {
    $('#decor-buy ' + part).classList.toggle('hidden', receipt && !inRoom);
  }
  for (const part of ['.db-price', '.db-unit', '.db-warn']) $('#decor-buy ' + part).classList.toggle('db-kept', inRoom);
  const tracking = $('#decor-buy .db-tracking');
  if (inRoom) $('#decor-buy .db-pay').append(tracking);
  else $('#decor-buy .db-unit').after(tracking);
  $('#decor-buy .db-pay').classList.toggle('db-room', inRoom);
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
  const action = isDesign(open.id) && CATALOGUE[open.id].interaction;
  $('#decor-buy .db-line').textContent = action ? action + '. ' + def.line : def.line;
  const price = askingPrice(G.profile, def.price);
  $('#decor-buy .db-value').textContent = shown(price);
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
  showBalance();
  const value = worthOf(pay) + credit;
  const q = quote(G.profile, price, value, [...given]);
  $('#decor-buy .db-warn').textContent = cloudCredit(G.profile.classId)
    ? 'Only offers of verified rewards earn change.' : 'Barter gives no change.';
  $('#decor-buy .db-unit').textContent = !cloudCredit(G.profile.classId) || credit
    ? 'Pay with gear or stored furniture' : 'Store credit ◆ ' + shown(creditOf(G.profile))
    + (q.applied ? '  ·  Using ◆ ' + shown(q.applied) : '  ·  Gear or stored furniture');
  $('#decor-buy .db-one .db-count').textContent = '· ' + shown(value + q.applied) + ' / ' + shown(price);
  const enough = q.valid;
  const need = $('#decor-buy .db-need');
  need.classList.toggle('ok', enough);
  need.textContent = bought ? ''
    : !enough ? shown(q.missing) + ' more value needed. Add gear or stored furniture.'
    : q.change ? '+' + shown(q.change) + ' store credit · Balance after order ◆ ' + shown(q.after)
    : q.applied ? 'Credit left after order ◆ ' + shown(q.after) : value > price ? 'Barter gives no change.' : 'Price covered.';
  $<HTMLButtonElement>('#decor-buy .db-fill').disabled = bought || !stash.length;
  const buy = $<HTMLButtonElement>('#decor-buy .db-buy');
  buy.textContent = credit ? 'Trade in' : 'Order';
  buy.disabled = !enough || bought || ordering();
  buy.classList.toggle('gone', bought);
  $('#decor-buy .db-close').textContent = bought ? 'Done' : 'Leave';
}

/** Start each view at its own top, even when the previous view needed scrolling. */
function showView(which: 'list' | 'one'): void {
  scrollToTop($('.mc-pages'));
  view = which;
  $('#decor-buy .db-list').classList.toggle('off', which !== 'list');
  $('#decor-buy .db-one').classList.toggle('off', which !== 'one');
}

/** How long till the next lot, over the page. */
function renderRestock(): void {
  nextTick = shopNow() + 250;
  if (furniture || bought || receipts.size) {
    const id = open?.id;
    if (id && bought) {
      const state = delivery(id);
      const time = $('#decor-buy .db-time');
      const label = state === 'Owned' ? 'Collected' : state === 'Ready at home' ? 'Ready' : state;
      if (time.textContent !== label) time.textContent = label;
      const note = state === 'Owned' ? (furniture ? 'Place it at home with Arrange Home → Furnish.' : 'Place it at home from Curios.')
        : state === 'Ready at home' ? 'Open the crates just inside your Homestead, on the left.'
          : nextHomeOrder(id, due(id)) ? 'Odo: “' + deliveryLine(furniture) + '”' : 'Look just inside your Homestead door.';
      const said = $('#decor-buy .db-said');
      if (said.textContent !== note) said.textContent = note;
    }
    if (view === 'list') for (const card of document.querySelectorAll<HTMLElement>('#decor-buy .db-card')) {
      const item = (furniture ? offered : curios)[Number(card.dataset.spot)];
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
  const id = furniture ? offered[spot] : shopShows()[spot] ?? (day === shopDay() ? curios[spot] : undefined);
  if (!id) {
    showCurioList();
    return;
  }
  open = { spot, id };
  bought = isDesign(id) ? orders[id] !== undefined : !shopShows()[spot] && receipts.has(id);
  lookingAt(bought ? null : needsLargeCrate(id) ? 'largeFurniture' : 'browse');
  if (!bought) autoFill();
  $('#decor-buy .db-said').textContent = '';
  scrollToTop($('#decor-buy .db-given'));
  const pay = $('#decor-buy .db-pay'), said = $('#decor-buy .db-said');
  if (furniture) $('#decor-buy .db-about').append(pay, said);
  else $('#decor-buy .db-top').after(pay, said);
  showView('one');
  renderRestock();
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
async function buy(): Promise<void> {
  if (!open || bought || ordering()) return;
  const card = open, id = card.id, p = G.profile, ids = [...given];
  const pay = payableFor(p).filter(it => given.has(it.id));
  const price = askingPrice(p, goods(id).price);
  const payment = quote(p, price, worthOf(pay) + furniturePayment(p, ids).credit, ids);
  if (payment.remote) {
    if (day !== shopDay() || (!isDesign(id) && shopShows()[card.spot] !== id)
      || pay.length !== ids.length || !payment.valid) return;
    const current = () => G.profile === p && open === card && decorCardOpen();
    $('#decor-buy .db-said').textContent = 'Checking with Odo…';
    const ok = await checkout(p, isDesign(id) ? 'furniture' : 'curio', id, ids, payment, current);
    if (!current()) return;
    if (!ok) {
      $('#decor-buy .db-said').textContent = 'Check cloud sync and review your offer.';
      render();
      return;
    }
  }
  if (isDesign(id)) {
    if (day !== shopDay()) { showFurnitureList(page); return; }
    if (!payment.remote && !orderFurniture(G.profile, id, ids, shopNow(), day)) return;
    orders = ordersOf(G.profile);
  } else {
    const now = shopNow();
    if (!payment.remote && (shopShows()[open.spot] !== id || !buyDecor(G.profile, id, ids, now))) return;
    // A cloud checkout keeps its committed deadline, even if the response was delayed.
    const parcels = Object.values(curioOrdersOf(p));
    receipts.set(id, Math.max(0, ...parcels.filter(o => o.id === id).map(o => o.at)));
    soldFrom(open.spot, payment.remote);
  }
  sfx.loot(2);
  odoNods();
  const at = due(id);
  orderPlaced(furniture, () => G.profile === p && !!nextHomeOrder(id, at));
  scrollToTop($('.mc-pages'));
  bought = true;
  given.clear();
  renderRestock();
  renderMenu();
  render();
}

let lastBook: ReturnType<typeof cloudCredit>;
dialog({ open: decorCardOpen, close: () => closeBox() });

// (a screen of its own, started by ui/screens.ts: Leave or Done puts it away)
screen({
  init() {
    bindTurntable();
    for (const layout of [narrow, short]) layout.addEventListener('change', () => {
      if (furniture && decorCardOpen() && view === 'list') renderList();
    });
    for (const tab of document.querySelectorAll<HTMLElement>('#merchant .mc-tab')) {
      tab.onclick = () => {
        sfx.click();
        // (the list, whatever was open on the page: turned to afresh, it shows what's on his spots now)
        if (tab.dataset.tab === 'curios') showCurioList();
        else if (tab.dataset.tab === 'furniture') showFurnitureList();
        else showMerchantTab(tab.dataset.tab === 'credit' ? 'credit' : 'gear');
      };
    }
    $('#decor-buy .db-buy').onclick = () => buy();
    $('#decor-buy .db-fill').onclick = () => {
      sfx.click();
      autoFill();
      render();
      scrollToTop($('#decor-buy .db-given'));
    };
    $('#decor-buy .db-prev').onclick = () => { sfx.click(); showFurnitureList((page + pageCount() - 1) % pageCount()); };
    $('#decor-buy .db-next').onclick = () => { sfx.click(); showFurnitureList((page + 1) % pageCount()); };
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
    const book = cloudCredit(G.profile.classId);
    if (lastBook !== book) {
      lastBook = book;
      if (view === 'one' && !bought) {
        if (autoPicked) autoFill();
        render();
      }
    }
    if (shopNow() >= nextTick) renderRestock();
    if (furniture) {
      if (day !== shopDay() && (view === 'list' || !bought)) showFurnitureList(0);
      return;
    }
    const shows = shopShows();
    if (view === 'list' && (day !== shopDay() || shows.join() !== drawn)) renderList();
    else if (view === 'one' && open && !bought && shows[open.spot] !== open.id) showCurioList();
  },
});

/** For a harness (tools/lab): which view the box shows. */
export const decorView = (): 'list' | 'one' => view;
