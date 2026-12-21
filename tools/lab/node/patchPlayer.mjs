// Two separate storage contexts on the actual player files. Only the SDK boundary is local. The
// launch code opens the ordinary name prompt, so no test hooks or developer build are necessary.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { OUT, REPO } from './paths.mjs';
import { StaticHost } from './staticHost.mjs';

const code = 'ROOM42';
const out = join(OUT, 'patch-player');

// Installed before the page, as the SDK would be. A join-time greeting may arrive too early.
function install({ id, code }) {
  const handlers = new Map();
  const room = {
    me: { id }, code, status: 'connected',
    on(name, fn) { if (!handlers.has(name)) handlers.set(name, new Set()); handlers.get(name).add(fn); },
    off(name, fn) { handlers.get(name)?.delete(fn); },
    send(value) {
      void window.forward('message', value).then(() => {
        if (Array.isArray(value) && value.some(m => m.to === '$fight' && m.data.t === 'inrun')) window.readySent = true;
      });
    },
    stream(value) {
      const packets = JSON.parse(new TextDecoder().decode(value));
      if (packets.some(m => m.to === '$fight' && m.ch === 'pl' && m.data.run === 1)) window.sentPlacement = true;
      void window.forward('stream', Array.from(value));
      return true;
    },
    invite: async () => ({ link: 'https://example.invalid/' + code, copied: false }),
    leave() { void window.forward('leave'); },
  };
  window.deliver = ({ name, args, players, host }) => {
    Object.assign(room, { players, host });
    if (name === 'stream') args[0] = Uint8Array.from(args[0]);
    if (name === 'message' && args[0].ch === 'w' && args[0].data.s) window.worldSeen = true;
    for (const fn of handlers.get(name) ?? []) fn(...args);
  };
  async function connect(kind, data) {
    Object.assign(room, await window.forward(kind, data));
    return room;
  }
  window.patch = {
    getLaunch: async () => ({ room: id === 'host' ? 'OTHER1' : code }),
    rooms: { create: opts => connect('create', opts.max), join: code => connect('join', code) },
  };
}

