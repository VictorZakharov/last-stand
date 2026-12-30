// The furniture's order played through (`uiStates/furniture*.ts`): two pieces bought at Odo's list and paid for in
// gear, their receipts counting down by the shop's held clock, their cases come to the Homestead's door after five
// minutes and collected by E, then one placed in Arrange Home with its tabletop and the room's finishes, and saved.
// A part may follow the cases' way instead (`directions`, `arrival`) or do more in Arrange Home (`tour`, `showcase`).
import { furnitureLot, categories } from '../../../../src/furniture/data/furnitureLot';
import { DELIVERY_MS, designs, FINISHES, type Design } from '../../../../src/furniture/data/joinery';
import { HOME_LOFT, RESTOCK_EVERY } from '../../../../src/data/decor';
import { houseDoor } from '../../../../src/data/houses';
import { stageCamera } from '../../../../src/core/renderer';
import { holdShopClock, shopDay, shopNow } from '../../../../src/game/decorShop';
import { objectNear, villageObject, villageReport } from '../../../../src/game/village';
import { furnitureOf, ordersOf } from '../../../../src/loot/decor';
import { peekProfile } from '../../../../src/loot/profile';
import { saveSlot } from '../../../../src/loot/saveSlots';
import { G } from '../../../../src/state';
import { deliveryMark, deliveryWanted } from '../../../../src/ui/houseMarks';
import { deliveryNoticeShown } from '../../../../src/ui/screens/merchant/deliveryNotice';
import { unpacking, UNPACK_SECONDS } from '../../../../src/furniture/world/deliveryCases';
import { furnitureNode } from '../../../../src/furniture/world/furniture';
import { Vec3, type Node } from '../../../../src/engine/api/index.ts';
import { inkOf } from '../decorPictures';
import { drawnAt } from '../../../../src/ui/kit/press';
import { goInto, goOut, standAt } from '../decorStand';
import { middleOf, type Lab } from '../lab';
import type { Found } from '../uiKit';
import { builtRoom } from '../roomFrame';
import { action, el, everyFrame, pictures, previewFrame, reached, turnPreview, waitCards, type PartCanary }
  from './uiFurnitureKit';

/** What a part does past the order: follow the cases' way, film their arrival, or do more in Arrange Home. */
export interface OrderWay {
  /** the way to the cases: the door's label and notice by day, a battle's notice, the packing crates at the shop */
  directions?: boolean;
  /** the cases falling, stacking and opened, frame by frame */
  arrival?: boolean;
  /** the loft toured and its bed swapped four ways, undone and done again */
  tour?: boolean;
  /** Arrange Home's shelves of stored and placed pieces, a page each way */
  showcase?: boolean;
  /** the order filmed for review: its preview turned over 60 frames, each receipt and step pictured */
  film?: boolean;
}

/** the frames the order's preview is turned over when filmed (else one) */
const TURN_FRAMES = 60;
/** the gap between the two orders (ms of the shop's clock) */
const SECOND_LATER = 20000;
/** where the trestle is placed in the Homestead */
const TRESTLE_AT = new Vec3(1.25, 0, 7.25);

/** What the order's steps share: the profile, its save, the shop's clock as the order began and the cases. */
class Order {
  readonly profile = G.profile;
  readonly counter = shopNow();
  readonly crates = villageObject('odoDelivery')!;

  constructor(readonly lab: Lab, readonly found: Found) {}

  fail(message: string): void {
    this.found.problems.push(message);
  }

  /** The profile as saved, as a reload reads it. */
  saved(): typeof G.profile {
    return peekProfile(this.profile.classId, saveSlot())!;
  }

  /** The Homestead's stack of cases. */
  stack(): Node {
    return builtRoom('records').group.getObjectByName('Furniture delivery')!;
  }

