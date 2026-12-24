// A device for the saves service's tests (devices.test.mjs): the game's own cloud side (src/loot/cloud.ts, through
// src/loot/devicesPage.ts) over a browser kept in memory (its storage, cookies, session storage and address), with a
// passkey of its own, calling the real service through a link that can fail as a player's does (`link`). Several live
// side by side: the page's globals are the device's whose turn it is (`as`), one at a time.
import { createServer, connect } from 'node:net';
import { resolve } from 'node:path';
import { runnerImport } from 'vite';
import { authenticator } from './authenticator.mjs';

const ROOT = resolve(import.meta.dirname, '../../..');
const realFetch = globalThis.fetch;
/** the service's host, as the game is built to call it */
const SERVICE = 'ls.wellscoped.dev';
/** a hero's profile, as slot 1 names it, and as another slot does */
export const profileKey = (hero, slot = 1) => `last-stand.${slot > 1 ? `s${slot}.` : ''}profile.${hero}.v1`;

/**
 * A player's link to the service at `port`: real sockets, which `fail` breaks as a network does, till it is given null:
 * `down` (no connection), `asking` (dropped with the request half sent: the service never has it whole), `unheard`
 * (dropped as the service answers: it did what it was asked), `answering` (dropped half way through the answer).
 * `only`, a pattern of the request's first line, leaves every other request alone.
 */
export async function link(port) {
  let failure = null;
  let only = /./;
  const open = new Set();
  const server = createServer((page) => {
    const service = connect(port, '127.0.0.1');
    for (const socket of [page, service]) {
      open.add(socket);
      socket.on('close', () => open.delete(socket));
      socket.on('error', () => { /* dropped: the page is told by its call */ });
    }
    let hit = false;
    const drop = () => { page.resetAndDestroy(); service.destroy(); };
    page.on('data', (sent) => {
      const line = /^[A-Z]+ \S+ HTTP/.exec(sent.toString('latin1'))?.[0];
      if (line) hit = failure !== null && only.test(line);
      if (hit && failure === 'down') drop();
      else if (hit && failure === 'asking') { service.write(sent.subarray(0, 60)); drop(); }
      else service.write(sent);
    });
    service.on('data', (answer) => {
      if (hit && failure === 'unheard') drop();
      else if (hit && failure === 'answering') page.write(answer.subarray(0, answer.length - 40), drop);
      else page.write(answer);
    });
    page.on('close', () => service.destroy());
    service.on('close', () => page.destroy());
  });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  return {
    url: `http://127.0.0.1:${server.address().port}`,
    fail(how, request = /./) { failure = how; only = request; },
    close() {
      for (const socket of open) socket.destroy();
      server.close();
    },
  };
}

const kept = (map) => ({
  getItem: (key) => map.get(key) ?? null,
  setItem: (key, value) => { map.set(key, String(value)); },
  removeItem: (key) => { map.delete(key); },
});
const b64url = (bytes) => Buffer.from(bytes).toString('base64url');
const bytes = (text) => Uint8Array.from(Buffer.from(text, 'base64url')).buffer;

/** The browser's passkey prompt answered by `key` for the page at `origin`. */
function credentials(key, origin) {
  const answered = ({ response, ...rest }) => ({ ...rest, rawId: bytes(rest.rawId), getClientExtensionResults: () => ({}),
    response: { ...Object.fromEntries(Object.entries(response).filter(([name]) => name !== 'transports')
      .map(([name, value]) => [name, bytes(value)])), getTransports: () => ['internal'] } });
  const asked = ({ publicKey: o }) => ({ ...o, challenge: b64url(o.challenge), user: o.user && { ...o.user, id: b64url(o.user.id) } });
  return {
    create: async (options) => answered(key.create(asked(options), origin)),
    get: async (options) => answered(key.get(asked(options), origin)),
  };
}

