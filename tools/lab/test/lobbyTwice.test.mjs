// `lab lobbystart`'s second look at a slow frame (node/lobbyTwice.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { heldToBoth } from '../node/lobbyTwice.mjs';

/** A return's report: its slow frame ('' for none) and its other problems. */
const returned = (text, slow = '', problems = []) => ({ text, slow, problems });

test('a frame slow on one return alone is said, and no problem', () => {
  const { text, problems } = heldToBoth(returned('first', 'a frame held 38.6 ms'), returned('again'));
  assert.deepEqual(problems, []);
  assert.match(text, /first\na frame held 38\.6 ms: opened once more.*\nagain/);
});

test('a frame slow on both returns is a problem naming both', () => {
  const { problems } = heldToBoth(returned('first', 'a frame held 38.6 ms'), returned('again', 'a frame held 41.0 ms'));
  assert.deepEqual(problems, ['a frame held 38.6 ms; opened once more, a frame held 41.0 ms']);
});

test('any other problem of either return stays one', () => {
  const { problems } = heldToBoth(returned('first', 'slow', ['one']), returned('again', '', ['two']));
  assert.deepEqual(problems, ['one', 'two']);
});
