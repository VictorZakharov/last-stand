// From a full bag straight to Odo, without loading the Homestead's curio models.
import { RUN } from '../../../../src/data/balance';
import { DECOR, RESTOCK_EVERY } from '../../../../src/data/decor';
import { furnitureLot } from '../../../../src/furniture/data/furnitureLot';
import { CATALOGUE } from '../../../../src/furniture/data/joinery';
import { holdShopClock, shopDay, shopNow, shopShows } from '../../../../src/game/decorShop';
import { makeItem } from '../../../../src/loot/items';
import { price, stockOf, worth } from '../../../../src/loot/merchant';
import {
  bankReceipt,
  cloudCredit,
  linkByUpload,
  signOut,
  signUpWithPasskey,
  syncNow,
} from '../../../../src/loot/cloud';
import { worthOf } from '../../../../src/loot/decor';
import { peekProfile, saveProfile } from '../../../../src/loot/profile';
import { saveSlot } from '../../../../src/loot/saveSlots';
import { creditOf, ordering, showValue } from '../../../../src/loot/storeCredit';
import { G } from '../../../../src/state';
import { drawnAt } from '../../../../src/ui/kit/press';
import { showFurnitureList } from '../../../../src/ui/screens/decor/decor';
import { inkOf } from '../decorPictures';
import { el, everyFrame, furnitureState, pictures, previewFrame, waitCards } from '../furniture/uiFurnitureKit';
import { middleOf, realWait } from '../lab';
import type { Steps } from '../uiKit';

const steps = furnitureState({
  order: 201,
  screen: '1464x1048@1',
  async run(lab, found) {
    const p = G.profile;
    const credit = el('.mc-tab[data-tab=credit]') as HTMLButtonElement;
    if (!credit.disabled || creditOf(p)) throw new Error('Local save has access to credit');
    if (!new URL(location.href).searchParams.get('server')?.startsWith('http://127.0.0.1:'))
      throw new Error('Missing lab saves service');
    p.merchant = undefined;
    p.inventory = Array.from({ length: RUN.stores.inventory }, () =>
      makeItem({ rarity: 'legendary', ilvl: 40, cls: G.player.cls }));
    const click = async (selector: string) => {
      await lab.clickOn(el(selector));
      await lab.step(4);
      for (let i = 0; ordering() && i < 200; i++) await realWait(10);
      if (ordering()) throw new Error('Odo did not answer');
      await lab.step(3);
    };
    const shot = async (name: string) => {
      await lab.mouseTo({ x: 2, y: 2 });
      await lab.step(4);
      pictures.push(await lab.screen(name));
    };
    const check = (expected: number, count: number) => {
      const saved = peekProfile(p.classId, saveSlot())!;
      if (showValue(expected) !== showValue(creditOf(p)) || 'storeCredit' in saved
        || p.inventory.length !== count || saved.inventory.length !== count) {
        throw new Error(`lost credit: expected ${expected} / ${count}, got ${creditOf(p)} / ${p.inventory.length}`);
      }
    };
    let balance = 0;
    // (the day's first card bought: what asks more than the credit left takes gear too, the credit paying the rest)
    const buyFirst = async (asked: number) => {
      const held = [...p.inventory];
      await click('.db-card');
      await click('.db-buy');
      const kept = new Set(p.inventory.map((item) => item.id));
      const given = held.filter((item) => !kept.has(item.id));
      if (given.length && asked <= balance) throw new Error(`lost credit: gear taken for a piece asking ${asked}`);
      const rest = Math.max(0, asked - worthOf(given));
      if (rest > balance) throw new Error(`lost credit: a piece asking ${asked} went for ${asked - rest} in gear`);
      balance -= rest;
      check(balance, held.length - given.length);
    };
    await click('.mc-tab[data-tab=gear]');
    // (the credit is a first wave's two pieces, the only run a new book pays for: his cheapest ware comes first)
    const stock = stockOf(p).sort((a, b) => price(a) - price(b));
    const ware = stock[0], count = p.inventory.length;
    saveProfile(p);
    await signUpWithPasskey();
    await linkByUpload(1);
    const book = cloudCredit(p.classId);
    if (!book) throw new Error('Missing cloud book');
    const fixture = window as unknown as { __labOdo(nonce: string, hero: string):
      Promise<{ receipt: unknown; now: number; pair: typeof p.inventory }> };
    const { receipt, now, pair } = await fixture.__labOdo(book.nonce, p.classId);
    p.inventory.splice(0, 2, ...pair);
    saveProfile(p);
    await bankReceipt(p.classId, receipt);
    holdShopClock(now);
    await lab.step(4);
    balance = worth(pair[0]) + worth(pair[1]);
    if (price(ware) > balance) throw new Error(`the bank's ${balance} of credit pays for no ware (${price(ware)})`);
    await shot('credit-gear');
    await click('.mc-tab[data-tab=credit]');
    if (drawnAt(el('.mc-want'))?.h || !drawnAt(el('.mc-balance'))?.h)
      throw new Error('Missing dedicated credit page');
    if (document.querySelectorAll('.mc-stash .mc-item').length !== 2)
      throw new Error('Unverified gear in deposit list');
    await click('.mc-stash .mc-item');
    await click('.mc-stash .mc-item:nth-child(2)');
    await shot('credit-deposit');
    await click('.mc-trade');
    check(balance, count - 2);
    await syncNow();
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
    await buyFirst(DECOR[shopShows().find(id => !!id)!].price);
    await click('.mc-tab[data-tab=furniture]');
    await buyFirst(CATALOGUE[furnitureLot(shopDay())[0]].price);
    await shot('credit-receipt');
    await signOut();
    await lab.step(3);
    if (!credit.disabled || creditOf(p)) throw new Error('Credit still available after sign-out');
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
  },
  canary: {
    name: 'lost credit',
    what: 'empty the displayed balance after every transaction',
    plant: lab => everyFrame(lab, () => {
      const book = cloudCredit(G.profile.classId);
      if (book) book.balance = 0;
    }),
  },
});
const STATE: Steps = {
  ...steps,
  async close(lab) {
    if (cloudCredit(G.profile.classId)) await signOut();
    await steps.close(lab);
  },
};
export default STATE;