/** A device on the page at `origin`, its calls going to `service()` (an address: a link's or the service's own). */
export async function device(origin, service) {
  const disk = new Map();
  const jar = new Map();
  const session = new Map();
  const key = authenticator();
  const seen = { asked: [], reloaded: [], went: '', wait: null };
  const self = { origin, disk, jar, session, seen, game: null };

  /** This device's turn: the page's globals are its own. */
  self.as = () => {
    const document = {
      get cookie() { return [...jar].map(([name, value]) => `${name}=${value}`).join('; '); },
      set cookie(text) {
        const [name, value] = text.split(';')[0].split('=');
        if (/max-age=0/.test(text)) jar.delete(name);
        else jar.set(name, value);
      },
      addEventListener() { /* nothing is hidden or shown here */ },
      visibilityState: 'visible',
    };
    const location = Object.assign(new URL(self.address ?? `${origin}/play`), { assign(url) { seen.went = String(url); } });
    Object.assign(globalThis, {
      localStorage: kept(disk), sessionStorage: kept(session), document, location,
      matchMedia: () => ({ matches: false }), PublicKeyCredential: class {},
      history: { state: null, replaceState(_state, _title, address) { self.address = `${origin}${address}`; } },
      addEventListener() { /* no events */ }, dispatchEvent: () => true,
      StorageEvent: class { constructor(_type, told) { Object.assign(this, told); } },
      // (the page's own timers never fire: a test asks for each sync, and reads how long the last one set would wait, ms)
      window: Object.assign(Object.create(globalThis), { setTimeout: (_run, ms) => { seen.wait = ms; return 0; }, setInterval: () => 0, open: () => null }),
      // (the service runs in this process too, and asks Google itself)
      fetch: (url, init = {}) => (new URL(url).host === SERVICE
        ? realFetch(service() + new URL(url).pathname, { ...init, headers: { ...init.headers, origin } })
        : realFetch(url, init)),
    });
    Object.defineProperty(globalThis, 'navigator', { configurable: true,
      value: { onLine: true, userAgent: 'test', credentials: credentials(key, origin) } });
    return self.game;
  };

  /** The page opened (again: its storage kept), at `address` if one is given. */
  self.open = async (address) => {
    self.address = address;
    self.as();
    self.game = (await runnerImport('./src/loot/devicesPage.ts', { root: ROOT, configFile: false, logLevel: 'error' })).module;
    self.game.initCloud({ canApply: () => true, changed() { /* unshown */ }, loaded: Promise.resolve(),
      reloaded: (classes) => seen.reloaded.push(...classes), conflicted: (all) => seen.asked.push(...all.map((c) => c.classId)) });
    return self.game;
  };

  /** `hero` of `slot` banks `count` pieces, as a run's end saves him. */
  self.bank = (hero, count, slot = 1) => {
    const game = self.as();
    const playing = game.saveSlot();
    game.setSaveSlot(slot);
    const profile = game.loadProfile(hero);
    game.bankItems(profile, Array.from({ length: count }, () => game.makeItem({ slot: 'ring', rarity: 'legendary', ilvl: 30,
      cls: game.CLASSES[hero] })));
    game.saveProfile(profile);
    game.setSaveSlot(playing);
  };

  /** Synced now, and how that ended. */
  self.sync = async () => {
    const game = self.as();
    await game.syncNow();
    return game.cloudStatus();
  };

  /** What each hero of each slot carries, as `mage 3 | warrior 1 | -`. */
  self.slots = () => [1, 2, 3].map((slot) => ['mage', 'ranger', 'warrior'].flatMap((hero) => {
    const text = disk.get(profileKey(hero, slot));
    return text ? [`${hero} ${carried(text)}`] : [];
  }).join(', ') || '-').join(' | ');
  return self;
}

/** How many banked pieces a stored profile holds, in both stores (`bank`'s rings: a fresh warrior carries spare arms). */
export const carried = (text) => {
  const { inventory, stash } = JSON.parse(text);
  return [...inventory, ...stash].filter((item) => item.slot === 'ring').length;
};
