// A stored piece's hover card in what's given to Odo for a curio: gear's framed card, drawn whole round its words.
import { homeKey } from '../../../../src/loot/decor';
import { G } from '../../../../src/state';
import { drawnAt } from '../../../../src/ui/kit/press';
import { el, everyFrame, furnitureState, pictures, waitCards } from '../furniture/uiFurnitureKit';
import { middleOf, type Lab } from '../lab';

/** the pieces stored, the hovered one first */
const STORED = ['bench', 'cellar', 'fountain', 'trestle', 'harp'] as const;

/** the frames the hovered piece's portrait may take to be made and shown */
const PORTRAIT_MOST = 120;

/** Frames on, the browser let go, till the hovered piece's picture has come: on its row, and on its card where there is
 *  one. Whether it came. */
async function portraitShown(lab: Lab, tile: HTMLElement): Promise<boolean> {
  const come = (holder: Element | null): boolean => !!holder?.querySelector('img')?.naturalWidth;
  for (let i = 0; i < PORTRAIT_MOST; i++) {
    const card = document.querySelector('#tooltip .tt-card');
    if (come(tile) && (!card || come(card))) return true;
    await lab.step(2);
    await window.__labClock.realFrame();
  }
  return false;
}

const STATE = furnitureState({
  order: 176,
  screen: '1152x720@1',
  async run(lab, found) {
    G.profile.furnitureOrders = Object.fromEntries(STORED.map((id) => [id, 0]));
    G.profile.furniture = undefined;
    await lab.clickOn(el('[data-tab="curios"]'));
    await waitCards(lab);
    await lab.clickOn(el('#decor-buy .db-card:not(.db-owned)'));
    await lab.step(8);
    const tile = document.querySelector<HTMLElement>(`#decor-buy .db-item[data-id="${homeKey(STORED[0])}"]`);
    if (!tile) throw new Error('No stored furniture among what may be given');
    await lab.mouseTo(middleOf(tile));
    await lab.step(12);
    if (!await portraitShown(lab, tile)) found.problems.push('The hovered piece\'s picture never came');
    await lab.step(4);
    pictures.push(await lab.screen('furniture-card'));
    const card = document.querySelector('#tooltip .tt-card');
    const box = card && drawnAt(card);
    if (!card || !box?.w) {
      found.problems.push('A stored piece\'s hover text is drawn with no card round it');
      return;
    }
    for (const part of ['.tt-icon', '.tt-name', '.tt-type', '.tt-stat', '.tt-desc']) {
      const words = card.querySelector(part);
      const at = words && drawnAt(words);
      const inside = at && at.w > 0 && at.x >= box.x - 1 && at.y >= box.y - 1
        && at.x + at.w <= box.x + box.w + 1 && at.y + at.h <= box.y + box.h + 1;
      if (!inside) found.problems.push(`${part} isn't inside the piece's hover card`);
    }
  },
  canary: {
    name: 'no card round it',
    what: 'take the card away from round its words',
    plant: (lab) => everyFrame(lab, () => document.querySelector('#tooltip .tt-card')?.classList.remove('tt-card')),
  },
});
export default STATE;
