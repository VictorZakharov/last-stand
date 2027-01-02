// A browser with no room, end to end over the game's own modules: a slot moved, a cloud save come down, a slot erased,
// while a hero's save is refused. Nothing a player did may be written over, nor an older copy sent up over a newer one.
// The browser's storage and the cloud are in memory; a write is refused, as Chrome refuses it, only where it would
// grow the storage past its room.
// And a sync the service refuses part of, or that is cut off part way: the rest still syncs, and what came down is played.
// And a choice between two copies of a hero whose upload fails: made again, neither copy is lost nor kept twice.
// And a cloud save whose heroes were deleted: it holds none, so it never comes down over a device's own.
// And a setting changed with no hero saved after it: it goes up by itself, and one cleared elsewhere is cleared here.
import { afterEach, mock, test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync, gzipSync } from 'node:zlib';
import { runnerImport } from 'vite';

type Page = typeof import('./fullBrowserPage');
type Entries = Record<string, string>;
interface Part { version: number; value: Entries; device: string }

const MAGE = 'last-stand.profile.mage.v1';
const disk = new Map<string, string>();
const jar = new Map<string, string>();
let room = Infinity;
let parts: Record<string, Part> = {};
/** how the service fails a call for a part, where a test has it fail (`cut`: no answer comes) */
let fails: (method: string, part: string) => number | 'cut' | null = () => null;
/** whether a write is taken but its answer never comes */
let unheard = false;

const held = (): number => [...disk].reduce((sum, [key, value]) => sum + key.length + value.length, 0);

/** The page's globals the modules read, over `disk` and `jar`. */
function browser(): void {
  const storage = {
    getItem: (key: string) => disk.get(key) ?? null,
    removeItem: (key: string) => { disk.delete(key); },
    setItem(key: string, value: string) {
      const before = disk.has(key) ? key.length + disk.get(key)!.length : 0;
      const grown = key.length + String(value).length - before;
      if (grown > 0 && held() + grown > room) throw new DOMException('full', 'QuotaExceededError');
      disk.set(key, String(value));
    },
  };
  const document = {
    get cookie() { return [...jar].map(([name, value]) => `${name}=${value}`).join('; '); },
    set cookie(text: string) {
      const [pair] = text.split(';');
      const [name, value] = pair.split('=');
      if (/max-age=0/.test(text)) jar.delete(name);
      else jar.set(name, value);
    },
    addEventListener() { /* nothing is hidden or shown here */ },
    visibilityState: 'visible',
  };
  Object.assign(globalThis, {
    localStorage: storage, document, window: globalThis, matchMedia: () => ({ matches: false }),
    location: new URL('https://last-stand.cc/play'), history: { replaceState() { /* no address to keep */ } },
    addEventListener() { /* no events */ }, dispatchEvent: () => true,
    StorageEvent: class { constructor(_type: string, told: object) { Object.assign(this, told); } },
  });
}

/** The saves service's answers, over `parts`. */
async function service(url: string, asked: RequestInit = {}): Promise<Response> {
  const path = new URL(url).pathname;
  const name = /\/save\/(.+)$/.exec(path)?.[1];
  const headers = asked.headers as Record<string, string>;
  const failure = name ? fails(asked.method ?? 'GET', name) : null;
  if (failure === 'cut') throw new TypeError('Failed to fetch');
  if (failure) return new Response('a save takes 65536 bytes at most', { status: failure });
  if (asked.method === 'PUT') {
    const version = parts[name!]?.version ?? 0;
    if (Number(headers['x-save-base']) !== version) return Response.json({ version }, { status: 409 });
    const value = JSON.parse(gunzipSync(Buffer.from(asked.body as ArrayBuffer)).toString()) as Entries;
    parts[name!] = { version: version + 1, value, device: 'here' };
    if (unheard) throw new TypeError('Failed to fetch');
    return Response.json({ version: version + 1 });
  }
  if (name) {
    const part = parts[name];
    return new Response(gzipSync(JSON.stringify(part.value)), {
      headers: { 'x-save-version': `${part.version}`, 'x-save-device': part.device, 'x-save-updated': '1' },
    });
  }
  if (path.endsWith('/save')) {
    const listed = Object.entries(parts).map(([part, { version }]) => [part, { version }]);
    return Response.json({ parts: Object.fromEntries(listed) });
  }
  return Response.json({ id: 'a', passkeys: [], google: false });
}

