// The inventory's sort button, beside − and + (from the owner: "sort should resort only inventory if only inventory is
// open, or combined with stash if both are open", then "make it configurable, sort by rarity or item power"). A press
// sorts by the order chosen, which its picture and its tooltip name. The orders are the first row of the cog's panel
// beside it (the title has no room for a list of its own); one picked there is kept on this device and sorts at once.
// It sorts when it's pressed and never by itself: a move, a bank or a load leaves every other item in its cell
// (`loot/stores.ts`; #1394).
import { sfx } from '../core/audio';
import { readCookie, writeCookie } from '../core/cookies';
import { input } from '../core/input';
import { ITEM_ORDERS, isSortBy, type SortBy } from '../loot/items';
import { sortItems } from '../loot/profile';
import { G } from '../state';
import { filterFollows, filterSet, openStashFilter } from './stashFilter';
import { glideCells } from './storeZoom';
import { bindTooltip, hideTooltip, type TooltipContent } from './tooltip';

const PREF = 'last-stand-store-sort';

/** An order as the button and the cog's panel show it. */
interface SortOrder {
  label: string;
  /** what stands first, and what orders the ones that tie */
  says: string;
  icon: string;
}

/** An order's picture: an arrow down beside what it goes by, the best at the top. */
const icon = (by: string): string => '<svg viewBox="0 0 24 24" aria-hidden="true">'
  + '<path d="M6 4V19M2.4 15.4L6 19.4L9.6 15.4" fill="none" stroke="#ffdf99" stroke-width="2.6" stroke-linecap="round"'
  + ` stroke-linejoin="round"/>${by}</svg>`;
const gem = (y: number, colour: string): string => `<path d="M17 ${y - 3.7}L20.7 ${y}L17 ${y + 3.7}L13.3 ${y}Z" fill="${colour}"/>`;

const ORDERS: Record<SortBy, SortOrder> = {
  rarity: { label: 'Rarity', says: 'Rarest first, then by item power.',
    icon: icon(gem(4.6, '#ff2b45') + gem(12, '#b35cff') + gem(19.4, '#46de5c')) },
  power: { label: 'Item power', says: 'Strongest first, then by rarity.',
    icon: icon('<path d="M13 5.5H22M13 12H19M13 18.5H16" stroke="#ffdf99" stroke-width="3.2" stroke-linecap="round"/>') },
};

/** What the menus tell the button: whether the stash shows with the inventory, and how the grids are drawn again. */
export interface SortHooks {
  together(): boolean;
  redraw(): void;
}

/** Whether a press sorts (the lab's canary turns it off, which its check must find). */
export const STORE_SORT = { on: true };

let hooks: SortHooks = { together: () => false, redraw: () => {} };
let by: SortBy = 'rarity';

const button = (): HTMLElement => document.getElementById('store-sort')!;
const options = (): NodeListOf<HTMLElement> => document.querySelectorAll('#stash-filter [data-order]');

/** The items sorted by the order chosen, each gliding to its new cell. The button's tooltip goes: under the mouse
 *  still, it lay over the best of them. */
function sort(): void {
  sfx.click();
  hideTooltip();
  if (!STORE_SORT.on) return;
  const together = hooks.together();
  glideCells(() => {
    sortItems(G.profile, ITEM_ORDERS[by], together);
    filterFollows(by);
    hooks.redraw();
  }, together ? ['inventory', 'stash'] : ['inventory']);
}

/** The button and the cog's panel say the order chosen. */
function show(): void {
  button().innerHTML = ORDERS[by].icon;
  button().setAttribute('aria-label', `Sort by ${ORDERS[by].label.toLowerCase()}`);
  for (const option of options()) option.setAttribute('aria-pressed', String(option.dataset.order === by));
}

function choose(order: SortBy): void {
  by = order;
  writeCookie(PREF, by);
  show();
  openStashFilter(false);
  sort();
}

/** The button's tooltip: the order, what it sorts here, and where the order is chosen (none on touch, whose tap
 *  sorts: the card would lie pinned over the grid). */
function tip(): TooltipContent | null {
  if (input.touchMode) return null;
  const { label, says } = ORDERS[by];
  const color = '#ffde9c';
  const lines = [says];
  if (hooks.together()) lines.push('Your inventory and stash sort as one, the best in your inventory.');
  if (filterSet()) lines.push('What matches your filter stays on top.');
  lines.push(`To sort by ${ORDERS[by === 'rarity' ? 'power' : 'rarity'].label.toLowerCase()}, open the cog.`);
  return { color, html: `<div class="tt-card" style="--c:${color}"><div class="tt-name" style="color:${color}">Sort by `
    + `${label.toLowerCase()}</div>${lines.map((line) => `<div class="tt-desc">${line}</div>`).join('')}</div>` };
}

/** The button and its row in the cog's panel, once that is written (`initStashFilter`). */
export function initStoreSort(given: SortHooks): void {
  hooks = given;
  const saved = readCookie(PREF);
  if (isSortBy(saved)) by = saved;
  document.getElementById('stash-filter')!.insertAdjacentHTML('afterbegin',
    '<div class="sf-grp by-order">Sort by</div><div class="sf-opts">' + Object.entries(ORDERS).map(([id, { label }]) =>
      `<button class="sf-opt" type="button" data-order="${id}">${label}</button>`).join('') + '</div>');
  for (const option of options()) {
    option.onclick = () => { if (isSortBy(option.dataset.order)) choose(option.dataset.order); };
  }
  show();
  button().onclick = sort;
  bindTooltip(button(), tip);
}
