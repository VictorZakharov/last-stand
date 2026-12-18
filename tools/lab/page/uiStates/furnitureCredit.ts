// From a full bag straight to Odo, without loading the Homestead's curio models.
import { RUN } from '../../../../src/data/balance';
import { DECOR, RESTOCK_EVERY } from '../../../../src/data/decor';
import { furnitureLot } from '../../../../src/furniture/data/furnitureLot';
import { CATALOGUE } from '../../../../src/furniture/data/joinery';
import { holdShopClock, shopDay, shopNow, shopShows } from '../../../../src/game/decorShop';
import { makeItem } from '../../../../src/loot/items';
import { depositGear, price, stockOf, worth } from '../../../../src/loot/merchant';
import { peekProfile } from '../../../../src/loot/profile';
import { saveSlot } from '../../../../src/loot/saveSlots';
import { creditOf, showValue } from '../../../../src/loot/storeCredit';
import { G } from '../../../../src/state';
import { drawnAt } from '../../../../src/ui/kit/press';
import { showFurnitureList } from '../../../../src/ui/screens/decor/decor';
import { inkOf } from '../decorPictures';
import { el, everyFrame, furnitureState, pictures, previewFrame, waitCards } from '../furniture/uiFurnitureKit';
import { middleOf } from '../lab';
import type { Steps } from '../uiKit';

const STATE: Steps = furnitureState({
  order: 209,
  screen: '1464x1048@1',
  async run(lab, found) {
    const p = G.profile;
    p.storeCredit = 0;
    p.merchant = undefined;
    p.inventory = Array.from({ length: RUN.stores.inventory }, () =>
      makeItem({ rarity: 'legendary', ilvl: 40, cls: G.player.cls }));
    const click = async (selector: string) => {
      await lab.clickOn(el(selector));
      await lab.step(4);
    };
    const shot = async (name: string) => {
      await lab.mouseTo({ x: 2, y: 2 });
      await lab.step(4);
      pictures.push(await lab.screen(name));
    };
    const check = (expected: number, count: number) => {
      const saved = peekProfile(p.classId, saveSlot())!;
      if (showValue(expected) !== showValue(creditOf(p)) || saved.storeCredit !== p.storeCredit
        || p.inventory.length !== count) throw new Error('Incorrect balance or inventory after trade');
    };
    await click('.mc-tab[data-tab=gear]');
    const ware = stockOf(p)[0], count = p.inventory.length;
    const id = p.inventory[0].id;
    if (depositGear(p, [id, id]) || depositGear(p, [id, 'missing'])) throw new Error('Invalid deposit accepted');
    let balance = worth(p.inventory[0]) * 2;
    await shot('credit-gear');
    await click('.mc-tab[data-tab=credit]');
    if (drawnAt(el('.mc-want'))?.h || !drawnAt(el('.mc-balance'))?.h) throw new Error('Missing dedicated credit page');
    await click('.mc-stash .mc-item');
    await click('.mc-stash .mc-item:nth-child(2)');
    await shot('credit-deposit');
    await click('.mc-trade');
    check(balance, count - 2);
    await click('.mc-tab[data-tab=gear]');
    await click('.mc-wares .mc-item');
    await click('.mc-trade');
    balance -= price(ware);
    check(balance, count - 1);
    await click('.mc-tab[data-tab=curios]');
    await waitCards(lab);
    const cards = [...document.querySelectorAll<HTMLImageElement>('.db-card img')];
    if (!cards.length) throw new Error('No curios on sale');
    for (const img of cards) {
      if (!img.naturalWidth || await inkOf(img) < .016) found.problems.push('Blank curio ' + img.dataset.curio);
    }
    await lab.mouseTo(middleOf(el('.db-card')));
    await lab.step(12);
    pictures.push(await lab.screen('credit-curios'));
    const curio = shopShows().find(id => !!id)!;
    await click('.db-card');
    await click('.db-buy');
    balance -= DECOR[curio].price;
    check(balance, count - 1);
    for (let day = 0; day < 20 && !furnitureLot(shopDay()).includes('orrery'); day++) {
      holdShopClock(shopNow() + RESTOCK_EVERY);
    }
    for (let page = 0; page < 5; page++) {
      showFurnitureList(page);
      await lab.step(4);
      if (el('.db-card img[data-curio=orrery]')) break;
    }
    await lab.clickOn(el('.db-card img[data-curio=orrery]').closest('button')!);
    await previewFrame(lab);
    await shot('credit-orrery');
    const box = drawnAt(el('.mc-box'))!;
    for (const selector of ['.db-back', '.db-buy', '.db-close']) {
      const rect = drawnAt(el(selector));
      if (!rect || rect.y + rect.h > Math.min(innerHeight, box.y + box.h)) found.problems.push(selector + ' clipped');
    }
    await click('.db-buy');
    check(balance - CATALOGUE.orrery.price, count - 1);
    await shot('credit-receipt');
  },
  canary: {
    name: 'lost credit',
    what: 'empty the balance after every transaction',
    plant: lab => everyFrame(lab, () => { G.profile.storeCredit = 0; }),
  },
});
export default STATE;