/** The game's modules opened afresh over this browser, its mage saved, the browser then as full as `spare` leaves it. */
async function open({ linked = false, spare = 0 } = {}) {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval'] });
  disk.clear();
  jar.clear();
  room = Infinity;
  parts = {};
  fails = () => null;
  unheard = false;
  browser();
  mock.method(globalThis, 'fetch', service);
  if (linked) {
    disk.set('last-stand.cloud.v1', JSON.stringify({ token: 't', accountId: 'a', linked, base: {}, lastSync: 0 }));
  }
  const { module: page } = await runnerImport<Page>('./src/loot/fullBrowserPage.ts', { configFile: false, logLevel: 'error' });
  const asked: number[] = [];
  const reloaded: string[][] = [];
  const mage = page.loadProfile('mage');
  page.saveProfile(mage);
  if (linked) {
    page.initCloud({
      reloaded: (classes) => reloaded.push(classes), canApply: () => true, changed() { /* unshown */ },
      conflicted: (conflicts) => asked.push(conflicts.length), loaded: Promise.resolve(),
    });
    await page.syncNow();
  }
  room = held() + spare;
  return { page, mage, asked, reloaded };
}

afterEach(() => { mock.timers.reset(); mock.restoreAll(); });

const carried = (text: string | undefined): number => (text ? JSON.parse(text).inventory.length : -1);
const rings = (page: Page, count: number) =>
  Array.from({ length: count }, () => page.makeItem({ slot: 'ring', rarity: 'legendary', ilvl: 30, cls: page.CLASSES.mage }));

const keyOf = (hero: string): string => `last-stand.profile.${hero}.v1`;

/** Another device's hero, the mage's save under his name, gone up. */
function heroElsewhere(hero: string): string {
  const save = parts['hero.mage'].value[MAGE].replaceAll('"mage"', `"${hero}"`);
  parts[`hero.${hero}`] = { version: 4, device: 'laptop', value: { [keyOf(hero)]: save } };
  return save;
}

/** Another device's fresh `hero`, gone up over what the cloud lists for him. */
function heroElsewhereFrom(page: Page, hero: string): void {
  const save = JSON.stringify(page.loadProfile(hero));
  parts[`hero.${hero}`] = { version: (parts[`hero.${hero}`]?.version ?? 0) + 1, device: 'laptop', value: { [keyOf(hero)]: save } };
}

/** Another device's mage with `count` more items, gone up. */
function elsewhere(page: Page, count: number): void {
  const { value, version } = parts['hero.mage'];
  const hero = JSON.parse(value[MAGE]);
  hero.inventory.push(...rings(page, count));
  hero.saved += 5;
  delete hero.sum;
  parts['hero.mage'] = { version: version + 1, value: { ...value, [MAGE]: JSON.stringify(hero) }, device: 'laptop' };
}

