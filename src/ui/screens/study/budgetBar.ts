// An Insight's budget as a bar (#964; game/insights.ts): how much of it is left, filled by its transform alone, with
// no figure on it (from Kenneth: "a slider/bar showing how much of the Insight is left. No numbers on the bar
// itself"). The figure is a card of the menu's own over the bar (`#study-tip`), by hover with a mouse or pinned by a
// tap on touch ("1,240 / 3,000 damage used"), and a tap is the bar's alone, so it never picks the Study tab's row it
// stands in. The game's tooltip is drawn by the engine under the page, and this menu is the page's: shown through it,
// the figure lay under the menu's box, unseen. One size whatever it holds, so nothing moves as it drains.
import { input } from '../../../core/input';
import { insightUse } from '../../../game/insights';
import { foeName } from './foeNames';
import type { EnemyId } from '../../../data/enemies';

/** a harness's planted faults (`lab insights --canary`): the share left written on the bar, and the figure in bare
 *  words with no card under them */
export const barPlant = { figureOnBar: false, bareTip: false };

/** how far the figure's card stands off its bar and the window's edges (css px) */
const TIP_GAP = 6;

/** how a figure is written in the card: "39,500" */
const figure = (n: number): string => Math.round(n).toLocaleString('en');

/** The card's words for `id`'s budget, as it stands when it's shown. */
export function budgetSaid(id: EnemyId): string {
  const { used, budget } = insightUse(id);
  return `${figure(used)} / ${figure(budget)} damage used`;
}

/** the bar the card shows the figure of now, and whether a tap pinned it */
let shownFor: HTMLElement | null = null;
let pinned = false;

const tipOf = (): HTMLElement | null => document.getElementById('study-tip');

/** The card over `bar` (under it where the window's top leaves no room), inside the window. */
function place(tip: HTMLElement, bar: HTMLElement): void {
  const box = bar.getBoundingClientRect();
  const w = tip.offsetWidth, h = tip.offsetHeight;
  let x = box.left + box.width / 2 - w / 2;
  let y = box.top - TIP_GAP - h;
  if (y < TIP_GAP) y = box.bottom + TIP_GAP;
  x = Math.min(Math.max(TIP_GAP, x), innerWidth - w - TIP_GAP);
  y = Math.min(Math.max(TIP_GAP, y), innerHeight - h - TIP_GAP);
  tip.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
}

/** `bar`'s figure shown in the card over it, pinned (a tap's) or not (the mouse's). */
function showTip(bar: HTMLElement, id: EnemyId, pin: boolean): void {
  const tip = tipOf();
  if (!tip) return;
  tip.textContent = budgetSaid(id);
  tip.classList.toggle('bare', barPlant.bareTip);
  tip.classList.remove('hidden');
  shownFor = bar;
  pinned = pin;
  place(tip, bar);
}

/** The figure's card put away (only `bar`'s, if given: the mouse left that bar). */
export function hideBudgetTip(bar?: HTMLElement): void {
  if (bar && shownFor !== bar) return;
  tipOf()?.classList.add('hidden');
  shownFor = null;
  pinned = false;
}

// (a pinned figure goes at the next touch anywhere but its bar)
document.addEventListener('pointerdown', (e) => {
  if (pinned && shownFor && !shownFor.contains(e.target as Node)) hideBudgetTip();
}, true);

/** `id`'s Insight's bar: its share left filled, its figure on hover or a tap. */
export function budgetBar(id: EnemyId): HTMLElement {
  const { used, budget } = insightUse(id);
  const left = budget > 0 ? Math.max(0, 1 - used / budget) : 0;
  const bar = document.createElement('span');
  bar.className = 'ib-bar';
  bar.dataset.id = id;
  bar.setAttribute('role', 'meter');
  bar.setAttribute('aria-label', `${foeName(id)}'s Insight left`);
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', '100');
  bar.setAttribute('aria-valuenow', String(Math.round(left * 100)));
  bar.innerHTML = '<i class="ib-fill"></i>';
  bar.querySelector<HTMLElement>('.ib-fill')!.style.transform = `scaleX(${left})`;
  bar.classList.toggle('low', left < 0.2);
  if (barPlant.figureOnBar) bar.append(`${Math.round(left * 100)}%`);
  bar.addEventListener('mouseenter', () => { if (!input.touchMode) showTip(bar, id, false); });
  bar.addEventListener('mouseleave', () => { if (!input.touchMode) hideBudgetTip(bar); });
  // (a tap shows the figure pinned; the row under it is left as it was)
  bar.addEventListener('click', (e) => {
    if (!input.touchMode) return;
    e.stopPropagation();
    showTip(bar, id, true);
  });
  return bar;
}
