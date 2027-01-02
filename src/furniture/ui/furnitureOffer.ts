import { CATALOGUE, type Design } from '../data/joinery';
import { designCredit, homeKey, storedDesigns } from '../../loot/decor';
import { showValue } from '../../loot/storeCredit';
import { tradeLocked } from '../../loot/trade';
import { G } from '../../state';
import { picture, pictureOf } from '../../ui/curioPicture';
import { bindTooltip, hideTooltip, type TooltipContent } from '../../ui/tooltip';
import { rarityOf } from '../../loot/items';
import { sfx } from '../../core/audio';

export const availablePieces = () => storedDesigns(G.profile).filter(id => !tradeLocked.has(homeKey(id)));
export const furnitureColour = (id: Design) => rarityOf(CATALOGUE[id].cost[1]).color;

/** A design's card, as a piece of gear's: its picture, its name in its rarity's colour, what it is, its worth where it's
 *  offered to Odo (`value`), and its line. Its words alone, with no `.tt-card` round them, were drawn bare over the
 *  tiles behind (the kit draws a card's box, never the tooltip's). */
export function furnitureCard(id: Design, kind: string, value?: number): TooltipContent {
  const item = CATALOGUE[id], color = furnitureColour(id), src = pictureOf(id);
  // (most lines are led by their theme: 'Garden · A spindle bench...')
  const [theme, ...rest] = item.line.split(' · ');
  const line = rest.length ? rest.join(' · ') : item.line;
  return {
    color,
    html: `<div class="tt-card" data-kit-keyed="" style="--c:${color}">`
      + `<div class="tt-head"><div class="tt-icon home-art${src ? '' : ' making'}" style="--c:${color}">`
      + `<img alt="" data-curio="${id}"${src ? ` src="${src}"` : ''}></div>`
      + `<div class="tt-name" style="color:${color}">${item.name}</div></div>`
      + `<div class="tt-type">${rarityOf(item.cost[1]).name} · ${kind}${rest.length ? ' · ' + theme : ''}</div>`
      + (value === undefined ? '' : `<div class="tt-stat implicit">Trade-in value ${showValue(value)}</div>`)
      + `<div class="tt-desc">${line}</div></div>`,
  };
}

/** Odo accepts only an explicit choice. Auto-fill never spends furniture. */
export function tradeIn(id: Design, gear: boolean, given: Set<string>, changed: () => void) {
  const item = CATALOGUE[id], key = homeKey(id);
  const b = document.createElement('button');
  b.className = (gear ? 'mc-item' : 'db-item') + (given.has(key) ? ' picked' : '');
  b.setAttribute('aria-pressed', String(given.has(key)));
  b.dataset.id = key;
  b.style.setProperty('--rc', furnitureColour(id));
  b.innerHTML = gear
    ? '<span class="mc-icon home-art"></span><span class="mc-name"></span><span class="mc-line"><span class="mc-what">Trade-in</span><b class="mc-value"></b></span>'
    : '<span class="db-icon home-art"></span><span class="db-iname"></span><b class="db-ivalue"></b>';
  picture(b.querySelector<HTMLElement>('.home-art')!, id);
  b.children[1].textContent = item.name;
  const value = designCredit(G.profile, id);
  b.querySelector('b')!.textContent = showValue(value);
  b.onclick = () => {
    hideTooltip();
    sfx.click();
    if (given.has(key)) given.delete(key);
    else given.add(key);
    changed();
  };
  bindTooltip(b, () => furnitureCard(id, 'Stored furniture', value));
  return b;
}