test('The Last Wagon changes existing stock once, across heroes and reloads but never slots', async () => {
  const { page, mage } = await open({ spare: Infinity });
  page.G.profile = mage;
  const ware = page.makeItem({ slot: 'ring', rarity: 'rare', ilvl: 1, cls: page.CLASSES.mage });
  mage.merchant = { stock: [ware], restockedAt: mage.records.runs };
  const common = () => page.makeItem({ slot: 'ring', rarity: 'common', ilvl: 1, cls: page.CLASSES.mage });
  mage.inventory = Array.from({ length: 6 }, common);
  assert.equal(page.hasWagonReward(), false);
  assert.equal(page.price(ware, mage), 5.625);
  assert.equal(page.fewestFor(mage, ware).length, 6);
  page.grantWagonReward();
  const saved = disk.get(MAGE);
  page.grantWagonReward();
  assert.equal(disk.get(MAGE), saved);
  const p = page.G.profile = page.loadProfile('mage');
  assert.equal(page.hasWagonReward(), true);
  assert.equal(page.price(ware, p), 4.7813);
  assert.equal(page.worth(ware), 4.5);
  const pay = page.fewestFor(p, ware);
  assert.equal(pay.length, 5);
  assert.equal(page.fillReason(p, ware), null);
  assert.equal(page.trade(p, ware.id, pay.slice(1)), false);
  assert.equal(page.offer(p, ware, pay).price, 4.7813);
  assert.equal(page.trade(p, ware.id, pay), true);
  assert.equal(page.trade(p, ware.id, pay), false);
  const other = page.G.profile = page.loadProfile('ranger');
  assert.equal(page.hasWagonReward(), true);
  assert.equal(page.designCredit(other, 'trestle'), 5.1);
  // Four first-level commons and one second-level common exactly cover the
  // reduced price. The delivered table must not buy six units of gear.
  other.inventory = [...Array.from({ length: 4 }, common),
    page.makeItem({ slot: 'ring', rarity: 'common', ilvl: 2, cls: page.CLASSES.ranger })];
  const used = other.inventory.map(it => it.id);
  assert.equal(page.orderFurniture(other, 'trestle', used.slice(1), 1, 0), false);
  assert.equal(page.orderFurniture(other, 'trestle', used, 1, 0), true);
  assert.deepEqual(page.collectDelivery(other, 400000).furniture, ['trestle']);
  const tradeIn = page.offer(other, ware, [page.homeKey('trestle')]);
  assert.equal(tradeIn.worth, 5.1);
  assert.equal(tradeIn.payment.change, 0);
  other.inventory = Array.from({ length: 10 }, common);
  const item = page.DECOR.candlesticks;
  assert.equal(page.askingTag(other, item), '◆ 8.5');
  const offered = page.offerFor(other, item.price).map(it => it.id);
  assert.equal(offered.length, 9);
  assert.equal(page.buyDecor(other, 'candlesticks', offered.slice(1), 2), false);
  assert.equal(page.buyDecor(other, 'candlesticks', offered, 2), true);
  page.setSaveSlot(2);
  page.G.profile = page.loadProfile('ranger');
  assert.equal(page.hasWagonReward(), false);
  assert.equal(page.price(ware, page.G.profile), 5.625);
  assert.equal(page.designCredit(page.G.profile, 'trestle'), 6);
  assert.equal(page.askingTag(page.G.profile, item), '5 magics');
});

test('Home courier follows paid receipts by deadline and never grants or spends anything', async () => {
  const { page, mage } = await open({ spare: Infinity });
  page.G.profile = mage;
  page.setShopClock(10);
  mage.inventory = rings(page, 3);
  const [table, first, second] = mage.inventory.map(it => it.id);
  assert.equal(page.orderFurniture(mage, 'trestle', [], 10, 0), false);
  assert.equal(page.buyDecor(mage, 'candlesticks', [], 10), false);
  assert.equal(page.nextHomeOrder(), null);
  assert.equal(page.orderFurniture(mage, 'trestle', [table], 10, 0), true);
  const furniture = page.nextHomeOrder()!;
  assert.equal(furniture.kind, 'furniture');
  assert.equal(furniture.scale, 1);
  assert.equal(furniture.at, 300010);
  const read = mock.method(localStorage, 'getItem');
  for (let frame = 0; frame < 120; frame++) assert.equal(page.nextHomeOrder(), furniture);
  assert.equal(read.mock.callCount(), 0);
  read.mock.restore();
  assert.equal(page.orderFurniture(mage, 'trestle', [first], 10, 0), false);
  assert.equal(page.buyDecor(mage, 'candlesticks', [first], 10), true);
  const one = page.nextHomeOrder()!;
  assert.equal(one.kind, 'curio');
  assert.equal(one.name, page.DECOR.candlesticks.name);
  assert.ok(one.scale < furniture.scale);
  assert.equal(one.at, 120010);
  page.setShopClock(11);
  assert.equal(page.buyDecor(mage, 'candlesticks', [second], 11), true);
  const paid = JSON.stringify(mage);
  page.finishHomeOrder(one);
  page.finishHomeOrder(one);
  const two = page.nextHomeOrder()!;
  assert.notEqual(two.key, one.key);
  assert.equal(two.at, one.at + 1);
  assert.equal(JSON.stringify(mage), paid);
  assert.deepEqual(page.collectDelivery(mage, one.at - 1), { furniture: [], curios: [] });
  page.setShopClock(two.at);
  assert.deepEqual(page.nextHomeOrder(), furniture);
  assert.deepEqual(page.collectDelivery(mage, two.at).curios, ['candlesticks', 'candlesticks']);
  page.setShopClock(furniture.at);
  assert.equal(page.nextHomeOrder(), null);
  assert.deepEqual(page.collectDelivery(mage, furniture.at).furniture, ['trestle']);
  assert.deepEqual(page.collectDelivery(mage, furniture.at), { furniture: [], curios: [] });
});