  /** Whether the cases block the floor where they stand. */
  blocked(): boolean {
    const [x, z] = this.crates.at;
    return builtRoom('records').obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < .001);
  }

  /** The cases shown, standing where their object is, its footprint blocking and E taking them. */
  checkDrop(): void {
    const at = this.stack().getWorldPosition(new Vec3());
    const [x, z] = this.crates.at;
    if (!this.stack().visible || !this.blocked() || this.crates.away?.() || Math.hypot(at.x - x, at.z - z) > .001) {
      this.fail('Homestead cases, footprint and pickup did not agree');
    }
  }

  async click(selector: string): Promise<void> {
    await this.lab.clickOn(el(selector));
    await this.lab.step(4);
  }

  /** E pressed for a frame, then `settle` frames; `on`, the mouse on that point through them (the lab's rests on a
   *  point of its own, and in the Hall of Records it lay on a seat, lit, which takes E before the cases: on main they
   *  were never collected). */
  async pressE(settle: number, on?: Vec3): Promise<void> {
    const aim = on && { aim: on };
    await this.lab.step(1, () => ({ ...aim, keys: ['e'] }));
    await this.lab.step(settle, aim && (() => aim));
  }

  /** The cases' middle, for the mouse to rest on as E takes them. */
  cases(): Vec3 {
    return this.stack().getWorldPosition(new Vec3()).add(new Vec3(0, CASES_UP, 0));
  }
}

/** the most frames Odo is given to walk to his counter once a customer stands at it */
const ODO_COMES = 600;
/** how high over the cases' foot the mouse rests on them (m) */
const CASES_UP = 0.4;

/** On short wide screens Odo shows a whole row. A narrow phone gets a pair at a time. */
function stockPages(lot: Design[]): Design[][] {
  const n = categories.length;
  if (innerWidth < 500 || (innerHeight > 520 && innerWidth <= 600)) {
    return categories.map((_, i) => [lot[i], lot[n + i]]);
  }
  return innerHeight <= 520 ? [lot.slice(0, n), lot.slice(n)] : [lot];
}

/** The list's page checked to show `ids` in order, each with a portrait drawn. */
async function verifyPage(order: Order, ids: Design[]): Promise<void> {
  await waitCards(order.lab);
  const cards = Array.from(document.querySelectorAll<HTMLImageElement>('.db-card img'));
  if (cards.length !== ids.length || cards.some((img, i) => img.dataset.curio !== ids[i] || !img.naturalWidth)) {
    throw new Error(`Missing furniture ${cards.map((img) => img.dataset.curio)}`);
  }
  for (const img of cards) {
    if (await inkOf(img) < .016) order.fail(`Blank furniture portrait for ${img.dataset.curio}`);
    const card = drawnAt(img.closest('.db-card')!)!, portrait = drawnAt(img.closest('.db-cpic')!)!;
    if (portrait.w < .68 * card.w || Math.abs(portrait.w - portrait.h) > 2) {
      order.fail(`Small or distorted furniture portrait for ${img.dataset.curio}`);
    }
  }
}

/** Today's stock and tomorrow's, every design in some day's of the next eleven. */
export async function checkStock(lab: Lab, found: Found): Promise<void> {
  const order = new Order(lab, found);
  const day = shopDay();
  const lot = furnitureLot(day);
  const full = new Set(Array.from({ length: 11 }, (_, i) => furnitureLot(day + i)).flat());
  if (full.size !== designs.length || new Set(lot).size !== 10) throw new Error('Incomplete stock rotation');
  const pages = stockPages(lot);
  for (const [i, ids] of pages.entries()) {
    await verifyPage(order, ids);
    pictures.push(await lab.screen(`furniture-range-${i}`));
    const mark = document.querySelector('.db-card .db-action');
    if (mark && i === 0) {
      await lab.mouseTo(middleOf(mark));
      await lab.step(12);
      pictures.push(await lab.screen('furniture-interaction'));
    }
    if (pages.length > 1) await order.click('.db-next');
  }
  await order.click('.db-card[data-design=trestle]');
  holdShopClock(order.counter + RESTOCK_EVERY);
  await order.lab.step(6);
  if (!el('.db-one').classList.contains('off')) order.fail('Stale order across a daily refresh');
  const tomorrow = furnitureLot(day + 1);
  await verifyPage(order, stockPages(tomorrow)[0]);
  pictures.push(await order.lab.screen('furniture-second'));
  holdShopClock(order.counter);
  await order.lab.step(6);
  await waitCards(order.lab);
}

/**
 * The atlas offered as furniture to trade in and picked by hand (auto-fill never offers furniture), alone: the
 * suggested gear let go, and the order paid as a trade-in.
 */
async function tradeIn(order: Order): Promise<void> {
  const offered = '#decor-buy .db-given [data-id="furniture:atlas"]';
  if (el(offered).classList.contains('picked')) order.fail('Auto-fill offered furniture');
  await order.click(offered);
  if (document.querySelectorAll('.db-given .picked').length !== 1) order.fail('Trade-in charged suggested gear too');
  if (el('.db-buy').textContent !== 'Trade in') order.fail('No furniture trade-in');
}

