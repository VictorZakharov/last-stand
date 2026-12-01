// The knowledge menu (#964; game/insights.ts): at the library's reading desk, every foe learnt, each a row of the same
// columns (its name, its bonus, the waves it has left, an on/off switch: "Insight: Barkhulk +8%, 14 fights left"), at
// most five on (`INSIGHTS.mostOn`: past it the switches still off are greyed). A study ended with five on opens it
// asking which to switch off for the new one (`studyNews.askOff`): each switch that's on then says "Swap", and Keep it
// off leaves the new one off. Run out, a row says so and its switch is gone till it's studied again.
import { closedFrom, villageObject } from '../../../game/village';
import { screen } from '../../screenKit';
import { sfx } from '../../../core/audio';
import { dialog } from '../../dialogs';
import { villageUse } from '../../../game/villageUses';
import { showVillageCard } from '../../villageCard';
import { openPanels } from '../../menus';
import { on } from '../../../events';
import { INSIGHTS, INSIGHT_DEFS } from '../../../data/insights';
import { activeInsights, insightsOf, roomForMore, switchInsight } from '../../../game/insights';
import { studyNews } from '../../../game/study';
import { foeName } from '../study/study';
import type { EnemyId } from '../../../data/enemies';

const $ = <T extends HTMLElement = HTMLElement>(s: string, root: ParentNode = document): T => root.querySelector<T>(s)!;

/** the foe whose switch was just flipped: drawn again, its knob slides over from where it was (`.just`) */
let slid: EnemyId | null = null;
/** the new Insight it asks room for (none: it's opened at the desk) */
let asking: EnemyId | null = null;

export const insightsOpen = (): boolean => !$('#insights').classList.contains('hidden');

/** The menu shown (`ask`: asking which to switch off for it), or put away. */
export function showInsights(on: boolean, ask: EnemyId | null = null): void {
  $('#insights').classList.toggle('hidden', !on);
  asking = on ? ask : null;
  if (on) render();
}

/** The menu drawn. */
function render(): void {
  const known = insightsOf().known, on = activeInsights().length;
  $('#insights .in-count').textContent = `On: ${on} of ${INSIGHTS.mostOn}`;
  $('#insights .in-ask').textContent = asking
    ? `${foeName(asking)} learnt. ${INSIGHTS.mostOn} are on: swap one for it, or keep it off.` : '';
  $('#insights .in-keep').classList.toggle('hidden', !asking);
  const ids = (Object.keys(known) as EnemyId[]).filter((id) => INSIGHT_DEFS[id])
    // (the lasting first, the most waves left first; the run out after)
    .sort((a, b) => (known[b].waves > 0 ? 1 : 0) - (known[a].waves > 0 ? 1 : 0) || known[b].waves - known[a].waves || a.localeCompare(b));
  const list = $('#insights .in-list');
  if (!ids.length) {
    const empty = document.createElement('p');
    empty.className = 'in-none';
    empty.textContent = 'Nothing learnt yet: study a foe at the scrolls by the front.';
    list.replaceChildren(empty);
    return;
  }
  list.replaceChildren(...ids.map((id) => {
    const k = known[id], def = INSIGHT_DEFS[id]!, lasting = k.waves > 0;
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
      if (swap) {
        switchInsight(id, false);
        switchInsight(asking!, true);
        asking = null;
      } else switchInsight(id, !isOn);
      slid = id;
      render();
      slid = null;
    });
    cell.append(b);
    return row;
  }));
}

villageUse('insights', {
  use() { showVillageCard(null); openPanels(null); showInsights(true); },
  leave() { showInsights(false); },
  shows: () => insightsOpen(),
});
dialog({ open: () => insightsOpen(), close: () => showInsights(false) });
on('insightsChanged', () => { if (insightsOpen()) render(); });
// (a study ended with five on: asked which to switch off for it)
on('studyChanged', () => {
  if (studyNews.askOff) { const ask = studyNews.askOff; studyNews.askOff = null; showInsights(true, ask); }
});

screen({
  init() {
    $('#insights .in-close').onclick = () => { sfx.click(); showInsights(false); closedFrom(villageObject('insightsDesk')); };
    $('#insights .in-keep').onclick = () => { sfx.click(); asking = null; render(); };
  },
});