test('Home courier handoff survives reload and hero changes but never crosses save slots', async () => {
  const { page, mage } = await open({ spare: Infinity });
  page.G.profile = mage;
  page.setShopClock(25);
  mage.inventory = rings(page, 1);
  assert.equal(page.buyDecor(mage, 'candlesticks', [mage.inventory[0].id], 25), true);
  const first = page.nextHomeOrder()!;
  page.G.profile = page.loadProfile('ranger');
  assert.deepEqual(page.nextHomeOrder(), first);
  page.finishHomeOrder(first);
  assert.equal(page.nextHomeOrder(), null);

  // A second page reads the same browser storage, with fresh module state.
  const { module: again } = await runnerImport<Page>('./src/loot/fullBrowserPage.ts', {
    configFile: false, logLevel: 'error',
  });
  again.setShopClock(25);
  again.G.profile = again.loadProfile('mage');
  assert.equal(again.nextHomeOrder(), null);
  again.setSaveSlot(2);
  const other = again.G.profile = again.loadProfile('mage');
  assert.equal(again.nextHomeOrder(), null);
  other.inventory = rings(again, 1);
  assert.equal(again.buyDecor(other, 'candlesticks', [other.inventory[0].id], 25), true);
  again.finishHomeOrder(first);
  const second = again.nextHomeOrder()!;
  assert.notEqual(second.key, first.key);
  assert.equal(second.slot, 2);
  assert.equal(second.at, first.at);
  again.setShopClock(second.at + 1);
  assert.equal(again.nextHomeOrder(), null);
  assert.deepEqual(again.collectDelivery(other, second.at).curios, ['candlesticks']);
  again.setSaveSlot(1);
  const ranger = again.G.profile = again.loadProfile('ranger');
  assert.deepEqual(again.collectDelivery(ranger, first.at).curios, ['candlesticks']);
  again.G.profile = again.loadProfile('mage');
  assert.deepEqual(again.collectDelivery(again.G.profile, first.at).curios, []);
});

test('Home courier keeps an early handoff on this page if the browser refuses the marker', async () => {
  const { page, mage } = await open({ spare: Infinity });
  page.G.profile = mage;
  page.setShopClock(30);
  mage.inventory = rings(page, 1);
  assert.equal(page.orderFurniture(mage, 'trestle', [mage.inventory[0].id], 30, 0), true);
  const order = page.nextHomeOrder()!;
  room = held();
  const save = disk.get(MAGE);
  page.finishHomeOrder(order);
  assert.equal(held(), room);
  assert.equal(disk.get(MAGE), save);
  assert.equal(page.nextHomeOrder(), null);
  assert.equal(page.anyUnstored(), false);
  room = Infinity;
  page.setShopClock(order.at);
  assert.deepEqual(page.collectDelivery(mage, order.at).furniture, ['trestle']);
});

test('slots are not moved while a hero waits to be stored: he is kept as he stands', async () => {
  const { page, mage } = await open();
  const before = mage.inventory.length;
  page.bankItems(mage, rings(page, 6));
  assert.equal(page.anyUnstored(), true);
  assert.throws(() => page.rearrangeSlots(page.uploadOrder(1)), /no room for your heroes/);
  assert.equal(page.loadProfile('mage').inventory.length, before + 6);
});

test('slots are moved once he is stored, the way he stands', async () => {
  const { page, mage } = await open();
  const before = mage.inventory.length;
  page.bankItems(mage, rings(page, 6));
  room = Infinity;
  page.rearrangeSlots([0, 1, 2]);
  assert.equal(page.anyUnstored(), false);
  assert.equal(page.peekProfile('mage', 2)!.inventory.length, before + 6);
  assert.equal(page.slotEmpty(1), true);
});

