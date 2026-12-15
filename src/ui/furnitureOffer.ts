import { CATALOGUE, type Design } from '../data/joinery';
import { homeKey, storedDesigns } from '../loot/decor';
import { tradeLocked } from '../loot/trade';
import { G } from '../state';
import { picture } from './curioPicture';
import { bindTooltip, hideTooltip } from './tooltip';
import { rarityOf } from '../loot/items';
import { sfx } from '../core/audio';

export const availablePieces = () => storedDesigns(G.profile).filter(id => !tradeLocked.has(homeKey(id)));
export const furnitureColour = (id: Design) => rarityOf(CATALOGUE[id].cost[1]).color;
export function furnitureTip(id: Design) {
  const item = CATALOGUE[id];
  return { color: furnitureColour(id), html: '<b>' + item.name + '</b><br>Stored furniture · Value ' + item.price + '<br>' + item.line };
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
  b.querySelector('b')!.textContent = String(item.price);
  b.onclick = () => {
    hideTooltip();
    sfx.click();
    if (given.has(key)) given.delete(key);
    else given.add(key);
    changed();
  };
  bindTooltip(b, () => furnitureTip(id));
  return b;
}
