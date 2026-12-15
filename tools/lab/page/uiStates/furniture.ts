// Buy at Odo's counter, leave and come back, then use the delivery and the home editor.
import { stageCamera } from '../../../../src/core/renderer';
import { CATALOGUE, DELIVERY_MS, designs, type Design } from '../../../../src/data/joinery';
import { holdShopClock, shopNow } from '../../../../src/game/decorShop';
import { writeHome } from '../../../../src/game/rooms';
import { villageObject } from '../../../../src/game/village';
import { furnitureOf, ordersOf } from '../../../../src/loot/decor';
import { peekProfile, saveProfile } from '../../../../src/loot/profile';
import { saveSlot } from '../../../../src/loot/saveSlots';
import { G } from '../../../../src/state';
import { Vec3 } from '../../../../src/engine/api/index.ts';
import { DOVE_CYCLE } from '../../../../src/world/joineryDove';
import { furnitureNode } from '../../../../src/world/furniture';
import { inkOf } from '../decorPictures';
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
  await lab.step(8);
}

// A square screen asks for the full set of portraits. Use the same real room, lighting and
// finish as placement. Keep the camera on the front joinery and the editor outside the crop.
async function gallery(lab: Lab): Promise<void> {
  const size = Math.floor(innerHeight * .8), edge = (innerHeight - size) / 2;
  const x = 1.25, z = 7.25;
  const heights: Record<Design, number> = {
    trestle: 1.36, wing: 1.47, atlas: 2.04, lodge: .87, beacon: 1.64, marble: .95,
    sofa: 1.23, footstool: .43, bench: .97, clock: 2.37, apothecary: 1.45, bureau: 1.35, tideGlobe: 1.34,
    telescope: 1.72, harp: 1.75, citrus: 1.84, fern: 1.49, aviary: 1.78, screen: 1.84, mirror: 1.69,
    vanity: 1.75, cart: 1.12, cellar: 1.46, hutch: 1.94, fountain: 1.1, music: 1.43, mosaic: .8,
    rack: 1.58, weaponCase: 1.34, armour: 1.97, spinet: 1.51, loom: 1.73,
    wheel: 1.29, voyager: 1.69, chart: 1.66, orrery: 1.65, kettle: 1.4,
    oven: 1.21, pantry: 1.68, rose: 1.93, lantern: 1.72, chaise: 1.09,
  };
  await standAt(lab, 3.8, -1.6, 0);
  for (const id of designs) {
    const h = heights[id], { w, d } = CATALOGUE[id];
    const turn = id === 'screen' || id === 'harp' || id === 'rack' ? .15 : .45;
    const pitch = h > 1.4 ? .185 : h < .9 ? .53 : .325;
    const distance = Math.max(w * .91 + d * .48, h * Math.cos(pitch) + d * Math.sin(pitch)) * 2.85;
    const look = new Vec3(x, h * .52, z);
    const pos = look.clone().add(new Vec3(Math.sin(turn) * Math.cos(pitch), Math.sin(pitch),
      Math.cos(turn) * Math.cos(pitch)).multiplyScalar(distance));
    writeHome({ palette: { light: 1 }, war: { x: 3.3, z: 4.5, turn: 0 },
      red: { x: 0, z: 0, turn: 0, stored: true }, [id]: { x, z, turn: 0, ...(id === 'trestle' && { top: 2 }) } });
    stageCamera({ pos, look, fov: 30 }, true);
    await lab.step(5);
    if (!furnitureNode(id).visible) throw new Error('Missing delivery: ' + id);
    const tops = furnitureNode(id).children.filter(child => child.userData.tabletop && child.visible);
    if (tops.length !== (id === 'trestle' ? 1 : 0)) throw new Error('Overlapping tabletop displays on ' + id);
    const crop = { x: edge, y: edge, width: size, height: size };
    pictures.push(await lab.screen('piece-' + id, [], crop));
    if (id !== 'aviary' && id !== 'fountain') continue;
    const wing = id === 'aviary';
    const moving = furnitureNode(id).getObjectByName(wing ? 'Dove wing' : 'Lily ripple');
    if (!moving) throw new Error('Room merge lost moving parts on ' + id);
    // A square 900 viewport records a close-up. Sample one full perch cycle,
    // even on a still run, so a constantly beating wing fails too.
    const record = lab.captureScreens && innerWidth === 900;
    if (wing) {
      const target = new Vec3(x, 1.15, z);
      stageCamera({ pos: target.clone().add(new Vec3(.085, .079, 1.41)), look: target, fov: 30 }, true);
      await lab.step(3);
      pictures.push(await lab.screenNow('perched', [], crop));
    } else if (record) {
      const target = new Vec3(x, .534, z);
      stageCamera({ pos: target.clone().add(new Vec3(.627, 1.47, 2.887)), look: target, fov: 30 }, true);
    }
    let low = Infinity, high = -Infinity, raised = 0;
    const duration = wing ? Math.round(60 * DOVE_CYCLE) : 150;
    for (let time = 0; time < duration;) {
      const film = record && time < (wing ? 276 : 150);
      const step = Math.min(duration - time, film ? 2 : 6);
      await lab.step(step);
      const value = wing ? moving.rotation.z : moving.scale.x;
      low = Math.min(low, value);
      high = Math.max(high, value);
      if (value > .01) raised += step;
      if (film) pictures.push(await lab.screenNow(id + '-motion-' + String(time / 2).padStart(3, '0'), [], crop));
      time += step;
    }
    if (high - low < (wing ? .94 : .75)) throw new Error('No full motion on ' + id + ': ' + (high - low));
    if (wing && raised / duration > .14) throw new Error('Dove no longer rests between stretches');
  }
}

const STATE: Steps = {
  order: 263,
  async open(lab) {
    pictures.length = 0;
    await openDecorState(lab);
    await lab.clickOn(el('[data-tab="furniture"]'));
    await waitCards(lab);
  },
  async check(canary, lab) {
    const found = await screenShown('furniture', {
      named: 'Furniture', root: '#merchant', box: '#decor-buy .db-box',
      controls: '#decor-buy .db-card, #decor-buy .db-prev, #decor-buy .db-next, #decor-buy .db-list-close', least: 6,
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
      await click('.db-prev');
      await waitCards(lab);
      if (innerWidth === innerHeight) {
        for (let start = 0; start < designs.length; start += 3) {
          await waitCards(lab);
          const cards = Array.from(document.querySelectorAll<HTMLImageElement>('.db-card img'));
          if (cards.length !== 3 || cards.some((img, i) => img.dataset.curio !== designs[start + i] || !img.naturalWidth)) {
            fail('Missing or incorrect catalogue portrait on page ' + (start / 3 + 1));
          }
          for (const img of cards) {
            if (img.naturalWidth && await inkOf(img) < .03) fail('Blank shop portrait for ' + img.dataset.curio);
          }
          pictures.push(await lab.screen('catalogue-' + (start / 3 + 1)));
          await click('.db-next');
        }
      }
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
      if (innerWidth === innerHeight) await gallery(lab);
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