test('a browser with hardly any room still moves its slots', async () => {
  const { page, mage } = await open({ spare: 60 });
  page.rearrangeSlots([0, 1, 2]);
  assert.equal(page.peekProfile('mage', 2)!.inventory.length, mage.inventory.length);
  assert.equal(page.slotEmpty(1), true);
});

test('one with none keeps every slot as it was (a second slot\'s names are longer than the first\'s)', async () => {
  const { page } = await open();
  const before = disk.get(MAGE);
  assert.throws(() => page.rearrangeSlots([0, 1, 2]), /as they were/);
  assert.equal(disk.get(MAGE), before);
  assert.equal(page.slotEmpty(2), true);
});

test('a cloud save this browser has no room for is not called synced, so the old copy never goes up over it', async () => {
  const { page } = await open({ linked: true });
  elsewhere(page, 12);
  const there = carried(parts['hero.mage'].value[MAGE]);
  await page.syncNow();
  assert.equal(page.cloudStatus().status, 'error');
  await page.syncNow();
  assert.equal(carried(parts['hero.mage'].value[MAGE]), there);
  room = Infinity;
  await page.syncNow();
  assert.equal(carried(disk.get(MAGE)), there);
  assert.equal(page.cloudStatus().status, 'synced');
});

test('a hero this browser never had, and has no room for, is not emptied in the cloud', async () => {
  const { page } = await open({ linked: true });
  const ranger = parts['hero.mage'].value[MAGE].replaceAll('"mage"', '"ranger"');
  parts['hero.ranger'] = { version: 4, device: 'laptop', value: { 'last-stand.profile.ranger.v1': ranger } };
  await page.syncNow();
  await page.syncNow();
  assert.equal(parts['hero.ranger'].version, 4);
  assert.equal(parts['hero.ranger'].value['last-stand.profile.ranger.v1'], ranger);
});

test('a hero waiting here is not written over by another device: the player is asked once he is stored', async () => {
  const { page, mage, asked } = await open({ linked: true });
  const before = mage.inventory.length;
  page.bankItems(mage, rings(page, 6));
  elsewhere(page, 2);
  await page.syncNow();
  assert.equal(page.loadProfile('mage').inventory.length, before + 6);
  assert.equal(page.cloudCredit('mage'), undefined);
  room = Infinity;
  assert.equal(page.storeRefused(), true);
  await page.syncNow();
  assert.deepEqual(asked, [1]);
  assert.equal(page.loadProfile('mage').inventory.length, before + 6);
});

test('a choice between two copies waits where this browser has no room for the one kept', async () => {
  const { page, mage } = await open({ linked: true, spare: 0 });
  room = Infinity;
  page.bankItems(mage, rings(page, 3));
  elsewhere(page, 12);
  await page.syncNow();
  const [conflict] = page.pendingConflicts();
  const here = carried(disk.get(MAGE));
  room = held();
  await assert.rejects(page.resolve(conflict, 'cloud'), /choose again/);
  assert.equal(carried(disk.get(MAGE)), here);
  assert.equal(page.slotEmpty(2), true);
  assert.equal(page.pendingConflicts().length, 1);
});

test('a slot whose only hero waits is not empty, and erased, neither he nor what he was owed comes back', async () => {
  const { page } = await open();
  page.setSaveSlot(2);
  room = held();
  const second = page.loadProfile('mage');
  assert.equal(page.saveProfile(second), false);
  assert.equal(page.slotEmpty(2), false);
  page.oweBank({ id: 'run', hero: 'mage', slot: 2, biome: 'crypt', wave: 5, items: rings(page, 1) });
  page.eraseProfiles(2);
  assert.equal(page.slotEmpty(2), true);
  assert.deepEqual(page.owedTo('mage', 2), []);
});

