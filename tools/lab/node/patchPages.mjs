// The Patch player's production pages in a room of their own, each in its own storage. Only the SDK boundary is
// local: the emitted server runs here on the SDK's part in memory, and what passes between is kept for the checks to
// read. The launch code opens the ordinary name prompt, so no test hooks or developer build are necessary.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser } from './browser.mjs';
import { OUT, REPO } from './paths.mjs';
import { StaticHost } from './staticHost.mjs';

const CODE = 'ROOM42';
/** Output directory for the Patch player’s screenshots. */
export const PICTURES = join(OUT, 'patch-player');
const NAMES = { host: 'Willow', guest: 'Rowan' };
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com\//;
const LOADED = { waitUntil: 'domcontentloaded', timeout: 20000 };
let lost = 0;

/** Installed before the page, as the SDK would be. A join-time greeting may arrive too early. */
function install({ id, code }) {
  const handlers = new Map();
  const room = {
    me: { id },
    code,
    status: 'connected',
    on(name, fn) {
      if (!handlers.has(name)) handlers.set(name, new Set());
      handlers.get(name).add(fn);
    },
    off(name, fn) { handlers.get(name)?.delete(fn); },
    send(value) {
      void window.forward('message', value).then(() => {
        const ready = Array.isArray(value) && value.find((packet) => packet.data.t === 'inrun');
        if (ready) window.readySent = ready.to;
      });
    },
    stream(value) {
      const packets = JSON.parse(new TextDecoder().decode(value));
      const placed = packets.find(({ to, ch, data }) => String(to).startsWith('$fight') && ch === 'pl'
        && data.run === 1);
      if (placed) window.sentPlacement = placed.to;
      void window.forward('stream', Array.from(value));
      return true;
    },
    invite: async () => ({ link: 'https://example.invalid/' + code, copied: false }),
    leave() { void window.forward('leave'); },
  };
  window.deliver = ({ name, args, players, host }) => {
    Object.assign(room, { players, host });
    if (name === 'stream') args[0] = Uint8Array.from(args[0]);
    if (name === 'message') {
      for (const packet of Array.isArray(args[0]) ? args[0] : [args[0]]) {
        if (packet.ch === 'w' && packet.data.s) window.worldSeen = '$fight' + (packet.by ? packet.by + 1 : '');
      }
    }
    for (const fn of handlers.get(name) ?? []) fn(...args);
  };
  async function connect(kind, data) {
    Object.assign(room, await window.forward(kind, data));
    return room;
  }
  window.patch = {
    player: { id },
    saves: {
      get: () => window.forward('saved'),
      async update(_key, change) {
        const value = change(await window.forward('saved'));
        if (value !== undefined) await window.forward('save', value);
      },
    },
    getLaunch: async () => ({ room: id === 'host' ? 'OTHER1' : code }),
    rooms: { create: (opts) => connect('create', opts.max), join: (asked) => connect('join', asked) },
  };
}

/** The engine draws the controls. Their DOM mirrors are off screen in the production build. */
export const press = (page, selector) => page.locator(selector).evaluate((button) => button.click());

/** Two players' pages, their room and its server. */
export class PatchPages {
  /** what the server told the pages, what it heard of them, their Patch accounts */
  told = [];
  heard = [];
  accounts = {};
  errors = [];
  /** who has sent a stream packet */
  streamed = new Set();
  pages = {};
  seated = new Map();
  site = new StaticHost('/release/');

  constructor(name) {
    this.name = name;
    this.room = {
      code: CODE,
      host: 'host',
      memory: {},
      players: [],
      send: (packet, { to } = {}) => {
        if (Array.isArray(packet)) this.told.push(...packet);
        else this.told.push(packet);
        this.notify('message', [packet, null, Date.now()], to);
      },
      stream: (bytes, { from, to }) => {
        this.streamed.add(from);
        this.notify('stream', [Array.from(bytes), from], to);
      },
    };
  }

  /** The check `play` on pages of its own, everything closed after it. */
  static async check(name, play) {
    const patch = new PatchPages(name);
    const began = Date.now();
    try {
      await patch.start();
      await play(patch);
      assert.deepEqual(patch.errors, []);
      patch.say(`passed in ${Math.round((Date.now() - began) / 1000)} s`);
    } catch (error) {
      console.error(name, patch.errors.slice(0, 5));
      await patch.pictureFailure();
      throw error;
    } finally {
      await patch.browser?.close();
      await patch.site.close();
    }
  }

