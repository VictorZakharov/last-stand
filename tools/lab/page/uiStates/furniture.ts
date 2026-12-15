// Buy at Odo's counter, leave and come back, then use the delivery and the home editor.
import { stageCamera } from '../../../../src/core/renderer';
import { DELIVERY_MS } from '../../../../src/data/joinery';
import { holdShopClock, shopNow } from '../../../../src/game/decorShop';
import { villageObject } from '../../../../src/game/village';
import { furnitureOf, ordersOf } from '../../../../src/loot/decor';
import { peekProfile, saveProfile } from '../../../../src/loot/profile';
import { saveSlot } from '../../../../src/loot/saveSlots';
import { G } from '../../../../src/state';
import { Vec3 } from '../../../../src/engine/api/index.ts';
import { furnitureNode } from '../../../../src/world/furniture';
import { goInto, goOut, standAt } from '../decorStand';
import type { Lab, Pictured } from '../lab';
import { caught, type Steps } from '../uiKit';
import { closeDecorState, openDecorState, SCREEN_CANARY, screenShown } from '../uiScreens';

const pictures: Pictured[] = [];
const el = (s: string) => document.querySelector<HTMLElement>(s)!;
const action = (key: string) => '#arrange [data-action="' + key + '"]';

async function waitCards(lab: Lab): Promise<void> {
  for (let i = 0; i < 90; i++) {
    const images = [...document.querySelectorAll<HTMLImageElement>('.db-card img')];
    if (images.length === 3 && images.every(image => image.complete && image.naturalWidth)) break;
    await lab.step(2);
    await window.__labClock.realFrame();
  }
  await lab.step(4);
}

const STATE: Steps = {
  order: 261,
  async open(lab) {
    pictures.length = 0;
    await openDecorState(lab);
    await lab.clickOn(el('[data-tab="furniture"]'));
    await waitCards(lab);
  },
  async check(canary, lab) {
    const found = await screenShown('furniture', {
      named: 'Furniture', root: '#merchant', box: '#decor-buy .db-box',
      controls: '#decor-buy .db-card, #decor-buy .db-next, #decor-buy .db-list-close', least: 5,
    }, canary, lab);
    if (canary || found.problems.length) return found;
    const profile = G.profile, { furniture, furnitureOrders, inventory } = profile;
    const click = async (s: string) => { await lab.clickOn(el(s)); await lab.step(4); };
    const fail = (message: string) => found.problems.push(message);
    const saved = () => peekProfile(profile.classId, saveSlot())!;
    const counter = shopNow(), crates = villageObject('odoDelivery')!;
    const visible = () => G.arena.rooms.merchant.group.getObjectByName('Furniture delivery')?.visible;
    try {
      await click('.db-next');
      await waitCards(lab);
      pictures.push(await lab.screen('furniture-second'));
      await click('.db-next');
      await click('.db-card');
      pictures.push(await lab.screen('furniture-order'));
      await click('.db-buy');
      pictures.push(await lab.screen('furniture-wait'));
      if (saved().furnitureOrders?.trestle !== counter + DELIVERY_MS || profile.inventory.length >= inventory.length) {
        fail('The order did not charge gear and persist its exact due time');
        return found;
      }
      const after = profile.inventory.length;
      await click('.db-back');
      await click('.db-card');
      if (!el('.db-buy').classList.contains('hidden') || profile.inventory.length !== after) fail('Offered a duplicate order');
      holdShopClock(counter + 20000);
      await click('.db-back');
      await click('.db-next');
      await click('.db-card[data-spot="1"]');
      await click('.db-buy');
      if (saved().furnitureOrders?.beacon !== counter + DELIVERY_MS + 20000) fail('Lost the second order');
      await click('.db-close');
      await goOut(lab);
      holdShopClock(counter + DELIVERY_MS - 1000);
      await goInto(lab, 'merchant');
      await standAt(lab, ...villageObject('shopCounter')!.stand, Math.PI);
      await lab.step(1, () => ({ keys: ['e'] }));
      await lab.step(6);
      const reply = [...document.querySelectorAll<HTMLElement>('#talk .tk-reply')].find(b => b.textContent?.includes('Furniture'));
      if (!reply) throw new Error('Odo offered no furniture at his counter');
      await lab.clickOn(reply);
      await lab.step(6);
      if (el('.db-card .db-tag b').textContent !== '0:01') fail('Odo did not show one second remaining');
      await click('.db-list-close');
      await standAt(lab, ...crates.stand, -2.32);
      if (visible() || !crates.away?.() || ordersOf(profile).trestle === 0) fail('Early delivery');
      holdShopClock(counter + DELIVERY_MS);
      await lab.step(8);
      if (!visible() || crates.away?.() || ordersOf(profile).trestle === 0) fail('Missing cases or automatic pickup');
      pictures.push(await lab.screen('furniture-crates'));
      await lab.step(1, () => ({ keys: ['e'] }));
      await lab.step(5);
      if (saved().furnitureOrders?.trestle !== 0 || visible() || !crates.away?.()) {
        fail('E at the delivery failed to put away the crates and grant the order');
        return found;
      }
      if (ordersOf(profile).beacon === 0) fail('The second order was granted early');
      await goOut(lab);
      holdShopClock(counter + DELIVERY_MS + 20000);
      await goInto(lab, 'merchant');
      await standAt(lab, ...crates.stand, -2.32);
      if (!visible() || crates.away?.()) fail('Second order missing on return');
      await lab.step(1, () => ({ keys: ['e'] }));
      await lab.step(4);
      if (ordersOf(profile).beacon !== 0 || visible()) fail('Second delivery not collected');
      await goOut(lab);
      await goInto(lab, 'home');
      await lab.press('KeyH');
      await lab.step(8);
      await click(action('more'));
      if (!el(action('wing')).classList.contains('hidden')) fail('Offered an unowned chair');
      await click(action('trestle'));
      const p = new Vec3(1.25, 0, 7.25).project(G.camera);
      await lab.tap({ x: (1 + p.x) * innerWidth / 2, y: (1 - p.y) * innerHeight / 2 });
      await lab.step(4);
      if (!furnitureNode('trestle').visible) {
        fail('Could not place the delivery: ' + el('#arrange [role=status]').textContent);
        return found;
      }
      await click(action('more'));
      await click(action('top'));
      await click(action('top'));
      await click(action('finish'));
      for (const key of ['floor', 'walls', 'light', 'colour']) await click(action(key));
      pictures.push(await lab.screen('furniture-finishes'));
      await click(action('more'));
      await click(action('save'));
      const layout = furnitureOf(saved());
      if (layout.trestle?.top !== 2 || layout.trestle.z !== 7.25 || layout.palette?.floor !== 1
        || layout.palette.light !== 1 || layout.palette.colour !== 1 || layout.palette.walls !== 1) {
        fail('Lost the tabletop, placement or finishes');
      }
      await lab.press('KeyH');
      await lab.step(6);
      pictures.push(await lab.screen('furniture-home'));
      if (innerWidth > innerHeight) {
        stageCamera({ pos: new Vec3(2.8, 2.25, 10.18), look: new Vec3(1.25, .71, 7.25), fov: 30 }, true);
        await lab.step(8);
        pictures.push(await lab.screen('furniture-detail'));
      }
    } finally {
      Object.assign(profile, { furniture, furnitureOrders, inventory });
    }
    return found;
  },
  async pictures() { return pictures; },
  async close(lab) {
    await closeDecorState(lab);
    saveProfile(G.profile);
  },
  canary: caught(SCREEN_CANARY),
};
export default STATE;
