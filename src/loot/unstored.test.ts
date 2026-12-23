// The saves a browser refused (unstored.ts): kept, tried again, said once, and let go as they're written.
import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { anyUnstored, onUnstored, saveRefused, saveSettled, storeRefused, unstoredSave } from './unstored.ts';
import type { Profile } from '../types';

const hero = (classId: string): Profile => ({ classId }) as Profile;

/** A browser that refuses while it's `full`: `store(key)` as `saveProfile` stores a hero. */
function browser() {
  const state = { full: true, tries: 0 };
  const store = (key: string, profile: Profile): void => {
    state.tries++;
    if (state.full) saveRefused(key, profile, () => store(key, profile));
    else saveSettled(key);
  };
  return { state, store };
}

afterEach(() => { onUnstored(() => undefined); saveSettled(); });

test('a refused save is kept as the hero stands, and said once however often it is refused', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let said = 0;
  onUnstored(() => said++);
  const { store } = browser();
  const mage = hero('mage');
  store('mage', mage);
  store('mage', mage);
  store('ranger', hero('ranger'));
  assert.equal(unstoredSave('mage'), mage);
  assert.equal(unstoredSave('warrior'), null);
  assert.equal(anyUnstored(), true);
  assert.equal(said, 1);
});

test('it is tried again after 5 s, then 10, up to every 60, and said again once it is stored', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  let said = 0;
  onUnstored(() => said++);
  const { state, store } = browser();
  store('mage', hero('mage'));
  const triedAt: number[] = [];
  for (let second = 1; second <= 200; second++) {
    const before = state.tries;
    t.mock.timers.tick(1000);
    if (state.tries > before) triedAt.push(second);
  }
  assert.deepEqual(triedAt, [5, 15, 35, 75, 135, 195]);
  assert.equal(said, 1);
  state.full = false;
  t.mock.timers.tick(60_000);
  assert.equal(anyUnstored(), false);
  assert.equal(said, 2);
  const { tries } = state;
  t.mock.timers.tick(600_000);
  assert.equal(state.tries, tries, 'a stored save is not tried again');
});

test('one stored leaves the other waiting; tried now, both go', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { state, store } = browser();
  store('mage', hero('mage'));
  store('ranger', hero('ranger'));
  assert.equal(storeRefused(), false);
  saveSettled('ranger');
  assert.equal(anyUnstored(), true);
  assert.equal(unstoredSave('ranger'), null);
  state.full = false;
  assert.equal(storeRefused(), true);
});

test('a save written over by something else is let go, never stored over it', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { state, store } = browser();
  store('mage', hero('mage'));
  saveSettled();
  const { tries } = state;
  t.mock.timers.tick(600_000);
  assert.equal(state.tries, tries);
});
