// Odo's trade (`#merchant`, opened at his counter in his shop: game/rooms.ts, world/houses/merchant.ts), in three steps (from
// play: "make it more intuitive to follow"): 1, choose one of his wares (its price shown on it); 2, offer gear from the
// inventory for it (each piece's value in the same unit, the inventory dimmed with a hint until a ware is chosen); 3, the deal:
// what you get beside what you give, its value against his price as a filled bar ("Value 18 of 20"), what's missing
// said in words, and Trade, which says why it's held off. What's given goes to him for good (said under Trade); gear
// thrown on the lobby's floor is another thing. Every piece has its tooltip, by the mouse and by a tap on touch, which
// also picks it.
import { closedFrom, villageObject } from '../../../game/village';
import './delivery';
import { screen } from '../../screenKit';
import { G } from '../../../state';
import { fewestFor, fillReason, offer, price, runsToRestock, stockOf, takes, trade, worth } from '../../../loot/merchant';
import { wagonEarned } from '../../../loot/wagon';
import { cloudCredit } from '../../../loot/cloud';
import { checkout, creditOf, eligible, ordering, quote, showValue as shown } from '../../../loot/storeCredit';
import { rarityIndex, rarityOf } from '../../../loot/items';
import { RUN } from '../../../data/balance';
import { sfx } from '../../../core/audio';
import { dialog } from '../../dialogs';
import { villageUse } from '../../../game/villageUses';
import { showVillageCard } from '../../villageCard';
import { openPanels } from '../../menus';
import { availablePieces, tradeIn } from '../../../furniture/ui/furnitureOffer';
import { tradeLocked } from '../../../loot/trade';
import { itemIconSVG } from '../../itemIcons';
import { odoNods, odoTrades } from '../../../entities/models/merchant';
import { lookingAt, sold } from '../../../audio/odo';
import { bindTooltip, hideTooltip, itemTooltip, itemTooltipHTML } from '../../tooltip';
import { renderMenu } from '../../menus';
import type { Item } from '../../../types';
import { FolkFace } from '../../folkFace';
import { scrollToTop } from '../../kit/drawn';
import { idOpen, showId } from '../../domCache';
import { PURSE } from './creditArt';

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

/** the piece of his he's asked for, and what of the inventory is given for it */
let wanted: string | null = null;
const given = new Set<string>();
/** told as the screen is put away by its own button (the village forgets what it opened) */
let closed: () => void = () => undefined;
/** why Auto-fill cheapest couldn't fill, said under the bar until the ware or the offer changes (issue #934) */
let fillNote: string | null = null;

let depositing = false;
export function showBalance() {
  const on = !!cloudCredit(G.profile.classId);
  const tab = $<HTMLButtonElement>('#merchant [data-tab=credit]');
  tab.disabled = !on || ordering();
  tab.title = on ? 'Deposit verified rewards' : 'Sync cloud slot 1 to use store credit';
  $('#merchant .mc-sub').textContent = on ? 'Store credit  ◆ ' + shown(creditOf(G.profile)) : 'Store credit needs cloud sync';
}

/** The screen's buttons bound; `onClose` told when Leave puts it away. */
function initMerchant(onClose: () => void): void {
  closed = onClose;
  $('#merchant .mc-close').onclick = () => { sfx.click(); showMerchant(false); closed(); };
  $('#merchant .mc-fill-best').onclick = () => {
    if (depositing) { given.clear(); render(); return; }
    const piece = stockOf(G.profile).find((it) => it.id === wanted) ?? null;
    sfx.click();
    fillNote = fillReason(G.profile, piece);
    $('#merchant .mc-said').textContent = ''; // (the last trade's line is old news beside a reason)
    if (!piece) { render(); return; }
    given.clear();
    for (const id of fewestFor(G.profile, piece)) given.add(id);
    render();
    // (what it picked shown: the best pieces head the inventory, which may be scrolled down past them)
    $('#merchant .mc-stash').scrollTop = 0;
    scrollToTop($('#merchant .mc-stash'));
  };
  $('#merchant .mc-trade').onclick = async () => {
    if (ordering()) return;
    const p = G.profile, ids = [...given], choice = wanted, deposit = depositing;
    const current = () => G.profile === p && merchantOpen() && choice === wanted && deposit === depositing;
    const submit = async (payment: ReturnType<typeof quote>) => {
      $('#merchant .mc-said').textContent = 'Checking with Odo…';
      const ok = await checkout(p, deposit ? 'deposit' : 'gear', choice ?? undefined, ids, payment, current);
      if (!current()) return false;
      if (!ok) {
        $('#merchant .mc-said').textContent = 'Check cloud sync and review your offer.';
        render();
      }
      return ok;
    };
    if (depositing) {
      const before = creditOf(G.profile);
      const items = p.inventory.filter(it => given.has(it.id) && eligible(p, it) && !tradeLocked.has(it.id));
      if (items.length !== ids.length || !ids.length) return;
      if (!await submit(quote(p, 0, items.reduce((n, it) => n + worth(it), 0), ids))) return;
      given.clear();
      sfx.click();
      odoNods();
      $('#merchant .mc-said').textContent = shown(creditOf(G.profile) - before) + ' added to store credit.';
      renderMenu();
      render();
      return;
    }
    if (!wanted) return;
    const piece = stockOf(G.profile).find((it) => it.id === wanted);
    if (!piece) return;
    const o = offer(p, piece, ids);
    if (!o.enough || (o.payment.remote ? !await submit(o.payment) : !trade(p, wanted, ids))) return;
    sfx.loot(Math.max(0, rarityIndex(piece.rarity)));
    $('#merchant .mc-said').textContent = `${piece.name} is yours.`;
    odoNods();
    sold();
    wanted = null;
    given.clear();
    renderMenu();
    render();
  };
}

