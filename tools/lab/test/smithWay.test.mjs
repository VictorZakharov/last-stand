// The smith's whole round, run at the game's own steps with nothing drawn: his body and the crate in his arms against
// everything solid in the forge and round it (data/forgeSolids.ts), at every step. He once carried the spare crate
// straight through his sword rack, because his way was laid from the two crates alone.
import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { createCanvas } from '@napi-rs/canvas';
import { createServer } from 'vite';
import { STEP } from '../../../src/net/sharedRound.ts';

// (the blade's own little picture of its heat is drawn on a canvas)
globalThis.document = { createElement: () => createCanvas(4, 4) };

const vite = await createServer({
  configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true }, appType: 'custom',
  plugins: [{
    name: 'level-ground',
    load(id) {
      if (id.endsWith('/world/ground.ts')) return 'export const groundHeight = () => 0';
    },
  }],
});
after(() => vite.close());
const load = (path) => vite.ssrLoadModule('/src/' + path + '.ts');
const { LitMaterial, Node } = await load('engine/api/index');
const { CRATE, SPARE_WAY, STACK } = await load('data/swordPickup');
const { ON_FLOOR, ON_LAWN, outside } = await load('data/forgeSolids');
const { Batch } = await load('world/forgeKit');
const { buildTools } = await load('world/forgeTools');
const { buildBlade, buildCarried, buildHammer, buildHilt, buildShovel } = await load('world/smithTools');
const { SmithLife } = await load('world/smithLife');
const { CART } = await load('world/donkeyCart');
const { DonkeyTeam } = await load('world/donkeyTeam');
const { FORGE_GROUND, SwordPickup } = await load('world/swordPickup');
const { OdoErrand } = await load('world/odoErrand');
const { smithPacks } = await load('world/smithPacks');
const { smithFeeds } = await load('world/smithFeeds');

/** He's an oval, half so wide and half so deep (m): his legs by what's lower than his hips, his trunk by the rest. */
const LEGS = { wide: 0.24, deep: 0.16, under: 0.9 }, TRUNK = { wide: 0.3, deep: 0.2 };
/** The least room left (m): round him (he may brush what he works at), round what he carries, and by the donkey and its
 *  cart, which he handles. */
const ROOM = { body: -0.01, crate: 0.05, team: -0.03 };
const SOLIDS = [...ON_FLOOR, ...ON_LAWN];
const nothing = () => {};

/** Everything the round needs of the game, with no picture, sound or party. */
function workshop() {
  const paint = new LitMaterial();
  const mats = new Proxy({}, { get: () => paint });
  const tray = () => new Batch(1, 1);
  const root = new Node();
  const parts = buildTools(root, mats, { wood: tray(), metal: tray(), stone: tray(), hide: tray() }, paint);
  const things = {
    hammer: buildHammer(mats), blade: buildBlade(mats), hilt: buildHilt(mats), shovel: buildShovel(mats), parts,
  };
  const person = () => ({ root: new Node(), placed: nothing, brow: (_side, _off, out) => out.set(0, 1.6, 0) });
  const tell = Object.fromEntries(
    ['blow', 'quench', 'steam', 'grind', 'breathe', 'puff', 'scoop', 'stoke', 'hang', 'set'].map((k) => [k, nothing]),
  );
  const life = new SmithLife(person(), new Node(), things, tell);
  const donkey = { ...person(), bone: () => donkey.root, saddle: () => 0, pose: nothing };
  const cart = { node: new Node(), body: new Node(), gate: new Node(), wheels: [], hooks: [new Node(), new Node()] };
  const crate = () => ({
    node: new Node(), swords: Array.from({ length: 6 }, () => new Node()), lie: nothing,
  });
  const heard = { say: nothing, knock: nothing, clink: nothing };
  const rope = { knot: nothing };
  const pickup = new SwordPickup(new DonkeyTeam(donkey, cart), rope, [crate(), crate()], new Node(), heard);
  const racks = { glove: nothing, hang: nothing, hung: 0 };
  const odo = new OdoErrand(person(), new Node(), pickup, buildCarried(mats, 'racked sword'), racks);
  const hay = { armful: new Node(), set: nothing };
  life.feed = (man, lasts) => smithFeeds(man, pickup, hay, lasts);
  life.order = (man) => smithPacks(man, pickup, parts, buildCarried(mats, 'sword'));
  return { life, odo, pickup };
}

/** The donkey and its cart, where they stand now. */
function team({ team: { yaw }, team }) {
  const { x, z } = team.spot(0, (CART.front + CART.tail) / 2);
  const donkey = team.spot(0, -0.1);
  return [
    { name: 'cart', x, z, yaw, half: [CART.track + 0.05, (CART.front - CART.tail) / 2], high: 1.1 },
    { name: 'donkey', x: donkey.x, z: donkey.z, yaw, half: [0.24, 0.7], high: 1.2 },
  ];
}

/** The outline of a box `wide` by `long` half sides, turned `yaw` about (x, z): points every few centimetres. */
function outline(x, z, yaw, wide, long) {
  const c = Math.cos(yaw), s = Math.sin(yaw), points = [];
  for (let k = -5; k <= 5; k++) {
    for (const [a, b] of [[wide, long * k / 5], [-wide, long * k / 5], [wide * k / 5, long], [wide * k / 5, -long]]) {
      points.push([x + a * c + b * s, z - a * s + b * c]);
    }
  }
  return points;
}

