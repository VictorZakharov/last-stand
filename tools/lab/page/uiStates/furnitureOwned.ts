// Odo's two lists keep the day's slots after purchase, including when a tab is reopened.
import { furnitureLot } from '../../../../src/furniture/data/furnitureLot';
import { shopDay, shopNow, stockOf, stockShop } from '../../../../src/game/decorShop';
import { G } from '../../../../src/state';
import { el, everyFrame, furnitureState, pictures, waitCards } from '../furniture/uiFurnitureKit';

const STATE = furnitureState({
  order: 218,
  screen: '1152x720@1',
  async run(lab) {
    const day = shopDay(), lot = stockOf(day);
    const tab = async (name: string) => {
      await lab.clickOn(el('[data-tab="' + name + '"]'));
      await waitCards(lab);
    };
    const profile = G.profile;
    const sold = profile.odoSold;
    profile.odoSold = { day, spots: [0, 1] };
    profile.decor = [lot[0], lot[2]];
    profile.curioOrders = { first: { id: lot[0], at: 0 }, second: { id: lot[1], at: shopNow() + 60000 } };
    profile.furnitureOrders = Object.fromEntries(furnitureLot(day).map(id => [id, 0]));
    stockShop();
    try {
      await tab('curios');
      const cards = [...document.querySelectorAll<HTMLElement>('#decor-buy .db-card')];
      if (cards.length !== lot.length || !cards[0].classList.contains('db-owned')
        || cards[0].querySelector('b')?.textContent !== 'Owned') throw new Error('Missing owned curio');
      if (cards[1].querySelector('b')?.textContent !== '1:00' || !cards[2].textContent?.includes('Owned ×1')
        || cards[3].classList.contains('db-owned')) throw new Error('Mixed up curio receipts and prices');
      pictures.push(await lab.screen('owned-curios'));
      await lab.clickOn(cards[0]);
      await lab.step(6);
      if (!el('.db-one').classList.contains('db-receipt')) throw new Error('Sold curio reopened for sale');
      await tab('furniture');
      if (!document.querySelector('.db-card.db-owned[data-design]')) throw new Error('Missing owned furniture');
      pictures.push(await lab.screen('owned-furniture'));
      await tab('curios');
      if (document.querySelectorAll('.db-card').length !== lot.length) throw new Error('Lost cards on return');
    } finally {
      profile.odoSold = sold;
      stockShop();
    }
  },
  canary: {
    name: 'Missing owned curio',
    what: 'drop the purchased curio from the list',
    plant: lab => everyFrame(lab, () => document.querySelector('.db-card.db-owned:not([data-design])')?.remove()),
  },
});
export default STATE;
