// Odo's shop and its fragile curios (`uiStates/furnitureShop.ts`, `furnitureFragile.ts`): the star-finder's
// preview, the shop's armour stand and the piece at home; two curios and a piece bought, their cases opened.
import { DECOR, RESTOCK_EVERY } from '../../../../src/data/decor';
import { furnitureLot } from '../../../../src/furniture/data/furnitureLot';
import { stageCamera } from '../../../../src/core/renderer';
import { holdShopClock, shopDay, shopNow, shopShows } from '../../../../src/game/decorShop';
import { writeHome } from '../../../../src/game/rooms';
import { objectNear, villageObject } from '../../../../src/game/village';
import { arrangementOf, curioOrdersOf, ordersOf, slotCopies } from '../../../../src/loot/decor';
import { peekProfile } from '../../../../src/loot/profile';
import { saveSlot } from '../../../../src/loot/saveSlots';
import { G } from '../../../../src/state';
import { showFurnitureList } from '../../../../src/ui/screens/decor/decor';
import { deliveryNoticeShown } from '../../../../src/ui/screens/merchant/deliveryNotice';
import { unpacking } from '../../../../src/furniture/world/deliveryCases';
import { Vec3 } from '../../../../src/engine/api/index.ts';
import { goInto, goOut, standAt } from '../decorStand';
import type { Lab } from '../lab';
import { el, pictures, previewFrame, waitCards, type PartCanary } from './uiFurnitureKit';
import { builtRoom } from '../roomFrame';

/** the most days on the shop's clock looked through for a day that stocks the star-finder */
const DAYS_MOST = 10;

/** The shop's clock moved on a day at a time till the furniture list stocks the star-finder. */
function stockTelescope(): void {
  for (let i = 0; i < DAYS_MOST && !furnitureLot(shopDay()).includes('telescope'); i++) {
    holdShopClock(shopNow() + RESTOCK_EVERY);
  }
}

/** The star-finder's order preview, Odo's armour stand under the shop's own lights, and the star-finder at home. */
export async function shopDetails(lab: Lab): Promise<void> {
  const now = shopNow();
  try {
    stockTelescope();
    showFurnitureList();
    await lab.step(6);
    await lab.clickOn(el('.db-card img[data-curio=telescope]').closest('button')!);
    await previewFrame(lab);
    await lab.step(6);
    pictures.push(await lab.screen('star-finder'));
    await lab.press('Escape');
    await lab.step(6);
    if (!el('#merchant').classList.contains('hidden')) await lab.press('Escape');
    await lab.step(6);
    const suit = builtRoom('merchant').group.getObjectByName(ARMOUR_STAND);
    if (!suit) throw new Error('Missing armour display in the shop');
    const look = suit.localToWorld(new Vec3(0, 1.17, 0));
    const pos = suit.localToWorld(new Vec3(.45, 1.44, 1.94));
    stageCamera({ pos, look, fov: 36 }, true);
    await lab.step(8);
    pictures.push(await lab.screen('shop-armour'));
    stageCamera(null, true);
    await goInto(lab, 'home');
    writeHome({ telescope: { x: .05, z: 6.75, turn: 0 } });
    stageCamera({ pos: new Vec3(2.37, 1.78, 9.24), look: new Vec3(.05, .91, 6.75), fov: 35 }, true);
    await lab.step(8);
    pictures.push(await lab.screen('star-finder-home'));
  } finally {
    holdShopClock(now);
    stageCamera(null, true);
    writeHome();
  }
}

/** the name the shop's armour stand goes by */
const ARMOUR_STAND = 'armour stand';

/** A canary for `shopDetails`: the shop's armour stand renamed, so it isn't found. */
export const STAND_GONE: PartCanary = {
  name: 'Missing armour display',
  what: 'the shop\'s armour stand renamed',
  plant() {
    const stand = builtRoom('merchant').group.getObjectByName(ARMOUR_STAND);
    if (stand) stand.name = 'lab canary';
    return () => {
      if (stand) stand.name = ARMOUR_STAND;
    };
  },
};

/** how long a curio takes to come (ms of the shop's clock) */
export const CURIO_MS = 120000;
/** how long the furniture bought with the curios takes (ms) */
const PIECE_MS = 300000;

