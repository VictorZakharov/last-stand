import assert from 'node:assert/strict';
import test from 'node:test';
import village from '../node/commands/village.mjs';

test('the village sweep uses its reference hero unless a class was requested', () => {
  const choose = options => {
    village.check(options);
    return options.class;
  };
  assert.equal(choose({}), 'ranger');
  assert.equal(choose({ only: 'hallCulledByDoor,Sweep' }), 'ranger');
  assert.equal(choose({ only: 'sweepWithinBudgets', class: 'mage' }), 'mage');
  assert.equal(choose({ only: 'hallCulledByDoor' }), undefined);
});