test('a hero the service refuses keeps none of the others back: they go up and come down', async () => {
  const { page, mage, reloaded } = await open({ linked: true });
  room = Infinity;
  fails = (method, part) => (method === 'PUT' && part === 'hero.mage' ? 413 : null);
  const there = carried(parts['hero.mage'].value[MAGE]);
  page.bankItems(mage, rings(page, 6));
  page.saveProfile(page.loadProfile('ranger'));
  const warrior = heroElsewhere('warrior');
  await page.syncNow();
  assert.ok(parts['hero.ranger'], 'the ranger played here goes up');
  assert.equal(disk.get(keyOf('warrior')), warrior, 'the warrior played elsewhere comes down');
  assert.deepEqual(reloaded, [['warrior']]);
  // (and the refused one is said, kept as he stands, and tried again)
  assert.equal(carried(parts['hero.mage'].value[MAGE]), there);
  assert.deepEqual(page.cloudStatus(), { ...page.cloudStatus(), status: 'error',
    message: 'the Mage could not sync (a save takes 65536 bytes at most)' });
  fails = () => null;
  await page.syncNow();
  assert.equal(carried(parts['hero.mage'].value[MAGE]), there + 6);
  assert.equal(page.cloudStatus().status, 'synced');
});

test('a hero changed on both sides is asked about though the service refuses another', async () => {
  const { page, asked } = await open({ linked: true });
  room = Infinity;
  page.saveProfile(page.loadProfile('ranger'));
  fails = (method, part) => (method === 'PUT' && part === 'hero.ranger' ? 413 : null);
  const here = page.loadProfile('mage');
  page.bankItems(here, rings(page, 3));
  elsewhere(page, 12);
  await page.syncNow();
  assert.deepEqual(asked, [1]);
  assert.equal(page.cloudStatus().status, 'error');
});

test('a hero come down is played though the sync is cut off after him, so no old copy goes up over him', async () => {
  const { page, reloaded } = await open({ linked: true });
  room = Infinity;
  elsewhere(page, 12);
  const there = carried(parts['hero.mage'].value[MAGE]);
  heroElsewhere('ranger');
  fails = (_method, part) => (part === 'hero.ranger' ? 'cut' : null);
  await page.syncNow();
  assert.equal(carried(disk.get(MAGE)), there);
  assert.deepEqual(reloaded, [['mage']]);
  assert.equal(page.cloudStatus().status, 'offline');
  fails = () => null;
  await page.syncNow();
  assert.deepEqual(reloaded, [['mage'], ['ranger']]);
  assert.equal(page.cloudStatus().status, 'synced');
});

test('a service that is down is asked no more in that sync', async () => {
  const { page } = await open({ linked: true });
  room = Infinity;
  for (const hero of ['ranger', 'warrior']) heroElsewhere(hero);
  let calls = 0;
  fails = (_method, part) => { calls += 1; return part.startsWith('hero.') ? 503 : null; };
  await page.syncNow();
  assert.equal(calls, 1);
  assert.equal(page.cloudStatus().status, 'error');
});

/** A mage changed both here (3 items) and elsewhere (12) since they last agreed: the player asked which to keep. */
async function askedAboutMage() {
  const opened = await open({ linked: true });
  room = Infinity;
  opened.page.bankItems(opened.mage, rings(opened.page, 3));
  elsewhere(opened.page, 12);
  await opened.page.syncNow();
  return { ...opened, asks: () => opened.page.pendingConflicts()[0] };
}
/** How many items the mage of each slot carries, and the cloud's (-1: no mage). */
const mages = (): number[] => [
  ...[MAGE, 'last-stand.s2.profile.mage.v1', 'last-stand.s3.profile.mage.v1'].map((key) => carried(disk.get(key))),
  carried(parts['hero.mage'].value[MAGE]),
];

test('a choice made again after its upload failed takes one slot, not one a try', async () => {
  const { page, asks } = await askedAboutMage();
  assert.deepEqual(mages(), [3, -1, -1, 12]);
  fails = (method) => (method === 'PUT' ? 'cut' : null);
  for (let tries = 0; tries < 3; tries++) {
    assert.equal(page.slotForCopy(asks()), 2);
    await assert.rejects(page.resolve(asks(), 'here'), /could not be reached/);
    assert.deepEqual(mages(), [3, 12, -1, 12]);
  }
  fails = () => null;
  await page.resolve(asks(), 'here');
  assert.deepEqual(mages(), [3, 12, -1, 3]);
  assert.equal(page.pendingConflicts().length, 0);
});