/** A grand curio and a small one bought after the trestle, each with its two-minute receipt. */
async function buyCurios(lab: Lab, click: (selector: string) => Promise<void>): Promise<void> {
  const shot = async (name: string) => {
    pictures.push(await lab.screen(`fragile-${name}`));
  };
  await click('.db-card[data-design=trestle]');
  await previewFrame(lab);
  await click('.db-buy');
  await click('[data-tab="curios"]');
  await waitCards(lab);
  await shot('shop');
  for (const grand of [true, false]) {
    const spot = shopShows().findIndex((id) => id && !!DECOR[id].grand === grand);
    const id = shopShows()[spot]!;
    await click(`.db-card[data-spot="${spot}"]`);
    await lab.step(10);
    await shot(`order-${id}`);
    await click('.db-buy');
    if (el('.db-time').textContent !== '2:00' || shopShows()[spot]) throw new Error('Missing curio receipt');
    await shot(`receipt-${id}`);
    await click('.db-back');
  }
  await click('.db-list-close');
}

/** Two curios and a piece bought, their deadlines moved only by the shop's held clock: the curios' fragile cases
 *  come first and are opened by E, each curio then shown on its spot; the piece's case comes later, unstamped. */
export async function fragileDelivery(lab: Lab): Promise<void> {
  const start = shopNow();
  try {
    await fragileSteps(lab, start);
  } finally {
    holdShopClock(start);
    stageCamera(null, true);
    await lab.reduceMotion(true);
  }
}

/** `fragileDelivery`'s steps, the shop's clock starting at `start`. */
async function fragileSteps(lab: Lab, start: number): Promise<void> {
  const profile = G.profile;
  const click = async (selector: string) => {
    await lab.clickOn(el(selector));
    await lab.step(6);
  };
  await buyCurios(lab, click);
  const pending = Object.values(curioOrdersOf(peekProfile(profile.classId, saveSlot())!));
  const early = pending.some((order) => order.at !== start + CURIO_MS || slotCopies(profile).has(order.id));
  if (pending.length !== 2 || early) throw new Error('Early or missing curio');
  await goOut(lab);
  await goInto(lab, 'records');
  const crates = villageObject('odoDelivery')!;
  const [x, z] = crates.at;
  await standAt(lab, x + .27, z + .72, -2.78);
  const pile = builtRoom('records').group.getObjectByName('Furniture delivery')!;
  holdShopClock(start + CURIO_MS - 1);
  await lab.step(4);
  if (pile.visible || !crates.away?.()) throw new Error('Curios ready before two minutes');
  await lab.reduceMotion(false);
  const shotAt = (height: number) => stageCamera({ pos: new Vec3(x + 1.56, height + 1.17, z - .79),
    look: new Vec3(x, height, z), fov: 29 }, true);
  shotAt(.42);
  await lab.step(4);
  holdShopClock(start + CURIO_MS);
  const capture = async (first: number, end: number) => {
    for (let i = first; i < end; i++) {
      if (i >= 50) shotAt(.42 - .136 * Math.min(1, (i - 50) / 18));
      await lab.step(3);
      pictures.push(await lab.screenNow(`unbox-${String(i).padStart(3, '0')}`));
    }
  };
  await capture(0, 35);
  // (a staged camera holds the old E target: proximity selects the new arrival first)
  stageCamera(null, true);
  await lab.step(4);
  shotAt(.42);
  if (objectNear() !== crates) {
    throw new Error(`Expected delivery, near ${objectNear()?.id} instead, at ${crates.at}`);
  }
  const [large, small] = pile.children;
  const stamped = [large, small].every((crate) => crate.getObjectByName('Fragile stamp')?.visible);
  if (!large.visible || !small.visible || large.scale.x <= small.scale.x || !deliveryNoticeShown() || !stamped) {
    throw new Error('Missing fragile cases');
  }
  await lab.step(1, () => ({ keys: ['e'] }));
  await lab.step(1);
  if (!unpacking) throw new Error(`E did not open fragile crates at ${G.player.pos.x}, ${G.player.pos.z}`);
  await capture(35, 102);
  if (pile.visible || unpacking || !crates.away?.() || ordersOf(profile).trestle !== start + PIECE_MS) {
    const read = [pile.visible, unpacking, crates.away?.(), ordersOf(profile).trestle, start];
    throw new Error(`Wrong delivery collected: ${read}`);
  }
  for (const { id } of pending) {
    if (slotCopies(profile).get(id) !== 1) throw new Error(`Wrong copy count for ${id}`);
    const saved = peekProfile(profile.classId, saveSlot())!;
    if (slotCopies(saved).get(id) !== 1 || [...arrangementOf(saved).values()].includes(id))
      throw new Error('Delivered curio missing from storage after reload: ' + id);
  }
  stageCamera(null, true);
  await lab.reduceMotion(true);
  holdShopClock(start + PIECE_MS);
  await lab.step(5);
  if (!pile.visible || large.scale.x !== 1 || large.getObjectByName('Fragile stamp')?.visible) {
    throw new Error('Furniture inherited fragile wrapping');
  }
}
