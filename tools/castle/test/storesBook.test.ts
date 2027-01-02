import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createServer } from 'vite';
import { FIRST, RECEIPT, ROUND, RUNS } from '../../../src/world/castle/dayBook.ts';

test('Bram reaches the desk after a bell without writing the next shipment before weighing', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  t.after(() => server.close());
  const load = (name: string) => server.ssrLoadModule('/src/' + name + '.ts');
  const { Node, LitMaterial } = await load('engine/api/index');
  const { StoresBook } = await load('world/castle/storesBook');
  const room = new Node(), mat = new LitMaterial();
  const bram = { root: new Node(), hands: { R: { vis: new Node() } } };
  const book = new StoresBook(bram, room, new Proxy({}, { get: () => mat }));
  const ink = room.getObjectByName('stores ink');
  const at = (round: number, seconds: number) => FIRST + (round * ROUND + seconds) / 3600;
  const step = (hour: number, elapsed = -1) => {
    const action = elapsed < 0 ? 'walk' : 'write';
    book.reach({ action, elapsed, duration: 10 }, {}, hour);
    return ink.geometry.drawRange.count;
  };
  // Sent from the bench at the very end of round 7. Round 8 will have
  // both a split sack and refused oil, neither of them seen yet.
  step(at(7, ROUND - 2));
  assert.equal(book.due(at(7, ROUND - 2)), true);
  const previous = step(at(8, 1));
  assert.ok(previous > 0);
  for (const elapsed of [0, 4, 7, 9, 10]) assert.equal(step(at(8, 2 + elapsed), elapsed), previous);
  step(at(8, 13));
  const due = RECEIPT.basket.weigh;
  assert.equal(book.due(at(8, due - 0.1)), false);
  assert.equal(book.due(at(8, due)), true);
  assert.equal(step(at(8, due), 0), previous);
  const partial = step(at(8, due + 5), 5);
  const complete = step(at(8, due + 9), 9);
  assert.ok(previous < partial && partial < complete);
  assert.equal(book.due(at(8, due + 9)), false);
  assert.equal(step(at(8, due + 11)), complete);
  assert.equal(step(at(8, due + 12), 0), complete);
  assert.equal(step(at(8, due + 23)), complete);
  // The last line and the closed evening page share a row number.
  const penultimate = step(at(RUNS - 1, 0));
  assert.ok(penultimate > complete);
  assert.ok(step(at(RUNS, 1)) > penultimate);
  assert.equal(step(at(0, 1)), 0);
  const morning = at(0, due + 14);
  step(morning, 0);
  assert.ok(step(morning, 9) > 0);
  assert.ok(step(morning) > 0);
  // An escort can take over the very same round as a signed morning
  // shipment. Its order cannot be on the page while it is on the bridge.
  const { escortDelivery } = await load('world/castle/bayQueue');
  let escort = -2;
  escortDelivery(() => escort);
  try {
    assert.equal(step(morning), 0);
    assert.equal(book.due(morning), false);
    escort = due;
    assert.equal(book.due(morning), true);
    assert.equal(step(morning, 0), 0);
    assert.ok(step(morning, 9) > 0);
  } finally {
    escortDelivery();
  }
});