/** The trestle bought for the atlas, its receipt counting down and saved; then the beacon bought 20 s later. */
async function buyTwo(order: Order, film: boolean): Promise<boolean> {
  const { lab, profile, counter } = order;
  const before = profile.inventory.length;
  // (an atlas owned and collected: the trade-in offers it as furniture to pay with)
  profile.furnitureOrders = { ...profile.furnitureOrders, atlas: 0 };
  await order.click('.db-card[data-design=trestle]');
  await previewFrame(lab);
  pictures.push(await lab.screen('furniture-order'));
  await turnPreview(lab, film ? TURN_FRAMES : 1);
  pictures.push(await lab.screen('furniture-turned'));
  await tradeIn(order);
  pictures.push(await lab.screen('furniture-trade-in'));
  await order.click('.db-buy');
  pictures.push(await lab.screen('furniture-wait'));
  if (el('.db-time').textContent !== '5:00') order.fail('Missing five-minute receipt');
  for (let sec = 1; sec <= 2; sec++) {
    holdShopClock(counter + sec * 1000);
    await lab.step(4);
    if (el('.db-time').textContent !== `4:${60 - sec}`) order.fail('Frozen receipt countdown');
    if (film) pictures.push(await lab.screen(`receipt-${sec}`));
  }
  const paid = profile.inventory.length !== before || ordersOf(order.saved()).atlas !== undefined;
  if (order.saved().furnitureOrders?.trestle !== counter + DELIVERY_MS || paid) {
    order.fail('The order did not take only the cabinet and persist its exact due time');
    return false;
  }
  const after = profile.inventory.length;
  await order.click('.db-back');
  if (!el('.db-card').classList.contains('db-paid') || el('.db-card .db-tag b').textContent !== '4:58') {
    order.fail('Missing paid card');
  }
  pictures.push(await lab.screen('furniture-paid'));
  await order.click('.db-card');
  if (!el('.db-buy').classList.contains('hidden') || profile.inventory.length !== after) {
    order.fail('Offered a duplicate order');
  }
  holdShopClock(counter + SECOND_LATER);
  await order.click('.db-back');
  if (!document.querySelector('.db-card[data-design=beacon]')) {
    await order.click('.db-next');
    await order.click('.db-next');
  }
  await order.click('.db-card[data-design=beacon]');
  if (film) {
    await previewFrame(lab);
    pictures.push(await lab.screen('second-order'));
  }
  await order.click('.db-buy');
  if (order.saved().furnitureOrders?.beacon !== counter + DELIVERY_MS + SECOND_LATER) {
    order.fail('Lost the second order');
  }
  if (!film) {
    await order.click('.db-close');
    return true;
  }
  await order.click('.db-back');
  pictures.push(await lab.screen('two-orders'));
  await order.click('.db-list-close');
  return true;
}

/** Odo's counter a second before the trestle is due: his list says so, the cases go to the Homestead alone. */
async function lastSecond(order: Order, film: boolean): Promise<void> {
  const { lab, counter, crates, profile } = order;
  await goOut(lab);
  holdShopClock(counter + DELIVERY_MS - 1000);
  await goInto(lab, 'merchant');
  const odo = villageObject('shopCounter')!;
  await standAt(lab, ...odo.stand, Math.PI);
  // (E is on him, not on his counter: about his shop when a customer comes, he walks over first)
  await lab.until(() => objectNear() === odo, ODO_COMES, 'Odo never came to his counter');
  await order.pressE(6);
  const replies = [...document.querySelectorAll<HTMLElement>('#talk .tk-reply')];
  const reply = replies.find((button) => button.textContent?.includes('Furniture'));
  if (!reply) {
    const offered = replies.map((button) => button.textContent).join(', ') || 'no talk open';
    throw new Error(`Odo offered no furniture at his counter (${offered})`);
  }
  await lab.clickOn(reply);
  await lab.step(6);
  if (el('.db-card .db-tag b').textContent !== '0:01') order.fail('Odo did not show one second remaining');
  if (film) pictures.push(await lab.screen('last-second'));
  await order.click('.db-list-close');
  const shop = builtRoom('merchant').group;
  if (crates.room !== 'records' || shop.getObjectByName('Furniture delivery')
    || !shop.getObjectByName('Shop packing crates')?.visible) {
    order.fail('Wrong destination or missing ordinary shop stock');
  }
  if (!crates.away?.() || ordersOf(profile).trestle === 0) order.fail('Early delivery');
}

