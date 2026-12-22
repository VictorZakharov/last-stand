// lab patch --player: the Patch player's own files played by two pages at once, beside the web build. Its parts run
// two at a time, each in a browser and a room of its own (patchPages.mjs).
import assert from 'node:assert/strict';
import { checkBank } from './patchBanks.mjs';
import { PatchPages, PICTURES, press } from './patchPages.mjs';
import { checkParty, checkVersus } from './patchVersus.mjs';

/** Pictures of the page at each of `sizes`, and back to the desktop's. */
async function layouts(patch, page, sizes) {
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await patch.picture(page, `patch-${width}x${height}`);
  }
  await page.setViewportSize({ width: 1280, height: 800 });
}

/** The room itself: made, invited to, handed over, its fights begun, one lost, two at once, and the room lost. */
async function checkRoom(patch) {
  const { room } = patch;
  const web = await patch.openWeb();
  assert.equal(await web.locator('#coop-room-server').count(), 1);
  await patch.picture(web, 'web');
  await web.context().close();
  const host = await patch.open('host');
  assert.equal(await host.locator('#coop-room-server').count(), 0);
  assert.equal(host.context().serviceWorkers().length, 0);
  const fonts = await host.evaluate(() => Promise.all(['700 1em Cinzel', '400 1em "Alegreya Sans"']
    .map(async (font) => (await document.fonts.load(font)).length)));
  assert(fonts.every((faces) => faces > 0), 'Missing packaged typefaces');
  await patch.picture(host, 'patch');
  await layouts(patch, host, [[1024, 700], [1920, 1080]]);
  await patch.create();
  await press(host, '#btn-coop-copy');
  await host.waitForFunction(() => document.querySelector('.coop-link input')?.value.endsWith('/ROOM42'));
  const guest = await patch.open('guest');
  assert.equal(await guest.locator('.coop-quick, [data-ai], .coop-who-kind').count(), 0);
  await layouts(patch, guest, [[1180, 820], [820, 1180], [384, 832], [360, 740], [844, 390]]);
  await patch.join();
  await patch.picture(host, 'party');
  assert.deepEqual([...patch.streamed].sort(), ['guest', 'host']);
  patch.handRoomTo('guest');
  await guest.waitForSelector('#btn-coop-copy:enabled');
  await host.waitForSelector('#btn-coop-copy', { state: 'detached' });
  assert.equal(await guest.locator('.coop-card-name').count(), 2);

  const [first] = await patch.depart([{ biome: 'crypt', party: ['host', 'guest'] }]);
  patch.say('both pages fought in the Crypt on the room\'s server');
  // A fight lost on the server brings its group back to the village, the room kept.
  Object.assign(room.memory.fights[first], { buildId: 'an earlier upload', ticks: 0 });
  await patch.server.tick(room);
  assert.equal(room.memory.fights, undefined);
  for (const page of [host, guest]) {
    await page.waitForFunction(() => document.querySelector('#banner .b-title').textContent === 'Fight lost');
    assert.equal(await page.locator('#coop-bar.hidden').count(), 0);
  }
  const servers = await patch.depart([{ biome: 'crypt', party: ['host'] }, { biome: 'forest', party: ['guest'] }]);
  assert.notEqual(servers[0], servers[1]);
  patch.say('each page fought alone, in the Crypt and the Thornwood at once');
  // Losing the room must tear down a running fight instead of handing combat over to the browser.
  for (const id of ['guest', 'host']) {
    patch.notify('close', [{ code: 'lost' }], id);
    await patch.pages[id].waitForSelector('#coop-bar.hidden', { state: 'attached' });
  }
}

/** How many parts run at once: with four, eight games' pages starved each other and a page took over 20 s to open. */
const AT_ONCE = 2;
const PARTS = { bank: checkBank, party: checkParty, room: checkRoom, versus: checkVersus };

/** The part named by `only`, or all of them. */
export async function checkPlayer(only) {
  const names = only ? [only] : Object.keys(PARTS);
  const failures = [];
  const playOn = async () => {
    while (names.length) {
      const name = names.shift();
      await PatchPages.check(name, PARTS[name]).catch((reason) => failures.push(reason));
    }
  };
  await Promise.all(Array.from({ length: AT_ONCE }, playOn));
  for (const reason of failures.slice(1)) console.error(reason);
  if (failures.length) throw failures[0];
  console.log('Passed on a local stand-in for the SDK. Pictures in ' + PICTURES);
  return 0;
}
