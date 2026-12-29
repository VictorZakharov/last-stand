// The scale a command's browser is at of its own (session.mjs `scaleFor`): the screen's for `wind`, which reads where
// the page's pictures land on the screen's pixels, 1 for every other, the ratio emulated.
import assert from 'node:assert/strict';
import test from 'node:test';
import { COMMANDS } from '../node/commands.mjs';
import { scaleFor } from '../node/session.mjs';
import { contextOptionsAt } from '../node/side.mjs';

const SCREEN = { width: 1536, height: 864, ratio: 1.25 };

test('wind runs in a browser at its screen\'s own scale', () => {
  assert.equal(scaleFor(COMMANDS.wind, SCREEN), 1.25);
  assert.equal(scaleFor(COMMANDS.wind, undefined), 1);
});

test('any other command keeps the browser at 1', () => {
  assert.equal(scaleFor(COMMANDS.crest, SCREEN), 1);
});

test('a page is booted at its browser\'s own scale, on as many pixels at any', () => {
  assert.deepEqual(contextOptionsAt(1), { viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  assert.deepEqual(contextOptionsAt(1.25), { viewport: { width: 1536, height: 864 }, deviceScaleFactor: 1.25 });
});