/** The Homestead's door from the street as an order comes: its label and notice, the first order's alone. */
async function street(order: Order, first: boolean): Promise<void> {
  const { lab, counter } = order;
  const { x, z, facing } = houseDoor('records');
  const approach = (distance: number, height: number) => new Vec3(x + distance * Math.sin(facing), height,
    z + distance * Math.cos(facing));
  const spot = approach(4.2, 0);
  await standAt(lab, spot.x, spot.z, facing + Math.PI);
  const floor = G.player.pos.y;
  stageCamera({ pos: approach(11, floor + 5), look: approach(1.6, floor + 1.6), fov: 43 }, true);
  await lab.step(5);
  holdShopClock(counter + DELIVERY_MS + (first ? 0 : SECOND_LATER));
  await lab.step(26);
  if (deliveryWanted() !== first || !!deliveryMark() !== first) order.fail('Wrong first delivery label state');
  if (!deliveryNoticeShown().includes(first ? 'Harvest' : 'Vesper')) order.fail('Missing delivery notice');
  pictures.push(await lab.screen(first ? 'first-door' : 'later-door'));
  stageCamera(null, true);
}

/** The cases' way: the door and the room's directions, a battle's notice, the later order, the shop's crates. */
async function directions(order: Order): Promise<void> {
  const { lab, crates, counter } = order;
  const visible = () => order.stack().visible;
  await goOut(lab);
  await street(order, true);
  await goInto(lab, 'records');
  order.checkDrop();
  await standAt(lab, 1.18, crates.at[1] + .65, -1.57);
  if (!deliveryMark().includes('crates')) order.fail('No first directions inside');
  pictures.push(await lab.screen('first-home'));
  await standAt(lab, ...crates.stand, -2.32);
  await order.pressE(6);
  if (deliveryWanted() || deliveryMark() || deliveryNoticeShown() || visible()) order.fail('First marker not retired');
  await goOut(lab);
  el('#btn-start').click();
  await lab.until(() => G.mode === 'run', 300, 'Failed to start the delivery battle');
  holdShopClock(counter + DELIVERY_MS + SECOND_LATER);
  await lab.until(() => deliveryNoticeShown().includes('Vesper'), 420, 'No in-battle notice');
  await lab.until(() => !deliveryNoticeShown(), 600, 'The battle notice never cleared');
  await lab.abandonRun();
  await lab.step(24);
  if (!deliveryNoticeShown().includes('Vesper') || deliveryWanted()) {
    order.fail('Missing reminder or repeated directions');
  }
  pictures.push(await lab.screen('delivery-return'));
  await street(order, false);
  await goInto(lab, 'records');
  order.checkDrop();
  await standAt(lab, 1.18, crates.at[1] + .65, -1.57);
  if (deliveryMark() || !visible()) order.fail('Later delivery marker or missing case');
  pictures.push(await lab.screen('later-home'));
  await standAt(lab, ...crates.stand, -2.32);
  await order.pressE(6);
  if (visible() || deliveryNoticeShown() || order.saved().furnitureOrders?.beacon !== 0) {
    order.fail('Reminder after pickup');
  }
  if (order.blocked()) order.fail('Invisible obstacle after pickup');
  await packingCrates(order);
}

/** Odo's own packing crates pictured from three sides. */
async function packingCrates(order: Order): Promise<void> {
  const { lab } = order;
  await goInto(lab, 'merchant');
  const shop = builtRoom('merchant').group;
  const { x, z } = shop.getObjectByName('Shop packing crates')!.getWorldPosition(new Vec3());
  await standAt(lab, 1.1, -.6, -1.57);
  for (const [i, angle] of [0, -.86, 1.15].entries()) {
    stageCamera({ pos: new Vec3(x + 2.1 * Math.cos(angle), 1.7, z + 2.1 * Math.sin(angle)),
      look: new Vec3(x, .4, z), fov: 35 }, true);
    await lab.step(5);
    pictures.push(await lab.screen(`packing-${i}`));
  }
  stageCamera(null, true);
}

