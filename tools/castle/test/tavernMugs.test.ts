import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'vite';

test('a tavern guest can only reach one unclaimed mug, even across delayed clicks', async t => {
  const server = await createServer({
    configFile: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true }, appType: 'custom',
  });
  t.after(() => server.close());
  const { MugLedger } = await server.ssrLoadModule('/src/game/mugs.ts');
  const { TableService } = await server.ssrLoadModule('/src/world/tableService.ts');
  const ledger = new MugLedger(), service = new TableService(ledger);
  const table = { at: 'table', x: 1, y: 0.9, z: 2 };
  const bar = { at: 'bar', x: 3, z: 2 };
  ledger.move(0, table, { full: 1 });
  ledger.move(1, bar, { full: 1 });
  ledger.move(2, { ...bar, x: 3.4 }, { full: 1 });
  ledger.move(3, { ...table, x: 1.6 }, { full: 0.03, dirty: true });
  service.restore([{ who: 'seated', id: 0, spot: table, brew: 'ale' }]);
  await t.test('the mouse and touch list excludes reserved, sliding and empty mugs', () => {
    assert.deepEqual(service.waiting(2), [ledger.get(1)]);
    assert.equal(service.take(0, 'visitor'), undefined);
    assert.equal(service.take(2, 'visitor', 2), undefined);
    assert.equal(service.state('seated'), 'Served');
  });
  await t.test('two pickup messages before the guest sees the update occupy one hand only', () => {
    assert.deepEqual(service.take(1, 'visitor'), bar);
    assert.equal(service.take(1, 'someoneElse'), undefined);
    assert.equal(service.take(2, 'visitor'), undefined);
    assert.equal(ledger.get(2).place.at, 'bar');
    assert.ok(service.take(2, 'someoneElse'));
    assert.equal(ledger.get(2).place.who, 'someoneElse');
  });
  await t.test('a stagger during the last sip frees the hand and leaves a cup for washing', () => {
    service.putBack(1, bar, 0.35);
    service.putBack(2, table, 1);
    assert.equal(ledger.get(1).held, false);
    assert.ok(ledger.left().includes(ledger.get(1)));
    assert.deepEqual(service.waiting(), [ledger.get(2)]);
    assert.ok(service.take(2, 'visitor'));
  });
});
