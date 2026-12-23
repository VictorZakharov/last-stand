// A browser with no room, end to end over the game's own modules: a slot moved, a cloud save come down, a slot erased,
// while a hero's save is refused. Nothing a player did may be written over, nor an older copy sent up over a newer one.
// The browser's storage and the cloud are in memory; a write is refused, as Chrome refuses it, only where it would
// grow the storage past its room.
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
  if (asked.method === 'PUT') {
    const version = parts[name!]?.version ?? 0;
    if (Number(headers['x-save-base']) !== version) return Response.json({ version }, { status: 409 });
    const value = JSON.parse(gunzipSync(Buffer.from(asked.body as ArrayBuffer)).toString()) as Entries;
    parts[name!] = { version: version + 1, value, device: 'here' };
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
  browser();
  mock.method(globalThis, 'fetch', service);
  if (linked) {
    disk.set('last-stand.cloud.v1', JSON.stringify({ token: 't', accountId: 'a', linked, base: {}, lastSync: 0 }));
  }
  const { module: page } = await runnerImport<Page>('./src/loot/fullBrowserPage.ts', { configFile: false, logLevel: 'error' });
  const asked: number[] = [];
  const mage = page.loadProfile('mage');
  page.saveProfile(mage);
  if (linked) {
    page.initCloud({
      reloaded() { /* the hero is read again where a test needs him */ }, canApply: () => true, changed() { /* unshown */ },
      conflicted: (conflicts) => asked.push(conflicts.length), loaded: Promise.resolve(),
    });
    await page.syncNow();
  }
  room = held() + spare;
  return { page, mage, asked };
}

afterEach(() => { mock.timers.reset(); mock.restoreAll(); });

const carried = (text: string | undefined): number => (text ? JSON.parse(text).inventory.length : -1);
const rings = (page: Page, count: number) =>
  Array.from({ length: count }, () => page.makeItem({ slot: 'ring', rarity: 'legendary', ilvl: 30, cls: page.CLASSES.mage }));

/** Another device's mage with `count` more items, gone up. */
function elsewhere(page: Page, count: number): void {
  const { value, version } = parts['hero.mage'];
  const hero = JSON.parse(value[MAGE]);
  hero.inventory.push(...rings(page, count));
  hero.saved += 5;
  delete hero.sum;
  parts['hero.mage'] = { version: version + 1, value: { ...value, [MAGE]: JSON.stringify(hero) }, device: 'laptop' };
}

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