  async start() {
    mkdirSync(PICTURES, { recursive: true });
    this.server = (await import(`../../../server/patch/dist/server/room.js?for=${this.name}`)).default;
    this.site.serve(join(REPO, 'server/patch/dist'));
    this.site.mount('web/', join(REPO, 'dist'));
    this.url = await this.site.start();
    this.browser = await launchBrowser();
  }

  say(line) { console.log(`${this.name}: ${line}`); }

  /** The room's process lost, and a new one on what the room had saved in `memory`. */
  async loseServer(memory) {
    this.told.length = 0;
    this.heard.length = 0;
    this.room.memory = structuredClone(memory);
    this.server = (await import(`../../../server/patch/dist/server/room.js?lost=${++lost}`)).default;
  }

  notify(name, args, to) {
    const { players, host } = this.room;
    for (const [id, page] of this.seated) {
      if (to && id !== to) continue;
      void page.evaluate((data) => window.deliver(data), { name, args, players, host })
        .catch((error) => { if (this.seated.get(id) === page && !page.isClosed()) this.errors.push(error.message); });
    }
  }

  /** What the page of player `id` asks of the SDK. */
  answer(id, kind, data) {
    const { room } = this;
    if (kind === 'saved') return this.accounts[id] ?? null;
    if (kind === 'save') this.accounts[id] = data;
    else if (kind === 'create' || kind === 'join') return this.seat(id, kind, data);
    else if (kind === 'leave') this.leave(id);
    else if (kind === 'message') {
      for (const packet of [data].flat()) this.heard.push({ from: id, packet });
      this.server.message(room, { id }, data);
    } else {
      const bytes = Uint8Array.from(data);
      for (const packet of JSON.parse(new TextDecoder().decode(bytes))) this.heard.push({ from: id, packet });
      this.server.stream(room, { id }, bytes);
    }
    return null;
  }

  seat(id, kind, data) {
    assert.equal(data, kind === 'create' ? 4 : CODE);
    const { room } = this;
    const player = { id };
    if (kind === 'create') room.host = id;
    room.players.push(player);
    this.notify('join', [player]);
    this.seated.set(id, this.pages[id]);
    this.server.join(room, player);
    return { players: room.players, host: room.host };
  }

  leave(id) {
    const { room } = this;
    if (!this.seated.delete(id)) return;
    room.players = room.players.filter((player) => player.id !== id);
    if (id === room.host) room.host = room.players[0]?.id;
    this.server.leave(room, { id });
    this.notify('leave', [{ id }]);
    if (room.host) this.notify('host', [room.host]);
  }

  handRoomTo(id) {
    this.room.host = id;
    this.notify('host', [id]);
  }

  /** A page of player `id`, opened as far as the room's window. */
  async open(id) {
    const context = await this.context(id);
    await context.route('**/*', (route) => {
      const target = route.request().url();
      if (target.startsWith(this.url)) return route.continue();
      this.errors.push(target);
      return route.abort();
    });
    const page = await context.newPage();
    this.pages[id] = page;
    page.setDefaultTimeout(12000);
    page.on('pageerror', (error) => this.errors.push(error.message));
    page.on('websocket', (socket) => this.errors.push(socket.url()));
    page.on('response', (reply) => {
      if (reply.status() >= 400) this.errors.push(reply.status() + ' ' + reply.url());
    });
    await page.exposeFunction('forward', (kind, data) => this.answer(id, kind, data));
    await page.addInitScript(install, { id, code: CODE });
    await page.goto(this.url + '?server=wss://relay.invalid&room=WRONG1', LOADED);
    await this.named(id);
    this.say(id + ' opened the room controls');
    return page;
  }

  /** The page of player `id` opened again, as his reload does. */
  async reload(id) {
    this.leave(id);
    await this.pages[id].reload(LOADED);
    await this.named(id);
  }

  async named(id) {
    const page = this.pages[id];
    await page.locator('body.loaded #coop-tag').waitFor({ timeout: 60000 });
    assert.equal(await page.inputValue('#coop-code'), id === 'guest' ? CODE : 'OTHER1');
    await page.fill('#coop-tag', NAMES[id]);
    await page.waitForSelector('#btn-coop-host:enabled');
  }

