// A set-up builds the hero anew unless it's told not to: a field handed on undefined tells it nothing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildsAfresh } from '../page/freshHero.ts';

test('unsaid, the hero is built anew', () => {
  const { fresh } = {};
  assert.equal(buildsAfresh(fresh, false), true);
});

test('told not to, he is kept', () => {
  assert.equal(buildsAfresh(false, false), false);
});

test('told to, he is built anew', () => {
  assert.equal(buildsAfresh(true, false), true);
});

test('a check builds him anew whatever a command says', () => {
  assert.equal(buildsAfresh(false, true), true);
});