/** The outline of an oval, as `outline` has a box's. */
function oval(x, z, yaw, { wide, deep }) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return Array.from({ length: 32 }, (_, k) => {
    const a = wide * Math.cos(k * Math.PI / 16), b = deep * Math.sin(k * Math.PI / 16);
    return [x + a * c + b * s, z - a * s + b * c];
  });
}

/** The nearest of `solids` to an outline: how much room is left (m, under 0 how deep), and which. */
function nearest(points, solids) {
  let room = Infinity, name = '';
  for (const solid of solids) {
    for (const [x, z] of points) {
      const gap = outside(solid, x, z);
      if (gap < room) [room, name] = [gap, solid.name];
    }
  }
  return { room, name };
}

/**
 * The round played from `hung` swords in the rack till `done`. Gives the least room his body and the crate had, by what
 * he was doing and by which thing, and how long it took.
 */
function plays({ life, odo, pickup }, hung, done, solids = SOLIDS) {
  life.restart(hung, 1);
  const body = {}, crate = {}, his = {};
  const keeps = (into, { room, name }, t) => {
    const key = (into === his ? 'Odo' : life.doing) + ' by the ' + name;
    if (room < (into[key]?.room ?? Infinity)) {
      const at = life.doing === 'walk' && into === body ? {
        share: +pickup.team.share.toFixed(3), smith: life.stands, donkey: { x: pickup.team.x, z: pickup.team.z },
      } : {};
      into[key] = { room: +room.toFixed(3), t: +t.toFixed(1), ...at };
    }
  };
  let t = 0, last = '';
  for (let k = 0; !done(last) && t < 900; k++, t += STEP) {
    last = life.doing;
    pickup.tick(STEP, t);
    if (odo.called) odo.setsOut();
    odo.tick(STEP);
    life.tick(STEP);
    if (k % 6) continue;
    const low = solids.filter((solid) => solid.high < LEGS.under);
    const tall = [...solids.filter((solid) => solid.high >= LEGS.under), ...team(pickup)];
    const man = (into, { x, z }, yaw) => {
      keeps(into, nearest(oval(x, z, yaw, LEGS), low), t);
      keeps(into, nearest(oval(x, z, yaw, TRUNK), tall), t);
    };
    man(body, life.stands, life.at.yaw + FORGE_GROUND.yaw);
    if (odo.out) man(his, odo.at, odo.at.yaw);
    const { box } = pickup;
    // (over what's lower than it, but for what it's being lifted off and set down on)
    if (box.on !== 'hands') continue;
    const inTheWay = solids.filter((solid) => solid.high > box.at.y);
    keeps(crate, nearest(outline(box.at.x, box.at.z, box.yaw, CRATE.wide / 2, CRATE.long / 2), inTheWay), t);
  }
  return { body, crate, his, t };
}

const worst = (reads) => Object.entries(reads).sort(([, a], [, b]) => a.room - b.room);
const through = (reads, least) => worst(reads)
  .filter(([what, { room }]) => room < (/ (cart|donkey)$/.test(what) ? ROOM.team : least));

test('a round with the hay brought: he passes through nothing', (t) => {
  const shop = workshop();
  let fed = false;
  const { body } = plays(shop, 1, (doing) => {
    fed ||= doing === 'hay';
    return fed && doing === 'hammer';
  });
  t.diagnostic(JSON.stringify(worst(body).slice(0, 8)));
  assert.ok(fed, 'he never brought the hay');
  assert.deepEqual(through(body, ROOM.body), []);
});

test('a load packed, walked to the shop and the spare crate fetched: nothing passed through', (t) => {
  const shop = workshop();
  let fetched = false;
  const { body, crate, his, t: took } = plays(shop, 5, (doing) => {
    fetched ||= doing === 'crate';
    return fetched && doing === 'hammer';
  });
  const least = { body: worst(body).slice(0, 14), crate: worst(crate).slice(0, 3), his: worst(his).slice(0, 8) };
  t.diagnostic(JSON.stringify({ took, ...least }));
  assert.ok(fetched, 'he never fetched the spare crate');
  assert.deepEqual(through(body, ROOM.body), []);
  assert.deepEqual(through(crate, ROOM.crate), []);
  assert.deepEqual(through(his, ROOM.body), []);
});

test('canary: the way laid from the two crates alone is caught, and a post in reach of the crate', () => {
  const shop = workshop(), way = SPARE_WAY.splice(0);
  // (out of his own way, just within the crate's as he turns with it)
  const post = { name: 'post', x: STACK.x + 0.25, z: STACK.z + 1.1, yaw: 0, half: [0.05, 0.05], high: 2 };
  let fetched = false;
  const { body, crate } = plays(shop, 5, (doing) => {
    fetched ||= doing === 'crate';
    return fetched && doing !== 'crate';
  }, [...SOLIDS, post]);
  SPARE_WAY.push(...way);
  const bodyThrough = through(body, ROOM.body);
  assert.ok(bodyThrough.some(([what]) => what === 'crate by the trestles'), 'walked through the trestles unseen');
  const crateThrough = through(crate, ROOM.crate);
  assert.ok(crateThrough.some(([what]) => what === 'crate by the post'), 'the crate went through a post unseen');
});
