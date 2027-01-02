import assert from 'node:assert/strict';
import test from 'node:test';
import { deliveryPages, receiptStamp, type Receipt } from '../../../src/ui/screens/ledger/receipts.ts';

test('a book keeps each signed receipt and moves due parcels without granting them', () => {
  const orders: Receipt[] = [
    { kind: 'Curio', name: 'Brooch', at: 0 },
    { kind: 'Furniture', name: 'Table', at: 62001 },
    { kind: 'Curio', name: 'Brooch', at: 2000 },
  ];
  assert.deepEqual(deliveryPages([], 1), { pending: [], completed: [] });
  assert.deepEqual(deliveryPages(orders, 1000).pending, [orders[2], orders[1]]);
  assert.deepEqual(deliveryPages(orders, 2000).completed, [orders[2], orders[0]]);
  assert.deepEqual(orders.map(r => receiptStamp(r.at, 2000)), ['Collected', '1:01', 'At home']);
  assert.equal(receiptStamp(2000, 1999), '0:01');
  assert.equal(deliveryPages(orders, 62001).pending.length, 0);
});