/** Whether the trade screen is up. */
export const merchantOpen = (): boolean => idOpen('merchant');
dialog({ open: () => merchantOpen(), close: () => showMerchant(false) });
// (his counter used in his shop: game/villageUses.ts)
villageUse('merchant', {
  use() { showVillageCard(null); openPanels(null); showMerchant(true); },
  leave() { showMerchant(false); },
  shows: () => merchantOpen(),
});

/** The gear trade and the shared barter page for curios and furniture. */
export type MerchantTab = 'gear' | 'curios' | 'furniture' | 'credit';
export function showMerchantTab(tab: MerchantTab): void {
  if (tab === 'credit' && !cloudCredit(G.profile.classId)) tab = 'gear';
  hideTooltip();
  scrollToTop($('#merchant .mc-pages'));
  // (gear paid for a curio is gone from an offer made before it)
  for (const id of given) if (!G.profile.inventory.some((it) => it.id === id)) given.delete(id);
  const barter = tab === 'curios' || tab === 'furniture';
  if (depositing !== (tab === 'credit')) {
    depositing = tab === 'credit';
    wanted = fillNote = null;
    given.clear();
    $('#merchant .mc-said').textContent = '';
    scrollToTop($('#merchant .mc-stash'));
  }
  const cols = $('#merchant .mc-cols');
  cols.classList.toggle('off', barter);
  cols.classList.toggle('mc-deposit', depositing);
  $('#merchant .mc-pages').classList.toggle('mc-browsing', tab === 'furniture');
  showBalance();
  $('#decor-buy').classList.toggle('off', !barter);
  for (const b of document.querySelectorAll<HTMLElement>('#merchant .mc-tab')) {
    b.classList.toggle('active', b.dataset.tab === tab);
    b.setAttribute('aria-selected', String(b.dataset.tab === tab));
  }
  lookingAt(tab === 'gear' && merchantOpen() ? 'gear' : null);
  if (!barter && merchantOpen()) render();
}

/** The trade screen shown (his stock restocked first if it's due), or put away. */
/** his face in its oval (ui/folkFace.ts) */
let faceOf: FolkFace | null = null;
const face = (): FolkFace => (faceOf ??= new FolkFace($('#merchant .mc-face')));

export function showMerchant(on: boolean, tab: MerchantTab = 'gear'): void {
  if (on) {
    wanted = fillNote = null;
    given.clear();
    $('#merchant .mc-said').textContent = '';
  }
  showId('merchant', on);
  showMerchantTab(tab);
  face().show(on ? 'odo' : null);
  // (Odo stays at his desk while it's open)
  odoTrades(on);
  hideTooltip();
}

/** A piece's tile: its icon in its rarity's colour, its name, and its value as a badge under it (`what`: "Price" on
 *  his wares, "Value" on the inventory's: one unit, so the two read against each other). */
function tile(item: Item, what: string, value: number, picked: boolean, onPick: () => void): HTMLElement {
  const b = document.createElement('button');
  b.className = 'mc-item' + (picked ? ' picked' : '');
  b.style.setProperty('--rc', rarityOf(item.rarity).color);
  b.dataset.id = item.id;
  b.innerHTML = `<span class="mc-icon">${itemIconSVG(item)}</span><span class="mc-name"></span>`
    + '<span class="mc-line"><span class="mc-what"></span><b class="mc-value"></b></span>';
  $('.mc-name', b).textContent = item.name;
  $('.mc-what', b).textContent = what;
  $('.mc-value', b).textContent = shown(value);
  b.addEventListener('click', () => { sfx.click(); onPick(); });
  bindTooltip(b, itemTooltip(item));
  return b;
}

