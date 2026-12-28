import assert from 'node:assert/strict';
import test from 'node:test';
import { StillMaps } from '../../../src/engine/stillMaps.ts';

const request = (light, key = 'original', reach = 10) => ({ light, key, reach });
function bake(maps) {
  for (const map of maps) {
    map.drawn = true;
    map.pending = false;
  }
  return maps.map(map => map.slot);
}

test('two places share four cube maps, including an unlit visit', () => {
  const maps = new StillMaps();
  const pair = (a, b) => maps.select([request(a), request(b)], 4);
  const first = bake(pair('a', 'b'));
  const second = bake(pair('c', 'd'));
  assert.equal(new Set([...first, ...second]).size, 4);
  assert.deepEqual(maps.select([], 4), []);
  const back = pair('b', 'a');
  assert.ok(back.every(map => map.drawn && !map.pending));
  assert.deepEqual(back.map(map => map.slot), first.reverse());
  const more = pair('e', 'c');
  assert.equal(more[0].slot, second[1]);
  assert.equal(more[0].drawn, false);
  assert.equal(more[1].slot, second[0]);
  assert.equal(more[1].pending, false);
});

test('a changed prop, new range or interrupted bake cannot supply a cached shadow', () => {
  const maps = new StillMaps();
  const select = (...args) => maps.select([request('a', ...args)], 4);
  bake(select());
  const changed = select('broken')[0];
  assert.ok(changed.pending && changed.drawn);
  maps.select([], 4);
  const back = select('broken')[0];
  assert.ok(back.pending && !back.drawn);
  bake([back]);
  const farther = select('broken', 12)[0];
  assert.ok(farther.pending && !farther.drawn);
  maps.select([], 4);
  assert.ok(select('broken', 12)[0].pending);
});
