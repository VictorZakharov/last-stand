// Exercise Odo's actual replies against the courier queue and a held shop clock.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createServer } from 'vite';
import { audioClock, voiceFixture } from './dialogueAudio.ts';
import type { TalkContext } from '../../../src/data/talk';

test('Odo only explains live deliveries, even while the player stays at the counter', async t => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    plugins: [{
      name: 'one-household',
      load(id) {
        if (id.endsWith('/src/state.ts')) return 'export const G = { profile: {} }';
        if (id.endsWith('/loot/saveSlots.ts')) return 'export const saveSlot = () => 1, saveKey = k => k';
        if (id.endsWith('/loot/decor.ts')) return `
          export const ordersOf = p => p.furnitureOrders ?? {}, curioOrdersOf = p => p.curioOrders ?? {}`;
      },
    }],
  });
  t.after(() => vite.close());
  const load = (path: string) => vite.ssrLoadModule('/src/' + path + '.ts');
  const { refreshOrder } = await load('ui/screens/talk/odoDelivery');
  type Card = typeof import('../../../src/ui/screens/talk/talkCard');
  const { repliesAt } = await load('ui/screens/talk/talkCard') as Card;
  const { ODO, said } = await load('data/talk') as typeof import('../../../src/data/talk');
  const { nextHomeOrder, finishHomeOrder } = await load('game/homeOrders');
  const { setShopClock } = await load('game/shopClock');
  const { G } = await load('state');
  const context = { curiosLeft: 3, canEscort: true } as TalkContext;
  const questions = () => repliesAt(ODO.nodes.start, context).filter(r => r.to === 'delivery');
  const answer = () => said(ODO.nodes.delivery.says[0], context);
  const due = () => said(ODO.nodes.delivery.fact!, context);
  setShopClock(1000);
  assert.equal(refreshOrder(context, 'start'), undefined);
  assert.equal(questions().length, 0);
  G.profile.furnitureOrders = { atlas: 301000 };
  assert.equal(refreshOrder(context, 'start'), 'start');
  assert.equal(questions().length, 1);
  const furniture = answer();
  assert.match(due(), /Atlas cabinet.*5 min/);
  assert.equal(refreshOrder(context, 'delivery'), undefined, 'no redraw on ordinary frames');
  G.profile.curioOrders = { a: { id: 'amulet', at: 121000 } };
  assert.equal(nextHomeOrder('atlas', 301000)?.kind, 'furniture', 'a later receipt can be spoken first');
  assert.equal(nextHomeOrder('amulet', 121001), null, 'a matching item with a different timestamp is another sale');
  assert.equal(refreshOrder(context, 'delivery'), 'delivery');
  const curio = answer();
  assert.match(due(), /2 min/);
  setShopClock(61000);
  assert.equal(refreshOrder(context, 'delivery'), 'delivery');
  const soon = answer();
  const variants = new Set([curio, furniture, soon]);
  assert.equal(variants.size, 3);
  for (const line of variants) {
    assert.match(line, /warehouse/i);
    assert.match(line, /pack donkey/i);
    assert.match(line, /Homestead/);
    assert.match(line, /delivery book/i);
  }
  setShopClock(121000);
  assert.equal(nextHomeOrder('amulet', 121000), null);
  assert.equal(refreshOrder(context, 'delivery'), 'delivery');
  assert.equal(questions().length, 1);
  assert.match(due(), /Atlas cabinet.*3 min/);
  setShopClock(301000);
  assert.equal(refreshOrder(context, 'delivery'), 'start');
  assert.equal(questions().length, 0, 'due receipts stay in the save until picked up');
  G.profile.curioOrders = { b: { id: 'compass', at: 421000 } };
  context.curio = { name: 'Pendant', price: '1 rare' };
  assert.equal(refreshOrder(context, 'ask'), 'ask');
  assert.ok(repliesAt(ODO.nodes.ask, context).some(r => r.to === 'delivery'));
  setShopClock(420000);
  finishHomeOrder(nextHomeOrder());
  assert.equal(refreshOrder(context, 'delivery'), 'ask', 'a witnessed handoff can finish just before the deadline');
  assert.equal(questions().length, 0);
});

test('a paid order gets one matching line and mouth movement until interrupted or delivered', async t => {
  const vite = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
    plugins: [voiceFixture(), {
      name: 'counter-audio',
      load(id) {
        if (id.endsWith('/src/state.ts')) return "export const G = { arena: { room: 'merchant' } }";
        if (id.endsWith('/audio/odo/poses.ts')) return 'export const recording = () => null';
        if (id.endsWith('/audio/voiceSpace.ts')) return 'export const spaceAt = () => null';
        if (id.endsWith('/audio/lips.ts')) return 'export const feltIn = () => null';
      },
    }],
  });
  t.after(() => vite.close());
  const load = (path: string) => vite.ssrLoadModule('/src/' + path + '.ts');
  const { orderPlaced, deliveryLine, shopStep, lookingAt } = await load('audio/odo');
  const { addressing, speechPose, speaking } = await load('audio/speech');
  const { emit } = await load('events');
  const { requests, clock, stops } = audioClock(t);
  let pending = true;
  emit('roomShown', 'merchant');
  orderPlaced(true, () => false);
  assert.equal(requests.length, 0);
  orderPlaced(true, () => pending);
  assert.equal(requests[0].url, 'shopCounter/false/' + deliveryLine(true));
  assert.equal(addressing('odo'), false, 'waiting on the recording');
  requests[0].finish();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(addressing('odo'), true);
  assert.equal(addressing('scholar'), false);
  let open = 0;
  for (let i = 0; i < 75; i++) {
    clock.currentTime += 1 / 30;
    open = Math.max(open, speechPose('odo').open);
  }
  assert.ok(open > 0.1);
  lookingAt('browse');
  shopStep(6, true, false, false);
  assert.ok(speaking('shop'), 'browsing must not interrupt');
  orderPlaced(false, () => pending);
  assert.equal(stops.length, 1);
  assert.equal(requests[1].url, 'shopCounter/false/' + deliveryLine(false));
  assert.notEqual(requests[0].url, requests[1].url);
  pending = false;
  shopStep(0.03, true, false, false);
  assert.equal(speaking(), false);
  assert.equal(requests[1].signal.aborted, true);
  orderPlaced(true, () => true);
  emit('roomShown', null);
  assert.equal(speaking(), false);
  assert.equal(requests[2].signal.aborted, true);
});