/** The two cases falling onto their stack and settling, frame by frame. */
async function casesFall(order: Order): Promise<void> {
  const { lab, counter, crates } = order;
  const [cx, cz] = crates.at;
  pictures.push(await lab.screen('pickup-wide'));
  await standAt(lab, 1.52, 9.68, -1.8);
  await lab.reduceMotion(false);
  stageCamera({ pos: new Vec3(cx + 2.5, 1.98, cz - 1.36), look: new Vec3(cx, .92, cz), fov: 43 }, true);
  await lab.step(6);
  pictures.push(await lab.screen('delivery-space'));
  for (let i = 0; i < 60; i++) {
    if (i === 0 || i === 30) holdShopClock(counter + DELIVERY_MS + (i ? SECOND_LATER : 0));
    await lab.step(3);
    const crate = order.stack().getObjectByName(`Consignment ${i < 30 ? 1 : 2}`)!;
    const base = i < 30 ? 0 : .65;
    if (i % 30 === 4 && crate.position.y < base + .24) order.fail('No falling crate');
    if (i % 30 === 26 && Math.abs(crate.position.y - base) > .001) order.fail('Crate did not settle');
    pictures.push(await lab.screenNow(`stack-${String(i).padStart(2, '0')}`));
  }
  order.checkDrop();
  if (order.stack().children.filter((node) => node.visible).length !== 2) order.fail('Two orders did not stack');
  stageCamera(null, true);
  await standAt(lab, cx + .38, cz + .97, -2.78);
  pictures.push(await lab.screen('delivery-stack'));
}

/** The stacked cases opened by E, their lids followed down the stack: both pieces granted, nothing left. */
async function casesOpened(order: Order): Promise<void> {
  const { lab, crates, profile } = order;
  const [cx, cz] = crates.at;
  const pile = order.stack();
  // (the open case followed down the stack, clear of the collector's shoulder)
  const closeUp = (frame: number) => {
    const t = Math.min(1, Math.max(0, (frame / 20 - UNPACK_SECONDS + .42) / .62));
    const height = 1.09 - .43 * t * t * (3 - 2 * t);
    stageCamera({ pos: new Vec3(cx + 1.85, height + 1.69, cz - 1.34), look: new Vec3(cx, height, cz), fov: 31 }, true);
  };
  closeUp(0);
  await lab.step(5);
  await order.pressE(1);
  if (!unpacking || !crates.away?.() || ordersOf(profile).beacon !== 0 || ordersOf(profile).trestle !== 0) {
    order.fail('Collection did not grant both pieces and block repeated pickup');
  }
  for (let i = 0; i < Math.ceil(40 * UNPACK_SECONDS) + 5; i++) {
    closeUp(i);
    await lab.step(3);
    const lid = pile.getObjectByName(`Delivery lid ${i < 30 ? 2 : 1}`)!;
    if ((i === 17 || i === 48) && lid.rotation.z < 1.35) order.fail('A lid stayed closed');
    if (i === 17 && pile.getObjectByName('Delivery lid 1')!.rotation.z > .01) order.fail('Opened through a crate');
    pictures.push(await lab.screenNow(`opening-${String(i).padStart(2, '0')}`));
  }
  if (unpacking || order.stack().visible || order.blocked() || deliveryWanted() || deliveryNoticeShown()) {
    order.fail('Stale collection');
  }
  stageCamera(null, true);
  await lab.reduceMotion(true);
  await lab.step(6);
  pictures.push(await lab.screen('delivery-collected'));
}

/** Each order collected by E as it comes, the second only once it's due and never at the shop. */
async function collectEach(order: Order): Promise<boolean> {
  const { lab, counter, crates, profile } = order;
  const visible = () => order.stack().visible;
  holdShopClock(counter + DELIVERY_MS);
  await lab.step(8);
  order.checkDrop();
  if (ordersOf(profile).trestle === 0) order.fail('Missing cases or automatic pickup');
  await lab.step(45);
  pictures.push(await lab.screen('furniture-crates'));
  await lab.step(2, () => ({ aim: order.cases() }));
  await order.pressE(5, order.cases());
  if (order.saved().furnitureOrders?.trestle !== 0 || visible() || order.blocked() || !crates.away?.()) {
    const near = villageReport().near;
    order.fail(`E at the delivery failed to put away the crates and grant the order (near: ${near}, a seat `
      + `taking E: ${G.player.sitting.takesKey})`);
    return false;
  }
  if (ordersOf(profile).beacon === 0) order.fail('The second order was granted early');
  await goOut(lab);
  await goInto(lab, 'merchant');
  holdShopClock(counter + DELIVERY_MS + SECOND_LATER);
  await lab.step(6);
  const shop = builtRoom('merchant').group;
  if (!crates.away?.() || visible() || order.blocked() || !shop.getObjectByName('Shop packing crates')?.visible) {
    order.fail('Ready order changed Odo’s stock or offered pickup at the shop');
  }
  await goInto(lab, 'home');
  order.checkDrop();
  await standAt(lab, ...crates.stand, -Math.PI / 2);
  if (!visible() || crates.away?.()) order.fail('Second order missing on return');
  await lab.step(2, () => ({ aim: order.cases() }));
  await order.pressE(4, order.cases());
  if (ordersOf(profile).beacon !== 0 || visible()) order.fail('Second delivery not collected');
  return true;
}