test('the other copy chosen after a failed upload, both are kept all the same', async () => {
  const { page, asks } = await askedAboutMage();
  fails = (method) => (method === 'PUT' ? 'cut' : null);
  await assert.rejects(page.resolve(asks(), 'here'));
  fails = () => null;
  await page.resolve(asks(), 'cloud');
  assert.deepEqual(mages(), [12, 3, -1, 12]);
});

test('the other copy chosen after an upload that went up unheard: the copy it left in a slot stays', async () => {
  const { page, asks } = await askedAboutMage();
  unheard = true;
  await assert.rejects(page.resolve(asks(), 'here'));
  assert.deepEqual(mages(), [3, 12, -1, 3]);
  unheard = false;
  await assert.rejects(page.resolve(asks(), 'cloud'), /earlier choice went through after all.*slot 2/);
  assert.deepEqual(mages(), [3, 12, -1, 3]);
  assert.equal(page.pendingConflicts().length, 0);
});

test('a slot of the player\'s own is never taken for the copy not kept', async () => {
  const { page, asks } = await askedAboutMage();
  page.setSaveSlot(2);
  page.saveProfile(page.loadProfile('ranger'));
  page.setSaveSlot(1);
  assert.equal(page.slotForCopy(asks()), 3);
  await page.resolve(asks(), 'here');
  assert.deepEqual(mages(), [3, -1, 12, 3]);
});

test('the cloud\'s copy changed again before the choice went up: the player is asked about the new one', async () => {
  const { page, asks } = await askedAboutMage();
  elsewhere(page, 2);
  await assert.rejects(page.resolve(asks(), 'here'), /changed again on another device/);
  assert.deepEqual(mages(), [3, -1, -1, 14]);
  assert.equal(carried(asks().cloud[MAGE]), 14);
  await page.resolve(asks(), 'here');
  assert.deepEqual(mages(), [3, 14, -1, 3]);
});

test('a hero played on since the player was asked is kept as he stands now', async () => {
  const { page, mage, asks } = await askedAboutMage();
  const asked = asks();
  page.bankItems(mage, rings(page, 2));
  await page.resolve(asked, 'cloud');
  assert.deepEqual(mages(), [12, 5, -1, 12]);
});

test('a choice made as a sync runs is not asked about again', async () => {
  const { page, asks } = await askedAboutMage();
  const running = page.syncNow();
  await Promise.all([running, page.resolve(asks(), 'here')]);
  assert.equal(page.pendingConflicts().length, 0);
  assert.deepEqual(mages(), [3, 12, -1, 3]);
});

/** The cloud save's heroes deleted on this device (slot 1, erased and synced), then this browser signed in afresh as
 *  another device of the account, `heroes` its slot 1's. */
async function deletedThenSignedInElsewhere(heroes: string[]) {
  const opened = await open({ linked: true });
  const { page } = opened;
  room = Infinity;
  page.saveProfile(page.loadProfile('ranger'));
  page.saveClass('ranger');
  await page.syncNow();
  assert.deepEqual((await page.linkPlan()).cloudHeroes, ['mage', 'ranger']);
  page.setSaveSlot(2);
  page.eraseProfiles(1);
  await page.syncNow();
  assert.equal(page.cloudStatus().status, 'synced');
  page.setSaveSlot(1);
  for (const hero of heroes) page.saveProfile(page.loadProfile(hero));
  if (heroes.length) page.saveClass(heroes[0]);
  return opened;
}

test('a cloud save whose heroes were deleted holds none: the next device chooses what goes up', async () => {
  const { page } = await deletedThenSignedInElsewhere(['warrior']);
  assert.deepEqual((await page.linkPlan()).cloudHeroes, []);
});

test('the delete reaches a device that has the heroes still', async () => {
  const { page, reloaded } = await open({ linked: true });
  room = Infinity;
  const { version } = parts['hero.mage'];
  parts['hero.mage'] = { version: version + 1, value: {}, device: 'laptop' };
  await page.syncNow();
  assert.equal(page.slotEmpty(1), true);
  assert.deepEqual(reloaded, [['mage']]);
});

