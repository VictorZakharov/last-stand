// `lab ui`'s `trade` state (`../uiKit.ts` `Steps`): the trade window between two players (`../uiScreens.ts`).
import { closeTradeState, openTradeState, SCREEN_CANARY, screenShown, TRADE } from '../uiScreens';
import { caught } from '../uiKit';
import { G } from '../../../../src/state';
import { ordersOf } from '../../../../src/loot/decor';
import { furnitureOffer, readOffers, storedFurniture } from '../../../../src/furniture/loot/furnitureTrade';
import { saveProfile } from '../../../../src/loot/profile';
import { tradeLocked } from '../../../../src/loot/trade';
import { tradeHeard, tradeView } from '../../../../src/net/trade';
import type { Steps } from '../uiKit';

const STATE: Steps = {
  order: 248,
  open: openTradeState,
  close: closeTradeState,
  check: (canary, lab) => screenShown('trade', TRADE, canary, lab),
  async pictures(lab) {
    const p = G.profile;
    const { furnitureOrders, furniture, inventory } = p;
    const drawing = lab.drawing;
    const id = 'lab-partner:1', who = 'lab-partner';
    const click = (selector: string) => lab.clickOn(document.querySelector<HTMLElement>(selector)!);
    try {
      lab.drawing = true;
      p.furnitureOrders = { trestle: 0, wing: 0, telescope: 0, tideGlobe: Date.now() + 300000 };
      p.furniture = { at: Date.now(), layout: { wing: { turn: 0, x: 1, z: 1 } } };
      const table = furnitureOffer('trestle'),
        gift = furnitureOffer('harp');
      if (readOffers([table, table]) || readOffers([{ id: 'furniture:chess', design: 'chess' }]))
        throw Error('Invalid furniture offer');
      await click('#trade-furniture');
      await lab.step(4);
      if (
        document.querySelector(
          '#trade-stash [data-id="furniture:wing"], #trade-stash [data-id="furniture:tideGlobe"]'
        )
      ) {
        throw Error('Placed or pending furniture was tradeable');
      }
      await click('#trade-stash [data-id="furniture:trestle"]');
      if (!tradeLocked.has(table.id)) throw Error('Table was not reserved');
      const offer = (rev: number, item: typeof table) => tradeHeard(who, { t: 'tro', id, items: [item], rev });
      offer(2, table);
      if (!tradeView()?.problem?.includes('already own')) throw Error('Duplicate ownership accepted');
      offer(3, furnitureOffer('tideGlobe'));
      if (!tradeView()?.problem?.includes('already ordered')) throw Error('Pending order duplicated');
      offer(4, gift);
      for (let i = 0; i < 100 && document.querySelector('#trade .making'); i++) {
        await lab.step(2);
        await window.__labClock.realFrame();
      }
      await lab.step(6);
      const picture = await lab.screen('trade-furniture');
      await click('#trade-accept');
      if (!tradeView()?.accepted) throw Error('Could not accept mixed furniture and gear');
      const give = tradeView()!.mine.map(it => it.id);
      tradeHeard(who, { t: 'tra', id, on: true, with: 'lab-self', give: [gift.id], get: give, giveRev: 4, getRev: 4 });
      if (tradeView() || ordersOf(p).trestle !== undefined || !storedFurniture(p).some(it => it.id === gift.id)
        || p.inventory.length !== inventory.length - 3 || tradeLocked.size) throw Error('Mixed trade did not settle');
      return [picture];
    } finally {
      lab.drawing = drawing;
      Object.assign(p, { furnitureOrders, furniture, inventory });
      saveProfile(p);
    }
  },
  canary: caught(SCREEN_CANARY),
};
export default STATE;