/** the pieces the showcase owns, to fill Arrange Home's shelves past a page */
const SHOWCASE = ['tideGlobe', 'kettle', 'oven', 'weaponCase', 'sofa', 'pantry'] as const;
/** the beds the tour owns, to swap into the loft */
const BEDS = ['briarBed', 'vesperBed', 'willowBed', 'moonBed'] as const;

/** Every piece in `ids` owned. */
function own(order: Order, ids: readonly Design[]): void {
  const owned = Object.fromEntries(ids.map((id) => [id, 0]));
  order.profile.furnitureOrders = { ...order.profile.furnitureOrders, ...owned };
}

/** Arrange Home's stored and placed shelves: four or two cards each with its photo and price, paged each way. */
async function shelves(order: Order): Promise<void> {
  const { lab } = order;
  for (const tab of ['stored', 'placed']) {
    if (tab === 'placed') await order.click(action(tab));
    const cards = [...document.querySelectorAll('.ar-piece:not(.hidden)')];
    const ready = () => cards.every((card) => card.querySelector('img')?.naturalWidth
      && card.querySelector('.ar-cost')?.textContent);
    for (let i = 0; i < 80 && !ready(); i++) {
      await lab.step(2);
      await window.__labClock.realFrame();
    }
    if ((cards.length !== 4 && cards.length !== 2) || !ready()) {
      order.fail(`Missing ${tab} photos or prices ${cards.length}`);
    }
    pictures.push(await lab.screen(`shelf-${tab}`));
    await order.click(action('next'));
    if (!cards.every((card) => card.classList.contains('hidden'))) order.fail('Furniture page did not advance');
    await order.click(action('previous'));
  }
  await order.click(action('stored'));
}

/** Whether the screen is wider than tall: there each finish chosen and the placed piece are pictured too. */
const landscape = (): boolean => innerWidth > innerHeight;

/** A point of the world as css px on the screen. */
function onScreen(at: Vec3): { x: number; y: number } {
  const p = at.clone().project(G.camera);
  return { x: (1 + p.x) * innerWidth / 2, y: (1 - p.y) * innerHeight / 2 };
}

/** A canary for the showcase: Arrange Home's shelves' cards hidden every frame, put back as they were found. */
export const SHELVES_EMPTIED: PartCanary = {
  name: 'photos or prices',
  what: 'Arrange Home\'s shelf cards hidden',
  plant(lab) {
    const hidden = new Set<Element>();
    const takeOut = everyFrame(lab, () => {
      for (const card of document.querySelectorAll('.ar-piece:not(.hidden)')) {
        card.classList.add('hidden');
        hidden.add(card);
      }
    });
    return () => {
      takeOut();
      for (const card of hidden) card.classList.remove('hidden');
    };
  },
};

/** The loft shown, the bed picked, then swapped for each of the four, undone and done again. */
async function loftTour(order: Order): Promise<void> {
  const { lab } = order;
  await lab.tap({ x: innerWidth * .5, y: innerHeight * .48 });
  await lab.step(3);
  if (el(action('loft')).textContent !== 'Loft') await lab.tap({ x: innerWidth * .43, y: innerHeight * .4 });
  await lab.step(3);
  await lab.clickOn(el(action('loft')));
  const whole = { x: 0, y: 0, width: innerWidth, height: innerHeight };
  for (let i = 0; i < 18; i++) {
    await lab.step(3);
    pictures.push(await lab.screenNow(`loft-tour-${String(i).padStart(2, '0')}`, [], whole));
  }
  await lab.tap(onScreen(new Vec3(3.415, HOME_LOFT.top + .55, -3)));
  await lab.step(4);
  for (const id of BEDS) {
    await order.click(action('more'));
    if (!el(action(id)).textContent?.startsWith('Swap for')) {
      throw new Error(`No bed selected ${el('.ar-name').textContent}`);
    }
    pictures.push(await lab.screen(`swap-${id}`));
    await order.click(action(id));
    if (!furnitureNode(id).visible || furnitureNode('bed').visible) throw new Error('Bed swap failed');
    pictures.push(await lab.screen(`loft-${id}`));
  }
  await order.click(action('undo'));
  if (!furnitureNode('willowBed').visible) order.fail('Could not undo the bed swap');
  await order.click(action('more'));
  await order.click(action('options'));
  await order.click(action('redo'));
}