test('a hero played afresh after the delete is the only one it holds', async () => {
  const { page } = await deletedThenSignedInElsewhere([]);
  heroElsewhereFrom(page, 'warrior');
  assert.deepEqual((await page.linkPlan()).cloudHeroes, ['warrior']);
});

test('a save chosen for the emptied cloud goes up whole, and its own hero is the one played', async () => {
  const { page, asked } = await deletedThenSignedInElsewhere(['warrior']);
  const warrior = disk.get(keyOf('warrior'));
  await page.linkByUpload(1);
  assert.equal(page.cloudStatus().status, 'synced');
  assert.deepEqual(asked, []);
  assert.equal(disk.get(keyOf('warrior')), warrior);
  assert.equal(parts['hero.warrior'].value[keyOf('warrior')], warrior);
  assert.equal(page.savedClass(), 'warrior');
  await page.syncNow();
  assert.equal(parts.shared.value['last-stand-class'], 'warrior');
});

/** The page's own work let go on till `test` has held for a while (a sync asked for as another ran follows it). */
async function until(test: () => boolean): Promise<void> {
  for (let turn = 0, held = 0; turn < 5_000 && held < 50; turn++) {
    held = test() ? held + 1 : 0;
    await new Promise((done) => { setImmediate(done); });
  }
}

test('the class last played goes up with no hero saved after it, and no sync asked for', async () => {
  const { page } = await open({ linked: true });
  room = Infinity;
  // (the opening's own syncs over first, or they would carry the class up)
  mock.timers.tick(3_000);
  await until(() => page.cloudStatus().status === 'synced');
  page.saveClass('warrior');
  mock.timers.tick(3_000);
  const played = (): string | undefined => parts.shared?.value['last-stand-class'];
  await until(() => played() === 'warrior');
  assert.equal(played(), 'warrior');
});

test('a scene seen goes up with no hero saved after it, and no sync asked for; another slot\'s stays here', async () => {
  const { page } = await open({ linked: true });
  room = Infinity;
  mock.timers.tick(3_000);
  await until(() => page.cloudStatus().status === 'synced');
  const seen = (): string => `${parts.shared?.value['last-stand.biome-intros']} ${parts.shared?.value['last-stand.discovered']}`;
  page.seeIntro('forest');
  mock.timers.tick(3_000);
  await until(() => /forest/.test(seen()));
  page.discover('ruins');
  mock.timers.tick(3_000);
  await until(() => /ruins/.test(seen()));
  assert.match(seen(), /forest.*ruins/);
  const { version } = parts.shared;
  page.setSaveSlot(2);
  page.seeIntro('crypt');
  mock.timers.tick(3_000);
  await until(() => page.cloudStatus().status === 'synced');
  assert.equal(parts.shared.version, version);
});

test('a portrait or a colour cleared on another device is cleared here, and never sent back', async () => {
  const { page } = await open({ linked: true });
  room = Infinity;
  const names = ['last-stand.portrait.mage.v1', 'last-stand.colour.v1'];
  names.forEach((name) => disk.set(name, 'picked'));
  await page.syncNow();
  assert.equal(parts.shared.value[names[0]], 'picked');
  const { version, value } = parts.shared;
  const cleared = Object.fromEntries(Object.entries(value).filter(([name]) => !names.includes(name)));
  parts.shared = { version: version + 1, value: cleared, device: 'laptop' };
  await page.syncNow();
  await page.syncNow();
  for (const name of names) assert.equal(disk.has(name), false, name);
  assert.equal(parts.shared.version, version + 1);
});

test('a portrait picked here, which the cloud never had, stays as another setting comes down', async () => {
  const { page } = await open({ linked: true });
  room = Infinity;
  disk.set('last-stand.portrait.mage.v1', 'picked');
  const { version, value } = parts.shared ?? { version: 0, value: {} };
  parts.shared = { version: version + 1, value: { ...value, 'last-stand.name.v1': 'Vic' }, device: 'laptop' };
  await page.syncNow();
  assert.equal(disk.get('last-stand.portrait.mage.v1'), 'picked');
  assert.equal(disk.get('last-stand.name.v1'), 'Vic');
});