/** An empty inventory's card in the "Offer gear" pane: a chest open on nothing, what's wrong and how to put it right
 *  (from review, "lets make this pane fancier": it was a dim line of text). */
const EMPTY_INVENTORY = '<div class="mc-empty"><span class="mc-empty-art" aria-hidden="true">'
  + '<svg viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round">'
  + '<path d="M8 22h32v18H8z"/><path d="M8 22l4-12h24l4 12"/><path d="M20 22v6h8v-6"/>'
  + '<path d="M14 31h4M30 31h4" stroke-linecap="round"/></svg></span>'
  + '<b class="mc-empty-title">Your inventory is empty</b>'
  + '<span class="mc-empty-line">Bank gear from a run, or move some from your stash at the chest, then offer it '
  + 'here. He takes every rarity, common to ultimate, the rarer the more it\'s worth.</span></div>';

/** The screen drawn for the trade as it stands: the step to do next lit, the ones before it done. */
function render(): void {
  const p = G.profile, stock = stockOf(p);
  showBalance();
  const left = runsToRestock(p);
  $('#merchant .mc-restock').textContent = `New wares in ${left} ${left === 1 ? 'run' : 'runs'}`;
  const wares = $('#merchant .mc-wares');
  const label = wagonEarned(p) ? '−15%' : 'Price';
  wares.replaceChildren(...stock.map((it) => tile(it, label, price(it, p), it.id === wanted, () => {
    wanted = wanted === it.id ? null : it.id;
    lookingAt(wanted ? 'gear' : null);
    fillNote = null;
    render();
  })));
  if (!stock.length) wares.textContent = 'Sold out: he restocks after your next runs.';
  $('#merchant .mc-give .mc-purpose').textContent = depositing ? 'Choose gear' : 'Your offer';
  $('#merchant .mc-deal .mc-purpose').textContent = depositing ? 'Review deposit' : 'Make the trade';
  $('#merchant .mc-give .mc-num').textContent = depositing ? '1' : '2';
  $('#merchant .mc-deal .mc-num').textContent = depositing ? '2' : '3';
  const online = !!cloudCredit(p.classId);
  $('#merchant .mc-warn').textContent = depositing ? 'Deposited gear cannot be reclaimed.'
    : online ? 'Only offers of verified rewards earn change.' : 'Barter gives no change.';
  if (wanted && !stock.some((it) => it.id === wanted)) wanted = null;
  const piece = stock.find((it) => it.id === wanted);
  // (his trade's pieces, the best first, so a few rares are at hand before many commons)
  const stash = $('#merchant .mc-stash');
  const stored = depositing ? [] : availablePieces();
  const tradeable = p.inventory.filter(it => takes(it) && !tradeLocked.has(it.id) && (!depositing || eligible(p, it))).sort((a, b) => worth(b) - worth(a));
  stash.replaceChildren(...stored.map(id => tradeIn(id, true, given, () => { fillNote = null; render(); })), ...tradeable.map((it) => tile(it, 'Value', worth(it), given.has(it.id), () => {
    if (given.has(it.id)) given.delete(it.id); else given.add(it.id);
    fillNote = null;
    render();
  })));
  if (!tradeable.length && !stored.length) {
    stash.innerHTML = EMPTY_INVENTORY;
    if (depositing) {
      $('.mc-empty-title', stash).textContent = 'No verified rewards in your inventory';
      $('.mc-empty-line', stash).textContent = 'Bank a wave on a dedicated co-op server with cloud sync on. Older gear still works for barter.';
    }
  }
  $('#merchant .mc-give').classList.toggle('empty', !tradeable.length && !stored.length);
  $('#merchant .mc-count').textContent = `${p.inventory.length} / ${RUN.stores.inventory}`;
  // (the inventory waits for a ware to be chosen: dimmed, and says so)
  $('#merchant .mc-give').classList.toggle('waiting', !piece && !depositing);
  $('#merchant .mc-hint').textContent = depositing ? 'Only verified gear is shown. Odo keeps the pieces you deposit.'
    : !online ? 'Offer inventory gear or stored furniture.'
    : piece ? 'Store credit applies automatically. Add gear or stored furniture if needed.'
    : 'Choose a ware, or open Store credit to deposit gear.';
  $('#merchant .mc-got').innerHTML = piece ? itemTooltipHTML(piece).html : '<span class="mc-none">Nothing chosen yet</span>';
  const bar = $('#merchant .mc-bar');
  const fill = $('#merchant .mc-fill');
  const says = $('#merchant .mc-sum');
  const need = $('#merchant .mc-need');
  const go = $<HTMLButtonElement>('#merchant .mc-trade');
  const auto = $<HTMLButtonElement>('#merchant .mc-fill-best');
  auto.disabled = depositing && !given.size;
  auto.textContent = depositing ? 'Clear' : 'Auto-fill cheapest';
  auto.title = depositing ? 'Clear your selection' : 'Choose lower-rarity gear for the unpaid balance';
  go.textContent = depositing ? 'Deposit' : 'Trade';
  $('#merchant .mc-given').textContent = given.size ? `(${given.size} ${given.size === 1 ? 'piece' : 'pieces'})` : '';
  const o = piece ? offer(p, piece, [...given]) : null;
  // (the step to do next, lit; the ones before it done)
  const step = depositing ? (given.size ? 3 : 2) : !o ? 1 : !o.enough ? 2 : 3;
  for (const el of document.querySelectorAll<HTMLElement>('#merchant .mc-step')) {
    el.classList.toggle('now', Number(el.dataset.step) === step);
    el.classList.toggle('done', Number(el.dataset.step) < step);
  }
  if (depositing) {
    const amount = tradeable.reduce((sum, it) => sum + (given.has(it.id) ? worth(it) : 0), 0);
    const q = quote(p, 0, amount, [...given]);
    $('#merchant .mc-got').innerHTML = '<div class="mc-balance"><span class="mc-purse">' + PURSE + '</span>'
      + '<div class="mc-ledger"><span class="mc-credit-caption">Balance after deposit</span>'
      + '<b class="mc-credit-total">◆ ' + shown(q.after) + '</b>'
      + '<span class="mc-credit-before">Current balance  ◆ ' + shown(creditOf(p)) + '</span></div></div>';
    fill.style.width = amount ? '100%' : '0%';
    bar.classList.toggle('enough', !!amount);
    says.textContent = '+' + shown(amount) + ' store credit';
    need.classList.toggle('ok', !!amount);
    need.textContent = amount ? 'Credit pays automatically for gear, curios and furniture.' : 'Select gear to see its credit value.';
    go.disabled = !online || ordering() || !amount || !q.valid || !q.remote;
    go.title = 'Give the selected gear to Odo for store credit';
    return;
  }
  if (!o) {
    fill.style.width = '0%';
    bar.classList.remove('enough');
    need.classList.remove('ok');
    says.textContent = 'Value 0 of his price';
    need.textContent = fillNote ?? 'Choose one of his wares first.';
    go.disabled = true;
    go.title = 'Choose one of his wares first';
    return;
  }
  fill.style.width = `${Math.min(100, (o.worth / o.price) * 100)}%`;
  bar.classList.toggle('enough', o.enough);
  says.textContent = `Value ${shown(o.worth)} of ${shown(o.price)}`;
  const q = o.payment;
  need.classList.toggle('ok', o.enough);
  need.textContent = o.full ? 'Make inventory space or include gear in your offer.'
    : fillNote && !o.enough ? fillNote
    : !o.enough ? (q.applied ? 'Credit ◆ ' + shown(q.applied) + ' · ' : '') + shown(q.missing) + ' more value needed.'
    : q.change ? '+' + shown(q.change) + ' store credit · Balance ◆ ' + shown(q.after)
    : q.applied ? 'Using ◆ ' + shown(q.applied) + ' credit · Balance ◆ ' + shown(q.after)
    : o.worth > o.price ? 'Barter gives no change.' : 'Ready to trade.';
  go.disabled = ordering() || !o.enough;
  go.title = o.enough ? '' : need.textContent;
}

// (a screen of its own, started by ui/screens.ts: Leave puts his counter's use away)
let lastBook: ReturnType<typeof cloudCredit>;
screen({
  init: () => initMerchant(() => closedFrom(villageObject('shopCounter'))),
  frame() {
    if (!merchantOpen()) return;
    const book = cloudCredit(G.profile.classId);
    if (book === lastBook) return;
    lastBook = book;
    if (!book && depositing) showMerchantTab('gear');
    else if (!$('#merchant .mc-cols').classList.contains('off')) render();
    else showBalance();
  },
});