/** The trestle placed by a tap, its tabletop and every finish changed, the room saved and checked as saved. */
async function arrange(order: Order, way: OrderWay): Promise<void> {
  const { lab } = order;
  await goOut(lab);
  await goInto(lab, 'home');
  if (way.showcase) own(order, SHOWCASE);
  if (way.tour) own(order, BEDS);
  await lab.press('KeyH');
  await lab.step(8);
  await order.click(action('more'));
  if (!el(action('wing')).classList.contains('hidden')) order.fail('Offered an unowned chair');
  if (way.film) pictures.push(await lab.screen('collected-furniture'));
  if (way.showcase) await shelves(order);
  await order.click(action('trestle'));
  await lab.tap(onScreen(TRESTLE_AT));
  await lab.step(4);
  if (way.film) pictures.push(await lab.screen('placed-furniture'));
  if (!furnitureNode('trestle').visible) {
    order.fail(`Could not place the delivery: ${el('#arrange [role=status]').textContent}`);
    return;
  }
  await order.click(action('more'));
  await order.click(action('top'));
  await order.click(action('top'));
  if (way.tour) pictures.push(await lab.screen('tour-furnish'));
  await order.click(action('finish'));
  if (way.tour) pictures.push(await lab.screen('tour-finishes'));
  for (const key of ['floor', 'walls', 'stairs', 'light', 'colour'] as const) {
    // (a surface opens its tray of samples, and the second is picked from it)
    await order.click(action(key));
    await order.click(`#arrange .ar-chip[aria-label="${FINISHES[key][1]}"]`);
    if (landscape()) pictures.push(await lab.screen(`choose-${key}`));
  }
  pictures.push(await lab.screen('furniture-finishes'));
  await order.click(action('more'));
  if (way.tour) await loftTour(order);
  await order.click(action('save'));
  const layout = furnitureOf(order.saved());
  if (way.tour && (!layout.moonBed?.loft || !layout.bed?.stored)) order.fail('Lost the replacement bed');
  const palette = layout.palette;
  if (layout.trestle?.top !== 2 || layout.trestle.z !== TRESTLE_AT.z || palette?.floor !== 1 || palette.stairs !== 1
    || palette.light !== 1 || palette.colour !== 1 || palette.walls !== 1) {
    const { top, z } = layout.trestle ?? {};
    order.fail(`Lost the tabletop (${top}), placement (z ${z}) or finishes (${JSON.stringify(palette)})`);
  }
  await lab.press('KeyH');
  await lab.step(6);
  pictures.push(await lab.screen('furniture-home'));
  if (!landscape()) return;
  stageCamera({ pos: new Vec3(2.8, 2.25, 10.18), look: new Vec3(1.25, .71, 7.25), fov: 30 }, true);
  await lab.step(8);
  pictures.push(await lab.screen('furniture-detail'));
  stageCamera(null, true);
}

/** The order played from Odo's list open, its way past the purchase as `way` asks. */
export async function playOrder(lab: Lab, found: Found, way: OrderWay = {}): Promise<void> {
  const order = new Order(lab, found);
  await checkStock(lab, found);
  reached('bought');
  if (!await buyTwo(order, !!way.film)) return;
  await lastSecond(order, !!way.film);
  if (way.directions) return directions(order);
  await goInto(lab, 'records');
  if (order.stack().visible || order.blocked() || !order.crates.away?.()) {
    order.fail('Cases before the five-minute deadline');
  }
  await standAt(lab, ...order.crates.stand, -Math.PI / 2);
  if (way.arrival) {
    await casesFall(order);
    return casesOpened(order);
  }
  if (!await collectEach(order)) return;
  await arrange(order, way);
}