export async function checkPlayer() {
  const server = (await import('../../../server/patch/dist/server/room.js')).default;
  const browser = await launchBrowser();
  const site = new StaticHost('/release/');
  const errors = [], pages = new Map(), updates = new Set();
  // The engine draws the controls. Their DOM mirrors are off screen in the production build.
  const press = (page, selector) => page.locator(selector).evaluate(button => button.click());
  const room = {
    code, host: 'host', memory: {}, players: [],
    send(value, { to } = {}) { notify('message', [value, null, Date.now()], to); },
    stream(bytes, { from, to }) {
      updates.add(from);
      notify('stream', [Array.from(bytes), from], to);
    },
  };
  function notify(name, args, to) {
    for (const [id, page] of pages) if (!to || id === to) {
      void page.evaluate(data => window.deliver(data), { name, args, players: room.players, host: room.host })
        .catch(error => { if (!page.isClosed()) errors.push(error.message); });
    }
  }
  try {
    mkdirSync(out, { recursive: true });
    site.serve(join(REPO, 'server/patch/dist'));
    site.mount('web/', join(REPO, 'dist'));
    const url = await site.start();
    const open = async id => {
      const web = id === 'web';
      const touch = id === 'guest';
      const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, isMobile: touch, hasTouch: touch });
      await context.addCookies([{ name: 'last-stand-class', value: 'mage', url }]);
      const page = await context.newPage();
      page.setDefaultTimeout(12000);
      page.on('pageerror', error => errors.push(error.message));
      page.on('websocket', ws => errors.push(ws.url()));
      page.on('response', r => { if (!web && r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
      await context.route('**/*', route => {
        const target = route.request().url();
        if (target.startsWith(url) || (web && /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(target))) return route.continue();
        if (!web) errors.push(target);
        return route.abort();
      });
      if (!web) {
        await page.exposeFunction('forward', (kind, data) => {
          const me = { id };
          if (kind === 'create' || kind === 'join') {
            assert.equal(data, kind === 'create' ? 4 : code);
            room.players.push(me);
            notify('join', [me]);
            pages.set(id, page);
            server.join(room, me);
            return { players: room.players, host: room.host };
          }
          if (kind === 'leave') {
            pages.delete(id);
            room.players = room.players.filter(p => p.id !== id);
            if (id === room.host) room.host = room.players[0]?.id;
            server.leave(room, me);
            notify('leave', [me]);
            if (room.host) notify('host', [room.host]);
          } else if (kind === 'message') server.message(room, me, data);
          else server.stream(room, me, Uint8Array.from(data));
        });
        await page.addInitScript(install, { id, code });
      }
      await page.goto(url + (web ? 'web/play.html?net=local&room=OTHER1' : '?server=wss://relay.invalid&room=WRONG1'),
        { waitUntil: 'domcontentloaded', timeout: 20000 });
      await page.locator('body.loaded #coop-tag').waitFor({ timeout: 45000 });
      assert.equal(await page.inputValue('#coop-code'), id === 'guest' ? code : 'OTHER1');
      if (web) await press(page, '.coop-tab-create');
      await page.fill('#coop-tag', id === 'guest' ? 'Rowan' : 'Willow');
      await page.waitForSelector('#btn-coop-host:enabled');
      if (!web && id === 'guest') assert.equal(await page.locator('.coop-quick, [data-ai], .coop-who-kind').count(), 0);
      assert.equal(await page.locator('#coop-room-server').count(), web ? 1 : 0);
      if (!web) {
        assert.equal(context.serviceWorkers().length, 0);
        const fonts = await page.evaluate(async () => Promise.all(['700 1em Cinzel', '400 1em "Alegreya Sans"']
          .map(async font => (await document.fonts.load(font)).length)));
        assert(fonts.every(n => n > 0), 'Missing packaged typefaces');
      }
      console.log(id + ' reached room creation');
      return page;
    };
    const shot = async (page, name) => {
      await page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
      await page.screenshot({ path: join(out, name + '.png') });
    };
    const layouts = async (page, sizes) => {
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        await shot(page, `patch-${width}x${height}`);
      }
      await page.setViewportSize({ width: 1280, height: 800 });
    };
    const web = await open('web');
    await shot(web, 'web');
    await web.context().close();
    const host = await open('host');
    await shot(host, 'patch');
    await layouts(host, [[1024, 700], [1920, 1080]]);
    await press(host, '#btn-coop-host');
    await host.waitForSelector('#btn-coop-copy:enabled');
    assert.equal(await host.innerText('.coop-room .coop-code'), code);
    await press(host, '#btn-coop-copy');
    await host.waitForFunction(() => document.querySelector('.coop-link input')?.value.endsWith('/ROOM42'));
    const guest = await open('guest');
    await layouts(guest, [[1180, 820], [820, 1180], [384, 832], [360, 740], [844, 390]]);
    await press(guest, '.coop-join button');
    await host.waitForSelector('.coop-card-name:text("Rowan")', { state: 'attached' });
    await guest.waitForSelector('.coop-card-name:text("Willow")', { state: 'attached' });
    await shot(host, 'party');
    assert.deepEqual([...updates].sort(), ['guest', 'host']);
    room.host = 'guest';
    notify('host', ['guest']);
    await guest.waitForSelector('#btn-coop-copy:enabled');
    await host.waitForSelector('#btn-coop-copy', { state: 'detached' });
    assert.equal(await guest.locator('.coop-card-name').count(), 2);
    // Ask for the portal party at the wire boundary. The new host must send the server its actual
    // fight command, not let the leader's page simulate it. Hold ticks until both pages report in.
    server.message(room, { id: 'host' }, [{ ch: 'ctl', to: 'guest',
      data: { t: 'depart?', party: ['host', 'guest'], biome: 'crypt', wave: 1 } }]);
    await Promise.all([host, guest].map(p => p.waitForFunction(() => window.readySent, null, { timeout: 24000 })));
    const { waiting } = room.memory.fight;
    assert(room.memory.running && waiting[0].ready && waiting[1].ready);
    for (const row of Object.values(waiting)) assert.notEqual(row.placed?.[3], 1, 'combat started before the server');
    console.log('Both pages entered the Crypt and are waiting for the server');
    for (let i = 0; i < 300 && !room.memory.fight?.loaded; i++) await server.tick(room);
    assert(room.memory.fight?.loaded);
    for (let i = 0; i < 12; i++) await server.tick(room);
    await Promise.all([host, guest].map(p => p.waitForFunction(() => window.worldSeen)));
    await host.waitForFunction(() => window.sentPlacement);
    await guest.waitForFunction(() => window.sentPlacement);
    // Loss must tear down a running room instead of handing combat over to the browser.
    notify('close', [{ code: 'lost' }], 'guest');
    await guest.waitForSelector('#coop-bar.hidden', { state: 'attached' });
    notify('message', [{ ch: 'ctl', data: { t: 'restart-required' } }, null, Date.now()], 'host');
    await host.waitForSelector('#coop-bar.hidden', { state: 'attached' });
    assert.deepEqual(errors, []);
    console.log('Invite, player updates, host transfer, server fight and lost room passed. Pictures in ' + out);
    return 0;
  } catch (error) {
    console.error(errors.slice(0, 5));
    throw error;
  } finally {
    await browser.close();
    await site.close();
  }
}
