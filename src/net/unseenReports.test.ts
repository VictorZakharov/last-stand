// How often a hero no screen draws is reported (unseenReports.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UNSEEN_MS, UnseenReports } from './unseenReports.ts';

/** the game's reports, 20 a second */
const EVERY = 50;
const state = (n: number, more: object = {}) => ({ t: n * EVERY, x: n, z: -n, vx: 1, vz: 0, f: 0, e: 1, l: n, run: 1, ...more });

test('walking about unseen, he is told once a second', () => {
  const reports = new UnseenReports();
  const told = Array.from({ length: 200 }, (_, n) => reports.due(state(n), n * EVERY)).filter(Boolean).length;
  assert.equal(told, 200 * EVERY / UNSEEN_MS);
});

test('what the others read of him goes out at once, as it comes and as it goes', () => {
  const reports = new UnseenReports();
  assert.ok(reports.due(state(0), 0));
  assert.ok(!reports.due(state(1), 50));
  assert.ok(reports.due(state(2, { afk: 1 }), 100));
  assert.ok(!reports.due(state(3, { afk: 1 }), 150));
  assert.ok(reports.due(state(4), 200));
  assert.ok(reports.due(state(5, { run: 0 }), 250));
});

test('seen for a while, he is told at once as he goes unseen again', () => {
  const reports = new UnseenReports();
  assert.ok(reports.due(state(0), 0));
  reports.reset();
  assert.ok(reports.due(state(1), 50));
});

test('the unseen report keeps wire order, deletions and changes within a shared object', () => {
  const reports = new UnseenReports();
  const nested = { floor: 1 };
  assert.ok(reports.due({ x: 1, run: 1, nested }, 0));
  assert.ok(!reports.due({ x: 2, run: 1, nested }, 50));
  nested.floor++;
  assert.ok(reports.due({ run: 1, nested }, 100));
  assert.ok(reports.due({ x: 3 }, 150));
  assert.ok(!reports.due({ x: 4 }, 200));
  assert.ok(reports.due({ a: 1, b: 2 }, 250));
  assert.ok(reports.due({ b: 2, a: 1 }, 300));
  assert.ok(!reports.due(Object.assign(Object.create({ ghost: 1 }), { b: 2, a: 1 }), 350));
  assert.ok(!reports.due({ b: 2, a: 1 }, 1299));
  assert.ok(reports.due({ b: 2, a: 1 }, 1300));
});
