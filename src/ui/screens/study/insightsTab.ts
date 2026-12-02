// The scroll shelf's Insights tab (#964; game/insights.ts): every foe learnt, each a row of the same columns (its name,
// its bonus, the fights it has left, an on/off switch: "Insight: Barkhulk +8%, 14 fights left"), at most five on
// (`INSIGHTS.mostOn`: past it the switches still off are greyed). A study ended with five on opens it asking which to
// switch off for the new one (`studyNews.askOff`): each switch that's on then says "Swap", and Keep it off leaves the
// new one off. Run out, a row says so and its switch is gone till it's studied again. It was a menu of its own at the
// reading desk; from Kenneth's play, one menu at the shelf with the study's list (`study.ts`'s tabs).
import { sfx } from '../../../core/audio';
import { INSIGHTS, INSIGHT_DEFS } from '../../../data/insights';
import { activeInsights, insightsOf, roomForMore, switchInsight } from '../../../game/insights';
import { foeName } from './foeNames';
import type { EnemyId } from '../../../data/enemies';

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

/** a harness's planted fault (`lab insights --canary`): a switch clicked switches nothing */
export const switchPlant = { dead: false };

/** the foe whose switch was just flipped: drawn again, its knob slides over from where it was (`.just`) */
let slid: EnemyId | null = null;
/** the new Insight it asks room for (none: opened as the menu is) */
let asking: EnemyId | null = null;

/** Ask room for `id` as the tab is next drawn (none: ask nothing). */
export function askRoomFor(id: EnemyId | null): void {
  asking = id;
}

/** The tab drawn. */
export function renderInsights(): void {
  const tab = $('#sd-insights');
  const known = insightsOf().known, on = activeInsights().length;
  $('.in-count', tab).textContent = `On: ${on} of ${INSIGHTS.mostOn}`;
  $('.in-ask', tab).textContent = asking
    ? `${foeName(asking)} learnt. ${INSIGHTS.mostOn} are on: swap one for it, or keep it off.` : '';
  $('.in-keep', tab).classList.toggle('hidden', !asking);
  const ids = (Object.keys(known) as EnemyId[]).filter((id) => INSIGHT_DEFS[id])
    // (the lasting first, the most fights left first; the run out after)
    .sort((a, b) => (known[b].waves > 0 ? 1 : 0) - (known[a].waves > 0 ? 1 : 0) || known[b].waves - known[a].waves || a.localeCompare(b));
  const list = $('.in-list', tab);
  if (!ids.length) {
    const empty = document.createElement('p');
    empty.className = 'in-none';
    empty.textContent = 'Nothing learnt yet: study a foe on the Study tab.';
    list.replaceChildren(empty);
    return;
  }
  list.replaceChildren(...ids.map((id) => insightRow(id, known[id])));
}

/** One learnt foe's row: its name, bonus, fights left and switch. */
function insightRow(id: EnemyId, k: { waves: number; on: boolean }): HTMLElement {
  const def = INSIGHT_DEFS[id]!, lasting = k.waves > 0;
  const row = document.createElement('div');
  row.className = 'in-foe' + (lasting ? '' : ' out') + (k.on && lasting ? ' on' : '');
  row.setAttribute('role', 'listitem');
  row.dataset.id = id;
  row.title = `Insight: ${foeName(id)} +${Math.round(def.bonus * 100)}%, ${k.waves} fights left`;
  row.innerHTML = '<span class="in-name"></span><span class="in-bonus"></span><span class="in-waves"></span><span class="in-switch"></span>';
  $('.in-name', row).textContent = foeName(id);
  $('.in-bonus', row).textContent = `+${Math.round(def.bonus * 100)}%`;
  $('.in-waves', row).textContent = lasting ? String(k.waves) : 'Run out';
  const cell = $('.in-switch', row);
  if (!lasting) { cell.textContent = 'Study again'; return row; }
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'in-toggle';
  const isOn = k.on;
  const swap = !!asking && isOn && id !== asking;
  b.setAttribute('role', 'switch');
  b.setAttribute('aria-checked', String(isOn));
  b.setAttribute('aria-label', `${foeName(id)} ${isOn ? 'on' : 'off'}`);
  b.disabled = !isOn && !roomForMore();
  b.title = b.disabled ? `${INSIGHTS.mostOn} are on: switch one off first` : '';
  b.innerHTML = '<span class="in-knob"></span><span class="in-word"></span>';
  $('.in-word', b).textContent = swap ? 'Swap' : isOn ? 'On' : 'Off';
  b.classList.toggle('swap', swap);
  b.classList.toggle('just', id === slid);
  b.addEventListener('click', () => {
    sfx.click();
    if (switchPlant.dead) return;
    if (swap) {
      switchInsight(id, false);
      switchInsight(asking!, true);
      asking = null;
    } else switchInsight(id, !isOn);
    slid = id;
    renderInsights();
    slid = null;
  });
  cell.append(b);
  return row;
}

/** Keep it off: the new Insight left off, nothing swapped. */
export function keepItOff(): void {
  asking = null;
  renderInsights();
}