  /** The web build's page, for its pictures beside. */
  async openWeb() {
    const context = await this.context('web');
    await context.route('**/*', (route) => {
      const target = route.request().url();
      return target.startsWith(this.url) || FONTS.test(target) ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    page.on('pageerror', (error) => this.errors.push(error.message));
    await page.goto(this.url + 'web/play.html?net=local&room=OTHER1', LOADED);
    await page.locator('body.loaded #coop-tag').waitFor({ timeout: 60000 });
    await press(page, '.coop-tab-create');
    await page.fill('#coop-tag', NAMES.host);
    await page.waitForSelector('#btn-coop-host:enabled');
    return page;
  }

  async context(id) {
    const touch = id === 'guest';
    const context = await this.browser.newContext({
      viewport: { width: 1280, height: 800 }, isMobile: touch, hasTouch: touch,
    });
    await context.addCookies([{ name: 'last-stand-class', value: 'mage', url: this.url }]);
    return context;
  }

  /** The host's page makes the room. */
  async create() {
    const { host } = this.pages;
    await press(host, '#btn-coop-host');
    await host.waitForSelector('#btn-coop-copy:enabled');
    assert.equal(await host.innerText('.coop-room .coop-code'), CODE);
  }

  /** The guest's page comes in by its invitation. */
  async join() {
    const { host, guest } = this.pages;
    await press(guest, '.coop-join button');
    const pressed = Date.now();
    // His page builds and compiles the partners' heroes first: 6 to 16 s with two parts side by side.
    const card = `.coop-card-name:text("${NAMES.guest}")`;
    await host.waitForSelector(card, { state: 'attached', timeout: 60000 });
    this.say(`the guest came in ${((Date.now() - pressed) / 1000).toFixed(1)} s after asking`);
    await guest.waitForSelector(`.coop-card-name:text("${NAMES.host}")`, { state: 'attached' });
  }

  async said(key, id) {
    await this.pages[id].waitForFunction((name) => window[name], key, { timeout: 24000 });
    return this.pages[id].evaluate((name) => window[name], key);
  }

  /**
   * Each portal party of `parties` asked for at the wire boundary. The room's host must send the server its actual
   * fight command, not let the leader's page simulate it. Ticks are held until every page has reported in. A party led
   * by the room's host has the room handed to the other page first, out
   * fighting itself by then. A Versus party's `mobs`
   * go along, their first its leader where the heroes are all AI ones. The servers' names.
   */
  async depart(parties) {
    const { room } = this;
    for (const page of Object.values(this.pages)) {
      await page.evaluate(() => { window.readySent = window.sentPlacement = window.worldSeen = undefined; });
    }
    const members = ({ party, mobs = [] }) => [...party, ...mobs];
    const ids = parties.flatMap(members);
    const servers = [];
    for (const group of parties) {
      const { biome, party, wave = 1 } = group, [leader] = members(group);
      if (room.host === leader) this.handRoomTo(room.players.find(({ id }) => id !== leader).id);
      const ask = { t: 'depart?', party, biome, wave };
      this.server.message(room, { id: leader }, [{ ch: 'ctl', to: room.host, data: ask }]);
      servers.push(...await Promise.all(members(group).map((id) => this.said('readySent', id))));
    }
    const { fights } = room.memory;
    assert.equal(Object.keys(fights).length, parties.length);
    for (const [i, id] of ids.entries()) {
      const { start, waiting } = fights[servers[i]];
      const seat = [...start.party, ...(start.versus?.mobs ?? [])].findIndex(([member]) => member === id);
      assert(waiting[seat].ready, id + ' reported in to a fight of its own group');
      assert.notEqual(waiting[seat].placed?.[3], 1, 'combat started before the server');
    }
    const loading = () => Object.values(fights).some((fight) => !fight.loaded);
    for (let i = 0; i < 600 && loading(); i++) await this.server.tick(room);
    assert(!loading());
    for (let i = 0; i < 12; i++) await this.server.tick(room);
    // What a page is told of, and what it reports to, is its own group's fight.
    assert.deepEqual(await Promise.all(ids.map((id) => this.said('worldSeen', id))), servers);
    assert.deepEqual(await Promise.all(ids.map((id) => this.said('sentPlacement', id))), servers);
    return servers;
  }

  async picture(page, name) {
    await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
    await page.screenshot({ path: join(PICTURES, name + '.png') });
  }

  async pictureFailure() {
    for (const [i, context] of (this.browser?.contexts() ?? []).entries()) {
      for (const page of context.pages()) {
        await page.screenshot({ path: join(PICTURES, `failed-${this.name}-${i}.png`) }).catch(() => {});
      }
    }
  }
}
